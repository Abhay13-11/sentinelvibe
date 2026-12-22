import { inspectTls, safeFetch } from './httpClient.js';
import { deduplicateFindings } from './dedupe.js';
import { evaluateSecurityHeaders } from './rules/headers.js';
import { evaluateCookies } from './rules/cookies.js';
import { evaluateCors } from './rules/cors.js';
import { evaluateTls } from './rules/tls.js';
import {
  evaluateDirectoryListing,
  evaluateExposureProbe,
  SAFE_EXPOSURE_PROBES,
} from './rules/publicResources.js';

export function createScannerEngine({
  fetchFn = safeFetch,
  tlsFn = inspectTls,
  zapAdapter = null,
  config = {},
} = {}) {
  return {
    async runScan({ targetUrl, expectedScope, allowLocalTestTargets = false, nodeEnv, onEvent = () => {} }) {
      const ssrfOptions = {
        expectedScope,
        allowLocalTestTargets,
        nodeEnv: nodeEnv || config.NODE_ENV || 'development',
      };
      const timeoutMs = Math.min(config.SCAN_TIMEOUT_MS || 60000, 15000);
      const rawFindings = [];
      const errors = [];

      await onEvent('VALIDATING', 'Validating target URL, DNS resolution, and SSRF policy.');
      const mainRes = await fetchFn(targetUrl, {
        method: 'GET',
        timeoutMs,
        ssrfOptions,
      });
      await onEvent('TARGET_VALIDATED', `Target reachable (HTTP ${mainRes.statusCode}) at authorized scope.`, {
        statusCode: mainRes.statusCode,
        redirects: mainRes.redirectChain?.length || 0,
      });

      await onEvent('SCANNER_INIT', 'Running deterministic passive HTTP, cookie, CORS, TLS, and exposure checks.');

      // 1. HTTP Security Headers & Directory Listing
      rawFindings.push(...evaluateSecurityHeaders(mainRes));
      rawFindings.push(...evaluateDirectoryListing(mainRes));

      // 2. Cookie Security
      rawFindings.push(...evaluateCookies(mainRes));

      // 3. CORS Assessment (GET with untrusted origin + OPTIONS preflight)
      const probeOrigin = 'https://sentinelvibe-cors-probe.invalid';
      try {
        const corsGet = await fetchFn(mainRes.finalUrl || targetUrl, {
          method: 'GET',
          headers: { Origin: probeOrigin },
          timeoutMs,
          ssrfOptions,
        });
        let preflightRes = null;
        try {
          preflightRes = await fetchFn(mainRes.finalUrl || targetUrl, {
            method: 'OPTIONS',
            headers: {
              Origin: 'null',
              'Access-Control-Request-Method': 'GET',
            },
            timeoutMs: Math.min(timeoutMs, 5000),
            ssrfOptions,
          });
        } catch {
          // OPTIONS unsupported is normal
        }
        rawFindings.push(
          ...evaluateCors({
            url: mainRes.finalUrl || targetUrl,
            probeOrigin,
            getResponse: corsGet,
            preflightResponse: preflightRes,
          })
        );
      } catch (err) {
        errors.push({ check: 'cors', message: err.message });
      }

      // 4. TLS Configuration
      if ((mainRes.finalUrl || targetUrl).startsWith('https://')) {
        try {
          const tlsInfo = await tlsFn(mainRes.finalUrl || targetUrl, { timeoutMs: 8000, ssrfOptions });
          rawFindings.push(...evaluateTls(mainRes.finalUrl || targetUrl, tlsInfo));
        } catch (err) {
          errors.push({ check: 'tls', message: err.message });
        }
      }

      // 5. Safe bounded public resource exposure checks (strictly same origin)
      const origin = new URL(mainRes.finalUrl || targetUrl).origin;
      for (const probe of SAFE_EXPOSURE_PROBES) {
        const probeUrl = `${origin}${probe.path}`;
        try {
          const probeRes = await fetchFn(probeUrl, {
            method: 'GET',
            timeoutMs: Math.min(timeoutMs, 5000),
            followRedirects: false,
            ssrfOptions,
          });
          const found = evaluateExposureProbe(probe, probeUrl, probeRes);
          if (found) rawFindings.push(found);
        } catch {
          // Probe failure / 404 / reset does not fail scan
        }
      }

      // 6. Optional OWASP ZAP Passive Scan (Phase 3 adapter plugs in here)
      let zapSummary = { executed: false, reason: 'disabled' };
      if (zapAdapter) {
        try {
          const zapResult = await zapAdapter.runPassiveScan({
            targetUrl: mainRes.finalUrl || targetUrl,
            expectedScope,
            onEvent,
          });
          zapSummary = {
            executed: Boolean(zapResult.executed),
            reason: zapResult.reason || null,
            alertCount: zapResult.findings?.length || 0,
          };
          if (Array.isArray(zapResult.findings)) {
            rawFindings.push(...zapResult.findings);
          }
        } catch (err) {
          zapSummary = { executed: false, reason: 'error' };
          errors.push({ check: 'zap', message: 'Passive ZAP scan unavailable.' });
        }
      }

      const findings = deduplicateFindings(rawFindings);
      await onEvent('FINDINGS_COLLECTED', `Collected ${findings.length} deduplicated technical finding(s).`, {
        count: findings.length,
        zap: zapSummary,
      });

      return {
        findings,
        metadata: {
          finalUrl: mainRes.finalUrl || targetUrl,
          statusCode: mainRes.statusCode,
          redirects: mainRes.redirectChain || [],
          zap: zapSummary,
          checkErrors: errors,
          scannedAt: new Date().toISOString(),
        },
      };
    },
  };
}

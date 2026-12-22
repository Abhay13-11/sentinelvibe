export const CORS_RULES = {
  REFLECTED_WITH_CREDS: {
    ruleId: 'CORS-001',
    name: 'Arbitrary Origin Reflected with Credentials Allowed',
    category: 'CORS Configuration',
    version: '1.0.0',
    defaultSeverity: 'HIGH',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-community/attacks/CORS_OriginHeaderScrutiny'],
  },
  REFLECTED_ORIGIN: {
    ruleId: 'CORS-002',
    name: 'Arbitrary Origin Reflected in Access-Control-Allow-Origin',
    category: 'CORS Configuration',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'SUSPECTED',
    references: ['https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS'],
  },
  WILDCARD_WITH_CREDS: {
    ruleId: 'CORS-003',
    name: 'Wildcard CORS Combined with Allow-Credentials',
    category: 'CORS Configuration',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'CONFIRMED',
    references: ['https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS/Errors/CORSNotSupportingCredentials'],
  },
  WILDCARD_INFO: {
    ruleId: 'CORS-004',
    name: 'Wildcard Access-Control-Allow-Origin Observed',
    category: 'CORS Configuration',
    version: '1.0.0',
    defaultSeverity: 'INFORMATIONAL',
    confidence: 'INFORMATIONAL',
    references: ['https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS'],
  },
  NULL_ORIGIN: {
    ruleId: 'CORS-005',
    name: 'Null Origin Allowed with Credentials',
    category: 'CORS Configuration',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'CONFIRMED',
    references: ['https://portswigger.net/web-security/cors'],
  },
};

export function evaluateCors({ url, probeOrigin, getResponse, preflightResponse = null }) {
  const findings = [];
  const headers = getResponse?.headers || {};
  const acao = String(headers['access-control-allow-origin'] || '').trim();
  const acac = String(headers['access-control-allow-credentials'] || '').trim().toLowerCase() === 'true';

  if (acao && probeOrigin && acao === probeOrigin) {
    if (acac) {
      findings.push({
        ruleId: CORS_RULES.REFLECTED_WITH_CREDS.ruleId,
        title: CORS_RULES.REFLECTED_WITH_CREDS.name,
        category: CORS_RULES.REFLECTED_WITH_CREDS.category,
        severity: 'HIGH',
        confidence: 'CONFIRMED',
        asset: url,
        description: `The server reflected an untrusted Origin (${probeOrigin}) in Access-Control-Allow-Origin while setting Access-Control-Allow-Credentials: true.`,
        remediationHint: 'Validate Origin strictly against an explicit server-side allowlist before echoing it, and never allow arbitrary origins with credentials.',
        detectionMethod: 'deterministic_cors_probe',
        references: CORS_RULES.REFLECTED_WITH_CREDS.references,
        evidence: [
          {
            evidenceType: 'cors_response',
            sourceTool: 'custom_js_scanner',
            evidenceData: {
              probeOrigin,
              acao,
              acac,
              preflightAcao: preflightResponse?.headers?.['access-control-allow-origin'] || null,
            },
          },
        ],
      });
    } else {
      findings.push({
        ruleId: CORS_RULES.REFLECTED_ORIGIN.ruleId,
        title: CORS_RULES.REFLECTED_ORIGIN.name,
        category: CORS_RULES.REFLECTED_ORIGIN.category,
        severity: 'MEDIUM',
        confidence: 'SUSPECTED',
        asset: url,
        description: `The server reflected an untrusted Origin (${probeOrigin}) in Access-Control-Allow-Origin without Allow-Credentials. Verify whether sensitive non-cookie responses are exposed.`,
        remediationHint: 'Use a strict allowlist of trusted origins rather than blindly echoing the request Origin header.',
        detectionMethod: 'deterministic_cors_probe',
        references: CORS_RULES.REFLECTED_ORIGIN.references,
        evidence: [
          {
            evidenceType: 'cors_response',
            sourceTool: 'custom_js_scanner',
            evidenceData: { probeOrigin, acao, acac },
          },
        ],
      });
    }
  } else if (acao === '*') {
    // PRD FR-025: Do NOT classify every wildcard origin as an exploitable vulnerability.
    if (acac) {
      findings.push({
        ruleId: CORS_RULES.WILDCARD_WITH_CREDS.ruleId,
        title: CORS_RULES.WILDCARD_WITH_CREDS.name,
        category: CORS_RULES.WILDCARD_WITH_CREDS.category,
        severity: 'MEDIUM',
        confidence: 'CONFIRMED',
        asset: url,
        description: 'Response combines Access-Control-Allow-Origin: * with Access-Control-Allow-Credentials: true, which is invalid and indicates misconfigured CORS policy.',
        remediationHint: 'Remove wildcard origin when credentials are required and specify explicit trusted origins.',
        detectionMethod: 'deterministic_cors_probe',
        references: CORS_RULES.WILDCARD_WITH_CREDS.references,
        evidence: [{ evidenceType: 'cors_response', sourceTool: 'custom_js_scanner', evidenceData: { acao, acac } }],
      });
    } else {
      findings.push({
        ruleId: CORS_RULES.WILDCARD_INFO.ruleId,
        title: CORS_RULES.WILDCARD_INFO.name,
        category: CORS_RULES.WILDCARD_INFO.category,
        severity: 'INFORMATIONAL',
        confidence: 'INFORMATIONAL',
        asset: url,
        description: 'Endpoint sets Access-Control-Allow-Origin: * without credentials. This is safe for intentionally public non-sensitive resources, but confirm no private data is returned.',
        remediationHint: 'No change needed for public assets; restrict Origin allowlist if endpoint serves sensitive data.',
        detectionMethod: 'deterministic_cors_probe',
        references: CORS_RULES.WILDCARD_INFO.references,
        evidence: [{ evidenceType: 'cors_response', sourceTool: 'custom_js_scanner', evidenceData: { acao, acac } }],
      });
    }
  }

  // Check preflight consistency if provided
  if (preflightResponse?.headers) {
    const preAcao = String(preflightResponse.headers['access-control-allow-origin'] || '').trim();
    const preAcac = String(preflightResponse.headers['access-control-allow-credentials'] || '').trim().toLowerCase() === 'true';
    if (preAcao === 'null' && preAcac) {
      findings.push({
        ruleId: CORS_RULES.NULL_ORIGIN.ruleId,
        title: CORS_RULES.NULL_ORIGIN.name,
        category: CORS_RULES.NULL_ORIGIN.category,
        severity: 'MEDIUM',
        confidence: 'CONFIRMED',
        asset: url,
        description: 'Preflight response permits the "null" origin with credentials enabled, which can be abused from sandboxed iframes.',
        remediationHint: 'Do not allow the null origin in CORS policies.',
        detectionMethod: 'deterministic_cors_probe',
        references: CORS_RULES.NULL_ORIGIN.references,
        evidence: [{ evidenceType: 'cors_preflight', sourceTool: 'custom_js_scanner', evidenceData: { preAcao, preAcac } }],
      });
    }
  }

  return findings;
}

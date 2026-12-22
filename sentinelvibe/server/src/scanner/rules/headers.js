export const HEADER_RULES = {
  MISSING_CSP: {
    ruleId: 'HTTP-HDR-001',
    name: 'Missing Content-Security-Policy Header',
    category: 'HTTP Security Headers',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-project-secure-headers/#content-security-policy'],
  },
  MISSING_HSTS: {
    ruleId: 'HTTP-HDR-002',
    name: 'Missing Strict-Transport-Security Header',
    category: 'HTTP Security Headers',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-project-secure-headers/#http-strict-transport-security'],
  },
  MISSING_XCTO: {
    ruleId: 'HTTP-HDR-003',
    name: 'Missing X-Content-Type-Options Header',
    category: 'HTTP Security Headers',
    version: '1.0.0',
    defaultSeverity: 'LOW',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-project-secure-headers/#x-content-type-options'],
  },
  MISSING_REFERRER: {
    ruleId: 'HTTP-HDR-004',
    name: 'Missing Referrer-Policy Header',
    category: 'HTTP Security Headers',
    version: '1.0.0',
    defaultSeverity: 'LOW',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-project-secure-headers/#referrer-policy'],
  },
  MISSING_PERMISSIONS: {
    ruleId: 'HTTP-HDR-005',
    name: 'Missing Permissions-Policy Header',
    category: 'HTTP Security Headers',
    version: '1.0.0',
    defaultSeverity: 'LOW',
    confidence: 'INFORMATIONAL',
    references: ['https://owasp.org/www-project-secure-headers/#permissions-policy'],
  },
  MISSING_FRAME_PROTECTION: {
    ruleId: 'HTTP-HDR-006',
    name: 'Missing Clickjacking Frame Protection',
    category: 'HTTP Security Headers',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-community/attacks/Clickjacking'],
  },
  WEAK_CSP: {
    ruleId: 'HTTP-HDR-007',
    name: 'Permissive Content-Security-Policy Directives',
    category: 'HTTP Security Headers',
    version: '1.0.0',
    defaultSeverity: 'LOW',
    confidence: 'POTENTIAL',
    references: ['https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP'],
  },
  TECH_DISCLOSURE: {
    ruleId: 'HTTP-HDR-008',
    name: 'Server / Technology Header Disclosure',
    category: 'Information Disclosure',
    version: '1.0.0',
    defaultSeverity: 'INFORMATIONAL',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-project-web-security-testing-guide/'],
  },
  NO_HTTPS: {
    ruleId: 'HTTP-TLS-000',
    name: 'Unencrypted HTTP Target',
    category: 'Transport Security',
    version: '1.0.0',
    defaultSeverity: 'HIGH',
    confidence: 'CONFIRMED',
    references: ['https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html'],
  },
};

function makeFinding(rule, asset, description, remediationHint, evidenceData, overrides = {}) {
  return {
    ruleId: rule.ruleId,
    title: rule.name,
    category: rule.category,
    severity: overrides.severity || rule.defaultSeverity,
    confidence: overrides.confidence || rule.confidence,
    asset,
    description,
    remediationHint,
    detectionMethod: 'deterministic_header_check',
    references: rule.references,
    evidence: [
      {
        evidenceType: 'http_header',
        sourceTool: 'custom_js_scanner',
        evidenceData,
      },
    ],
  };
}

export function evaluateSecurityHeaders(response) {
  const findings = [];
  const headers = response.headers || {};
  const urlStr = response.finalUrl || response.url;
  const isHttps = urlStr.startsWith('https://');

  if (!isHttps) {
    findings.push(
      makeFinding(
        HEADER_RULES.NO_HTTPS,
        urlStr,
        'The scanned endpoint responded over plaintext HTTP without redirecting to HTTPS.',
        'Serve the application over HTTPS and redirect all HTTP requests permanently (301/308) to HTTPS.',
        { finalUrl: urlStr, statusCode: response.statusCode }
      )
    );
  }

  const csp = headers['content-security-policy'];
  if (!csp) {
    findings.push(
      makeFinding(
        HEADER_RULES.MISSING_CSP,
        urlStr,
        'No Content-Security-Policy (CSP) header was returned on the response.',
        'Define a strict CSP starting with default-src \'self\' and avoid unsafe-inline / unsafe-eval where feasible.',
        { header: 'content-security-policy', observed: null, statusCode: response.statusCode }
      )
    );
  } else {
    const lowerCsp = String(csp).toLowerCase();
    const risky = [];
    if (lowerCsp.includes("'unsafe-inline'")) risky.push("'unsafe-inline'");
    if (lowerCsp.includes("'unsafe-eval'")) risky.push("'unsafe-eval'");
    if (/(?:default-src|script-src)\s+[^;]*\*/.test(lowerCsp)) risky.push('wildcard-*');
    if (risky.length > 0) {
      findings.push(
        makeFinding(
          HEADER_RULES.WEAK_CSP,
          urlStr,
          `The Content-Security-Policy header includes permissive directive tokens: ${risky.join(', ')}.`,
          'Replace unsafe-inline/unsafe-eval and wildcard script sources with nonces, hashes, or explicit trusted origins.',
          { header: 'content-security-policy', observed: String(csp).slice(0, 500), riskyTokens: risky }
        )
      );
    }
  }

  const hsts = headers['strict-transport-security'];
  if (isHttps && !hsts) {
    findings.push(
      makeFinding(
        HEADER_RULES.MISSING_HSTS,
        urlStr,
        'The HTTPS response does not include a Strict-Transport-Security (HSTS) header.',
        'Add Strict-Transport-Security: max-age=31536000; includeSubDomains after verifying HTTPS works across subdomains.',
        { header: 'strict-transport-security', observed: null }
      )
    );
  }

  const xcto = String(headers['x-content-type-options'] || '').toLowerCase().trim();
  if (xcto !== 'nosniff') {
    findings.push(
      makeFinding(
        HEADER_RULES.MISSING_XCTO,
        urlStr,
        'X-Content-Type-Options is missing or not set to "nosniff".',
        'Set X-Content-Type-Options: nosniff on all HTTP responses.',
        { header: 'x-content-type-options', observed: headers['x-content-type-options'] || null }
      )
    );
  }

  if (!headers['referrer-policy']) {
    findings.push(
      makeFinding(
        HEADER_RULES.MISSING_REFERRER,
        urlStr,
        'Referrer-Policy header is not configured.',
        'Set Referrer-Policy: strict-origin-when-cross-origin (or no-referrer for sensitive pages).',
        { header: 'referrer-policy', observed: null }
      )
    );
  }

  if (!headers['permissions-policy']) {
    findings.push(
      makeFinding(
        HEADER_RULES.MISSING_PERMISSIONS,
        urlStr,
        'Permissions-Policy header is not set to restrict powerful browser features.',
        'Add a Permissions-Policy header disabling unused APIs such as camera, microphone, and geolocation.',
        { header: 'permissions-policy', observed: null }
      )
    );
  }

  const hasFrameAncestors = csp && /frame-ancestors\s+/i.test(String(csp));
  const xfo = String(headers['x-frame-options'] || '').toUpperCase().trim();
  const validXfo = xfo === 'DENY' || xfo === 'SAMEORIGIN';
  if (!hasFrameAncestors && !validXfo) {
    findings.push(
      makeFinding(
        HEADER_RULES.MISSING_FRAME_PROTECTION,
        urlStr,
        'Neither CSP frame-ancestors nor a valid X-Frame-Options header (DENY or SAMEORIGIN) was observed.',
        'Configure Content-Security-Policy: frame-ancestors \'none\' (or \'self\') and/or X-Frame-Options: DENY.',
        {
          'x-frame-options': headers['x-frame-options'] || null,
          hasCspFrameAncestors: Boolean(hasFrameAncestors),
        }
      )
    );
  }

  const disclosed = {};
  if (headers['x-powered-by']) disclosed['x-powered-by'] = String(headers['x-powered-by']).slice(0, 100);
  if (headers.server && /\d/.test(String(headers.server))) {
    disclosed.server = String(headers.server).slice(0, 100);
  }
  if (Object.keys(disclosed).length > 0) {
    findings.push(
      makeFinding(
        HEADER_RULES.TECH_DISCLOSURE,
        urlStr,
        'Response headers expose server or framework version details.',
        'Disable X-Powered-By and minimize version banners in reverse proxy / web server configuration.',
        { disclosedHeaders: disclosed }
      )
    );
  }

  return findings;
}

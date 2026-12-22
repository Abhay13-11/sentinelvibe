import { redactCookieHeader } from '../../lib/redactor.js';

export const COOKIE_RULES = {
  MISSING_SECURE: {
    ruleId: 'COOKIE-001',
    name: 'Cookie Missing Secure Attribute',
    category: 'Cookie Security',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-community/controls/SecureCookieAttribute'],
  },
  MISSING_HTTPONLY: {
    ruleId: 'COOKIE-002',
    name: 'Cookie Missing HttpOnly Attribute',
    category: 'Cookie Security',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-community/HttpOnly'],
  },
  WEAK_SAMESITE: {
    ruleId: 'COOKIE-003',
    name: 'Cookie Missing or Weak SameSite Attribute',
    category: 'Cookie Security',
    version: '1.0.0',
    defaultSeverity: 'LOW',
    confidence: 'CONFIRMED',
    references: ['https://owasp.org/www-community/SameSite'],
  },
  BROAD_DOMAIN_SCOPE: {
    ruleId: 'COOKIE-004',
    name: 'Overly Broad Cookie Domain Scope',
    category: 'Cookie Security',
    version: '1.0.0',
    defaultSeverity: 'LOW',
    confidence: 'POTENTIAL',
    references: ['https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html'],
  },
  EXCESSIVE_EXPIRY: {
    ruleId: 'COOKIE-005',
    name: 'Long-Lived Session-Like Cookie',
    category: 'Cookie Security',
    version: '1.0.0',
    defaultSeverity: 'LOW',
    confidence: 'INFORMATIONAL',
    references: ['https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html'],
  },
};

function parseSetCookie(raw) {
  const parts = String(raw).split(';').map((p) => p.trim());
  const first = parts[0] || '';
  const eq = first.indexOf('=');
  const name = eq === -1 ? first : first.slice(0, eq).trim();
  const attrs = {
    secure: false,
    httpOnly: false,
    sameSite: null,
    domain: null,
    path: null,
    maxAge: null,
    expires: null,
  };
  for (const attr of parts.slice(1)) {
    const idx = attr.indexOf('=');
    const key = (idx === -1 ? attr : attr.slice(0, idx)).trim().toLowerCase();
    const val = idx === -1 ? '' : attr.slice(idx + 1).trim();
    if (key === 'secure') attrs.secure = true;
    else if (key === 'httponly') attrs.httpOnly = true;
    else if (key === 'samesite') attrs.sameSite = val.toLowerCase();
    else if (key === 'domain') attrs.domain = val;
    else if (key === 'path') attrs.path = val;
    else if (key === 'max-age') attrs.maxAge = Number.parseInt(val, 10);
    else if (key === 'expires') attrs.expires = val;
  }
  return { name, attrs, redacted: redactCookieHeader(raw) };
}

function looksLikeAuthCookie(name) {
  return /(sess|sid|auth|token|jwt|login|remember|csrf)/i.test(name);
}

export function evaluateCookies(response) {
  const findings = [];
  const rawCookies = response.setCookies || [];
  const urlStr = response.finalUrl || response.url;
  let host = '';
  try {
    host = new URL(urlStr).hostname.toLowerCase();
  } catch {
    host = '';
  }

  for (const raw of rawCookies) {
    const cookie = parseSetCookie(raw);
    if (!cookie.name) continue;
    const isAuth = looksLikeAuthCookie(cookie.name);
    const isCsrfCookie = /csrf/i.test(cookie.name);

    const baseEvidence = {
      cookieName: cookie.name,
      // Store only redacted Set-Cookie string so no real session tokens enter DB or AI!
      setCookie: cookie.redacted,
      attributes: cookie.attrs,
    };

    if (!cookie.attrs.secure) {
      findings.push({
        ruleId: `${COOKIE_RULES.MISSING_SECURE.ruleId}`,
        title: COOKIE_RULES.MISSING_SECURE.name,
        category: COOKIE_RULES.MISSING_SECURE.category,
        severity: isAuth ? 'HIGH' : 'MEDIUM',
        confidence: 'CONFIRMED',
        asset: `${urlStr}#cookie:${cookie.name}`,
        description: `Cookie "${cookie.name}" is set without the Secure attribute, allowing transmission over plaintext HTTP.`,
        remediationHint: `Add the Secure flag when setting cookie "${cookie.name}" over HTTPS.`,
        detectionMethod: 'deterministic_cookie_check',
        references: COOKIE_RULES.MISSING_SECURE.references,
        evidence: [{ evidenceType: 'set_cookie', sourceTool: 'custom_js_scanner', evidenceData: baseEvidence }],
      });
    }

    if (!cookie.attrs.httpOnly && !isCsrfCookie) {
      findings.push({
        ruleId: COOKIE_RULES.MISSING_HTTPONLY.ruleId,
        title: COOKIE_RULES.MISSING_HTTPONLY.name,
        category: COOKIE_RULES.MISSING_HTTPONLY.category,
        severity: isAuth ? 'HIGH' : 'LOW',
        confidence: 'CONFIRMED',
        asset: `${urlStr}#cookie:${cookie.name}`,
        description: `Cookie "${cookie.name}" is missing the HttpOnly attribute and may be readable by client-side JavaScript.`,
        remediationHint: `Add HttpOnly to cookie "${cookie.name}" unless JavaScript must read it (e.g., CSRF double-submit cookies).`,
        detectionMethod: 'deterministic_cookie_check',
        references: COOKIE_RULES.MISSING_HTTPONLY.references,
        evidence: [{ evidenceType: 'set_cookie', sourceTool: 'custom_js_scanner', evidenceData: baseEvidence }],
      });
    }

    if (!cookie.attrs.sameSite || cookie.attrs.sameSite === 'none') {
      findings.push({
        ruleId: COOKIE_RULES.WEAK_SAMESITE.ruleId,
        title: COOKIE_RULES.WEAK_SAMESITE.name,
        category: COOKIE_RULES.WEAK_SAMESITE.category,
        severity: isAuth && cookie.attrs.sameSite === 'none' ? 'MEDIUM' : 'LOW',
        confidence: 'CONFIRMED',
        asset: `${urlStr}#cookie:${cookie.name}`,
        description: cookie.attrs.sameSite === 'none'
          ? `Cookie "${cookie.name}" uses SameSite=None, permitting cross-site requests.`
          : `Cookie "${cookie.name}" does not explicitly specify a SameSite attribute.`,
        remediationHint: `Set SameSite=Lax or SameSite=Strict on cookie "${cookie.name}" where cross-site delivery is not required.`,
        detectionMethod: 'deterministic_cookie_check',
        references: COOKIE_RULES.WEAK_SAMESITE.references,
        evidence: [{ evidenceType: 'set_cookie', sourceTool: 'custom_js_scanner', evidenceData: baseEvidence }],
      });
    }

    if (cookie.attrs.domain && cookie.attrs.domain.startsWith('.') && host && host.split('.').length > 2) {
      findings.push({
        ruleId: COOKIE_RULES.BROAD_DOMAIN_SCOPE.ruleId,
        title: COOKIE_RULES.BROAD_DOMAIN_SCOPE.name,
        category: COOKIE_RULES.BROAD_DOMAIN_SCOPE.category,
        severity: 'LOW',
        confidence: 'POTENTIAL',
        asset: `${urlStr}#cookie:${cookie.name}`,
        description: `Cookie "${cookie.name}" defines a leading-dot Domain attribute (${cookie.attrs.domain}), sharing it across subdomains.`,
        remediationHint: 'Omit the Domain attribute for host-only cookies whenever subdomain sharing is unnecessary.',
        detectionMethod: 'deterministic_cookie_check',
        references: COOKIE_RULES.BROAD_DOMAIN_SCOPE.references,
        evidence: [{ evidenceType: 'set_cookie', sourceTool: 'custom_js_scanner', evidenceData: baseEvidence }],
      });
    }

    if (isAuth && Number.isFinite(cookie.attrs.maxAge) && cookie.attrs.maxAge > 30 * 24 * 60 * 60) {
      findings.push({
        ruleId: COOKIE_RULES.EXCESSIVE_EXPIRY.ruleId,
        title: COOKIE_RULES.EXCESSIVE_EXPIRY.name,
        category: COOKIE_RULES.EXCESSIVE_EXPIRY.category,
        severity: 'LOW',
        confidence: 'INFORMATIONAL',
        asset: `${urlStr}#cookie:${cookie.name}`,
        description: `Session-like cookie "${cookie.name}" has a Max-Age exceeding 30 days (${cookie.attrs.maxAge}s).`,
        remediationHint: 'Shorten session cookie lifetimes and rotate tokens periodically.',
        detectionMethod: 'deterministic_cookie_check',
        references: COOKIE_RULES.EXCESSIVE_EXPIRY.references,
        evidence: [{ evidenceType: 'set_cookie', sourceTool: 'custom_js_scanner', evidenceData: baseEvidence }],
      });
    }
  }

  return findings;
}

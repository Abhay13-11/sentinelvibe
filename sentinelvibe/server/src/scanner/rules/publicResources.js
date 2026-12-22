import { redactString } from '../../lib/redactor.js';

// Predefined bounded safe list of common public exposure checks (PRD FR-027)
export const SAFE_EXPOSURE_PROBES = [
  {
    path: '/.env',
    ruleId: 'EXP-001',
    title: 'Exposed Environment Configuration File (/.env)',
    severity: 'CRITICAL',
    match: (res) => res.statusCode === 200 && /^[A-Z][A-Z0-9_]*\s*=/m.test(res.body) && !/<html/i.test(res.body),
    remediation: 'Block public HTTP access to dotfiles immediately and rotate any exposed credentials.',
  },
  {
    path: '/.git/HEAD',
    ruleId: 'EXP-002',
    title: 'Exposed Git Repository Metadata (/.git/HEAD)',
    severity: 'HIGH',
    match: (res) => res.statusCode === 200 && /^ref:\s+refs\/heads\//m.test(res.body.trim()),
    remediation: 'Deny access to the .git directory in your web server configuration and remove .git from web roots.',
  },
  {
    path: '/backup.sql',
    ruleId: 'EXP-003',
    title: 'Publicly Accessible Database Backup (/backup.sql)',
    severity: 'CRITICAL',
    match: (res) =>
      res.statusCode === 200 &&
      /(CREATE TABLE|INSERT INTO|PostgreSQL database dump|MySQL dump)/i.test(res.body) &&
      !/<html/i.test(res.body),
    remediation: 'Remove database dumps from public web directories and restrict backups to private encrypted storage.',
  },
];

export function evaluateDirectoryListing(response) {
  const body = String(response.body || '');
  const url = response.finalUrl || response.url;
  const isListing =
    response.statusCode === 200 &&
    (/<title>\s*Index of \//i.test(body) || /<h1>\s*Index of \//i.test(body));
  if (!isListing) return [];
  return [
    {
      ruleId: 'EXP-004',
      title: 'Public Directory Listing Enabled',
      category: 'Public Resource Exposure',
      severity: 'MEDIUM',
      confidence: 'CONFIRMED',
      asset: url,
      description: 'The server returned an HTML directory index listing files publicly.',
      remediationHint: 'Disable directory indexing (autoindex off in Nginx, Options -Indexes in Apache).',
      detectionMethod: 'deterministic_exposure_check',
      references: ['https://owasp.org/www-project-web-security-testing-guide/'],
      evidence: [
        {
          evidenceType: 'http_body_signature',
          sourceTool: 'custom_js_scanner',
          evidenceData: { statusCode: response.statusCode, signature: 'Index of /' },
        },
      ],
    },
  ];
}

export function evaluateExposureProbe(probe, targetUrl, response) {
  if (!response || !probe.match(response)) return null;
  // Never store raw secrets from exposed files — redact all .env values and secret-like patterns (PRD 16.6)
  let preview = String(response.body || '').slice(0, 180);
  if (probe.path === '/.env') {
    preview = preview.replace(/^([A-Z][A-Z0-9_]*\s*=\s*).+$/gm, '$1[REDACTED]');
  }
  preview = redactString(preview);
  return {
    ruleId: probe.ruleId,
    title: probe.title,
    category: 'Public Resource Exposure',
    severity: probe.severity,
    confidence: 'CONFIRMED',
    asset: targetUrl,
    description: `Sensitive public resource responded at ${probe.path} with HTTP ${response.statusCode} and matched expected structural signature.`,
    remediationHint: probe.remediation,
    detectionMethod: 'deterministic_exposure_check',
    references: ['https://owasp.org/www-project-web-security-testing-guide/'],
    evidence: [
      {
        evidenceType: 'exposed_resource',
        sourceTool: 'custom_js_scanner',
        evidenceData: {
          path: probe.path,
          statusCode: response.statusCode,
          contentType: response.headers?.['content-type'] || null,
          redactedPreview: preview,
        },
      },
    ],
  };
}

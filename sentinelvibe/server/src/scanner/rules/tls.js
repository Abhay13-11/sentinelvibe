export const TLS_RULES = {
  INVALID_CERT: {
    ruleId: 'TLS-001',
    name: 'Invalid or Untrusted TLS Certificate',
    category: 'TLS Configuration',
    version: '1.0.0',
    defaultSeverity: 'HIGH',
    confidence: 'CONFIRMED',
    references: ['https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html'],
  },
  EXPIRED_CERT: {
    ruleId: 'TLS-002',
    name: 'Expired TLS Certificate',
    category: 'TLS Configuration',
    version: '1.0.0',
    defaultSeverity: 'CRITICAL',
    confidence: 'CONFIRMED',
    references: ['https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html'],
  },
  EXPIRING_SOON: {
    ruleId: 'TLS-003',
    name: 'TLS Certificate Expiring Soon',
    category: 'TLS Configuration',
    version: '1.0.0',
    defaultSeverity: 'MEDIUM',
    confidence: 'CONFIRMED',
    references: ['https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html'],
  },
  DEPRECATED_PROTOCOL: {
    ruleId: 'TLS-004',
    name: 'Deprecated TLS Protocol Negotiated',
    category: 'TLS Configuration',
    version: '1.0.0',
    defaultSeverity: 'HIGH',
    confidence: 'CONFIRMED',
    references: ['https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html'],
  },
  HOSTNAME_MISMATCH: {
    ruleId: 'TLS-005',
    name: 'TLS Certificate Hostname Mismatch',
    category: 'TLS Configuration',
    version: '1.0.0',
    defaultSeverity: 'HIGH',
    confidence: 'CONFIRMED',
    references: ['https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html'],
  },
};

export function evaluateTls(url, tlsInfo, now = new Date()) {
  const findings = [];
  if (!tlsInfo || !tlsInfo.supported) return findings;

  const evidence = {
    protocol: tlsInfo.protocol,
    cipher: tlsInfo.cipher,
    subject: tlsInfo.subject,
    issuer: tlsInfo.issuer,
    validFrom: tlsInfo.validFrom,
    validTo: tlsInfo.validTo,
    authorized: tlsInfo.authorized,
    authorizationError: tlsInfo.authorizationError,
  };

  if (tlsInfo.validTo) {
    const expiry = new Date(tlsInfo.validTo);
    if (!Number.isNaN(expiry.getTime())) {
      const daysLeft = Math.floor((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysLeft < 0) {
        findings.push({
          ruleId: TLS_RULES.EXPIRED_CERT.ruleId,
          title: TLS_RULES.EXPIRED_CERT.name,
          category: TLS_RULES.EXPIRED_CERT.category,
          severity: 'CRITICAL',
          confidence: 'CONFIRMED',
          asset: url,
          description: `The server TLS certificate expired ${Math.abs(daysLeft)} day(s) ago (${tlsInfo.validTo}).`,
          remediationHint: 'Renew and deploy a valid TLS certificate immediately and automate certificate renewal.',
          detectionMethod: 'deterministic_tls_inspection',
          references: TLS_RULES.EXPIRED_CERT.references,
          evidence: [{ evidenceType: 'tls_certificate', sourceTool: 'custom_js_scanner', evidenceData: { ...evidence, daysLeft } }],
        });
      } else if (daysLeft <= 30) {
        findings.push({
          ruleId: TLS_RULES.EXPIRING_SOON.ruleId,
          title: TLS_RULES.EXPIRING_SOON.name,
          category: TLS_RULES.EXPIRING_SOON.category,
          severity: 'MEDIUM',
          confidence: 'CONFIRMED',
          asset: url,
          description: `The server TLS certificate expires in ${daysLeft} day(s) (${tlsInfo.validTo}).`,
          remediationHint: 'Renew the TLS certificate before expiry and enable automated renewal (e.g., ACME).',
          detectionMethod: 'deterministic_tls_inspection',
          references: TLS_RULES.EXPIRING_SOON.references,
          evidence: [{ evidenceType: 'tls_certificate', sourceTool: 'custom_js_scanner', evidenceData: { ...evidence, daysLeft } }],
        });
      }
    }
  }

  if (tlsInfo.authorized === false && tlsInfo.authorizationError) {
    const errText = String(tlsInfo.authorizationError);
    if (/ALTNAME|HOSTNAME/i.test(errText)) {
      findings.push({
        ruleId: TLS_RULES.HOSTNAME_MISMATCH.ruleId,
        title: TLS_RULES.HOSTNAME_MISMATCH.name,
        category: TLS_RULES.HOSTNAME_MISMATCH.category,
        severity: 'HIGH',
        confidence: 'CONFIRMED',
        asset: url,
        description: `TLS certificate hostname validation failed: ${errText}.`,
        remediationHint: 'Issue a TLS certificate whose SAN entries cover the exact served hostname.',
        detectionMethod: 'deterministic_tls_inspection',
        references: TLS_RULES.HOSTNAME_MISMATCH.references,
        evidence: [{ evidenceType: 'tls_certificate', sourceTool: 'custom_js_scanner', evidenceData: evidence }],
      });
    } else if (!/EXPIRED/i.test(errText)) {
      findings.push({
        ruleId: TLS_RULES.INVALID_CERT.ruleId,
        title: TLS_RULES.INVALID_CERT.name,
        category: TLS_RULES.INVALID_CERT.category,
        severity: 'HIGH',
        confidence: 'CONFIRMED',
        asset: url,
        description: `TLS certificate chain failed trust verification: ${errText}.`,
        remediationHint: 'Install a valid CA-signed certificate with complete intermediate chain.',
        detectionMethod: 'deterministic_tls_inspection',
        references: TLS_RULES.INVALID_CERT.references,
        evidence: [{ evidenceType: 'tls_certificate', sourceTool: 'custom_js_scanner', evidenceData: evidence }],
      });
    }
  }

  if (tlsInfo.protocol && /^TLSv1(\.0|\.1)?$/i.test(tlsInfo.protocol)) {
    findings.push({
      ruleId: TLS_RULES.DEPRECATED_PROTOCOL.ruleId,
      title: TLS_RULES.DEPRECATED_PROTOCOL.name,
      category: TLS_RULES.DEPRECATED_PROTOCOL.category,
      severity: 'HIGH',
      confidence: 'CONFIRMED',
      asset: url,
      description: `Server negotiated deprecated protocol ${tlsInfo.protocol}.`,
      remediationHint: 'Disable TLS 1.0 and TLS 1.1; enforce TLS 1.2 and TLS 1.3 only.',
      detectionMethod: 'deterministic_tls_inspection',
      references: TLS_RULES.DEPRECATED_PROTOCOL.references,
      evidence: [{ evidenceType: 'tls_protocol', sourceTool: 'custom_js_scanner', evidenceData: evidence }],
    });
  }

  return findings;
}

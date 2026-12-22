import PDFDocument from 'pdfkit';
import { Errors } from '../lib/errors.js';

export const PRODUCT_LIMITATIONS = [
  'A URL-based scan cannot inspect private backend source code.',
  'Passive scanning cannot identify every vulnerability class.',
  'Security header observations do not automatically establish exploitability.',
  'AI explanations are advisory and generated separately from confirmed scanner evidence.',
  'A clean scan does not prove that an application is completely secure.',
  'Some vulnerabilities require manual verification or professional penetration testing.',
];

function computeSeverityCounts(findings = []) {
  const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFORMATIONAL: 0 };
  for (const f of findings) {
    if (counts[f.severity] !== undefined) counts[f.severity] += 1;
  }
  return counts;
}

export function createReportService({ store }) {
  async function buildReportData(userId, scanId) {
    const scan = await store.scans.findByIdForUser(scanId, userId);
    if (!scan) throw Errors.notFound('Scan not found.', 'SCAN_NOT_FOUND');

    const findings = scan.findings || [];
    const severityCounts = computeSeverityCounts(findings);

    return {
      generatedAt: new Date().toISOString(),
      scan: {
        id: scan.id,
        targetUrl: scan.targetUrl,
        status: scan.status,
        scanProfile: scan.scanProfile,
        aiEnabled: scan.aiEnabled,
        startedAt: scan.startedAt,
        completedAt: scan.completedAt,
        failureStage: scan.failureStage,
        failureReason: scan.failureReason,
        metadata: scan.metadata || null,
      },
      project: scan.project,
      summary: {
        totalFindings: findings.length,
        severityCounts,
        openCount: findings.filter((f) => f.status === 'OPEN').length,
        disputedCount: findings.filter((f) => f.status === 'DISPUTED').length,
        falsePositiveCount: findings.filter((f) => f.status === 'FALSE_POSITIVE').length,
        resolvedCount: findings.filter((f) => f.status === 'RESOLVED').length,
      },
      // PRD FR-054: Strictly separate confirmed technical evidence from advisory AI interpretations
      findings: findings.map((f) => ({
        id: f.id,
        ruleId: f.ruleId,
        title: f.title,
        category: f.category,
        severity: f.severity,
        confidence: f.confidence,
        status: f.status,
        asset: f.asset,
        detectionMethod: f.detectionMethod,
        detectedAt: f.detectedAt,
        description: f.description,
        deterministicRemediation: f.remediationHint,
        confirmedTechnicalEvidence: (f.evidence || []).map((e) => ({
          evidenceType: e.evidenceType,
          sourceTool: e.sourceTool,
          evidenceData: e.evidenceData,
          collectedAt: e.collectedAt,
        })),
        advisoryAiInterpretation: f.aiAnalysis
          ? {
              status: f.aiAnalysis.status,
              provider: f.aiAnalysis.provider,
              model: f.aiAnalysis.model,
              summary: f.aiAnalysis.summary,
              explanation: f.aiAnalysis.explanation,
              impact: f.aiAnalysis.impact,
              remediation: f.aiAnalysis.remediation,
              fixPrompt: f.aiAnalysis.fixPrompt,
              advisoryNotice: 'AI-generated interpretation. Verify against confirmed technical evidence above.',
            }
          : null,
      })),
      limitations: PRODUCT_LIMITATIONS,
    };
  }

  async function generatePdfBuffer(userId, scanId) {
    const report = await buildReportData(userId, scanId);
    const filename = `sentinelvibe-report-${String(scanId).replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`;

    const buffer = await new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48, size: 'A4' });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header
      doc.fontSize(20).fillColor('#09090B').text('SentinelVibe Security Assessment Report');
      doc.moveDown(0.3);
      doc.fontSize(10).fillColor('#52525B').text(`Generated: ${report.generatedAt}`);
      doc.text(`Project: ${report.project?.name || 'N/A'} (${report.project?.primaryDomain || 'N/A'})`);
      doc.text(`Target URL: ${report.scan.targetUrl}`);
      doc.text(`Scan Profile: ${report.scan.scanProfile} | Status: ${report.scan.status}`);
      doc.moveDown(1);

      // Summary
      doc.fontSize(14).fillColor('#09090B').text('Severity Summary');
      doc.moveDown(0.3);
      const sc = report.summary.severityCounts;
      doc
        .fontSize(10)
        .fillColor('#27272A')
        .text(
          `Total Findings: ${report.summary.totalFindings}  |  Critical: ${sc.CRITICAL}  |  High: ${sc.HIGH}  |  Medium: ${sc.MEDIUM}  |  Low: ${sc.LOW}  |  Info: ${sc.INFORMATIONAL}`
        );
      doc.moveDown(1);

      // Findings
      doc.fontSize(14).fillColor('#09090B').text('Findings');
      doc.moveDown(0.4);

      if (report.findings.length === 0) {
        doc
          .fontSize(10)
          .fillColor('#52525B')
          .text('No findings were detected in this passive assessment. This does not prove the application is completely secure.');
      } else {
        for (const f of report.findings) {
          doc.fontSize(11).fillColor('#09090B').text(`[${f.severity}] ${f.title} (${f.ruleId})`);
          doc.fontSize(9).fillColor('#52525B').text(`Asset: ${f.asset} | Confidence: ${f.confidence} | Status: ${f.status}`);
          doc.moveDown(0.2);
          doc.fontSize(9.5).fillColor('#18181B').text(`Description: ${f.description}`);
          doc.fontSize(9.5).fillColor('#18181B').text(`Confirmed Technical Evidence (${f.detectionMethod}):`);
          const evText = JSON.stringify(f.confirmedTechnicalEvidence.map((e) => e.evidenceData)).slice(0, 700);
          doc.fontSize(8).fillColor('#3F3F46').text(evText);
          doc.fontSize(9.5).fillColor('#18181B').text(`Deterministic Remediation: ${f.deterministicRemediation}`);

          if (f.advisoryAiInterpretation?.status === 'COMPLETED') {
            doc.moveDown(0.2);
            doc
              .fontSize(9)
              .fillColor('#2563EB')
              .text(`Advisory AI Interpretation (${f.advisoryAiInterpretation.model} — verify independently):`);
            doc.fontSize(9).fillColor('#27272A').text(f.advisoryAiInterpretation.summary || '');
            if (f.advisoryAiInterpretation.impact) {
              doc.fontSize(9).fillColor('#27272A').text(`Potential Impact: ${f.advisoryAiInterpretation.impact}`);
            }
          }
          doc.moveDown(0.8);
          if (doc.y > 700) doc.addPage();
        }
      }

      // Limitations footer
      doc.moveDown(0.5);
      doc.fontSize(12).fillColor('#09090B').text('Assessment Limitations');
      doc.moveDown(0.2);
      for (const line of report.limitations) {
        doc.fontSize(8.5).fillColor('#52525B').text(`• ${line}`);
      }

      doc.end();
    });

    return { buffer, filename };
  }

  return { buildReportData, generatePdfBuffer };
}

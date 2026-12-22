import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { ErrorBanner, LoadingBlock, Panel, SeverityBadge, StatusBadge } from '../components/ui.jsx';

export function ScanReportPage() {
  const { id } = useParams();
  const [report, setReport] = useState(null);
  const [otherScans, setOtherScans] = useState([]);
  const [compareId, setCompareId] = useState('');
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get(`/scans/${id}/report`), api.get('/scans')])
      .then(([repData, scansData]) => {
        setReport(repData.report);
        setOtherScans((scansData.scans || []).filter((s) => s.id !== id && s.status === 'COMPLETED'));
      })
      .catch((err) => setError(err.message || 'Failed to load report.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleCompare = async (otherScanId) => {
    setCompareId(otherScanId);
    if (!otherScanId) {
      setComparison(null);
      return;
    }
    try {
      const data = await api.get(`/scans/${otherScanId}/compare/${id}`);
      setComparison(data.comparison);
    } catch (err) {
      setError(err.message || 'Failed to compare scans.');
    }
  };

  if (loading) return <LoadingBlock label="Generating report view..." />;
  if (error && !report) return <ErrorBanner message={error} />;

  const sc = report?.summary?.severityCounts || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to={`/scans/${id}`} className="text-[#A1A1AA] hover:text-[#FAFAFA]">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Security Assessment Report</h1>
            <p className="text-xs font-mono-data text-[#A1A1AA] mt-0.5">
              {report.project?.name} · {report.scan.targetUrl}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={`/scans/${id}/findings`}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-[#202023] border border-[#27272A] rounded-md"
          >
            <Search className="w-3.5 h-3.5" /> Open Inspector
          </Link>
          <a
            href={`/api/v1/scans/${id}/report/pdf`}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF
          </a>
        </div>
      </div>

      <ErrorBanner message={error} />

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {[
          { label: 'TOTAL', value: report.summary.totalFindings, color: 'text-[#FAFAFA]' },
          { label: 'CRITICAL', value: sc.CRITICAL || 0, color: 'text-[#F87171]' },
          { label: 'HIGH', value: sc.HIGH || 0, color: 'text-[#FB923C]' },
          { label: 'MEDIUM', value: sc.MEDIUM || 0, color: 'text-[#FBBF24]' },
          { label: 'LOW', value: sc.LOW || 0, color: 'text-[#60A5FA]' },
          { label: 'INFO', value: sc.INFORMATIONAL || 0, color: 'text-[#A1A1AA]' },
        ].map((item) => (
          <Panel key={item.label} className="p-3.5">
            <div className="text-[11px] font-mono-data text-[#A1A1AA]">{item.label}</div>
            <div className={`text-2xl font-semibold font-mono-data mt-1 ${item.color}`}>{item.value}</div>
          </Panel>
        ))}
      </div>

      {/* Historical Scan Comparison */}
      {otherScans.length > 0 && (
        <Panel className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Compare Against Previous Scan</h2>
            <select
              value={compareId}
              onChange={(e) => handleCompare(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono-data bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA]"
            >
              <option value="">Select baseline scan...</option>
              {otherScans.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.project?.name} — {new Date(s.createdAt).toLocaleString()} ({s.findingCount})
                </option>
              ))}
            </select>
          </div>
          {comparison && (
            <div className="grid grid-cols-3 gap-3 text-xs font-mono-data">
              <div className="p-2.5 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded text-[#FCA5A5]">
                New: {comparison.summary.addedCount}
              </div>
              <div className="p-2.5 bg-[#16A34A]/10 border border-[#16A34A]/30 rounded text-[#86EFAC]">
                Resolved: {comparison.summary.resolvedCount}
              </div>
              <div className="p-2.5 bg-[#202023] border border-[#27272A] rounded text-[#E4E4E7]">
                Persisting: {comparison.summary.persistingCount}
              </div>
            </div>
          )}
        </Panel>
      )}

      {/* Findings breakdown */}
      <div className="space-y-3">
        {report.findings.length === 0 ? (
          <Panel className="p-8 text-center text-sm text-[#A1A1AA]">
            No technical findings recorded in this scan. Remember: a clean scan does not guarantee complete security.
          </Panel>
        ) : (
          report.findings.map((f) => (
            <Panel key={f.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <SeverityBadge severity={f.severity} />
                  <span className="text-xs font-mono-data text-[#A1A1AA]">{f.ruleId}</span>
                  <h3 className="text-sm font-semibold">{f.title}</h3>
                </div>
                <StatusBadge status={f.status} />
              </div>
              <p className="text-xs text-[#A1A1AA] font-mono-data">{f.asset}</p>
              <p className="text-sm text-[#E4E4E7]">{f.description}</p>
              <div className="p-3 bg-[#09090B] border border-[#27272A] rounded text-xs font-mono-data overflow-x-auto">
                <div className="text-[#16A34A] mb-1">Confirmed Technical Evidence ({f.detectionMethod})</div>
                <pre className="text-[#E4E4E7]">{JSON.stringify(f.confirmedTechnicalEvidence.map((e) => e.evidenceData), null, 2)}</pre>
              </div>
              {f.advisoryAiInterpretation?.status === 'COMPLETED' && (
                <div className="p-3 bg-[#D97706]/5 border border-[#D97706]/30 rounded text-xs space-y-1">
                  <div className="text-[#FBBF24] font-mono-data">
                    Advisory AI Interpretation ({f.advisoryAiInterpretation.model}) — verify against evidence above
                  </div>
                  <p className="text-[#E4E4E7]">{f.advisoryAiInterpretation.summary}</p>
                </div>
              )}
              <div className="text-xs text-[#A1A1AA]">
                <strong className="text-[#FAFAFA]">Deterministic Remediation:</strong> {f.deterministicRemediation}
              </div>
            </Panel>
          ))
        )}
      </div>

      {/* Product Limitations Disclosure (PRD 25) */}
      <Panel className="p-5">
        <h2 className="text-xs font-mono-data uppercase text-[#A1A1AA] mb-2">Assessment Limitations</h2>
        <ul className="list-disc pl-5 space-y-1 text-xs text-[#A1A1AA]">
          {(report.limitations || []).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

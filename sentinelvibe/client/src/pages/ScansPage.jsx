import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { ErrorBanner, LoadingBlock, Panel, StatusBadge } from '../components/ui.jsx';

export function ScansPage() {
  const [scans, setScans] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const qs = statusFilter ? `?status=${statusFilter}` : '';
    api
      .get(`/scans${qs}`)
      .then((d) => {
        if (active) setScans(d.scans || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load scans.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Scan History</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">All historical and active security assessments.</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs font-mono-data bg-[#18181B] border border-[#27272A] rounded-md text-[#FAFAFA]"
        >
          <option value="">All Statuses</option>
          <option value="QUEUED">QUEUED</option>
          <option value="RUNNING">RUNNING</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="FAILED">FAILED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingBlock label="Loading scan history..." />
      ) : scans.length === 0 ? (
        <Panel className="p-10 text-center text-sm text-[#A1A1AA]">
          No scans found. Visit <Link to="/projects" className="text-[#FAFAFA] underline">Projects</Link> to launch one.
        </Panel>
      ) : (
        <Panel className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#27272A] text-[11px] font-mono-data uppercase text-[#A1A1AA]">
              <tr>
                <th className="py-3 px-4">Project / Target</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Findings</th>
                <th className="py-3 px-4">Created</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#27272A]">
              {scans.map((s) => (
                <tr key={s.id} className="hover:bg-[#202023]/50">
                  <td className="py-3 px-4">
                    <div className="font-medium">{s.project?.name || 'Project'}</div>
                    <div className="text-xs font-mono-data text-[#A1A1AA]">{s.targetUrl}</div>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="py-3 px-4 font-mono-data text-xs">{s.findingCount}</td>
                  <td className="py-3 px-4 font-mono-data text-xs text-[#A1A1AA]">
                    {new Date(s.createdAt).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right space-x-3 text-xs">
                    <Link to={`/scans/${s.id}`} className="text-[#A1A1AA] hover:text-[#FAFAFA]">
                      Progress
                    </Link>
                    {s.status === 'COMPLETED' && (
                      <>
                        <Link to={`/scans/${s.id}/findings`} className="text-[#FAFAFA] underline">
                          Inspector
                        </Link>
                        <Link to={`/scans/${s.id}/report`} className="text-[#FAFAFA] underline">
                          Report
                        </Link>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}

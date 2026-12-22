import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBanner, LoadingBlock, Panel, SuccessBanner } from '../components/ui.jsx';

export function UsagePage() {
  const { user } = useAuth();
  const [usage, setUsage] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [adminQuota, setAdminQuota] = useState('');
  const [adminConcurrency, setAdminConcurrency] = useState('');

  const load = useCallback(async () => {
    try {
      const [u, h] = await Promise.all([api.get('/usage'), api.get('/usage/history')]);
      setUsage(u.usage);
      setHistory(h.history || []);
      setAdminQuota(String(u.usage.freeScanQuota));
      setAdminConcurrency(String(u.usage.maxScanConcurrency));
    } catch (err) {
      setError(err.message || 'Failed to load usage metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/usage'), api.get('/usage/history')])
      .then(([u, h]) => {
        if (!active) return;
        setUsage(u.usage);
        setHistory(h.history || []);
        setAdminQuota(String(u.usage.freeScanQuota));
        setAdminConcurrency(String(u.usage.maxScanConcurrency));
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load usage metrics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAdminSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.patch('/admin/quotas', {
        freeScanQuota: Number(adminQuota),
        maxScanConcurrency: Number(adminConcurrency),
      });
      setSuccess('Global quota configuration updated.');
      await load();
    } catch (err) {
      setError(err.message || 'Unable to update quota settings.');
    }
  };

  if (loading) return <LoadingBlock label="Loading usage metrics..." />;

  const pct = usage?.freeScanQuota
    ? Math.min(100, Math.round((usage.quotaConsumed / usage.freeScanQuota) * 100))
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Usage Management</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">Track scan quotas, active concurrency, and assessment attempts.</p>
      </div>

      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Quota Used', value: `${usage.quotaConsumed} / ${usage.freeScanQuota}` },
          { label: 'Active Scans', value: `${usage.activeScans} / ${usage.maxScanConcurrency}` },
          { label: 'Completed', value: usage.completed },
          { label: 'Failed', value: usage.failed },
        ].map((item) => (
          <Panel key={item.label} className="p-4">
            <div className="text-[11px] font-mono-data uppercase text-[#A1A1AA]">{item.label}</div>
            <div className="mt-2 text-2xl font-semibold font-mono-data">{item.value}</div>
          </Panel>
        ))}
      </div>

      <Panel className="p-5 space-y-2">
        <div className="flex justify-between text-xs font-mono-data text-[#A1A1AA]">
          <span>Free scan quota utilization</span>
          <span>{pct}%</span>
        </div>
        <div className="w-full h-2.5 bg-[#09090B] border border-[#27272A] rounded overflow-hidden">
          <div className="h-full bg-[#16A34A] transition-all" style={{ width: `${pct}%` }} />
        </div>
      </Panel>

      {user?.role === 'ADMIN' && (
        <Panel className="p-5 space-y-4">
          <h2 className="text-sm font-semibold">Admin Quota Configuration</h2>
          <form onSubmit={handleAdminSave} className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-xs font-mono-data text-[#A1A1AA] mb-1">Free Scan Quota</label>
              <input
                type="number"
                min={1}
                value={adminQuota}
                onChange={(e) => setAdminQuota(e.target.value)}
                className="w-36 px-3 py-1.5 text-sm bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA]"
              />
            </div>
            <div>
              <label className="block text-xs font-mono-data text-[#A1A1AA] mb-1">Max Concurrency</label>
              <input
                type="number"
                min={1}
                value={adminConcurrency}
                onChange={(e) => setAdminConcurrency(e.target.value)}
                className="w-36 px-3 py-1.5 text-sm bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA]"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-medium bg-[#FAFAFA] text-[#09090B] rounded-md cursor-pointer"
            >
              Save Limits
            </button>
          </form>
        </Panel>
      )}

      <Panel className="overflow-x-auto">
        <div className="p-4 border-b border-[#27272A] text-sm font-semibold">Usage Records</div>
        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#A1A1AA]">No usage records recorded yet.</div>
        ) : (
          <table className="w-full text-left text-xs font-mono-data">
            <thead className="border-b border-[#27272A] text-[#A1A1AA] uppercase">
              <tr>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Qty</th>
                <th className="py-2.5 px-4">Scan ID</th>
                <th className="py-2.5 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#27272A]">
              {history.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-4">{r.usageType}</td>
                  <td className="py-2.5 px-4">{r.quantity}</td>
                  <td className="py-2.5 px-4 text-[#A1A1AA]">{r.scanId || '—'}</td>
                  <td className="py-2.5 px-4 text-[#A1A1AA]">{new Date(r.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}

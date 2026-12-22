import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, FolderGit2, ShieldAlert, ShieldCheck, Activity } from 'lucide-react';
import { api } from '../lib/api.js';
import { ErrorBanner, LoadingBlock, Panel, StatusBadge } from '../components/ui.jsx';

const SEVERITY_COLORS = {
  CRITICAL: '#DC2626',
  HIGH: '#EA580C',
  MEDIUM: '#D97706',
  LOW: '#2563EB',
  INFORMATIONAL: '#71717A',
};

export function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/dashboard/overview')
      .then(setOverview)
      .catch((err) => setError(err.message || 'Failed to load dashboard overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingBlock label="Loading security overview..." />;
  if (error) return <ErrorBanner message={error} />;

  const metrics = overview?.metrics || {};
  const sev = overview?.severityBreakdown || {};
  const chartData = Object.entries(SEVERITY_COLORS).map(([key, color]) => ({
    name: key.slice(0, 4),
    fullName: key,
    count: sev[key] || 0,
    color,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Security Overview</h1>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Deterministic evidence and advisory insights across your authorized projects.
          </p>
        </div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md"
        >
          Manage Projects <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Projects', value: metrics.totalProjects || 0, sub: `${metrics.verifiedProjects || 0} verified`, icon: FolderGit2 },
          { label: 'Total Scans', value: metrics.totalScans || 0, sub: `${metrics.successfulScans || 0} completed`, icon: Activity },
          { label: 'Findings', value: metrics.totalFindings || 0, sub: `${sev.CRITICAL || 0} critical / ${sev.HIGH || 0} high`, icon: ShieldAlert },
          { label: 'Quota Remaining', value: overview?.usage?.quotaRemaining ?? 0, sub: `of ${overview?.usage?.freeScanQuota ?? 2} free scans`, icon: ShieldCheck },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Panel key={kpi.label} className="p-4">
              <div className="flex items-center justify-between text-[#A1A1AA]">
                <span className="text-[11px] font-mono-data uppercase tracking-wider">{kpi.label}</span>
                <Icon className="w-4 h-4" />
              </div>
              <div className="mt-2 text-3xl font-semibold font-mono-data">{kpi.value}</div>
              <div className="mt-1 text-xs text-[#A1A1AA]">{kpi.sub}</div>
            </Panel>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Severity Breakdown */}
        <Panel className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold mb-4">Severity Breakdown</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#71717A" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: '#202023' }}
                  contentStyle={{ backgroundColor: '#18181B', border: '1px solid #27272A', borderRadius: 6, fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.fullName} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        {/* Recent Scans */}
        <Panel className="p-5 lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Recent Scans</h2>
            <Link to="/scans" className="text-xs text-[#A1A1AA] hover:text-[#FAFAFA]">
              View all
            </Link>
          </div>
          {(overview?.recentScans || []).length === 0 ? (
            <div className="py-12 text-center text-sm text-[#A1A1AA]">
              No scans yet. Register and verify a project to start assessing.
            </div>
          ) : (
            <div className="divide-y divide-[#27272A]">
              {overview.recentScans.map((scan) => (
                <div key={scan.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/scans/${scan.id}`} className="text-sm font-medium hover:underline truncate block">
                      {scan.project?.name || scan.targetUrl}
                    </Link>
                    <div className="text-xs font-mono-data text-[#A1A1AA] truncate">
                      {scan.targetUrl} · {new Date(scan.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono-data text-[#A1A1AA]">{scan.findingCount} findings</span>
                    <StatusBadge status={scan.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

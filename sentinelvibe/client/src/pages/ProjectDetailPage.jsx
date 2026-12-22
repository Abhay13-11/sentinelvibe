import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Play, ShieldAlert, ShieldOff, Sparkles } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBanner, LoadingBlock, Panel, StatusBadge, SuccessBanner } from '../components/ui.jsx';

export function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [method, setMethod] = useState('DNS_TXT');
  const [challenge, setChallenge] = useState(null);
  const [targetUrl, setTargetUrl] = useState('');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadProject = useCallback(async () => {
    try {
      const data = await api.get(`/projects/${id}`);
      setProject(data.project);
      setTargetUrl((prev) => prev || `https://${data.project.primaryDomain}/`);
    } catch (err) {
      setError(err.message || 'Failed to load project.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    api
      .get(`/projects/${id}`)
      .then((data) => {
        if (!active) return;
        setProject(data.project);
        setTargetUrl((prev) => prev || `https://${data.project.primaryDomain}/`);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load project.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const startVerify = async () => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const data = await api.post(`/projects/${id}/verify`, { method });
      setChallenge(data);
      setSuccess('Verification challenge created. Publish the token and click Verify Now.');
    } catch (err) {
      setError(err.message || 'Failed to start verification.');
    } finally {
      setBusy(false);
    }
  };

  const completeVerify = async () => {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.post(`/projects/${id}/verify/complete`, {});
      setSuccess('Domain ownership verified. You can now initiate passive scans.');
      setChallenge(null);
      await loadProject();
    } catch (err) {
      setError(err.message || 'Verification check failed.');
    } finally {
      setBusy(false);
    }
  };

  const revokeVerify = async () => {
    if (!window.confirm('Revoke domain ownership verification? New scans will be blocked until re-verified.')) return;
    setError('');
    setBusy(true);
    try {
      await api.post(`/projects/${id}/verify/revoke`, {});
      setSuccess('Domain verification revoked.');
      await loadProject();
    } catch (err) {
      setError(err.message || 'Failed to revoke verification.');
    } finally {
      setBusy(false);
    }
  };

  const startScan = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await api.post(`/projects/${id}/scans`, {
        targetUrl,
        scanProfile: 'passive_safe',
        aiEnabled,
      });
      navigate(`/scans/${data.scanId}`);
    } catch (err) {
      setError(err.message || 'Failed to start scan.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading project..." />;
  if (!project) return <ErrorBanner message={error || 'Project not found.'} />;

  const verified = project.verification?.isVerified;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/projects" className="text-[#A1A1AA] hover:text-[#FAFAFA]">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
            <StatusBadge status={project.verification?.status || 'UNVERIFIED'} />
          </div>
          <p className="text-xs font-mono-data text-[#A1A1AA] mt-0.5">Exact Scope: {project.primaryDomain}</p>
        </div>
      </div>

      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      {/* Domain Ownership Verification */}
      <Panel className="p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-sm font-semibold">Domain Ownership Verification</h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Mandatory before scanning. Authorization applies strictly to the exact hostname above (no wildcards).
            </p>
          </div>
          {verified && (
            <button
              type="button"
              disabled={busy}
              onClick={revokeVerify}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#DC2626]/10 border border-[#DC2626]/40 text-[#FCA5A5] rounded-md cursor-pointer"
            >
              <ShieldOff className="w-3.5 h-3.5" />
              Revoke Authorization
            </button>
          )}
        </div>

        {verified ? (
          <div className="flex items-center gap-2 text-sm text-[#86EFAC] bg-[#16A34A]/10 border border-[#16A34A]/30 rounded-md p-3">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Verified via <span className="font-mono-data">{project.verification.method}</span> on{' '}
            {new Date(project.verification.verifiedAt).toLocaleString()}.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3 items-center">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="px-3 py-2 text-sm bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA]"
              >
                <option value="DNS_TXT">DNS TXT Record</option>
                <option value="HTTP_WELL_KNOWN">HTTP Well-Known File</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={startVerify}
                className="px-4 py-2 text-sm font-medium bg-[#FAFAFA] text-[#09090B] rounded-md cursor-pointer disabled:opacity-50"
              >
                Generate Challenge Token
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={completeVerify}
                className="px-4 py-2 text-sm font-medium bg-[#202023] border border-[#27272A] text-[#FAFAFA] hover:bg-[#27272A] rounded-md cursor-pointer disabled:opacity-50"
              >
                Verify Now
              </button>
            </div>

            {challenge && (
              <div className="p-4 bg-[#09090B] border border-[#27272A] rounded-md space-y-2 text-xs font-mono-data">
                <div className="text-[#A1A1AA]">{challenge.instructions.summary}</div>
                {challenge.method === 'DNS_TXT' ? (
                  <>
                    <div><span className="text-[#A1A1AA]">Host:</span> {challenge.instructions.host}</div>
                    <div><span className="text-[#A1A1AA]">Type:</span> TXT</div>
                    <div className="break-all"><span className="text-[#A1A1AA]">Value:</span> {challenge.instructions.value}</div>
                  </>
                ) : (
                  <>
                    <div className="break-all"><span className="text-[#A1A1AA]">URL:</span> {challenge.instructions.url}</div>
                    <div className="break-all"><span className="text-[#A1A1AA]">Body:</span> {challenge.instructions.content}</div>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </Panel>

      {/* Scan Configuration */}
      <Panel className="p-5 space-y-4">
        <h2 className="text-sm font-semibold">Launch Security Assessment</h2>
        <form onSubmit={startScan} className="space-y-4">
          <div>
            <label htmlFor="targetUrl" className="block text-xs font-mono-data uppercase text-[#A1A1AA] mb-1.5">
              Target URL (must match {project.primaryDomain})
            </label>
            <input
              id="targetUrl"
              type="url"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-data bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA]"
            />
          </div>

          <div className="flex items-start gap-3 p-3 bg-[#09090B] border border-[#27272A] rounded-md">
            <input
              id="aiEnabled"
              type="checkbox"
              checked={aiEnabled}
              disabled={!user?.aiConsentGranted}
              onChange={(e) => setAiEnabled(e.target.checked)}
              className="mt-1"
            />
            <label htmlFor="aiEnabled" className="text-xs text-[#A1A1AA] leading-relaxed">
              <span className="text-[#FAFAFA] font-medium inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#D97706]" /> Enable advisory Gemini explanations
              </span>
              <br />
              {user?.aiConsentGranted ? (
                'Redacted normalized findings will be sent to Google Gemini (free tier content may be used by Google to improve its products).'
              ) : (
                <>
                  AI consent is currently turned off.{' '}
                  <Link to="/settings" className="text-[#FAFAFA] underline">Review disclosure &amp; enable in Settings</Link>.
                </>
              )}
            </label>
          </div>

          <button
            type="submit"
            disabled={!verified || busy}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium bg-[#16A34A] text-[#09090B] hover:bg-[#22C55E] disabled:bg-[#27272A] disabled:text-[#A1A1AA] rounded-md cursor-pointer disabled:cursor-not-allowed"
          >
            {verified ? <Play className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
            {verified ? 'Start Passive Scan' : 'Verify Domain to Scan'}
          </button>
        </form>
      </Panel>

      {/* Project Scan History */}
      <Panel className="p-5">
        <h2 className="text-sm font-semibold mb-4">Project Scan History</h2>
        {(project.recentScans || []).length === 0 ? (
          <div className="text-sm text-[#A1A1AA] py-6 text-center">No scans run for this project yet.</div>
        ) : (
          <div className="divide-y divide-[#27272A]">
            {project.recentScans.map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <Link to={`/scans/${s.id}`} className="text-sm font-mono-data hover:underline truncate block">
                    {s.targetUrl}
                  </Link>
                  <div className="text-xs text-[#A1A1AA]">{new Date(s.createdAt).toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={s.status} />
                  {s.status === 'COMPLETED' && (
                    <Link to={`/scans/${s.id}/report`} className="text-xs text-[#FAFAFA] underline">
                      Report
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

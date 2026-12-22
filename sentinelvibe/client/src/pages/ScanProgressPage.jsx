import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FileText, RotateCcw, Search, Square } from 'lucide-react';
import { api } from '../lib/api.js';
import { ErrorBanner, LoadingBlock, Panel, StatusBadge } from '../components/ui.jsx';

export function ScanProgressPage() {
  const { id } = useParams();
  const [scan, setScan] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadScan = useCallback(async () => {
    try {
      const data = await api.get(`/scans/${id}`);
      setScan(data.scan);
      setEvents(data.scan.events || []);
    } catch (err) {
      setError(err.message || 'Failed to load scan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    api
      .get(`/scans/${id}`)
      .then((data) => {
        if (!active) return;
        setScan(data.scan);
        setEvents(data.scan.events || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load scan.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  // Live SSE progress subscription while scan is active
  const scanStatus = scan?.status;
  useEffect(() => {
    if (!scanStatus || ['COMPLETED', 'FAILED', 'CANCELLED'].includes(scanStatus)) return undefined;
    const source = new EventSource(`/api/v1/scans/${id}/events?stream=true`, { withCredentials: true });
    source.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data);
        setEvents((prev) => {
          if (ev.id && prev.some((p) => p.id === ev.id)) return prev;
          return [...prev, ev];
        });
        if (['SCAN_COMPLETED', 'SCAN_FAILED', 'SCAN_CANCELLED'].includes(ev.stage)) {
          loadScan();
        }
      } catch {
        // Ignore malformed SSE chunk
      }
    };
    const poll = setInterval(loadScan, 4000);
    return () => {
      source.close();
      clearInterval(poll);
    };
  }, [id, scanStatus, loadScan]);

  const handleCancel = async () => {
    setError('');
    try {
      await api.post(`/scans/${id}/cancel`);
      await loadScan();
    } catch (err) {
      setError(err.message || 'Unable to cancel scan.');
    }
  };

  const handleRetry = async () => {
    setError('');
    try {
      await api.post(`/scans/${id}/retry`);
      await loadScan();
    } catch (err) {
      setError(err.message || 'Unable to retry scan.');
    }
  };

  if (loading) return <LoadingBlock label="Loading scan status..." />;
  if (!scan) return <ErrorBanner message={error || 'Scan not found.'} />;

  const isTerminal = ['COMPLETED', 'FAILED', 'CANCELLED'].includes(scan.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Scan Progress</h1>
            <StatusBadge status={scan.status} />
          </div>
          <p className="text-xs font-mono-data text-[#A1A1AA] mt-1">{scan.targetUrl}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!isTerminal && (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#202023] border border-[#27272A] hover:bg-[#27272A] rounded-md cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" /> Cancel
            </button>
          )}
          {['FAILED', 'CANCELLED'].includes(scan.status) && (
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#202023] border border-[#27272A] hover:bg-[#27272A] rounded-md cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Retry
            </button>
          )}
          {scan.status === 'COMPLETED' && (
            <>
              <Link
                to={`/scans/${id}/findings`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#FAFAFA] text-[#09090B] rounded-md"
              >
                <Search className="w-3.5 h-3.5" /> Inspect Findings
              </Link>
              <Link
                to={`/scans/${id}/report`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#202023] border border-[#27272A] rounded-md"
              >
                <FileText className="w-3.5 h-3.5" /> View Report
              </Link>
            </>
          )}
        </div>
      </div>

      <ErrorBanner message={error || (scan.failureReason ? `${scan.failureStage || 'ERROR'}: ${scan.failureReason}` : '')} />

      <Panel className="p-5">
        <h2 className="text-sm font-semibold mb-4">Real Worker Event Timeline</h2>
        {events.length === 0 ? (
          <div className="text-sm text-[#A1A1AA]">Waiting for worker events...</div>
        ) : (
          <ol className="space-y-3 border-l border-[#27272A] ml-2 pl-5">
            {events.map((ev, idx) => (
              <li key={ev.id || idx} className="relative">
                <span className="absolute -left-[25px] top-1.5 w-2 h-2 rounded-full bg-[#16A34A]" />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono-data uppercase text-[#FAFAFA]">{ev.stage}</span>
                  <span className="text-[11px] font-mono-data text-[#A1A1AA]">
                    {ev.createdAt ? new Date(ev.createdAt).toLocaleTimeString() : ''}
                  </span>
                </div>
                <p className="text-sm text-[#A1A1AA] mt-0.5">{ev.message}</p>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}

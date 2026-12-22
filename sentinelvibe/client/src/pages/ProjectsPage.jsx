import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { ErrorBanner, LoadingBlock, Panel, StatusBadge, SuccessBanner } from '../components/ui.jsx';

export function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [name, setName] = useState('');
  const [primaryDomain, setPrimaryDomain] = useState('');
  const [creating, setCreating] = useState(false);

  const loadProjects = useCallback(async () => {
    setError('');
    try {
      const data = await api.get('/projects');
      setProjects(data.projects || []);
    } catch (err) {
      setError(err.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get('/projects')
      .then((data) => {
        if (active) setProjects(data.projects || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load projects.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setCreating(true);
    try {
      await api.post('/projects', { name, primaryDomain });
      setName('');
      setPrimaryDomain('');
      setSuccess('Project registered. Complete domain verification before scanning.');
      await loadProjects();
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Failed to create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id, projectName) => {
    if (!window.confirm(`Delete project "${projectName}" and all associated scans and findings?`)) return;
    setError('');
    try {
      await api.delete(`/projects/${id}`);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setSuccess(`Project "${projectName}" deleted.`);
    } catch (err) {
      setError(err.message || 'Failed to delete project.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">
          Register exact hostnames you own or have written authorization to assess.
        </p>
      </div>

      <Panel className="p-5">
        <h2 className="text-sm font-semibold mb-4">Register new project</h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label htmlFor="projectName" className="block text-xs font-mono-data uppercase text-[#A1A1AA] mb-1.5">
              Project name
            </label>
            <input
              id="projectName"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My SaaS App"
              className="w-full px-3 py-2 text-sm bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA]"
            />
          </div>
          <div>
            <label htmlFor="primaryDomain" className="block text-xs font-mono-data uppercase text-[#A1A1AA] mb-1.5">
              Exact domain
            </label>
            <input
              id="primaryDomain"
              required
              value={primaryDomain}
              onChange={(e) => setPrimaryDomain(e.target.value)}
              placeholder="app.example.com"
              className="w-full px-3 py-2 text-sm font-mono-data bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA]"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="h-[38px] inline-flex items-center justify-center gap-2 px-4 text-sm font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {creating ? 'Registering...' : 'Add Project'}
          </button>
        </form>
      </Panel>

      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      {loading ? (
        <LoadingBlock label="Loading projects..." />
      ) : projects.length === 0 ? (
        <Panel className="p-10 text-center text-sm text-[#A1A1AA]">
          No projects registered yet. Add your first domain above to begin verification.
        </Panel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => (
            <Panel key={p.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold">{p.name}</h3>
                    <div className="text-xs font-mono-data text-[#A1A1AA] mt-0.5">{p.primaryDomain}</div>
                  </div>
                  <StatusBadge status={p.verification?.status || 'UNVERIFIED'} />
                </div>
                <div className="mt-4 text-xs text-[#A1A1AA] font-mono-data">
                  Last scan: {p.lastScanDate ? new Date(p.lastScanDate).toLocaleString() : 'Never'}
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#27272A]">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/projects/${p.id}`}
                    className="px-3 py-1.5 text-xs font-medium bg-[#202023] border border-[#27272A] hover:bg-[#27272A] rounded-md"
                  >
                    {p.verification?.isVerified ? 'Manage & Scan' : 'Verify Domain'}
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(p.id, p.name)}
                  className="p-1.5 text-[#A1A1AA] hover:text-[#F87171] cursor-pointer"
                  aria-label={`Delete ${p.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

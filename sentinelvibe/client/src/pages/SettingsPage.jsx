import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { ErrorBanner, Panel, SuccessBanner } from '../components/ui.jsx';

export function SettingsPage() {
  const { user, updateProfile, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [aiConsentGranted, setAiConsentGranted] = useState(Boolean(user?.aiConsentGranted));
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await updateProfile({ displayName, aiConsentGranted });
      setSuccess('Settings saved.');
    } catch (err) {
      setError(err.message || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Permanently delete your account, projects, scans, and findings? This cannot be undone.')) return;
    setError('');
    try {
      await api.delete('/auth/me');
      await refreshUser();
      navigate('/');
    } catch (err) {
      setError(err.message || 'Failed to delete account.');
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Account Settings</h1>
        <p className="text-sm text-[#A1A1AA] mt-1">Manage your profile, AI data consent, and account lifecycle.</p>
      </div>

      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      <form onSubmit={handleSave} className="space-y-6">
        <Panel className="p-5 space-y-4">
          <h2 className="text-sm font-semibold">Profile</h2>
          <div>
            <label htmlFor="settingsEmail" className="block text-xs font-mono-data uppercase text-[#A1A1AA] mb-1.5">
              Email
            </label>
            <input
              id="settingsEmail"
              disabled
              value={user?.email || ''}
              className="w-full px-3 py-2 text-sm bg-[#09090B]/60 border border-[#27272A] rounded-md text-[#A1A1AA]"
            />
          </div>
          <div>
            <label htmlFor="settingsName" className="block text-xs font-mono-data uppercase text-[#A1A1AA] mb-1.5">
              Display name
            </label>
            <input
              id="settingsName"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA]"
            />
          </div>
        </Panel>

        {/* PRD 16.8 Explicit Gemini Free-Tier Disclosure & Consent */}
        <Panel className="p-5 space-y-3 border-[#D97706]/40">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#FBBF24]">
            <Sparkles className="w-4 h-4" />
            AI Analysis Consent (Gemini Free Tier Disclosure)
          </div>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">
            When enabled, redacted normalized scanner findings (with secrets, cookie values, tokens, and email
            addresses stripped) may be sent to Google&apos;s Gemini API from the backend server or worker. On the
            Gemini API <strong className="text-[#FAFAFA]">free tier, Google may use submitted content to improve its
            products</strong>. You can leave this disabled — all deterministic scans and PDF reports work completely
            with AI turned off. Move to a paid tier before processing confidential customer data.
          </p>
          <label className="flex items-start gap-2.5 text-sm cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={aiConsentGranted}
              onChange={(e) => setAiConsentGranted(e.target.checked)}
              className="mt-1"
            />
            <span>I understand and consent to sending redacted findings to Gemini for advisory explanations.</span>
          </label>
        </Panel>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 text-sm font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 rounded-md cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      <Panel className="p-5 space-y-3 border-[#DC2626]/40">
        <h2 className="text-sm font-semibold text-[#F87171]">Danger Zone</h2>
        <p className="text-xs text-[#A1A1AA]">
          Delete your account and all associated projects, verifications, scans, findings, and usage logs.
        </p>
        <button
          type="button"
          onClick={handleDeleteAccount}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#DC2626]/15 border border-[#DC2626]/40 text-[#FCA5A5] hover:bg-[#DC2626]/25 rounded-md cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete Account
        </button>
      </Panel>
    </div>
  );
}

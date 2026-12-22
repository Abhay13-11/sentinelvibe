import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBanner } from '../components/ui.jsx';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({ displayName, email, password });
      navigate('/dashboard');
    } catch (err) {
      const detail = err.details?.[0]?.message;
      setError(detail || err.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] flex items-center justify-center px-4">
      <div className="w-full max-w-sm bg-[#18181B] border border-[#27272A] rounded-md p-6">
        <div className="flex items-center gap-2 mb-6">
          <ShieldCheck className="w-5 h-5 text-[#16A34A]" />
          <span className="font-semibold text-sm uppercase tracking-tight">SentinelVibe</span>
        </div>
        <h1 className="text-xl font-semibold">Create account</h1>
        <p className="text-sm text-[#A1A1AA] mt-1 mb-5">Start assessing your authorized web apps.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <ErrorBanner message={error} />
          <div>
            <label htmlFor="displayName" className="block text-xs font-mono-data uppercase text-[#A1A1AA] mb-1.5">
              Display name
            </label>
            <input
              id="displayName"
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA] focus:outline-none focus:border-[#A1A1AA]"
              placeholder="Alex Rivera"
            />
          </div>
          <div>
            <label htmlFor="email" className="block text-xs font-mono-data uppercase text-[#A1A1AA] mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA] focus:outline-none focus:border-[#A1A1AA]"
              placeholder="dev@example.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-xs font-mono-data uppercase text-[#A1A1AA] mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#09090B] border border-[#27272A] rounded-md text-[#FAFAFA] focus:outline-none focus:border-[#A1A1AA]"
            />
            <p className="text-[11px] text-[#A1A1AA] mt-1">Min 10 chars with upper, lower, and a number.</p>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 text-sm font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 rounded-md cursor-pointer"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-xs text-[#A1A1AA] text-center">
          Already registered?{' '}
          <Link to="/login" className="text-[#FAFAFA] underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  FolderGit2,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/scans', label: 'Scan History', icon: Activity },
  { to: '/usage', label: 'Usage', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col w-60 shrink-0 bg-[#18181B] border-r border-[#27272A]">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-[#27272A]">
          <ShieldCheck className="w-5 h-5 text-[#16A34A]" />
          <Link to="/dashboard" className="font-semibold tracking-tight text-sm uppercase">
            SentinelVibe
          </Link>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors ${
                    isActive
                      ? 'bg-[#202023] text-[#FAFAFA] border border-[#27272A]'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-[#202023]/60 border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="p-4 border-t border-[#27272A] space-y-3">
          <div className="text-xs">
            <div className="font-medium text-[#FAFAFA] truncate">{user?.displayName}</div>
            <div className="text-[#A1A1AA] truncate font-mono-data">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#202023] border border-[#27272A] rounded-md cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-[#18181B] border-r border-[#27272A] flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#27272A]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#16A34A]" />
                <span className="font-semibold text-sm uppercase">SentinelVibe</span>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)} className="text-[#A1A1AA]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 text-sm rounded-md ${
                        isActive ? 'bg-[#202023] text-[#FAFAFA]' : 'text-[#A1A1AA]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#27272A]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-[#A1A1AA] bg-[#202023] border border-[#27272A] rounded-md"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 px-4 md:px-6 bg-[#18181B]/80 backdrop-blur border-b border-[#27272A] flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden text-[#A1A1AA] hover:text-[#FAFAFA]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-mono-data uppercase tracking-widest text-[#A1A1AA]">
              Profile: passive_safe
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/projects"
              className="px-3 py-1.5 text-xs font-medium bg-[#FAFAFA] text-[#09090B] hover:bg-[#E4E4E7] rounded-md transition-colors"
            >
              New Scan
            </Link>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, ListFilter, LogOut, Menu, X, Radio } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const navItems = [
    { to: '/', label: 'DASHBOARD', icon: LayoutDashboard },
    { to: '/leads', label: 'LEADS', icon: ListFilter },
    ...(user?.role === 'admin' ? [{ to: '/users', label: 'USERS', icon: Users }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#020a02] text-[#00ff41] flex flex-col relative">
      <div className="scanline-overlay" aria-hidden="true" />

      {/* Top Terminal Header */}
      <header className="sticky top-0 z-30 bg-black/95 border-b border-[#0b9a2b] px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="text-sm sm:text-base font-bold tracking-tight truncate">
              <span className="text-[#0b9a2b]">root@</span>
              <span className="text-[#00ff41]">auhiro-crm</span>
              <span className="text-[#0b9a2b]">:~$</span>{' '}
              <span className="cursor-blink" />
            </Link>
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs px-2 py-0.5 border border-[#0b9a2b] text-[#0b9a2b]">
              <Radio className="w-3 h-3 text-[#00ff41] animate-pulse" />
              LIVE: 10s
            </span>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 px-3 py-1.5 text-xs border transition-colors ${
                      isActive
                        ? 'border-[#00ff41] bg-[#00ff41]/15 text-[#00ff41]'
                        : 'border-transparent text-[#0b9a2b] hover:border-[#0b9a2b] hover:text-[#00ff41]'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>[{item.label}]</span>
                </NavLink>
              );
            })}
          </nav>

          {/* User + Logout */}
          <div className="hidden md:flex items-center gap-3 text-xs">
            <span className="text-[#0b9a2b]">
              {user?.name} <span className="text-[#00ff41]">[{user?.role?.toUpperCase()}]</span>
            </span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 px-2.5 py-1.5 border border-[#ff003c]/70 text-[#ff003c] hover:bg-[#ff003c]/15 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>EXIT</span>
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-1.5 border border-[#0b9a2b] text-[#00ff41]"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileOpen && (
          <div className="md:hidden mt-3 pt-3 border-t border-[#0b9a2b]/50 flex flex-col gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-3 py-2 text-xs border ${
                      isActive
                        ? 'border-[#00ff41] bg-[#00ff41]/15 text-[#00ff41]'
                        : 'border-[#0b9a2b]/40 text-[#0b9a2b]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>[{item.label}]</span>
                </NavLink>
              );
            })}
            <div className="flex items-center justify-between pt-2 text-xs">
              <span className="text-[#0b9a2b]">
                {user?.name} [{user?.role?.toUpperCase()}]
              </span>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-2.5 py-1.5 border border-[#ff003c]/70 text-[#ff003c]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>EXIT</span>
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 relative z-10">{children}</main>
    </div>
  );
}

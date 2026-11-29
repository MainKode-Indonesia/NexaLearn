import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { cn } from '../utils/cn';
import { Button } from '../components/ui/Primitives';

export function PublicLayout() {
  const { firebaseUser, isStaff } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { label: 'Explore', to: '/explore' },
    { label: 'Learning paths', to: '/#learning-paths' },
    { label: 'About', to: '/#how-it-works' },
    ...(firebaseUser
      ? [{ label: isStaff ? 'Admin Studio' : 'Dashboard', to: isStaff ? '/admin' : '/dashboard' }]
      : [{ label: 'Login', to: '/login' }]),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#172033] dark:bg-[#0B1120] dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[#F8FAFC]/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#0B1120]/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line brand wordmark */}
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-[#172033] whitespace-nowrap shrink-0 dark:text-white"
          >
            NexaLearn
          </Link>

          {/* Zone 2: Clean single-line text links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#64748B] dark:text-slate-400">
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return item.to.startsWith('/#') ? (
                <a
                  key={item.label}
                  href={item.to}
                  className="hover:text-[#172033] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  className={cn(
                    'hover:text-[#172033] dark:hover:text-white transition-colors whitespace-nowrap shrink-0',
                    active && 'text-[#172033] dark:text-white font-semibold'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Primary CTA */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <Link to={firebaseUser ? '/dashboard' : '/register'}>
              <Button size="sm">{firebaseUser ? 'Continue Learning' : 'Get Started'}</Button>
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-[#172033] md:hidden dark:border-slate-800 dark:text-slate-100"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-3">
              {navLinks.map((item) =>
                item.to.startsWith('/#') ? (
                  <a
                    key={item.label}
                    href={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="py-2 text-sm font-medium text-[#172033] dark:text-slate-200"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.label}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="py-2 text-sm font-medium text-[#172033] dark:text-slate-200"
                  >
                    {item.label}
                  </Link>
                )
              )}
              <Link to={firebaseUser ? '/dashboard' : '/register'} onClick={() => setMobileOpen(false)}>
                <Button className="w-full">{firebaseUser ? 'Continue Learning' : 'Get Started'}</Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <Link to="/" className="font-display text-base font-bold text-[#172033] dark:text-white">
              NexaLearn
            </Link>
            <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400">
              Interactive reading-first courses, practical exercises, and verifiable credentials.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#64748B] dark:text-slate-400">
            <Link to="/explore" className="hover:text-[#172033] dark:hover:text-white">
              Course Catalog
            </Link>
            <Link to="/login" className="hover:text-[#172033] dark:hover:text-white">
              Student Login
            </Link>
            <Link to="/register" className="hover:text-[#172033] dark:hover:text-white">
              Create Account
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 hover:text-[#172033] dark:hover:text-white cursor-pointer"
            >
              {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

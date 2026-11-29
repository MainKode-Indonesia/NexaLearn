import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Compass,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { logoutUser, resendVerificationEmail } from '../services/auth/authService';
import { cn } from '../utils/cn';
import { Button } from '../components/ui/Primitives';

const navItems = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'My Learning', to: '/my-learning', icon: BookOpen },
  { label: 'Explore Catalog', to: '/explore', icon: Compass },
  { label: 'Achievements', to: '/achievements', icon: Award },
  { label: 'Leaderboard', to: '/leaderboard', icon: Trophy },
  { label: 'Certificates', to: '/certificates', icon: GraduationCap },
  { label: 'Profile', to: '/profile', icon: User },
];

export function StudentLayout() {
  const { firebaseUser, profile, isStaff, refreshProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);

  const handleLogout = async () => {
    await logoutUser();
    navigate('/login');
  };

  const handleResend = async () => {
    setSendingVerification(true);
    try {
      await resendVerificationEmail();
      toast({
        title: 'Verification email sent',
        description: 'Check your inbox and click the link, then refresh your status.',
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not send email',
        description: err instanceof Error ? err.message : 'Try again in a moment.',
        variant: 'error',
      });
    } finally {
      setSendingVerification(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link
          to="/"
          className="flex items-center px-3 py-2 font-display text-lg font-bold tracking-tight text-[#172033] dark:text-white"
        >
          NexaLearn
        </Link>

        <nav className="mt-6 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#635BFF]/10 text-[#635BFF]'
                      : 'text-[#64748B] hover:bg-slate-100 hover:text-[#172033] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {isStaff && (
            <NavLink
              to="/admin"
              onClick={() => setDrawerOpen(false)}
              className="mt-3 flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-medium text-[#172033] hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Shield className="h-4 w-4 shrink-0 text-[#635BFF]" />
              <span>Admin Studio</span>
            </NavLink>
          )}
        </nav>
      </div>

      <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#64748B] hover:bg-slate-100 hover:text-[#172033] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#64748B] hover:bg-red-50 hover:text-[#EF4444] dark:text-slate-400 dark:hover:bg-red-950/30 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#172033] dark:bg-[#0B1120] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-68 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 lg:hidden dark:border-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-[#64748B] dark:text-slate-400">
              Learner Workspace
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-[#64748B] dark:text-slate-400 tabular-nums">
              <span>Level {profile?.level ?? 1}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#635BFF]">{profile?.totalXP ?? 0} XP</span>
            </div>
            <Link
              to="/profile"
              className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#635BFF] text-[11px] font-bold text-white">
                {(profile?.displayName || 'L')[0].toUpperCase()}
              </span>
              <span className="max-w-[140px] truncate">{profile?.displayName || 'Learner'}</span>
            </Link>
          </div>
        </header>

        {firebaseUser && !firebaseUser.emailVerified && (
          <div className="border-b border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-slate-800 sm:px-6 lg:px-8 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Please verify your email address ({firebaseUser.email}) to ensure full account recovery and verification privileges.
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" loading={sendingVerification} onClick={handleResend}>
                  Resend Link
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void refreshProfile()}>
                  Refresh Status
                </Button>
              </div>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

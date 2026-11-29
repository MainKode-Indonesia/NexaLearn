import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  CheckSquare,
  FileQuestion,
  FolderTree,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { logoutUser } from '../services/auth/authService';
import { cn } from '../utils/cn';

const adminNav = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Courses', to: '/admin/courses', icon: BookOpen },
  { label: 'Categories', to: '/admin/categories', icon: FolderTree },
  { label: 'Lessons', to: '/admin/lessons', icon: FileQuestion },
  { label: 'Quizzes', to: '/admin/quizzes', icon: CheckSquare },
  { label: 'Question Bank', to: '/admin/questions', icon: FileQuestion },
  { label: 'Users', to: '/admin/users', icon: Users },
  { label: 'Enrollments', to: '/admin/enrollments', icon: GraduationCap },
  { label: 'Achievements', to: '/admin/achievements', icon: Award },
  { label: 'Certificates', to: '/admin/certificates', icon: GraduationCap },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Platform Settings', to: '/admin/settings', icon: Settings },
];

export function AdminLayout() {
  const { profile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await logoutUser();
    navigate('/login');
  };

  const sidebar = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="overflow-y-auto">
        <div className="flex items-center justify-between px-3 py-2">
          <Link to="/" className="font-display text-lg font-bold text-[#172033] dark:text-white">
            NexaLearn
          </Link>
        </div>
        <p className="px-3 text-xs font-medium text-[#635BFF]">Admin Studio</p>

        <nav className="mt-5 space-y-1">
          {adminNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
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
        </nav>
      </div>

      <div className="space-y-1.5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <Link
          to="/dashboard"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#64748B] hover:bg-slate-100 hover:text-[#172033] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Student View</span>
        </Link>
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
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-68 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400"
              aria-label="Close admin menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 lg:hidden dark:border-slate-800"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-[#64748B] dark:text-slate-400">
              Curriculum & Platform Administration
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium">
            <span className="capitalize text-[#635BFF]">{profile?.role}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[140px]">{profile?.displayName}</span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

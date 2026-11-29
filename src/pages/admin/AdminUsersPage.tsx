import { useEffect, useMemo, useState } from 'react';
import { Eye, Search, Shield, UserCheck, UserX, Users, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  listAllUsersAdmin,
  listUserLearningActivity,
  toggleUserSuspensionAdmin,
  updateUserRoleAdmin,
} from '../../services/achievements/gamificationService';
import { listUserEnrollments } from '../../services/enrollments/enrollmentService';
import { listUserQuizAttempts } from '../../services/quizzes/quizService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Enrollment, LearningActivity, QuizAttempt, UserProfile, UserRole } from '../../types/lms';
import { formatFirestoreDate } from '../../utils/cn';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  Select,
  Skeleton,
} from '../../components/ui/Primitives';

export function AdminUsersPage() {
  const { profile: currentAdmin } = useAuth();
  const { toast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  // Inspection drawer state
  const [inspectedUser, setInspectedUser] = useState<UserProfile | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [userEnrollments, setUserEnrollments] = useState<Enrollment[]>([]);
  const [userAttempts, setUserAttempts] = useState<QuizAttempt[]>([]);
  const [userActivity, setUserActivity] = useState<LearningActivity[]>([]);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listAllUsersAdmin();
      setUsers(list);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, roleFilter, search]);

  const handleRoleChange = async (target: UserProfile, nextRole: UserRole) => {
    if (!currentAdmin) return;
    if (target.uid === currentAdmin.uid && nextRole !== 'admin') {
      toast({
        title: 'Self-demotion blocked',
        description: 'Another administrator must change your role to prevent locking out Admin Studio.',
        variant: 'error',
      });
      return;
    }
    try {
      await updateUserRoleAdmin(target, nextRole, currentAdmin.uid);
      setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, role: nextRole } : u)));
      toast({
        title: 'Role updated',
        description: `${target.displayName} is now ${nextRole}.`,
        variant: 'success',
      });
    } catch (err) {
      toast({ title: 'Role update failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const handleToggleSuspension = async (target: UserProfile) => {
    if (target.uid === currentAdmin?.uid) {
      toast({
        title: 'Action prevented',
        description: 'You cannot suspend your own active admin session.',
        variant: 'error',
      });
      return;
    }
    try {
      const next = !target.isSuspended;
      await toggleUserSuspensionAdmin(target.uid, next);
      setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, isSuspended: next } : u)));
      toast({
        title: next ? 'Account suspended' : 'Account reactivated',
        description: target.email,
        variant: 'info',
      });
    } catch (err) {
      toast({ title: 'Update failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const handleInspect = async (user: UserProfile) => {
    setInspectedUser(user);
    setInspectLoading(true);
    try {
      const [enrolls, atts, acts] = await Promise.all([
        listUserEnrollments(user.uid),
        listUserQuizAttempts(user.uid),
        listUserLearningActivity(user.uid),
      ]);
      setUserEnrollments(enrolls);
      setUserAttempts(atts);
      setUserActivity(acts);
    } catch (err) {
      toast({ title: 'Inspection failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setInspectLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          User & Role Administration
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Inspect learner activity, promote instructors or admins, and manage account access.
        </p>
      </div>

      <Card className="p-4 text-xs text-[#64748B] dark:text-slate-400 flex items-start gap-2.5">
        <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#635BFF]" />
        <p>
          Public registration assigns the <code className="font-mono">student</code> role strictly. Primary bootstrap admin (<code className="font-mono">mainkode4@gmail.com</code>) auto-provisions on verified sign-in and can promote additional staff below.
        </p>
      </Card>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by display name, email, or UID..."
              className="pl-9"
            />
          </div>
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="sm:w-44"
          >
            <option value="all">All Roles</option>
            <option value="student">Student</option>
            <option value="instructor">Instructor</option>
            <option value="admin">Admin</option>
          </Select>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={() => void loadUsers()} />}

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No matching users"
          description="Try clearing your search or role filter."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Learner</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">XP / Level</th>
                  <th className="px-4 py-3 text-right">Streak</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((user) => (
                  <tr key={user.uid} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#172033] dark:text-slate-100">{user.displayName}</p>
                      <p className="text-xs text-[#64748B]">{user.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Select
                        value={user.role}
                        onChange={(e) => void handleRoleChange(user, e.target.value as UserRole)}
                        className="h-8 w-32 text-xs"
                      >
                        <option value="student">student</option>
                        <option value="instructor">instructor</option>
                        <option value="admin">admin</option>
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {user.totalXP.toLocaleString()} XP · Lv {user.level}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {user.currentStreak}d
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {user.isSuspended ? (
                        <span className="text-[#EF4444]">Suspended</span>
                      ) : (
                        <span className="text-[#22C55E]">Active</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#64748B]">
                      {formatFirestoreDate(user.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => void handleInspect(user)}
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#635BFF] dark:hover:bg-slate-800 cursor-pointer"
                          title="Inspect user progress"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleSuspension(user)}
                          className={`rounded-lg p-1.5 cursor-pointer ${
                            user.isSuspended
                              ? 'text-[#22C55E] hover:bg-green-50 dark:hover:bg-green-950/30'
                              : 'text-[#64748B] hover:bg-red-50 hover:text-[#EF4444] dark:hover:bg-red-950/30'
                          }`}
                          title={user.isSuspended ? 'Reactivate account' : 'Suspend account'}
                        >
                          {user.isSuspended ? (
                            <UserCheck className="h-4 w-4" />
                          ) : (
                            <UserX className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* User Inspection Modal */}
      {inspectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <Card className="max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold">{inspectedUser.displayName}</h2>
                <p className="text-xs text-[#64748B]">
                  {inspectedUser.email} · UID: <span className="font-mono">{inspectedUser.uid}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedUser(null)}
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {inspectLoading ? (
              <div className="mt-4 space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : (
              <div className="mt-5 space-y-5 text-sm">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Enrollments ({userEnrollments.length})
                  </h3>
                  {userEnrollments.length === 0 ? (
                    <p className="mt-1 text-xs text-[#64748B]">No course enrollments.</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {userEnrollments.map((en) => (
                        <div
                          key={en.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                        >
                          <span className="font-medium">{en.courseTitle || en.courseId}</span>
                          <span className="font-mono text-xs tabular-nums">
                            {en.progressPercentage}% ({en.status})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Quiz Attempts ({userAttempts.length})
                  </h3>
                  {userAttempts.length === 0 ? (
                    <p className="mt-1 text-xs text-[#64748B]">No quiz attempts recorded.</p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {userAttempts.map((att) => (
                        <div
                          key={att.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                        >
                          <span>{att.quizTitle || att.quizId}</span>
                          <span className="font-mono text-xs tabular-nums">
                            {att.status === 'pending_grading'
                              ? 'Pending grading'
                              : `${att.percentage}% (${att.passed ? 'Pass' : 'Fail'})`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Recent Activity ({userActivity.length})
                  </h3>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {userActivity.slice(0, 5).map((a) => `${a.activityType} (${a.dateKey})`).join(' · ') ||
                      'No recent activity logs.'}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={() => setInspectedUser(null)}>
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Database,
  FileText,
  GraduationCap,
  Plus,
  Settings,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { listAllCoursesAdmin } from '../../services/courses/courseService';
import { listAllEnrollmentsAdmin } from '../../services/enrollments/enrollmentService';
import { listAllQuizAttemptsAdmin } from '../../services/quizzes/quizService';
import { listAllCertificatesAdmin, listAllUsersAdmin } from '../../services/achievements/gamificationService';
import { seedInitialCatalog } from '../../services/seed/seedCatalog';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Certificate, Course, Enrollment, QuizAttempt, UserProfile } from '../../types/lms';
import { formatFirestoreDate, getTimestampMillis } from '../../utils/cn';
import { Button, Card, EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Primitives';

export function AdminOverviewPage() {
  const { profile } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, c, e, a, cert] = await Promise.all([
        listAllUsersAdmin(),
        listAllCoursesAdmin(),
        listAllEnrollmentsAdmin(),
        listAllQuizAttemptsAdmin(),
        listAllCertificatesAdmin(),
      ]);
      setUsers(u);
      setCourses(c);
      setEnrollments(e);
      setAttempts(a);
      setCertificates(cert);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSeedCatalog = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      const result = await seedInitialCatalog(profile.uid, profile.displayName);
      if (result.coursesCreated === 0) {
        toast({
          title: 'Catalog already initialized',
          description: 'Courses already exist in Firestore.',
          variant: 'info',
        });
      } else {
        toast({
          title: 'Starter catalog created',
          description: `Seeded ${result.coursesCreated} courses, ${result.lessonsCreated} lessons, and ${result.quizzesCreated} quizzes.`,
          variant: 'success',
        });
      }
      await loadData();
    } catch (err) {
      toast({
        title: 'Catalog seed failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setSeeding(false);
    }
  };

  const stats = useMemo(() => {
    const publishedCourses = courses.filter((c) => c.status === 'published').length;
    const draftCourses = courses.filter((c) => c.status !== 'published').length;
    const completedEnrollments = enrollments.filter((e) => e.status === 'completed').length;
    const activeLearners = users.filter((u) => !u.isSuspended && (u.totalXP > 0 || u.currentStreak > 0)).length;
    const pendingGrades = attempts.filter((a) => a.status === 'pending_grading').length;
    return {
      totalUsers: users.length,
      activeLearners,
      totalCourses: courses.length,
      publishedCourses,
      draftCourses,
      totalEnrollments: enrollments.length,
      completedEnrollments,
      totalAttempts: attempts.length,
      pendingGrades,
      totalCertificates: certificates.length,
    };
  }, [users, courses, enrollments, attempts, certificates]);

  const recentUsers = useMemo(
    () =>
      [...users]
        .sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt))
        .slice(0, 6),
    [users]
  );

  const courseBreakdown = useMemo(() => {
    return courses
      .map((course) => {
        const courseEnrolls = enrollments.filter((e) => e.courseId === course.id);
        const completed = courseEnrolls.filter((e) => e.status === 'completed').length;
        return {
          id: course.id,
          title: course.title,
          status: course.status,
          enrolled: courseEnrolls.length,
          completed,
        };
      })
      .sort((a, b) => b.enrolled - a.enrolled)
      .slice(0, 6);
  }, [courses, enrollments]);

  const maxCourseEnroll = Math.max(1, ...courseBreakdown.map((c) => c.enrolled));

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorBanner title="Failed to load admin overview" message={error} onRetry={() => void loadData()} />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Live Firestore telemetry for courses, learners, assessments, and completion credentials.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {courses.length === 0 && (
            <Button onClick={handleSeedCatalog} loading={seeding} variant="secondary">
              <Database className="h-4 w-4" />
              Initialize Starter Catalog in Firestore
            </Button>
          )}
          <Link to="/admin/courses/create">
            <Button>
              <Plus className="h-4 w-4" />
              Create Course
            </Button>
          </Link>
        </div>
      </div>

      {courses.length === 0 && (
        <Card className="border-[#635BFF]/30 bg-[#635BFF]/5 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#172033] dark:text-white">
                Firestore Catalog Is Empty
              </h2>
              <p className="mt-1 text-sm text-[#64748B] dark:text-slate-300">
                Populate categories, achievements, 4 reading-first courses, multi-block lessons, and interactive quizzes in one click, or create your own from scratch.
              </p>
            </div>
            <Button onClick={handleSeedCatalog} loading={seeding}>
              <Database className="h-4 w-4" />
              Seed Starter Catalog
            </Button>
          </div>
        </Card>
      )}

      {/* Primary KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B] dark:text-slate-400">
            <span>Total Users</span>
            <Users className="h-4 w-4 text-[#635BFF]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#172033] dark:text-white">
            {stats.totalUsers}
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
            <span className="tabular-nums font-medium text-[#22C55E]">{stats.activeLearners}</span> active learners with XP
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B] dark:text-slate-400">
            <span>Courses</span>
            <BookOpen className="h-4 w-4 text-[#635BFF]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#172033] dark:text-white">
            {stats.totalCourses}
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
            <span className="tabular-nums font-medium text-[#22C55E]">{stats.publishedCourses}</span> published ·{' '}
            <span className="tabular-nums">{stats.draftCourses}</span> draft
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B] dark:text-slate-400">
            <span>Enrollments</span>
            <GraduationCap className="h-4 w-4 text-[#635BFF]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#172033] dark:text-white">
            {stats.totalEnrollments}
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
            <span className="tabular-nums font-medium text-[#22C55E]">{stats.completedEnrollments}</span> completions ·{' '}
            <span className="tabular-nums">{stats.totalCertificates}</span> certificates
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B] dark:text-slate-400">
            <span>Quiz Attempts</span>
            <CheckCircle2 className="h-4 w-4 text-[#635BFF]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#172033] dark:text-white">
            {stats.totalAttempts}
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
            {stats.pendingGrades > 0 ? (
              <Link to="/admin/quizzes" className="font-medium text-[#F59E0B] hover:underline">
                <span className="tabular-nums">{stats.pendingGrades}</span> pending staff grading
              </Link>
            ) : (
              'All attempts graded'
            )}
          </p>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/admin/courses"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#635BFF]/50 dark:border-slate-800 dark:bg-slate-900"
        >
          <BookOpen className="h-5 w-5 text-[#635BFF]" />
          <div>
            <p className="text-sm font-semibold">Manage Courses</p>
            <p className="text-xs text-[#64748B]">Chapters, metadata, publishing</p>
          </div>
        </Link>
        <Link
          to="/admin/lessons"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#635BFF]/50 dark:border-slate-800 dark:bg-slate-900"
        >
          <FileText className="h-5 w-5 text-[#635BFF]" />
          <div>
            <p className="text-sm font-semibold">Lesson Block Studio</p>
            <p className="text-xs text-[#64748B]">17 interactive text & diagram blocks</p>
          </div>
        </Link>
        <Link
          to="/admin/quizzes"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#635BFF]/50 dark:border-slate-800 dark:bg-slate-900"
        >
          <Award className="h-5 w-5 text-[#635BFF]" />
          <div>
            <p className="text-sm font-semibold">Quizzes & Grading</p>
            <p className="text-xs text-[#64748B]">Assessments & pending queue</p>
          </div>
        </Link>
        <Link
          to="/admin/settings"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#635BFF]/50 dark:border-slate-800 dark:bg-slate-900"
        >
          <Settings className="h-5 w-5 text-[#635BFF]" />
          <div>
            <p className="text-sm font-semibold">Platform Settings</p>
            <p className="text-xs text-[#64748B]">XP rules, Auth & Cloud Functions</p>
          </div>
        </Link>
      </div>

      {/* Data Visualizations + Recent Registrations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#172033] dark:text-white">
                Course Enrollment & Completion Volume
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Top courses ordered by live enrollment records
              </p>
            </div>
            <Link to="/admin/analytics" className="text-xs font-medium text-[#635BFF] hover:underline">
              Full Analytics
            </Link>
          </div>

          {courseBreakdown.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No courses created yet"
                description="Create your first course or initialize the starter catalog to see enrollment metrics."
              />
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {courseBreakdown.map((item) => {
                const enrollPct = Math.round((item.enrolled / maxCourseEnroll) * 100);
                const completePct = item.enrolled > 0 ? Math.round((item.completed / item.enrolled) * 100) : 0;
                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-[#172033] dark:text-slate-200">
                        {item.title}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                        {item.enrolled} enrolled · {item.completed} completed ({completePct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-[#635BFF]"
                        style={{ width: `${Math.max(item.enrolled > 0 ? 6 : 0, enrollPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#172033] dark:text-white">
                Recent Registrations
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Newest accounts in Firestore
              </p>
            </div>
            <Link to="/admin/users" className="text-xs font-medium text-[#635BFF] hover:underline">
              All Users
            </Link>
          </div>

          {recentUsers.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No users yet"
                description="Registered users appear here automatically."
              />
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {recentUsers.map((user) => (
                <div key={user.uid} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#172033] dark:text-slate-100">
                      {user.displayName}
                    </p>
                    <p className="truncate text-xs text-[#64748B] dark:text-slate-400">{user.email}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-medium capitalize text-[#635BFF]">{user.role}</p>
                    <p className="font-mono text-xs tabular-nums text-[#64748B] dark:text-slate-400">
                      {formatFirestoreDate(user.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

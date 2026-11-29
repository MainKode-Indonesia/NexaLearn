import { useEffect, useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { listAllCoursesAdmin } from '../../services/courses/courseService';
import { listAllEnrollmentsAdmin } from '../../services/enrollments/enrollmentService';
import { listAllQuizAttemptsAdmin, listQuizzes } from '../../services/quizzes/quizService';
import { listAllUsersAdmin } from '../../services/achievements/gamificationService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Course, Enrollment, Quiz, QuizAttempt, UserProfile } from '../../types/lms';
import { getTimestampMillis } from '../../utils/cn';
import { Card, EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Primitives';

export function AdminAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, e, a, q, u] = await Promise.all([
        listAllCoursesAdmin(),
        listAllEnrollmentsAdmin(),
        listAllQuizAttemptsAdmin(),
        listQuizzes(true),
        listAllUsersAdmin(),
      ]);
      setCourses(c);
      setEnrollments(e);
      setAttempts(a);
      setQuizzes(q);
      setUsers(u);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const analytics = useMemo(() => {
    const gradedAttempts = attempts.filter((a) => a.status === 'graded');
    const avgQuizScore =
      gradedAttempts.length > 0
        ? Math.round(
            gradedAttempts.reduce((sum, a) => sum + Number(a.percentage || 0), 0) /
              gradedAttempts.length
          )
        : 0;
    const quizPassRate =
      gradedAttempts.length > 0
        ? Math.round(
            (gradedAttempts.filter((a) => a.passed).length / gradedAttempts.length) * 100
          )
        : 0;
    const completionRate =
      enrollments.length > 0
        ? Math.round(
            (enrollments.filter((e) => e.status === 'completed').length / enrollments.length) * 100
          )
        : 0;
    const avgProgress =
      enrollments.length > 0
        ? Math.round(
            enrollments.reduce((sum, e) => sum + Number(e.progressPercentage || 0), 0) /
              enrollments.length
          )
        : 0;

    // 14-day signup + enrollment timeline from actual Firestore timestamps
    const days: Array<{ label: string; key: string; signups: number; enrollments: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      days.push({
        key,
        label: `${d.getMonth() + 1}/${d.getDate()}`,
        signups: 0,
        enrollments: 0,
      });
    }

    users.forEach((u) => {
      const ms = getTimestampMillis(u.createdAt);
      if (!ms) return;
      const d = new Date(ms);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const bucket = days.find((b) => b.key === key);
      if (bucket) bucket.signups += 1;
    });

    enrollments.forEach((e) => {
      const ms = getTimestampMillis(e.enrolledAt);
      if (!ms) return;
      const d = new Date(ms);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const bucket = days.find((b) => b.key === key);
      if (bucket) bucket.enrollments += 1;
    });

    const coursePerformance = courses.map((course) => {
      const cEnrolls = enrollments.filter((e) => e.courseId === course.id);
      const completed = cEnrolls.filter((e) => e.status === 'completed').length;
      const cAttempts = gradedAttempts.filter((a) => a.courseId === course.id);
      const cAvgScore =
        cAttempts.length > 0
          ? Math.round(cAttempts.reduce((s, a) => s + a.percentage, 0) / cAttempts.length)
          : null;
      return {
        id: course.id,
        title: course.title,
        status: course.status,
        enrollments: cEnrolls.length,
        completed,
        completionRate: cEnrolls.length > 0 ? Math.round((completed / cEnrolls.length) * 100) : 0,
        avgScore: cAvgScore,
      };
    });

    return {
      avgQuizScore,
      quizPassRate,
      completionRate,
      avgProgress,
      days,
      coursePerformance,
      quizCount: quizzes.length,
      gradedCount: gradedAttempts.length,
    };
  }, [courses, enrollments, attempts, quizzes, users]);

  const maxDaily = Math.max(
    1,
    ...analytics.days.map((d) => Math.max(d.signups, d.enrollments))
  );

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (error) return <ErrorBanner message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Platform Analytics
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Computed strictly from live Firestore users, enrollments, and quiz submissions.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Overall Completion Rate</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#172033] dark:text-white">
            {analytics.completionRate}%
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Avg progress: {analytics.avgProgress}%</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Average Quiz Score</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#635BFF]">
            {analytics.avgQuizScore}%
          </p>
          <p className="mt-1 text-xs text-[#64748B]">{analytics.gradedCount} graded submissions</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Quiz Pass Rate</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#22C55E]">
            {analytics.quizPassRate}%
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Across {analytics.quizCount} quizzes</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-[#64748B]">Total Learner XP Pool</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#172033] dark:text-white">
            {users.reduce((s, u) => s + Number(u.totalXP || 0), 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">Across {users.length} accounts</p>
        </Card>
      </div>

      {/* 14-day Trend Bar Chart */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">14-Day Enrollment & Registration Trend</h2>
            <p className="text-xs text-[#64748B]">Daily Firestore activity by UTC/local calendar date</p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#635BFF]" />
              Enrollments
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#22C55E]" />
              Signups
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-14 items-end gap-2 h-44 border-b border-slate-200 pb-2 dark:border-slate-800">
          {analytics.days.map((day) => {
            const enrollH = Math.round((day.enrollments / maxDaily) * 100);
            const signupH = Math.round((day.signups / maxDaily) * 100);
            return (
              <div key={day.key} className="flex h-full flex-col items-center justify-end gap-1">
                <div className="flex w-full flex-1 items-end justify-center gap-1">
                  <div
                    className="w-2.5 rounded-t bg-[#635BFF]"
                    style={{ height: `${Math.max(day.enrollments > 0 ? 8 : 2, enrollH)}%` }}
                    title={`${day.label}: ${day.enrollments} enrollments`}
                  />
                  <div
                    className="w-2.5 rounded-t bg-[#22C55E]"
                    style={{ height: `${Math.max(day.signups > 0 ? 8 : 2, signupH)}%` }}
                    title={`${day.label}: ${day.signups} signups`}
                  />
                </div>
                <span className="font-mono text-[10px] text-[#64748B]">{day.label}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Course Performance Table */}
      {analytics.coursePerformance.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" />}
          title="No course metrics yet"
          description="Publish courses and enroll learners to populate course performance reports."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h2 className="text-base font-semibold">Course Performance Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Course</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Enrollments</th>
                  <th className="px-4 py-3 text-right">Completions</th>
                  <th className="px-4 py-3 text-right">Completion %</th>
                  <th className="px-6 py-3 text-right">Avg Quiz Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics.coursePerformance.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3 font-medium">{row.title}</td>
                    <td className="px-4 py-3 text-xs capitalize text-[#64748B]">{row.status}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{row.enrollments}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{row.completed}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{row.completionRate}%</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">
                      {row.avgScore !== null ? `${row.avgScore}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

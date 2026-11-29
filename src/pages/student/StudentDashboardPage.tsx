import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { listPublishedCourses } from '../../services/courses/courseService';
import { listUserEnrollments } from '../../services/enrollments/enrollmentService';
import {
  getPlatformSettings,
  listUserLearningActivity,
} from '../../services/achievements/gamificationService';
import { listUserQuizAttempts } from '../../services/quizzes/quizService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Course, Enrollment, LearningActivity, PlatformSettings } from '../../types/lms';
import {
  computeLevelProgress,
  formatFirestoreDate,
  getLocalDateKey,
  getTimestampMillis,
} from '../../utils/cn';
import { CourseCard } from '../../components/courses/CourseCard';
import { Button, Card, EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Primitives';

export function StudentDashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [activities, setActivities] = useState<LearningActivity[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [quizPassCount, setQuizPassCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const [enr, acts, allCourses, attempts, cfg] = await Promise.all([
        listUserEnrollments(firebaseUser.uid),
        listUserLearningActivity(firebaseUser.uid),
        listPublishedCourses(),
        listUserQuizAttempts(firebaseUser.uid),
        getPlatformSettings(),
      ]);
      setEnrollments(enr);
      setActivities(acts);
      setCourses(allCourses);
      setQuizPassCount(attempts.filter((a) => a.passed).length);
      setSettings(cfg);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid]);

  const sortedEnrollments = useMemo(
    () =>
      [...enrollments].sort(
        (a, b) => getTimestampMillis(b.lastAccessedAt) - getTimestampMillis(a.lastAccessedAt)
      ),
    [enrollments]
  );

  const activeCourses = sortedEnrollments.filter((e) => e.status === 'active');
  const completedCourses = sortedEnrollments.filter((e) => e.status === 'completed');
  const continueTarget = activeCourses[0] || sortedEnrollments[0] || null;

  const overallProgress = useMemo(() => {
    if (enrollments.length === 0) return 0;
    const sum = enrollments.reduce((acc, e) => acc + Number(e.progressPercentage || 0), 0);
    return Math.round(sum / enrollments.length);
  }, [enrollments]);

  // Real XP from profile or summed from activities if student awaiting Cloud Function sync
  const activityXPSum = useMemo(
    () => activities.reduce((sum, a) => sum + Number(a.xpEarned || 0), 0),
    [activities]
  );
  const effectiveXP = Math.max(profile?.totalXP ?? 0, activityXPSum);
  const levelInfo = computeLevelProgress(effectiveXP, settings?.xpPerLevel ?? 250);

  // Weekly activity (last 7 days from real Firestore learningActivity)
  const weeklyBars = useMemo(() => {
    const days: Array<{ key: string; label: string; count: number; xp: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getLocalDateKey(d);
      const label = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(d);
      const dayActs = activities.filter((a) => a.dateKey === key);
      days.push({
        key,
        label,
        count: dayActs.length,
        xp: dayActs.reduce((s, a) => s + Number(a.xpEarned || 0), 0),
      });
    }
    return days;
  }, [activities]);

  const maxWeeklyCount = Math.max(1, ...weeklyBars.map((d) => d.count));

  // Recommended courses (not enrolled, prioritized by user interests)
  const recommendedCourses = useMemo(() => {
    const enrolledIds = new Set(enrollments.map((e) => e.courseId));
    const interests = new Set((profile?.interests || []).map((x) => x.toLowerCase()));
    return courses
      .filter((c) => !enrolledIds.has(c.id))
      .sort((a, b) => {
        const aMatch = interests.has(a.categoryId.toLowerCase()) || interests.has((a.categoryName || '').toLowerCase()) ? 1 : 0;
        const bMatch = interests.has(b.categoryId.toLowerCase()) || interests.has((b.categoryName || '').toLowerCase()) ? 1 : 0;
        if (bMatch !== aMatch) return bMatch - aMatch;
        return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      })
      .slice(0, 3);
  }, [courses, enrollments, profile?.interests]);

  const recentActivities = useMemo(
    () =>
      [...activities]
        .sort((a, b) => getTimestampMillis(b.timestamp) - getTimestampMillis(a.timestamp))
        .slice(0, 6),
    [activities]
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header Welcome */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172033] sm:text-3xl dark:text-white">
            Welcome back, {profile?.displayName || 'Learner'}
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Track your active reading modules, weekly momentum, and earned XP.
          </p>
        </div>
        <Link to="/explore">
          <Button variant="outline">
            <Compass className="h-4 w-4" />
            Browse Courses
          </Button>
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadDashboard} />}

      {/* KPI Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
            <span>Level & Total XP</span>
            <Sparkles className="h-4 w-4 text-[#635BFF]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#172033] dark:text-white">
            Level {levelInfo.level} · {effectiveXP} XP
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-[#635BFF]"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#64748B] dark:text-slate-400">
            {levelInfo.xpForNextLevel} XP to Level {levelInfo.level + 1}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
            <span>Learning Streak</span>
            <Flame className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#172033] dark:text-white">
            {profile?.currentStreak ?? 0} days
          </p>
          <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
            Longest streak: {profile?.longestStreak ?? 0} days
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
            <span>Active & Completed</span>
            <BookOpen className="h-4 w-4 text-[#635BFF]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#172033] dark:text-white">
            {activeCourses.length} active · {completedCourses.length} done
          </p>
          <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
            Overall completion: {overallProgress}%
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
            <span>Quizzes Passed</span>
            <GraduationCap className="h-4 w-4 text-[#22C55E]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#172033] dark:text-white">
            {quizPassCount}
          </p>
          <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
            Verified Firestore assessments
          </p>
        </Card>
      </div>

      {/* Continue Learning Card */}
      {continueTarget ? (
        <Card className="overflow-hidden">
          <div className="grid items-stretch md:grid-cols-12">
            {continueTarget.courseThumbnailURL && (
              <div className="md:col-span-4 bg-slate-100 dark:bg-slate-800">
                <img
                  src={continueTarget.courseThumbnailURL}
                  alt={continueTarget.courseTitle || 'Course thumbnail'}
                  referrerPolicy="no-referrer"
                  className="h-full max-h-56 w-full object-cover md:max-h-full"
                />
              </div>
            )}
            <div className="flex flex-col justify-between p-6 md:col-span-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#635BFF]">
                  Continue Learning
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#172033] dark:text-white">
                  {continueTarget.courseTitle}
                </h2>
                <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
                  {continueTarget.currentChapterTitle
                    ? `${continueTarget.currentChapterTitle} · `
                    : ''}
                  {continueTarget.currentLessonTitle || 'Resume your next reading module'}
                </p>

                <div className="mt-4 max-w-md">
                  <div className="mb-1.5 flex justify-between text-xs tabular-nums">
                    <span className="text-[#64748B] dark:text-slate-400">Course progress</span>
                    <span className="font-semibold text-[#172033] dark:text-white">
                      {continueTarget.progressPercentage}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#635BFF]"
                      style={{ width: `${continueTarget.progressPercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {continueTarget.currentLessonId ? (
                  <Link
                    to={`/learn/${continueTarget.courseId}/${continueTarget.currentLessonId}`}
                  >
                    <Button>
                      Continue Learning
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                ) : (
                  <Link to={`/courses/${continueTarget.courseSlug || ''}`}>
                    <Button>
                      Open Course
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                )}
                <Link to="/my-learning">
                  <Button variant="ghost">View All Enrolled</Button>
                </Link>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No enrolled courses yet"
          description="Enroll in your first course from the catalog to unlock your interactive reading workspace and progress tracker."
          action={
            <Link to="/explore">
              <Button>Explore Courses</Button>
            </Link>
          }
        />
      )}

      {/* Weekly Activity + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#172033] dark:text-white">
                Weekly Learning Activity
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                Completed lessons, quizzes, and enrollments over the last 7 days
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-[#635BFF] tabular-nums">
              {weeklyBars.reduce((s, d) => s + d.count, 0)} events
            </span>
          </div>

          <div className="mt-8 grid grid-cols-7 items-end gap-3 h-44">
            {weeklyBars.map((day) => {
              const heightPct = day.count > 0 ? Math.max(18, Math.round((day.count / maxWeeklyCount) * 100)) : 6;
              return (
                <div key={day.key} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                    {day.count > 0 ? day.count : ''}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      title={`${day.label}: ${day.count} activities (${day.xp} XP)`}
                      className={`w-full rounded-t-md transition-all ${
                        day.count > 0 ? 'bg-[#635BFF]' : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-6 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-[#172033] dark:text-white">
            Recent Learning Activity
          </h2>
          {recentActivities.length === 0 ? (
            <p className="mt-6 text-sm text-[#64748B] dark:text-slate-400">
              Your completed lessons and passed quizzes will appear here.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {recentActivities.map((act) => (
                <div key={act.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                    <div>
                      <p className="font-medium text-[#172033] dark:text-slate-100">
                        {act.activityType.replace('_', ' ')}
                        {act.courseTitle ? ` — ${act.courseTitle}` : ''}
                      </p>
                      <p className="mt-0.5 text-[#64748B] dark:text-slate-400">
                        {formatFirestoreDate(act.timestamp)}
                      </p>
                    </div>
                  </div>
                  {act.xpEarned > 0 && (
                    <span className="font-mono font-semibold text-[#635BFF] tabular-nums">
                      +{act.xpEarned} XP
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recommended Courses */}
      {recommendedCourses.length > 0 && (
        <div>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#172033] dark:text-white">
              Recommended for you
            </h2>
            <Link to="/explore" className="text-xs font-semibold text-[#635BFF] hover:underline">
              See all
            </Link>
          </div>
          <div className="mt-4 grid gap-6 md:grid-cols-3">
            {recommendedCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

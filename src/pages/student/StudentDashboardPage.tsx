import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookCheck,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Flame,
  GraduationCap,
  Plus,
  Sparkles,
  Target,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { listPublishedCourses, listLessons } from '../../services/courses/courseService';
import { listUserEnrollments } from '../../services/enrollments/enrollmentService';
import {
  getPlatformSettings,
  listAchievements,
  listUserAchievements,
  listUserLearningActivity,
} from '../../services/achievements/gamificationService';
import { listUserQuizAttempts } from '../../services/quizzes/quizService';
import { getDailyStudyPlan, saveDailyStudyPlan, type DailyStudyPlan } from '../../services/planner/plannerService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Achievement, Course, Enrollment, LearningActivity, PlatformSettings, UserAchievement } from '../../types/lms';
import {
  cn,
  computeLevelProgress,
  formatFirestoreDate,
  getLocalDateKey,
  getTimestampMillis,
} from '../../utils/cn';
import { CourseCard } from '../../components/courses/CourseCard';
import { Button, Card, EmptyState, ErrorBanner, Input, Select, Skeleton, Textarea } from '../../components/ui/Primitives';

function getBadgeIcon(iconName: string) {
  switch (iconName) {
    case 'BookCheck':
      return BookCheck;
    case 'Zap':
      return Zap;
    case 'Compass':
      return Compass;
    case 'Award':
      return Award;
    case 'Target':
      return Target;
    case 'Flame':
      return Flame;
    case 'GraduationCap':
    default:
      return GraduationCap;
  }
}

export function StudentDashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const { toast } = useToast();

  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [activities, setActivities] = useState<LearningActivity[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [quizPassCount, setQuizPassCount] = useState(0);
  const [allAchievements, setAllAchievements] = useState<Achievement[]>([]);
  const [userAchievements, setUserAchievements] = useState<UserAchievement[]>([]);

  // Daily Study Planner state
  const [studyPlan, setStudyPlan] = useState<DailyStudyPlan | null>(null);
  const [enrolledLessonsMap, setEnrolledLessonsMap] = useState<Array<{ courseId: string; courseTitle: string; lessonId: string; lessonTitle: string }>>([]);
  const [selectedLessonToAdd, setSelectedLessonToAdd] = useState('');
  const [plannerNotes, setPlannerNotes] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const todayKey = getLocalDateKey();

  const loadDashboard = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const [enr, acts, allCourses, attempts, cfg, achList, userAchList, plan] = await Promise.all([
        listUserEnrollments(firebaseUser.uid),
        listUserLearningActivity(firebaseUser.uid),
        listPublishedCourses(),
        listUserQuizAttempts(firebaseUser.uid),
        getPlatformSettings(),
        listAchievements(false),
        listUserAchievements(firebaseUser.uid),
        getDailyStudyPlan(firebaseUser.uid, todayKey),
      ]);
      setEnrollments(enr);
      setActivities(acts);
      setCourses(allCourses);
      setQuizPassCount(attempts.filter((a) => a.passed).length);
      setSettings(cfg);
      setAllAchievements(achList);
      setUserAchievements(userAchList);
      setStudyPlan(plan);
      setPlannerNotes(plan.notes || '');

      // Fetch lessons for active enrolled courses to populate planner selector
      const activeEnrolls = enr.filter((e) => e.status === 'active');
      const lessonItems: Array<{ courseId: string; courseTitle: string; lessonId: string; lessonTitle: string }> = [];
      for (const en of activeEnrolls) {
        const cLessons = await listLessons(en.courseId, true);
        cLessons.forEach((l) => {
          lessonItems.push({
            courseId: en.courseId,
            courseTitle: en.courseTitle || 'Course',
            lessonId: l.id,
            lessonTitle: l.title,
          });
        });
      }
      setEnrolledLessonsMap(lessonItems);
      if (lessonItems.length > 0 && !selectedLessonToAdd) {
        setSelectedLessonToAdd(lessonItems[0].lessonId);
      }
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

  const activityXPSum = useMemo(
    () => activities.reduce((sum, a) => sum + Number(a.xpEarned || 0), 0),
    [activities]
  );
  const effectiveXP = Math.max(profile?.totalXP ?? 0, activityXPSum);
  const levelInfo = computeLevelProgress(effectiveXP, settings?.xpPerLevel ?? 250);

  const earnedMap = useMemo(() => {
    return new Set(userAchievements.map((ua) => ua.achievementId));
  }, [userAchievements]);

  // Weekly activity (last 7 days)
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

  const recommendedCourses = useMemo(() => {
    const enrolledIds = new Set(enrollments.map((e) => e.courseId));
    return courses
      .filter((c) => !enrolledIds.has(c.id))
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))
      .slice(0, 3);
  }, [courses, enrollments]);

  const recentActivities = useMemo(
    () =>
      [...activities]
        .sort((a, b) => getTimestampMillis(b.timestamp) - getTimestampMillis(a.timestamp))
        .slice(0, 6),
    [activities]
  );

  const handleAddPlannedLesson = async () => {
    if (!firebaseUser || !studyPlan || !selectedLessonToAdd) return;
    if (studyPlan.plannedLessonIds.includes(selectedLessonToAdd)) return;
    const nextPlanned = [...studyPlan.plannedLessonIds, selectedLessonToAdd];
    setSavingPlan(true);
    try {
      await saveDailyStudyPlan(firebaseUser.uid, todayKey, {
        plannedLessonIds: nextPlanned,
        completedPlanIds: studyPlan.completedPlanIds,
        notes: plannerNotes,
      });
      setStudyPlan({ ...studyPlan, plannedLessonIds: nextPlanned });
      toast({ title: 'Lesson added to today\'s plan', variant: 'success' });
    } catch (err) {
      toast({ title: 'Failed to update plan', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSavingPlan(false);
    }
  };

  const handleTogglePlanCompletion = async (lessonId: string) => {
    if (!firebaseUser || !studyPlan) return;
    const completedSet = new Set(studyPlan.completedPlanIds);
    if (completedSet.has(lessonId)) {
      completedSet.delete(lessonId);
    } else {
      completedSet.add(lessonId);
    }
    const nextCompleted = Array.from(completedSet);
    setSavingPlan(true);
    try {
      await saveDailyStudyPlan(firebaseUser.uid, todayKey, {
        plannedLessonIds: studyPlan.plannedLessonIds,
        completedPlanIds: nextCompleted,
        notes: plannerNotes,
      });
      setStudyPlan({ ...studyPlan, completedPlanIds: nextCompleted });
    } catch (err) {
      toast({ title: 'Failed to update plan', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSavingPlan(false);
    }
  };

  const handleRemovePlannedLesson = async (lessonId: string) => {
    if (!firebaseUser || !studyPlan) return;
    const nextPlanned = studyPlan.plannedLessonIds.filter((id) => id !== lessonId);
    const nextCompleted = studyPlan.completedPlanIds.filter((id) => id !== lessonId);
    setSavingPlan(true);
    try {
      await saveDailyStudyPlan(firebaseUser.uid, todayKey, {
        plannedLessonIds: nextPlanned,
        completedPlanIds: nextCompleted,
        notes: plannerNotes,
      });
      setStudyPlan({ ...studyPlan, plannedLessonIds: nextPlanned, completedPlanIds: nextCompleted });
    } catch (err) {
      toast({ title: 'Failed to remove', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSavingPlan(false);
    }
  };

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

  const plannedCount = studyPlan?.plannedLessonIds.length || 0;
  const completedPlanCount = studyPlan?.completedPlanIds.length || 0;
  const planProgressPct = plannedCount > 0 ? Math.round((completedPlanCount / plannedCount) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Header Welcome */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#172033] sm:text-3xl dark:text-white">
            Welcome back, {profile?.displayName || 'Learner'}
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Track your daily study schedule, active reading modules, and earned XP.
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

      {/* Daily Study Planner Component */}
      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-5 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#635BFF]" />
              <h2 className="font-display text-lg font-bold text-[#172033] dark:text-white">
                Daily Study Planner ({todayKey})
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Schedule specific lesson completions for today and track your planned vs actual progress in Firestore.
            </p>
          </div>
          <div className="text-right tabular-nums">
            <span className="font-mono text-sm font-semibold text-[#635BFF]">
              {completedPlanCount} / {plannedCount} completed ({planProgressPct}%)
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {enrolledLessonsMap.length > 0 && (
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Select
                  value={selectedLessonToAdd}
                  onChange={(e) => setSelectedLessonToAdd(e.target.value)}
                  className="flex-1"
                >
                  {enrolledLessonsMap.map((item) => (
                    <option key={item.lessonId} value={item.lessonId}>
                      {item.courseTitle} → {item.lessonTitle}
                    </option>
                  ))}
                </Select>
                <Button onClick={handleAddPlannedLesson} loading={savingPlan}>
                  <Plus className="h-4 w-4" />
                  Add to Today's Plan
                </Button>
              </div>
            )}

            {plannedCount === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-[#64748B] dark:border-slate-800">
                No lessons scheduled for today yet. Select an enrolled lesson above to build your study plan.
              </p>
            ) : (
              <div className="space-y-2">
                {studyPlan?.plannedLessonIds.map((lId) => {
                  const lessonInfo = enrolledLessonsMap.find((i) => i.lessonId === lId);
                  const isDone = studyPlan.completedPlanIds.includes(lId);
                  return (
                    <div
                      key={lId}
                      className={cn(
                        'flex items-center justify-between rounded-xl border p-3.5 transition-colors',
                        isDone
                          ? 'border-[#22C55E]/40 bg-green-50/70 dark:bg-green-950/20'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      )}
                    >
                      <label className="flex items-center gap-3 cursor-pointer min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => void handleTogglePlanCompletion(lId)}
                          className="h-4 w-4 rounded accent-[#635BFF]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className={cn('text-sm font-medium truncate', isDone && 'line-through text-[#64748B]')}>
                            {lessonInfo?.lessonTitle || lId}
                          </p>
                          <p className="text-xs text-[#64748B] truncate">{lessonInfo?.courseTitle}</p>
                        </div>
                      </label>
                      <div className="flex items-center gap-2 shrink-0">
                        {lessonInfo && (
                          <Link to={`/learn/${lessonInfo.courseId}/${lessonInfo.lessonId}`}>
                            <Button size="sm" variant="outline">Study</Button>
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleRemovePlannedLesson(lId)}
                          className="rounded p-1.5 text-slate-400 hover:text-[#EF4444]"
                          aria-label="Remove lesson"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-3">
            <label className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              Daily Study Notes & Focus
            </label>
            <Textarea
              rows={5}
              value={plannerNotes}
              onChange={(e) => setPlannerNotes(e.target.value)}
              placeholder="Write your study goals or focus areas for today..."
            />
            <Button
              size="sm"
              variant="outline"
              loading={savingPlan}
              onClick={async () => {
                if (!firebaseUser || !studyPlan) return;
                setSavingPlan(true);
                try {
                  await saveDailyStudyPlan(firebaseUser.uid, todayKey, {
                    plannedLessonIds: studyPlan.plannedLessonIds,
                    completedPlanIds: studyPlan.completedPlanIds,
                    notes: plannerNotes,
                  });
                  toast({ title: 'Daily notes saved', variant: 'success' });
                } catch (err) {
                  toast({ title: 'Save failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
                } finally {
                  setSavingPlan(false);
                }
              }}
            >
              Save Notes
            </Button>
          </div>
        </div>
      </Card>

      {/* Visual Achievement Badge System Showcase */}
      <Card className="p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#635BFF]" />
              <h2 className="font-display text-lg font-bold text-[#172033] dark:text-white">
                Achievement Badges & Milestones
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Earn XP bonuses and unlock badges by completing lessons, maintaining streaks, and passing quizzes.
            </p>
          </div>
          <Link to="/achievements">
            <Button size="sm" variant="outline">View All ({userAchievements.length}/{allAchievements.length})</Button>
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {allAchievements.slice(0, 4).map((ach) => {
            const isEarned = earnedMap.has(ach.id);
            const IconComponent = getBadgeIcon(ach.icon);
            return (
              <div
                key={ach.id}
                className={cn(
                  'relative flex flex-col justify-between rounded-xl border p-4 transition-all',
                  isEarned
                    ? 'border-[#635BFF]/40 bg-[#635BFF]/5 shadow-xs'
                    : 'border-slate-200 bg-slate-50/70 opacity-70 dark:border-slate-800 dark:bg-slate-900/40'
                )}
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-xl',
                        isEarned ? 'bg-[#635BFF] text-white shadow-sm' : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      )}
                    >
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-[#635BFF]">
                      +{ach.xpReward} XP
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-[#172033] dark:text-white">
                    {ach.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                    {ach.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3 text-[11px] font-medium dark:border-slate-800">
                  <span className={isEarned ? 'text-[#22C55E] font-semibold' : 'text-[#64748B]'}>
                    {isEarned ? '✓ Unlocked' : `Requirement: ${ach.threshold}`}
                  </span>
                  <span className="capitalize text-[#64748B]">{ach.criteriaType.replace('_', ' ')}</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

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

import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Flame, Lock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  listAchievements,
  listUserAchievements,
  listUserLearningActivity,
} from '../../services/achievements/gamificationService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Achievement, LearningActivity, UserAchievement } from '../../types/lms';
import { formatFirestoreDate, getLocalDateKey } from '../../utils/cn';
import { Card, EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Primitives';

export function AchievementsPage() {
  const { firebaseUser, profile } = useAuth();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [earned, setEarned] = useState<UserAchievement[]>([]);
  const [activities, setActivities] = useState<LearningActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!firebaseUser) return;
      setLoading(true);
      setError(null);
      try {
        const [all, userEarned, acts] = await Promise.all([
          listAchievements(false),
          listUserAchievements(firebaseUser.uid),
          listUserLearningActivity(firebaseUser.uid),
        ]);
        if (!mounted) return;
        setAchievements(all);
        setEarned(userEarned);
        setActivities(acts);
      } catch (err) {
        if (mounted) setError(formatFirebaseErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, [firebaseUser]);

  const earnedMap = useMemo(() => {
    const map: Record<string, UserAchievement> = {};
    earned.forEach((e) => {
      map[e.achievementId] = e;
    });
    return map;
  }, [earned]);

  // 28-day timezone-aware streak calendar
  const calendarDays = useMemo(() => {
    const counts: Record<string, number> = {};
    activities.forEach((a) => {
      if (a.dateKey) counts[a.dateKey] = (counts[a.dateKey] || 0) + 1;
    });
    const cells: Array<{ key: string; label: string; count: number }> = [];
    for (let i = 27; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getLocalDateKey(d);
      cells.push({
        key,
        label: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d),
        count: counts[key] || 0,
      });
    }
    return cells;
  }, [activities]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Achievements & Learning Streak
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Unlock milestones automatically as you complete lessons, pass quizzes, and maintain daily consistency.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Streak Calendar */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Flame className="h-6 w-6 text-[#F59E0B]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#172033] dark:text-white tabular-nums">
                {profile?.currentStreak ?? 0}-Day Current Streak
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                Longest streak: {profile?.longestStreak ?? 0} days · Last 28 days shown
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-[#64748B] tabular-nums">
            {earned.length} / {achievements.length} unlocked
          </span>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-2 sm:grid-cols-14">
          {calendarDays.map((day) => (
            <div
              key={day.key}
              title={`${day.label}: ${day.count} learning activities`}
              className={`flex h-9 flex-col items-center justify-center rounded-lg border text-[10px] font-mono tabular-nums ${
                day.count >= 3
                  ? 'border-[#635BFF] bg-[#635BFF] text-white'
                  : day.count > 0
                  ? 'border-[#635BFF]/40 bg-[#635BFF]/15 text-[#635BFF]'
                  : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950'
              }`}
            >
              <span>{day.key.slice(8)}</span>
            </div>
          ))}
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      ) : achievements.length === 0 ? (
        <EmptyState
          icon={<Award className="h-6 w-6" />}
          title="No achievements configured yet"
          description="Administrators can define learning milestones and XP rewards in Admin Studio."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((ach) => {
            const unlock = earnedMap[ach.id];
            return (
              <Card
                key={ach.id}
                className={`p-5 ${
                  unlock ? 'border-[#635BFF]/40' : 'opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                      unlock
                        ? 'bg-[#635BFF]/10 text-[#635BFF]'
                        : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                    }`}
                  >
                    {unlock ? <CheckCircle2 className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#635BFF] tabular-nums">
                    +{ach.xpReward} XP
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-[#172033] dark:text-white">
                  {ach.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                  {ach.description}
                </p>
                <p className="mt-3 text-[11px] font-medium text-[#64748B]">
                  {unlock ? `Earned ${formatFirestoreDate(unlock.earnedAt)}` : 'Locked'}
                </p>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

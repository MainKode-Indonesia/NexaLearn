import { useEffect, useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { listLeaderboard } from '../../services/achievements/gamificationService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { LeaderboardEntry } from '../../types/lms';
import { Card, EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Primitives';

export function LeaderboardPage() {
  const { firebaseUser } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'all_time'>('all_time');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const list = await listLeaderboard();
        if (mounted) setEntries(list);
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
  }, []);

  const ranked = useMemo(() => {
    return [...entries].sort((a, b) => {
      if (period === 'weekly') return b.weeklyXP - a.weeklyXP;
      if (period === 'monthly') return b.monthlyXP - a.monthlyXP;
      return b.totalXP - a.totalXP;
    });
  }, [entries, period]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            Leaderboard
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Opt-in community XP standings. Email addresses are never exposed on public rankings.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { key: 'weekly', label: 'Weekly' },
              { key: 'monthly', label: 'Monthly' },
              { key: 'all_time', label: 'All-Time' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setPeriod(item.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                period === item.key
                  ? 'bg-white text-[#172033] shadow-xs dark:bg-slate-950 dark:text-white'
                  : 'text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : ranked.length === 0 ? (
        <EmptyState
          icon={<Trophy className="h-6 w-6" />}
          title="No public leaderboard participants yet"
          description="Learners who opt into public rankings in Profile Settings will appear here as they earn XP."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-[#64748B] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Rank</th>
                  <th className="px-5 py-3.5">Learner</th>
                  <th className="px-5 py-3.5 text-right">Level</th>
                  <th className="px-5 py-3.5 text-right">Streak</th>
                  <th className="px-5 py-3.5 text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {ranked.map((entry, idx) => {
                  const isMe = entry.userId === firebaseUser?.uid;
                  const xpVal =
                    period === 'weekly'
                      ? entry.weeklyXP
                      : period === 'monthly'
                      ? entry.monthlyXP
                      : entry.totalXP;
                  return (
                    <tr
                      key={entry.userId}
                      className={isMe ? 'bg-[#635BFF]/5 font-medium' : ''}
                    >
                      <td className="px-5 py-3.5 font-mono text-xs text-[#64748B]">
                        #{idx + 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-[#635BFF] dark:bg-slate-800">
                            {entry.displayName[0]?.toUpperCase() || 'L'}
                          </span>
                          <span className="text-[#172033] dark:text-slate-100">
                            {entry.displayName} {isMe ? '(You)' : ''}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs">
                        Lv. {entry.level}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs text-[#64748B]">
                        {entry.currentStreak}d
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-[#635BFF]">
                        {xpVal.toLocaleString()} XP
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { listUserEnrollments } from '../../services/enrollments/enrollmentService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Enrollment } from '../../types/lms';
import { formatFirestoreDate } from '../../utils/cn';
import { Button, Card, EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Primitives';

export function MyLearningPage() {
  const { firebaseUser } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [tab, setTab] = useState<'all' | 'active' | 'completed'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listUserEnrollments(firebaseUser.uid);
      setEnrollments(list);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid]);

  const filtered = enrollments.filter((e) => {
    if (tab === 'active') return e.status === 'active';
    if (tab === 'completed') return e.status === 'completed';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            My Learning
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Resume active reading courses or revisit completed modules.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(['all', 'active', 'completed'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                tab === key
                  ? 'bg-white text-[#172033] shadow-xs dark:bg-slate-950 dark:text-white'
                  : 'text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title={tab === 'completed' ? 'No completed courses yet' : 'No enrolled courses'}
          description="Explore our catalog of reading-first courses and enroll to begin learning."
          action={
            <Link to="/explore">
              <Button>Browse Course Catalog</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((enr) => (
            <Card key={enr.id} className="flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
                  <span className="capitalize font-medium text-[#635BFF]">{enr.status}</span>
                  <span>Enrolled {formatFirestoreDate(enr.enrolledAt)}</span>
                </div>
                <h2 className="mt-2 font-display text-lg font-bold text-[#172033] dark:text-white">
                  {enr.courseTitle || 'Course'}
                </h2>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  {enr.currentLessonTitle
                    ? `Last lesson: ${enr.currentLessonTitle}`
                    : 'Ready to begin'}
                </p>

                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-xs tabular-nums">
                    <span className="text-[#64748B]">Completion</span>
                    <span className="font-semibold">{enr.progressPercentage}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#635BFF]"
                      style={{ width: `${enr.progressPercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-xs text-[#64748B] tabular-nums">
                  <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                  <span>{enr.completedLessonIds.length} lessons done</span>
                </div>
                <Link
                  to={
                    enr.currentLessonId
                      ? `/learn/${enr.courseId}/${enr.currentLessonId}`
                      : `/courses/${enr.courseSlug || ''}`
                  }
                >
                  <Button size="sm">
                    {enr.status === 'completed' ? 'Review' : 'Continue'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

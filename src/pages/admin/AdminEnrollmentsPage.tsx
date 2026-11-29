import { useEffect, useMemo, useState } from 'react';
import { GraduationCap, Search } from 'lucide-react';
import { listAllEnrollmentsAdmin } from '../../services/enrollments/enrollmentService';
import { listAllCoursesAdmin } from '../../services/courses/courseService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Course, Enrollment } from '../../types/lms';
import { formatFirestoreDate } from '../../utils/cn';
import {
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  Select,
  Skeleton,
} from '../../components/ui/Primitives';

export function AdminEnrollmentsPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [eList, cList] = await Promise.all([listAllEnrollmentsAdmin(), listAllCoursesAdmin()]);
      setEnrollments(eList);
      setCourses(cList);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filtered = useMemo(() => {
    return enrollments.filter((en) => {
      if (courseFilter !== 'all' && en.courseId !== courseFilter) return false;
      if (statusFilter !== 'all' && en.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          en.userId.toLowerCase().includes(q) ||
          (en.courseTitle || '').toLowerCase().includes(q) ||
          (en.currentLessonTitle || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enrollments, courseFilter, statusFilter, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Enrollments & Learner Progress
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Monitor active course enrollments, lesson completion ratios, and timestamps.
        </p>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by user UID or course title..."
              className="pl-9"
            />
          </div>
          <Select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="sm:w-56"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'completed')}
            className="sm:w-40"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
          </Select>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={() => void loadData()} />}

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="No enrollments found"
          description="Learner course enrollments appear here as soon as students start a course."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Learner UID</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3 text-right">Lessons Done</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Enrolled</th>
                  <th className="px-4 py-3 text-right">Last Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((en) => (
                  <tr key={en.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-[#172033] dark:text-slate-100">
                      {en.courseTitle || en.courseId}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">{en.userId}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-[#635BFF]"
                            style={{ width: `${en.progressPercentage}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums">{en.progressPercentage}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {en.completedLessonIds?.length || 0}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold capitalize">
                      <span className={en.status === 'completed' ? 'text-[#22C55E]' : 'text-[#635BFF]'}>
                        {en.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#64748B]">
                      {formatFirestoreDate(en.enrolledAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#64748B]">
                      {formatFirestoreDate(en.lastAccessedAt)}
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

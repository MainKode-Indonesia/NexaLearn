import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Database, Edit, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { deleteCourse, listAllCoursesAdmin, saveCourse } from '../../services/courses/courseService';
import { seedInitialCatalog } from '../../services/seed/seedCatalog';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Course, CourseStatus } from '../../types/lms';
import { formatDuration, formatFirestoreDate } from '../../utils/cn';
import {
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  ErrorBanner,
  Input,
  Select,
  Skeleton,
} from '../../components/ui/Primitives';

export function AdminCoursesPage() {
  const { profile, isAdmin } = useAuth();
  const { toast } = useToast();

  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CourseStatus>('all');
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadCourses = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listAllCoursesAdmin(isAdmin ? undefined : profile?.uid);
      setCourses(list);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile) {
      void loadCourses();
    }
  }, [profile, isAdmin]);

  const filtered = useMemo(() => {
    return courses.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.categoryName?.toLowerCase().includes(q) ||
          c.instructorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [courses, statusFilter, search]);

  const handleToggleStatus = async (course: Course) => {
    const nextStatus: CourseStatus = course.status === 'published' ? 'draft' : 'published';
    try {
      await saveCourse(course.id, {
        ...course,
        status: nextStatus,
      });
      setCourses((prev) =>
        prev.map((item) => (item.id === course.id ? { ...item, status: nextStatus } : item))
      );
      toast({
        title: nextStatus === 'published' ? 'Course published' : 'Course moved to draft',
        description: course.title,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Status update failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCourse(deleteTarget.id);
      setCourses((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast({ title: 'Course deleted', description: deleteTarget.title, variant: 'info' });
      setDeleteTarget(null);
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleSeed = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      const res = await seedInitialCatalog(profile.uid, profile.displayName);
      toast({
        title: 'Starter catalog initialized',
        description: `Created ${res.coursesCreated} courses and ${res.lessonsCreated} lessons.`,
        variant: 'success',
      });
      await loadCourses();
    } catch (err) {
      toast({
        title: 'Seed failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            Course Management
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Create reading-first courses, organize chapters, and manage publication status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {courses.length === 0 && isAdmin && (
            <Button variant="outline" onClick={handleSeed} loading={seeding}>
              <Database className="h-4 w-4" />
              Initialize Starter Catalog
            </Button>
          )}
          <Link to="/admin/courses/create">
            <Button>
              <Plus className="h-4 w-4" />
              New Course
            </Button>
          </Link>
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses by title, category, or instructor..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CourseStatus)}
            className="sm:w-44"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={() => void loadCourses()} />}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No matching courses"
          description="Create a new course or initialize the starter curriculum to begin."
          action={
            <Link to="/admin/courses/create">
              <Button>Create Course</Button>
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Lessons</th>
                  <th className="px-4 py-3 text-right">Enrolled</th>
                  <th className="px-4 py-3 text-right">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        {course.thumbnailURL && (
                          <img
                            src={course.thumbnailURL}
                            alt={course.title}
                            className="h-10 w-14 shrink-0 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-[#172033] dark:text-slate-100">
                            {course.title}
                          </p>
                          <p className="text-xs capitalize text-[#64748B] dark:text-slate-400">
                            {course.difficulty} · {formatDuration(course.estimatedDuration)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B] dark:text-slate-300">
                      {course.categoryName || course.categoryId}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(course)}
                        className={`text-xs font-semibold capitalize hover:underline cursor-pointer ${
                          course.status === 'published'
                            ? 'text-[#22C55E]'
                            : course.status === 'draft'
                            ? 'text-[#F59E0B]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {course.status}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {course.lessonCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {course.enrollmentCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[#64748B]">
                      {formatFirestoreDate(course.updatedAt)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {course.status === 'published' && (
                          <Link
                            to={`/courses/${course.slug}`}
                            className="rounded-lg p-2 text-[#64748B] hover:bg-slate-100 hover:text-[#172033] dark:hover:bg-slate-800"
                            title="View public page"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                        )}
                        <Link
                          to={`/admin/courses/${course.id}/edit`}
                          className="rounded-lg p-2 text-[#64748B] hover:bg-slate-100 hover:text-[#635BFF] dark:hover:bg-slate-800"
                          title="Edit course & chapters"
                        >
                          <Edit className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(course)}
                          className="rounded-lg p-2 text-[#64748B] hover:bg-red-50 hover:text-[#EF4444] dark:hover:bg-red-950/30 cursor-pointer"
                          title="Delete course"
                        >
                          <Trash2 className="h-4 w-4" />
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Course"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title}"? Existing enrollments will no longer point to a published course.`}
        confirmLabel="Delete Course"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

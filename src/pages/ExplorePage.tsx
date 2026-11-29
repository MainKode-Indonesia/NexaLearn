import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Search } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { listCategories, listPublishedCourses } from '../services/courses/courseService';
import { listUserEnrollments } from '../services/enrollments/enrollmentService';
import { formatFirebaseErrorMessage } from '../services/firebase/errors';
import type { Category, Course, Enrollment } from '../types/lms';
import { getTimestampMillis } from '../utils/cn';
import { CourseCard } from '../components/courses/CourseCard';
import { Button, EmptyState, ErrorBanner, Input, Select, Skeleton } from '../components/ui/Primitives';

const PAGE_SIZE = 6;

export function ExplorePage() {
  const { firebaseUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [enrollments, setEnrollments] = useState<Record<string, Enrollment>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || 'all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [durationFilter, setDurationFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'popular' | 'alpha'>('featured');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const loadCatalog = async () => {
    setLoading(true);
    setError(null);
    try {
      const [courseList, catList] = await Promise.all([
        listPublishedCourses(),
        listCategories(false),
      ]);
      setCourses(courseList);
      setCategories(catList);

      if (firebaseUser) {
        const enrList = await listUserEnrollments(firebaseUser.uid);
        const map: Record<string, Enrollment> = {};
        enrList.forEach((e) => {
          map[e.courseId] = e;
        });
        setEnrollments(map);
      }
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = courses.filter((course) => {
      if (categoryFilter !== 'all' && course.categoryId !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && course.difficulty !== difficultyFilter) return false;
      if (durationFilter === 'short' && course.estimatedDuration >= 60) return false;
      if (
        durationFilter === 'medium' &&
        (course.estimatedDuration < 60 || course.estimatedDuration > 120)
      )
        return false;
      if (durationFilter === 'long' && course.estimatedDuration <= 120) return false;

      if (!q) return true;
      const haystack = [
        course.title,
        course.shortDescription,
        course.description,
        course.categoryName || '',
        ...(course.tags || []),
        ...(course.searchKeywords || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'featured') {
        return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
      }
      if (sortBy === 'popular') {
        return (b.enrollmentCount || 0) - (a.enrollmentCount || 0);
      }
      if (sortBy === 'alpha') {
        return a.title.localeCompare(b.title);
      }
      return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
    });
  }, [courses, searchQuery, categoryFilter, difficultyFilter, durationFilter, sortBy]);

  const visibleCourses = filtered.slice(0, visibleCount);

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setDifficultyFilter('all');
    setDurationFilter('all');
    setSortBy('featured');
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#635BFF]">
          Course Catalog
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#172033] dark:text-white">
          Explore reading-based courses
        </h1>
        <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
          Search across structured curricula, filter by difficulty or reading duration, and enroll directly into your learning workspace.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="mt-8 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search courses, skills, or tags..."
            className="pl-9"
          />
        </div>

        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </Select>

        <Select
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          aria-label="Filter by difficulty"
        >
          <option value="all">All Levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </Select>

        <Select
          value={durationFilter}
          onChange={(e) => setDurationFilter(e.target.value)}
          aria-label="Filter by duration"
        >
          <option value="all">Any Duration</option>
          <option value="short">Under 1 hour</option>
          <option value="medium">1 – 2 hours</option>
          <option value="long">2+ hours</option>
        </Select>

        <Select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label="Sort courses"
        >
          <option value="featured">Sort: Featured</option>
          <option value="newest">Sort: Newest</option>
          <option value="popular">Sort: Most Popular</option>
          <option value="alpha">Sort: Alphabetical</option>
        </Select>
      </div>

      {error && (
        <div className="mt-6">
          <ErrorBanner message={error} onRetry={loadCatalog} />
        </div>
      )}

      <div className="mt-8">
        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-96 w-full" />
            ))}
          </div>
        ) : visibleCourses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title="No courses match your filters"
            description="Try clearing your search query or adjusting the category and difficulty filters."
            action={
              <Button variant="outline" onClick={resetFilters}>
                Reset Filters
              </Button>
            }
          />
        ) : (
          <>
            <div className="mb-4 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
              Showing {visibleCourses.length} of {filtered.length} courses
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {visibleCourses.map((course) => {
                const enr = enrollments[course.id];
                return (
                  <CourseCard
                    key={course.id}
                    course={course}
                    enrolled={Boolean(enr)}
                    progressPercentage={enr?.progressPercentage}
                  />
                );
              })}
            </div>

            {visibleCount < filtered.length && (
              <div className="mt-10 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  Load More Courses
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

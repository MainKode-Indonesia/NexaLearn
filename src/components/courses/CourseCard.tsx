import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { Course } from '../../types/lms';
import { formatDuration } from '../../utils/cn';
import { Card } from '../ui/Primitives';

export function CourseCard({
  course,
  progressPercentage,
  enrolled,
}: {
  course: Course;
  progressPercentage?: number;
  enrolled?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      <Link to={`/courses/${course.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
        {course.thumbnailURL && !imgFailed ? (
          <img
            src={course.thumbnailURL}
            alt={course.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-indigo-50/70 p-6 text-center dark:from-slate-800 dark:to-slate-900">
            <BookOpen className="h-8 w-8 text-[#635BFF]" />
            <span className="mt-2 line-clamp-2 text-xs font-medium text-[#64748B] dark:text-slate-400">
              {course.title}
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
          <span className="font-medium text-[#635BFF]">{course.categoryName || 'Course'}</span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">{course.difficulty}</span>
          {course.featured && (
            <>
              <span aria-hidden="true">·</span>
              <span>Featured</span>
            </>
          )}
        </div>

        <Link to={`/courses/${course.slug}`} className="mt-2 block">
          <h3 className="text-lg font-semibold leading-snug text-[#172033] transition-colors group-hover:text-[#635BFF] dark:text-slate-100">
            {course.title}
          </h3>
        </Link>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
          {course.shortDescription}
        </p>

        {typeof progressPercentage === 'number' && enrolled && (
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-[#64748B] dark:text-slate-400">Progress</span>
              <span className="font-medium tabular-nums text-[#172033] dark:text-slate-200">
                {progressPercentage}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#635BFF] transition-all duration-300"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-[#64748B] dark:border-slate-800 dark:text-slate-400">
            <div className="flex items-center gap-2 tabular-nums">
              <span>{formatDuration(course.estimatedDuration)}</span>
              <span aria-hidden="true">·</span>
              <span>{course.lessonCount || 0} lessons</span>
              <span aria-hidden="true">·</span>
              <span>{course.enrollmentCount || 0} enrolled</span>
            </div>
            <Link
              to={`/courses/${course.slug}`}
              className="inline-flex items-center gap-1 font-medium text-[#172033] hover:text-[#635BFF] dark:text-slate-200"
            >
              {enrolled ? 'Continue' : 'View'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </Card>
  );
}

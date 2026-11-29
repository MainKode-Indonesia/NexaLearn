import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  MessageSquare,
  Plus,
  Send,
  User,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  getCourseBySlug,
  listChapters,
  listLessons,
} from '../services/courses/courseService';
import { enrollInCourse, getEnrollment } from '../services/enrollments/enrollmentService';
import {
  addDiscussionReply,
  createDiscussionThread,
  listCourseDiscussions,
  type DiscussionThread,
} from '../services/discussions/discussionService';
import { formatFirebaseErrorMessage } from '../services/firebase/errors';
import type { Chapter, Course, Enrollment, Lesson } from '../types/lms';
import { formatDuration, formatFirestoreDate } from '../utils/cn';
import { Button, Card, EmptyState, ErrorBanner, Input, Skeleton, Textarea } from '../components/ui/Primitives';

export function CourseDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { firebaseUser, profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [discussions, setDiscussions] = useState<DiscussionThread[]>([]);

  const [activeTab, setActiveTab] = useState<'curriculum' | 'discussions'>('curriculum');
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New discussion thread form
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [postingThread, setPostingThread] = useState(false);

  // Expanded discussion reply form state
  const [expandedThreadId, setExpandedThreadId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [postingReply, setPostingReply] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!slug) return;
      setLoading(true);
      setError(null);
      try {
        const c = await getCourseBySlug(slug);
        if (!mounted) return;
        if (!c) {
          setCourse(null);
          setLoading(false);
          return;
        }
        setCourse(c);
        const [chList, lsList, enr, discList] = await Promise.all([
          listChapters(c.id),
          listLessons(c.id, true),
          firebaseUser ? getEnrollment(firebaseUser.uid, c.id) : Promise.resolve(null),
          listCourseDiscussions(c.id),
        ]);
        if (!mounted) return;
        setChapters(chList);
        setLessons(lsList);
        setEnrollment(enr);
        setDiscussions(discList);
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
  }, [slug, firebaseUser]);

  const handleEnrollOrContinue = async () => {
    if (!course) return;
    if (!firebaseUser) {
      navigate('/login', { state: { from: `/courses/${course.slug}` } });
      return;
    }

    const firstLesson = lessons[0];
    if (enrollment) {
      const targetLessonId = enrollment.currentLessonId || firstLesson?.id;
      if (targetLessonId) {
        navigate(`/learn/${course.id}/${targetLessonId}`);
      } else {
        toast({ title: 'No published lessons yet', variant: 'info' });
      }
      return;
    }

    setEnrolling(true);
    try {
      const firstChapter = chapters.find((ch) => ch.id === firstLesson?.chapterId);
      await enrollInCourse(
        firebaseUser.uid,
        course,
        firstLesson?.id,
        firstChapter?.title,
        firstLesson?.title
      );
      toast({
        title: 'Enrolled successfully',
        description: `Welcome to ${course.title}.`,
        variant: 'success',
      });
      if (firstLesson) {
        navigate(`/learn/${course.id}/${firstLesson.id}`);
      } else {
        navigate('/my-learning');
      }
    } catch (err) {
      toast({
        title: 'Enrollment failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setEnrolling(false);
    }
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !course) return;
    if (!newTitle.trim() || !newContent.trim()) {
      toast({ title: 'Please provide a title and question content', variant: 'error' });
      return;
    }

    setPostingThread(true);
    try {
      await createDiscussionThread({
        courseId: course.id,
        userId: firebaseUser.uid,
        userName: profile.displayName,
        userRole: profile.role,
        title: newTitle,
        content: newContent,
      });
      setNewTitle('');
      setNewContent('');
      setDiscussions(await listCourseDiscussions(course.id));
      toast({ title: 'Discussion posted', variant: 'success' });
    } catch (err) {
      toast({ title: 'Post failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setPostingThread(false);
    }
  };

  const handleAddReply = async (thread: DiscussionThread) => {
    if (!firebaseUser || !profile || !replyContent.trim() || !course) return;
    setPostingReply(true);
    try {
      await addDiscussionReply({
        threadId: thread.id,
        userId: firebaseUser.uid,
        userName: profile.displayName,
        userRole: profile.role,
        content: replyContent,
        existingReplies: thread.replies || [],
      });
      setReplyContent('');
      setDiscussions(await listCourseDiscussions(course.id));
      toast({ title: 'Reply posted', variant: 'success' });
    } catch (err) {
      toast({ title: 'Reply failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setPostingReply(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ErrorBanner message={error} />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="Course not found"
          description="This course may be unpublished or moved."
          action={
            <Link to="/explore">
              <Button>Back to Catalog</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const totalQuizzes = lessons.filter((l) => Boolean(l.attachedQuizId)).length || course.quizCount || 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Top Course Hero */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
            <Link to="/explore" className="hover:text-[#635BFF]">
              Catalog
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#635BFF]">{course.categoryName || 'Course'}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{course.difficulty}</span>
          </div>

          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#172033] sm:text-4xl dark:text-white">
            {course.title}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#64748B] dark:text-slate-300">
            {course.description}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-6 border-y border-slate-200 py-4 text-xs text-[#64748B] dark:border-slate-800 dark:text-slate-400 tabular-nums">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#635BFF]" />
              <span>{formatDuration(course.estimatedDuration)} reading</span>
            </div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#635BFF]" />
              <span>{chapters.length} chapters</span>
            </div>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#635BFF]" />
              <span>{lessons.length} lessons</span>
            </div>
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-[#635BFF]" />
              <span>{totalQuizzes} quizzes</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#64748B] dark:text-slate-400">Instructor</p>
              <p className="text-sm font-semibold text-[#172033] dark:text-white">
                {course.instructorName}
              </p>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-xs text-[#64748B] dark:text-slate-400">Enrolled Learners</p>
              <p className="text-sm font-semibold text-[#172033] dark:text-white">
                {course.enrollmentCount || 0}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <Card className="overflow-hidden">
            {course.thumbnailURL && (
              <img
                src={course.thumbnailURL}
                alt={course.title}
                referrerPolicy="no-referrer"
                className="aspect-[4/3] w-full object-cover"
              />
            )}
            <div className="p-6">
              {enrollment ? (
                <div className="mb-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#22C55E]">Enrolled</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {enrollment.progressPercentage}% complete
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-[#635BFF]"
                      style={{ width: `${enrollment.progressPercentage}%` }}
                    />
                  </div>
                </div>
              ) : (
                <p className="mb-4 text-xs text-[#64748B] dark:text-slate-400">
                  {course.certificateEnabled
                    ? 'Includes interactive assessments and a verifiable completion certificate.'
                    : 'Includes structured reading lessons and interactive exercises.'}
                </p>
              )}

              <Button
                size="lg"
                className="w-full"
                loading={enrolling}
                onClick={handleEnrollOrContinue}
              >
                {enrollment ? 'Continue Learning' : 'Enroll in Course'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Objectives, Skills, Prerequisites */}
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        <Card className="p-6 md:col-span-2">
          <h2 className="font-display text-lg font-bold text-[#172033] dark:text-white">
            What you will learn
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {(course.learningObjectives || []).map((obj, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-[#334155] dark:text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-lg font-bold text-[#172033] dark:text-white">
            Prerequisites & Skills
          </h2>
          {course.prerequisites && course.prerequisites.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Prerequisites
              </p>
              <ul className="mt-2 space-y-1.5 text-sm text-[#334155] dark:text-slate-300">
                {course.prerequisites.map((p, idx) => (
                  <li key={idx}>• {p}</li>
                ))}
              </ul>
            </div>
          )}
          {course.skills && course.skills.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Skills Covered
              </p>
              <p className="mt-2 text-sm text-[#172033] dark:text-slate-200">
                {course.skills.join(' · ')}
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Tabs: Curriculum vs Community Forum */}
      <div className="mt-12 border-b border-slate-200 dark:border-slate-800">
        <div className="flex gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('curriculum')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'curriculum'
                ? 'border-[#635BFF] text-[#635BFF]'
                : 'border-transparent text-[#64748B] hover:text-[#172033] dark:hover:text-white'
            }`}
          >
            Curriculum Outline ({lessons.length} lessons)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('discussions')}
            className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'discussions'
                ? 'border-[#635BFF] text-[#635BFF]'
                : 'border-transparent text-[#64748B] hover:text-[#172033] dark:hover:text-white'
            }`}
          >
            Community Discussions ({discussions.length})
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        {activeTab === 'curriculum' ? (
          <div className="space-y-4">
            {chapters.map((chapter, cIdx) => {
              const chapterLessons = lessons.filter((l) => l.chapterId === chapter.id);
              return (
                <Card key={chapter.id} className="overflow-hidden">
                  <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-900/80">
                    <p className="text-xs font-medium text-[#635BFF]">Chapter {cIdx + 1}</p>
                    <h3 className="mt-0.5 text-base font-semibold text-[#172033] dark:text-white">
                      {chapter.title}
                    </h3>
                    {chapter.description && (
                      <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                        {chapter.description}
                      </p>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {chapterLessons.map((lesson, lIdx) => {
                      const isDone = enrollment?.completedLessonIds.includes(lesson.id);
                      return (
                        <div
                          key={lesson.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm"
                        >
                          <div className="flex items-center gap-3">
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                            ) : (
                              <FileText className="h-4 w-4 text-[#64748B]" />
                            )}
                            <span className="font-medium text-[#172033] dark:text-slate-100">
                              {lIdx + 1}. {lesson.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                            {lesson.attachedQuizId && (
                              <span className="font-medium text-[#635BFF]">Includes Quiz</span>
                            )}
                            <span>{lesson.estimatedReadingTime} min read</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="space-y-6">
            {/* New Discussion Thread Form */}
            {firebaseUser ? (
              <Card className="p-6">
                <h3 className="text-base font-semibold text-[#172033] dark:text-white">
                  Start a Discussion or Ask a Question
                </h3>
                <form onSubmit={handleCreateThread} className="mt-4 space-y-4">
                  <Input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Discussion title / question summary..."
                    required
                  />
                  <Textarea
                    rows={3}
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    placeholder="Share insights or ask your peers and instructors..."
                    required
                  />
                  <div className="flex justify-end">
                    <Button type="submit" loading={postingThread}>
                      <Plus className="h-4 w-4" />
                      Post Discussion
                    </Button>
                  </div>
                </form>
              </Card>
            ) : (
              <Card className="p-6 text-center text-sm text-[#64748B]">
                Please <Link to="/login" className="text-[#635BFF] underline">log in</Link> to participate in course discussions.
              </Card>
            )}

            {discussions.length === 0 ? (
              <EmptyState
                icon={<MessageSquare className="h-6 w-6" />}
                title="No discussions yet"
                description="Be the first to start a conversation in this course community!"
              />
            ) : (
              <div className="space-y-4">
                {discussions.map((thread) => {
                  const isExpanded = expandedThreadId === thread.id;
                  return (
                    <Card key={thread.id} className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#64748B]">
                            <span className="font-semibold text-[#172033] dark:text-white">
                              {thread.userName}
                            </span>
                            <span className="rounded bg-[#635BFF]/10 px-1.5 py-0.5 font-mono text-[10px] capitalize text-[#635BFF]">
                              {thread.userRole}
                            </span>
                            <span>·</span>
                            <span>{formatFirestoreDate(thread.createdAt)}</span>
                          </div>
                          <h3 className="mt-2 text-base font-bold text-[#172033] dark:text-white">
                            {thread.title}
                          </h3>
                          <p className="mt-2 text-sm text-[#334155] dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                            {thread.content}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setExpandedThreadId(isExpanded ? null : thread.id)}
                          className="font-semibold text-[#635BFF] hover:underline cursor-pointer"
                        >
                          {thread.replyCount} {thread.replyCount === 1 ? 'Reply' : 'Replies'} (Click to view)
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="mt-4 space-y-3 pl-4 border-l-2 border-slate-200 dark:border-slate-800">
                          {thread.replies?.map((rep) => (
                            <div key={rep.id} className="rounded-lg bg-slate-50/70 p-3 dark:bg-slate-900/60 text-xs">
                              <div className="flex items-center gap-2 text-[#64748B]">
                                <span className="font-semibold text-[#172033] dark:text-white">{rep.userName}</span>
                                <span className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[9px] uppercase dark:bg-slate-800">
                                  {rep.userRole}
                                </span>
                                <span>·</span>
                                <span>{formatFirestoreDate(rep.createdAt)}</span>
                              </div>
                              <p className="mt-1.5 text-[#334155] dark:text-slate-300 whitespace-pre-wrap">{rep.content}</p>
                            </div>
                          ))}

                          {firebaseUser ? (
                            <div className="mt-4 flex gap-2">
                              <Input
                                value={replyContent}
                                onChange={(e) => setReplyContent(e.target.value)}
                                placeholder="Write a reply..."
                                className="h-9 text-xs"
                              />
                              <Button
                                size="sm"
                                loading={postingReply}
                                onClick={() => void handleAddReply(thread)}
                                className="h-9 px-3"
                              >
                                <Send className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <p className="text-xs text-[#64748B]">Log in to reply to this discussion.</p>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

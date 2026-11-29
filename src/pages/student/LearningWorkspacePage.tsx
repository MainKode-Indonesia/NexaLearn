import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileCheck2,
  Layers,
  Menu,
  NotebookPen,
  RotateCw,
  Save,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  getCourseById,
  listChapters,
  listLessons,
} from '../../services/courses/courseService';
import {
  getEnrollment,
  getLessonNote,
  markLessonComplete,
  saveLessonNote,
  updateLastAccessedLesson,
  updateSectionProgress,
} from '../../services/enrollments/enrollmentService';
import { getPlatformSettings } from '../../services/achievements/gamificationService';
import { askStudyBuddy, generateLessonFlashcards, type FlashcardItem } from '../../services/ai/studyBuddyService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Chapter, Course, Enrollment, Lesson, PlatformSettings } from '../../types/lms';
import { cn } from '../../utils/cn';
import { LessonRenderer } from '../../components/lessons/LessonRenderer';
import { Button, ErrorBanner, Input, Skeleton, Textarea } from '../../components/ui/Primitives';

export function LearningWorkspacePage() {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId: string }>();
  const { firebaseUser, profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});
  const [mobileCurriculumOpen, setMobileCurriculumOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [studyBuddyOpen, setStudyBuddyOpen] = useState(false);
  const [flashcardsOpen, setFlashcardsOpen] = useState(false);

  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [justCompletedMsg, setJustCompletedMsg] = useState<string | null>(null);

  // Study Buddy AI chat state
  const [chatQuery, setChatQuery] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'model'; text: string }>>([
    {
      role: 'model',
      text: "Hello! I'm your NexaLearn Study Buddy. Ask me any question about this lesson or its code blocks!",
    },
  ]);

  // Flashcards state
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [fcIndex, setFcIndex] = useState(0);
  const [fcFlipped, setFcFlipped] = useState(false);
  const [fcLoading, setFcLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!courseId || !lessonId || !firebaseUser) return;
      setLoading(true);
      setError(null);
      setJustCompletedMsg(null);
      setFlashcards([]);
      setFcIndex(0);
      setFcFlipped(false);
      try {
        const [c, chs, lss, enr, cfg, note] = await Promise.all([
          getCourseById(courseId),
          listChapters(courseId),
          listLessons(courseId, true),
          getEnrollment(firebaseUser.uid, courseId),
          getPlatformSettings(),
          getLessonNote(firebaseUser.uid, courseId, lessonId),
        ]);
        if (!mounted) return;
        setCourse(c);
        setChapters(chs);
        setLessons(lss);
        setEnrollment(enr);
        setSettings(cfg);
        setNoteContent(note);

        const activeLesson = lss.find((l) => l.id === lessonId);
        if (enr && activeLesson) {
          const activeChap = chs.find((ch) => ch.id === activeLesson.chapterId);
          void updateLastAccessedLesson(
            firebaseUser.uid,
            courseId,
            activeLesson.id,
            activeChap?.title || '',
            activeLesson.title
          );
        }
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
  }, [courseId, lessonId, firebaseUser]);

  const orderedLessons = useMemo(() => {
    const sortedChapters = [...chapters].sort((a, b) => a.order - b.order);
    const list: Lesson[] = [];
    for (const ch of sortedChapters) {
      const chLessons = lessons
        .filter((l) => l.chapterId === ch.id)
        .sort((a, b) => a.order - b.order);
      list.push(...chLessons);
    }
    for (const l of lessons) {
      if (!list.some((x) => x.id === l.id)) list.push(l);
    }
    return list;
  }, [chapters, lessons]);

  const currentIdx = orderedLessons.findIndex((l) => l.id === lessonId);
  const currentLesson = currentIdx >= 0 ? orderedLessons[currentIdx] : null;
  const prevLesson = currentIdx > 0 ? orderedLessons[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < orderedLessons.length - 1
      ? orderedLessons[currentIdx + 1]
      : null;

  const isCompleted = Boolean(
    currentLesson && enrollment?.completedLessonIds.includes(currentLesson.id)
  );

  const allCourseSectionIds = useMemo(() => {
    const ids: string[] = [];
    lessons.forEach((l) => {
      (l.contentBlocks || []).forEach((b) => {
        ids.push(`${l.id}_${b.id}`);
      });
    });
    return ids;
  }, [lessons]);

  const handleToggleSection = async (blockId: string) => {
    if (!firebaseUser || !course || !currentLesson) return;
    const sectionId = `${currentLesson.id}_${blockId}`;
    const completedSet = new Set(enrollment?.completedSectionIds || []);
    const isNowCompleted = !completedSet.has(sectionId);

    try {
      const res = await updateSectionProgress({
        userId: firebaseUser.uid,
        courseId: course.id,
        sectionId,
        completed: isNowCompleted,
        totalCourseSections: Math.max(1, allCourseSectionIds.length),
      });

      const updatedEnr = await getEnrollment(firebaseUser.uid, course.id);
      setEnrollment(updatedEnr);

      toast({
        title: isNowCompleted ? 'Section completed' : 'Section unchecked',
        description: `Course progress: ${res.progressPercentage}%`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Progress update failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    }
  };

  const handleMarkComplete = async () => {
    if (!firebaseUser || !profile || !course || !currentLesson) return;
    setCompleting(true);
    try {
      const activeChapter = chapters.find((ch) => ch.id === currentLesson.chapterId);
      const res = await markLessonComplete({
        userId: firebaseUser.uid,
        userRole: profile.role,
        userName: profile.displayName,
        course,
        lessonId: currentLesson.id,
        lessonTitle: currentLesson.title,
        chapterTitle: activeChapter?.title || '',
        totalPublishedLessons: orderedLessons.length,
        xpPerLesson: settings?.xpPerLesson ?? 35,
        xpPerCourseComplete: settings?.xpPerCourseComplete ?? 200,
        cloudFunctionsEnabled: settings?.cloudFunctionsEnabled,
      });

      const updatedEnr = await getEnrollment(firebaseUser.uid, course.id);
      setEnrollment(updatedEnr);

      if (res.alreadyCompleted) {
        toast({ title: 'Lesson already completed', variant: 'info' });
      } else {
        const msg = res.courseCompleted
          ? `Course complete! +${res.xpEarned} XP earned.`
          : `Lesson complete! +${res.xpEarned} XP recorded.`;
        setJustCompletedMsg(msg);
        toast({
          title: res.courseCompleted ? 'Course Completed' : 'Lesson Completed',
          description: msg,
          variant: 'success',
        });
      }
    } catch (err) {
      toast({
        title: 'Could not update progress',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setCompleting(false);
    }
  };

  const handleSaveNote = async () => {
    if (!firebaseUser || !courseId || !lessonId) return;
    setSavingNote(true);
    try {
      await saveLessonNote(firebaseUser.uid, courseId, lessonId, noteContent);
      toast({ title: 'Markdown study notes saved to Firestore', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Note save failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setSavingNote(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatQuery.trim() || !currentLesson) return;
    const q = chatQuery.trim();
    setChatQuery('');
    setChatMessages((prev) => [...prev, { role: 'user', text: q }]);
    setChatLoading(true);

    const lessonText = (currentLesson.contentBlocks || [])
      .map((b) => `${b.title || ''} ${b.content || ''}`)
      .join('\n');

    try {
      const answer = await askStudyBuddy({
        lessonTitle: currentLesson.title,
        lessonContentText: lessonText,
        userQuery: q,
        chatHistory: chatMessages,
      });
      setChatMessages((prev) => [...prev, { role: 'model', text: answer }]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { role: 'model', text: `Error: ${err instanceof Error ? err.message : String(err)}` },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateFlashcards = async () => {
    if (!currentLesson) return;
    setFcLoading(true);
    const lessonText = (currentLesson.contentBlocks || [])
      .map((b) => `${b.title || ''} ${b.content || ''}`)
      .join('\n');

    try {
      const cards = await generateLessonFlashcards({
        lessonTitle: currentLesson.title,
        lessonContentText: lessonText,
      });
      setFlashcards(cards);
      setFcIndex(0);
      setFcFlipped(false);
      setFlashcardsOpen(true);
      toast({ title: 'AI Flashcards generated!', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Flashcard generation failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setFcLoading(false);
    }
  };

  const curriculumSidebar = (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 p-5 dark:border-slate-800">
        <Link
          to="/my-learning"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          My Learning
        </Link>
        <h2 className="mt-2 font-display text-sm font-bold text-[#172033] dark:text-white">
          {course?.title || 'Course Curriculum'}
        </h2>
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs tabular-nums">
            <span className="text-[#64748B]">Progress</span>
            <span className="font-semibold text-[#635BFF]">
              {enrollment?.progressPercentage ?? 0}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-[#635BFF] transition-all duration-300"
              style={{ width: `${enrollment?.progressPercentage ?? 0}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {chapters.map((ch) => {
          const chLessons = orderedLessons.filter((l) => l.chapterId === ch.id);
          const isCollapsed = collapsedChapters[ch.id];
          return (
            <div key={ch.id} className="rounded-lg">
              <button
                type="button"
                onClick={() =>
                  setCollapsedChapters((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }))
                }
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#172033] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="truncate">{ch.title}</span>
                {isCollapsed ? (
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#64748B]" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
                )}
              </button>

              {!isCollapsed && (
                <div className="mt-1 space-y-1 pl-1">
                  {chLessons.map((ls) => {
                    const active = ls.id === lessonId;
                    const done = enrollment?.completedLessonIds.includes(ls.id);
                    return (
                      <Link
                        key={ls.id}
                        to={`/learn/${courseId}/${ls.id}`}
                        onClick={() => setMobileCurriculumOpen(false)}
                        className={cn(
                          'flex items-start gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors',
                          active
                            ? 'bg-[#635BFF]/10 font-semibold text-[#635BFF]'
                            : 'text-[#64748B] hover:bg-slate-100 hover:text-[#172033] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                        )}
                      >
                        {done ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
                        ) : (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-slate-300 dark:bg-slate-700" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate">{ls.title}</p>
                          <p className="mt-0.5 text-[11px] opacity-80">
                            {ls.estimatedReadingTime} min
                            {ls.attachedQuizId ? ' · Quiz' : ''}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-8">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <ErrorBanner message={error} />
      </div>
    );
  }

  if (!course || !currentLesson) {
    return (
      <div className="mx-auto max-w-3xl p-12 text-center">
        <h1 className="text-xl font-bold">Lesson not found</h1>
        <Link to="/my-learning" className="mt-4 inline-block text-sm text-[#635BFF] underline">
          Return to My Learning
        </Link>
      </div>
    );
  }

  if (!enrollment) {
    return (
      <div className="mx-auto my-16 max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-bold text-[#172033] dark:text-white">Enrollment Required</h1>
        <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
          Enroll in {course.title} first to access the reading workspace and save progress.
        </p>
        <div className="mt-6">
          <Link to={`/courses/${course.slug}`}>
            <Button>Go to Course Page</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#172033] dark:bg-[#0B1120] dark:text-slate-100">
      {/* Desktop Left Curriculum Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <div className="sticky top-0 h-screen">{curriculumSidebar}</div>
      </aside>

      {/* Mobile Curriculum Drawer */}
      {mobileCurriculumOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileCurriculumOpen(false)}
          />
          <aside className="relative z-10 w-80 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMobileCurriculumOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400"
              aria-label="Close curriculum"
            >
              <X className="h-5 w-5" />
            </button>
            {curriculumSidebar}
          </aside>
        </div>
      )}

      {/* Main Reading Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-8 dark:border-slate-800 dark:bg-slate-900/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileCurriculumOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 lg:hidden dark:border-slate-800"
              aria-label="Open curriculum"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate text-xs font-medium text-[#64748B] dark:text-slate-400">
              {course.title} · {currentLesson.title}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              loading={fcLoading}
              onClick={() => void handleGenerateFlashcards()}
            >
              <Layers className="h-3.5 w-3.5 text-[#635BFF]" />
              AI Flashcards
            </Button>
            <Button
              size="sm"
              variant={studyBuddyOpen ? 'primary' : 'outline'}
              onClick={() => {
                setStudyBuddyOpen((v) => !v);
                if (notesOpen) setNotesOpen(false);
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#635BFF] dark:text-[#8B85FF]" />
              Study Buddy AI
            </Button>
            <Button
              size="sm"
              variant={notesOpen ? 'secondary' : 'outline'}
              onClick={() => {
                setNotesOpen((v) => !v);
                if (studyBuddyOpen) setStudyBuddyOpen(false);
              }}
            >
              <NotebookPen className="h-3.5 w-3.5" />
              Personal Notes
            </Button>
          </div>
        </header>

        <div className="flex flex-1">
          <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-8">
            <div className="mb-8 border-b border-slate-200 pb-6 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {currentLesson.estimatedReadingTime} min read
                </span>
                {isCompleted && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-[#22C55E]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Completed
                    </span>
                  </>
                )}
              </div>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#172033] dark:text-white">
                {currentLesson.title}
              </h1>
              {currentLesson.description && (
                <p className="mt-2 text-base text-[#64748B] dark:text-slate-400">
                  {currentLesson.description}
                </p>
              )}
            </div>

            {justCompletedMsg && (
              <div className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                <Sparkles className="h-5 w-5 shrink-0 text-[#22C55E]" />
                <span>{justCompletedMsg}</span>
              </div>
            )}

            {/* Section Progress Tracker Banner */}
            <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[#64748B]">Real-time Section Progress Tracker</span>
                <span className="font-mono text-[#635BFF]">
                  {enrollment.progressPercentage}% Complete
                </span>
              </div>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Check off sections as you read to update your progress in Firestore in real time.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(currentLesson.contentBlocks || []).map((block, idx) => {
                  const sId = `${currentLesson.id}_${block.id}`;
                  const done = enrollment.completedSectionIds?.includes(sId);
                  const label =
                    block.type === 'heading'
                      ? block.content
                      : `Section ${idx + 1} (${block.type})`;
                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => void handleToggleSection(block.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                        done
                          ? 'border-[#22C55E]/40 bg-green-50 text-[#22C55E] dark:bg-green-950/30'
                          : 'border-slate-200 bg-slate-50 text-[#64748B] hover:border-[#635BFF] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300'
                      )}
                    >
                      {done ? <Check className="h-3 w-3" /> : <span className="h-2 w-2 rounded-full bg-slate-400" />}
                      <span className="max-w-[160px] truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <LessonRenderer blocks={currentLesson.contentBlocks} />

            {/* Attached Quiz Callout */}
            {currentLesson.attachedQuizId && (
              <div className="mt-10 flex flex-col gap-4 rounded-xl border border-[#635BFF]/30 bg-[#635BFF]/5 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#635BFF]">
                    Lesson Assessment
                  </p>
                  <p className="mt-1 text-base font-bold text-[#172033] dark:text-white">
                    Ready to test what you read?
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                    Complete the interactive quiz to earn XP and verify comprehension.
                  </p>
                </div>
                <Link
                  to={`/quiz/${currentLesson.attachedQuizId}?courseId=${course.id}&lessonId=${currentLesson.id}`}
                >
                  <Button>
                    <FileCheck2 className="h-4 w-4" />
                    Take Quiz
                  </Button>
                </Link>
              </div>
            )}

            {/* Learning Navigation Footer */}
            <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6 dark:border-slate-800">
              <Button
                variant="outline"
                disabled={!prevLesson}
                onClick={() => prevLesson && navigate(`/learn/${course.id}/${prevLesson.id}`)}
              >
                <ArrowLeft className="h-4 w-4" />
                Previous Lesson
              </Button>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant={isCompleted ? 'outline' : 'primary'}
                  loading={completing}
                  onClick={handleMarkComplete}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isCompleted ? 'Completed' : 'Mark as Complete'}
                </Button>

                {nextLesson && (
                  <Button
                    variant="secondary"
                    onClick={() => navigate(`/learn/${course.id}/${nextLesson.id}`)}
                  >
                    Next Lesson
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </main>

          {/* Study Buddy AI Chat Panel */}
          {studyBuddyOpen && (
            <aside className="w-96 shrink-0 border-l border-slate-200 bg-white p-5 hidden xl:flex xl:flex-col dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#635BFF]/10 text-[#635BFF]">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                      Study Buddy AI
                    </h3>
                    <p className="text-[11px] text-[#64748B]">Contextual lesson tutor</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStudyBuddyOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="my-3 flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
                {chatMessages.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      'rounded-xl p-3 leading-relaxed',
                      msg.role === 'user'
                        ? 'ml-6 bg-[#635BFF] text-white'
                        : 'mr-6 bg-slate-100 text-[#172033] dark:bg-slate-800 dark:text-slate-100'
                    )}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  </div>
                ))}
                {chatLoading && (
                  <div className="mr-6 rounded-xl bg-slate-100 p-3 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <span className="inline-block animate-pulse">Thinking...</span>
                  </div>
                )}
              </div>

              <form onSubmit={handleSendChat} className="mt-2 flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <Input
                  value={chatQuery}
                  onChange={(e) => setChatQuery(e.target.value)}
                  placeholder="Ask about this lesson..."
                  className="text-xs h-9"
                />
                <Button type="submit" size="sm" loading={chatLoading} className="h-9 px-3">
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </form>
            </aside>
          )}

          {/* Personal Notes Sidebar */}
          {notesOpen && (
            <aside className="w-80 shrink-0 border-l border-slate-200 bg-white p-5 hidden xl:flex xl:flex-col dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                  Personal Study Notes
                </h3>
                <button
                  type="button"
                  onClick={() => setNotesOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Write & save markdown-formatted notes associated with this lesson ID in Firestore.
              </p>
              <Textarea
                rows={14}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="# My Notes&#10;- Key concept: ...&#10;- `code snippet`"
                className="mt-4 flex-1 font-mono text-xs"
              />
              <Button
                className="mt-4 w-full"
                size="sm"
                loading={savingNote}
                onClick={handleSaveNote}
              >
                <Save className="h-3.5 w-3.5" />
                Save Notes to Firestore
              </Button>
            </aside>
          )}
        </div>
      </div>

      {/* AI Flashcards Review Modal */}
      {flashcardsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Layers className="h-5 w-5 text-[#635BFF]" />
                <h3 className="text-base font-bold">AI Flashcards Review</h3>
              </div>
              <button
                type="button"
                onClick={() => setFlashcardsOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {flashcards.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#64748B]">No flashcards available.</div>
            ) : (
              <div className="my-6 space-y-6">
                <div className="flex justify-between text-xs font-medium text-[#64748B]">
                  <span>Card {fcIndex + 1} of {flashcards.length}</span>
                  <span>Click card to flip</span>
                </div>

                <div
                  onClick={() => setFcFlipped((v) => !v)}
                  className="flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center transition-all hover:border-[#635BFF] dark:border-slate-800 dark:bg-slate-950"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#635BFF]">
                    {fcFlipped ? 'Answer' : 'Question'}
                  </p>
                  <p className="mt-4 text-base font-medium text-[#172033] dark:text-slate-100">
                    {fcFlipped ? flashcards[fcIndex]?.back : flashcards[fcIndex]?.front}
                  </p>
                  <p className="mt-6 text-[11px] text-slate-400">
                    (Click anywhere on card to flip)
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={fcIndex === 0}
                    onClick={() => {
                      setFcIndex((i) => Math.max(0, i - 1));
                      setFcFlipped(false);
                    }}
                  >
                    Previous
                  </Button>
                  <button
                    type="button"
                    onClick={() => setFcFlipped((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#635BFF] hover:underline"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Flip Card
                  </button>
                  <Button
                    size="sm"
                    disabled={fcIndex === flashcards.length - 1}
                    onClick={() => {
                      setFcIndex((i) => Math.min(flashcards.length - 1, i + 1));
                      setFcFlipped(false);
                    }}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

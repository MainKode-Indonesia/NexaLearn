import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, Edit, Plus, Save, Trash2 } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { listAllCoursesAdmin, listLessons } from '../../services/courses/courseService';
import {
  deleteQuiz,
  gradePendingAttemptStaff,
  listAllQuizAttemptsAdmin,
  listQuestionsAdmin,
  listQuizzes,
  saveQuiz,
} from '../../services/quizzes/quizService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Course, FeedbackMode, Lesson, Question, Quiz, QuizAttempt } from '../../types/lms';
import { formatFirestoreDate } from '../../utils/cn';
import {
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  ErrorBanner,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '../../components/ui/Primitives';

export function AdminQuizzesPage() {
  const { toast } = useToast();

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [pendingAttempts, setPendingAttempts] = useState<QuizAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Quiz | null>(null);

  // Quiz editor form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseId, setCourseId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [passingScore, setPassingScore] = useState(70);
  const [timeLimit, setTimeLimit] = useState(0);
  const [maxAttempts, setMaxAttempts] = useState(0);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [allowPrevious, setAllowPrevious] = useState(true);
  const [feedbackMode, setFeedbackMode] = useState<FeedbackMode>('after_submit');
  const [xpReward, setXpReward] = useState(75);
  const [status, setStatus] = useState<'draft' | 'published'>('published');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [qList, cList, bank, attempts] = await Promise.all([
        listQuizzes(true),
        listAllCoursesAdmin(),
        listQuestionsAdmin(),
        listAllQuizAttemptsAdmin(),
      ]);
      setQuizzes(qList);
      setCourses(cList);
      setQuestions(bank);
      setPendingAttempts(attempts.filter((a) => a.status === 'pending_grading'));
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (!courseId) {
      setLessons([]);
      return;
    }
    listLessons(courseId, false).then(setLessons).catch(() => setLessons([]));
  }, [courseId]);

  const loadIntoForm = (quiz: Quiz) => {
    setEditingId(quiz.id);
    setTitle(quiz.title);
    setDescription(quiz.description || '');
    setCourseId(quiz.courseId || '');
    setLessonId(quiz.lessonId || '');
    setSelectedQuestionIds(quiz.questionIds || []);
    setPassingScore(quiz.passingScore);
    setTimeLimit(quiz.timeLimit);
    setMaxAttempts(quiz.maxAttempts);
    setShuffleQuestions(quiz.shuffleQuestions);
    setShuffleOptions(quiz.shuffleOptions);
    setAllowPrevious(quiz.allowPrevious !== false);
    setFeedbackMode(quiz.feedbackMode);
    setXpReward(quiz.xpReward);
    setStatus(quiz.status);
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCourseId('');
    setLessonId('');
    setSelectedQuestionIds([]);
    setPassingScore(70);
    setTimeLimit(0);
    setMaxAttempts(0);
    setShuffleQuestions(false);
    setShuffleOptions(false);
    setAllowPrevious(true);
    setFeedbackMode('after_submit');
    setXpReward(75);
    setStatus('published');
  };

  const toggleQuestion = (qId: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || selectedQuestionIds.length === 0) {
      toast({
        title: 'Missing fields',
        description: 'Enter a quiz title and select at least one question.',
        variant: 'error',
      });
      return;
    }
    setSaving(true);
    try {
      await saveQuiz(editingId, {
        title,
        description,
        courseId: courseId || null,
        lessonId: lessonId || null,
        questionIds: selectedQuestionIds,
        passingScore: Number(passingScore),
        timeLimit: Number(timeLimit),
        maxAttempts: Number(maxAttempts),
        shuffleQuestions,
        shuffleOptions,
        allowPrevious,
        feedbackMode,
        xpReward: Number(xpReward),
        status,
      });
      toast({ title: editingId ? 'Quiz updated' : 'Quiz created', variant: 'success' });
      resetForm();
      await loadData();
    } catch (err) {
      toast({ title: 'Save failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteQuiz(deleteTarget.id);
      setDeleteTarget(null);
      toast({ title: 'Quiz deleted', variant: 'info' });
      await loadData();
    } catch (err) {
      toast({ title: 'Delete failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const handleGradePending = async (attempt: QuizAttempt) => {
    setGradingId(attempt.id);
    try {
      const graded = await gradePendingAttemptStaff(attempt);
      setPendingAttempts((prev) => prev.filter((a) => a.id !== attempt.id));
      toast({
        title: 'Attempt graded',
        description: `Scored ${graded.percentage}% (${graded.passed ? 'Passed' : 'Not passed'})`,
        variant: 'success',
      });
    } catch (err) {
      toast({ title: 'Grading failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setGradingId(null);
    }
  };

  const totalPointsSelected = useMemo(
    () =>
      questions
        .filter((q) => selectedQuestionIds.includes(q.id))
        .reduce((sum, q) => sum + Number(q.points || 1), 0),
    [questions, selectedQuestionIds]
  );

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (error) return <ErrorBanner message={error} onRetry={() => void loadData()} />;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            Quiz Builder & Grading Queue
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Assemble assessments from the Question Bank and grade pending submissions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/admin/questions">
            <Button variant="outline">Manage Question Bank ({questions.length})</Button>
          </Link>
          <Button onClick={resetForm}>
            <Plus className="h-4 w-4" />
            New Quiz
          </Button>
        </div>
      </div>

      {pendingAttempts.length > 0 && (
        <Card className="border-[#F59E0B]/40 bg-amber-50/50 p-5 dark:bg-amber-950/20">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
            <Clock className="h-4 w-4 text-[#F59E0B]" />
            Pending Student Submissions ({pendingAttempts.length})
          </div>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-300">
            Submitted while server Cloud Functions are disabled. Click Grade Now to score against secured answer keys.
          </p>
          <div className="mt-4 divide-y divide-amber-200/60 dark:divide-amber-900/40">
            {pendingAttempts.map((att) => (
              <div key={att.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <p className="font-medium">{att.quizTitle || att.quizId}</p>
                  <p className="font-mono text-xs text-[#64748B]">
                    User: {att.userId} · Attempt #{att.attemptNumber} · {formatFirestoreDate(att.submittedAt)}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleGradePending(att)}
                  loading={gradingId === att.id}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Grade Now
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Existing Quizzes */}
        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-sm font-semibold">Configured Quizzes ({quizzes.length})</h2>
          {quizzes.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="No quizzes yet"
              description="Create your first quiz using the builder on the right."
            />
          ) : (
            quizzes.map((q) => (
              <Card key={q.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#172033] dark:text-white">{q.title}</p>
                    <p className="mt-1 font-mono text-xs tabular-nums text-[#64748B]">
                      {q.questionIds.length} questions · Pass {q.passingScore}% · +{q.xpReward} XP ·{' '}
                      <span className={q.status === 'published' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                        {q.status}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => loadIntoForm(q)}
                      className="rounded p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#635BFF] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(q)}
                      className="rounded p-1.5 text-[#64748B] hover:bg-red-50 hover:text-[#EF4444] dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        {/* Quiz Editor */}
        <form onSubmit={handleSave} className="lg:col-span-7">
          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">
              {editingId ? 'Edit Quiz' : 'Create Quiz'}
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Quiz Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., TypeScript Systems Mastery Check"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Description</label>
                <Textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Associated Course</label>
                <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                  <option value="">Standalone / Unassigned</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Associated Lesson</label>
                <Select value={lessonId} onChange={(e) => setLessonId(e.target.value)} disabled={!courseId}>
                  <option value="">Course-level quiz</option>
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Passing %</label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Time Limit (min, 0=none)</label>
                <Input
                  type="number"
                  min={0}
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Max Attempts (0=∞)</label>
                <Input
                  type="number"
                  min={0}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">XP Reward</label>
                <Input
                  type="number"
                  min={0}
                  value={xpReward}
                  onChange={(e) => setXpReward(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Feedback Mode</label>
                <Select
                  value={feedbackMode}
                  onChange={(e) => setFeedbackMode(e.target.value as FeedbackMode)}
                >
                  <option value="after_submit">After Submission (Detailed Review)</option>
                  <option value="immediate">Immediate Feedback</option>
                  <option value="final_only">Score Summary Only</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Status</label>
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={(e) => setShuffleQuestions(e.target.checked)}
                  className="h-4 w-4 accent-[#635BFF]"
                />
                <span>Shuffle questions</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shuffleOptions}
                  onChange={(e) => setShuffleOptions(e.target.checked)}
                  className="h-4 w-4 accent-[#635BFF]"
                />
                <span>Shuffle options</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPrevious}
                  onChange={(e) => setAllowPrevious(e.target.checked)}
                  className="h-4 w-4 accent-[#635BFF]"
                />
                <span>Allow previous navigation</span>
              </label>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Select Questions ({selectedQuestionIds.length} selected · {totalPointsSelected} pts)
                </label>
              </div>
              <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                {questions.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No questions in Question Bank yet.</p>
                ) : (
                  questions.map((q) => {
                    const checked = selectedQuestionIds.includes(q.id);
                    return (
                      <label
                        key={q.id}
                        className={`flex items-start gap-2.5 rounded-lg p-2 text-xs cursor-pointer ${
                          checked ? 'bg-[#635BFF]/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQuestion(q.id)}
                          className="mt-0.5 h-4 w-4 accent-[#635BFF]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#172033] dark:text-slate-100">{q.content}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {q.questionType} · {q.difficulty} · {q.points} pts
                          </p>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel Edit
                </Button>
              )}
              <Button type="submit" loading={saving}>
                <Save className="h-4 w-4" />
                {editingId ? 'Save Quiz' : 'Create Quiz'}
              </Button>
            </div>
          </Card>
        </form>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Quiz"
        description={`Delete quiz "${deleteTarget?.title}"?`}
        confirmLabel="Delete Quiz"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

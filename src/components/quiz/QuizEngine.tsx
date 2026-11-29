import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Flag,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { Question, Quiz, QuizAttempt } from '../../types/lms';
import { cn } from '../../utils/cn';
import { Button, Card, Input, Select } from '../ui/Primitives';

interface QuizEngineProps {
  quiz: Quiz;
  questions: Question[];
  previousAttempts: QuizAttempt[];
  isStaff: boolean;
  cloudFunctionsEnabled?: boolean;
  onSubmitQuiz: (answers: Record<string, unknown>, timeSpent: number, startedAtMs: number) => Promise<{
    attempt: QuizAttempt;
    usedCloudFunction: boolean;
  }>;
  onReturnToLesson?: () => void;
}

export function QuizEngine({
  quiz,
  questions,
  previousAttempts,
  isStaff,
  cloudFunctionsEnabled,
  onSubmitQuiz,
  onReturnToLesson,
}: QuizEngineProps) {
  const orderedQuestions = useMemo(() => {
    const list = [...questions];
    if (quiz.shuffleQuestions) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    return list;
  }, [questions, quiz.shuffleQuestions]);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [startedAtMs, setStartedAtMs] = useState(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittedAttempt, setSubmittedAttempt] = useState<QuizAttempt | null>(null);
  const [usedCloudFunction, setUsedCloudFunction] = useState(false);

  const attemptsRemaining =
    quiz.maxAttempts > 0 ? Math.max(0, quiz.maxAttempts - previousAttempts.length) : Infinity;

  useEffect(() => {
    if (submittedAttempt) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [submittedAttempt]);

  const totalTimeLimitSeconds = quiz.timeLimit > 0 ? quiz.timeLimit * 60 : 0;
  const remainingSeconds =
    totalTimeLimitSeconds > 0 ? Math.max(0, totalTimeLimitSeconds - elapsedSeconds) : null;

  useEffect(() => {
    if (remainingSeconds === 0 && !submittedAttempt && !submitting) {
      void handleFinalSubmit(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds]);

  const currentQuestion = orderedQuestions[currentIdx];

  const isAnswered = (q: Question) => {
    const val = answers[q.id];
    if (val === undefined || val === null) return false;
    if (typeof val === 'string') return val.trim().length > 0;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') {
      const obj = val as Record<string, string>;
      return Object.keys(obj).length > 0 && Object.values(obj).every(Boolean);
    }
    return true;
  };

  const setAnswer = (qId: string, val: unknown) => {
    setValidationError(null);
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  };

  const handleFinalSubmit = async (force = false) => {
    if (!force) {
      const missing = orderedQuestions.filter((q) => !isAnswered(q));
      if (missing.length > 0) {
        setValidationError(
          `Please answer all questions before submitting (${missing.length} unanswered).`
        );
        return;
      }
    }

    setSubmitting(true);
    setValidationError(null);
    try {
      const res = await onSubmitQuiz(answers, elapsedSeconds, startedAtMs);
      setSubmittedAttempt(res.attempt);
      setUsedCloudFunction(res.usedCloudFunction);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setAnswers({});
    setFlagged({});
    setCurrentIdx(0);
    setElapsedSeconds(0);
    setStartedAtMs(Date.now());
    setSubmittedAttempt(null);
    setValidationError(null);
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (attemptsRemaining === 0 && !submittedAttempt) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-xl font-bold text-[#172033] dark:text-white">Maximum Attempts Reached</h2>
        <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
          You have used all {quiz.maxAttempts} allowed attempts for this assessment.
        </p>
        {onReturnToLesson && (
          <div className="mt-6">
            <Button onClick={onReturnToLesson}>Return to Lesson</Button>
          </div>
        )}
      </Card>
    );
  }

  if (submittedAttempt) {
    const isPending = submittedAttempt.status === 'pending_grading';
    return (
      <div className="space-y-6">
        <Card className="p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#635BFF]">
                {isPending ? 'Submission Recorded' : 'Assessment Result'}
              </p>
              <h2 className="mt-1 text-3xl font-bold text-[#172033] dark:text-white tabular-nums">
                {isPending
                  ? 'Pending Server or Instructor Grading'
                  : `Your result: ${submittedAttempt.percentage}%`}
              </h2>
              <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
                {isPending
                  ? 'Your answers were saved securely in Firestore. Because answer keys are protected from student browsers and Cloud Functions are not deployed yet, an instructor or Cloud Function must grade this attempt.'
                  : submittedAttempt.passed
                  ? 'You passed the quiz! Your progress and XP have been updated.'
                  : `Passing score is ${quiz.passingScore}%. Review the explanations below and try again.`}
              </p>
            </div>

            {!isPending && (
              <div className="flex shrink-0 items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
                {submittedAttempt.passed ? (
                  <CheckCircle2 className="h-9 w-9 text-[#22C55E]" />
                ) : (
                  <XCircle className="h-9 w-9 text-[#EF4444]" />
                )}
                <div className="tabular-nums">
                  <p className="text-xs text-[#64748B] dark:text-slate-400">Score</p>
                  <p className="text-xl font-bold text-[#172033] dark:text-white">
                    {submittedAttempt.score} / {submittedAttempt.maxScore}
                  </p>
                  <p className="text-xs font-medium text-[#635BFF]">
                    +{submittedAttempt.xpAwarded} XP · {formatTimer(submittedAttempt.timeSpent)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {attemptsRemaining > 1 && (
              <Button variant="outline" onClick={handleRetry}>
                <RotateCcw className="h-4 w-4" />
                Retry Quiz
              </Button>
            )}
            {onReturnToLesson && (
              <Button onClick={onReturnToLesson}>Return to Lesson</Button>
            )}
          </div>
        </Card>

        {submittedAttempt.questionResults && submittedAttempt.questionResults.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-[#172033] dark:text-white">
              Question-by-Question Review
            </h3>
            {submittedAttempt.questionResults.map((res, idx) => (
              <Card key={res.questionId} className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      Question {idx + 1} · {res.earnedPoints}/{res.maxPoints} pts
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#172033] dark:text-slate-100">
                      {res.questionContent}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'text-xs font-semibold shrink-0',
                      res.isCorrect ? 'text-[#22C55E]' : 'text-[#EF4444]'
                    )}
                  >
                    {res.isCorrect ? 'Correct' : 'Incorrect'}
                  </span>
                </div>
                <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                    <span className="font-medium text-[#64748B]">Your answer: </span>
                    <span className="text-[#172033] dark:text-slate-200">
                      {typeof res.userAnswer === 'object'
                        ? JSON.stringify(res.userAnswer)
                        : String(res.userAnswer ?? '—')}
                    </span>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                    <span className="font-medium text-[#64748B]">Correct answer: </span>
                    <span className="text-[#22C55E]">{res.correctAnswer}</span>
                  </div>
                </div>
                {res.explanation && (
                  <p className="mt-3 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                    <strong className="text-[#172033] dark:text-slate-200">Explanation: </strong>
                    {res.explanation}
                  </p>
                )}
              </Card>
            ))}
          </div>
        )}

        {!usedCloudFunction && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-slate-700 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-slate-300">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
            <div>
              <p className="font-semibold">Quiz Security Mode Notice</p>
              <p className="mt-0.5">
                {cloudFunctionsEnabled
                  ? 'Cloud Functions fallback occurred. Verify `gradeQuizAttempt` is deployed.'
                  : isStaff
                  ? 'Staff preview scoring ran client-side against protected answer keys. Deploy the included `functions/` Cloud Functions on Firebase Blaze plan for full server-side student grading.'
                  : 'Answer keys are isolated on Firestore and hidden from student clients. Deploy the included `functions/` Cloud Functions for automated instant server-side grading.'}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[#64748B]">This quiz currently has no questions configured.</p>
      </Card>
    );
  }

  const progressPct = Math.round(((currentIdx + 1) / orderedQuestions.length) * 100);
  const currentAnswer = answers[currentQuestion.id];

  // For ordering question type, initialize array if empty
  const orderingItems =
    currentQuestion.questionType === 'ordering'
      ? Array.isArray(currentAnswer)
        ? (currentAnswer as string[])
        : currentQuestion.options || []
      : [];

  const moveOrderingItem = (from: number, to: number) => {
    const next = [...orderingItems];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setAnswer(currentQuestion.id, next);
  };

  return (
    <div className="space-y-6">
      {/* Header status strip */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#172033] dark:text-white">{quiz.title}</h1>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Question {currentIdx + 1} of {orderedQuestions.length} · Passing score: {quiz.passingScore}% ·{' '}
              {quiz.xpReward} XP reward
            </p>
          </div>
          <div className="flex items-center gap-3 tabular-nums">
            {remainingSeconds !== null ? (
              <div
                className={cn(
                  'flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold',
                  remainingSeconds < 60
                    ? 'border-[#EF4444]/40 text-[#EF4444]'
                    : 'border-slate-200 text-[#172033] dark:border-slate-800 dark:text-slate-200'
                )}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(remainingSeconds)}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#64748B]">
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(elapsedSeconds)}
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setFlagged((prev) => ({
                  ...prev,
                  [currentQuestion.id]: !prev[currentQuestion.id],
                }))
              }
              className={flagged[currentQuestion.id] ? 'text-[#F59E0B]' : ''}
            >
              <Flag className="h-4 w-4" />
              {flagged[currentQuestion.id] ? 'Flagged' : 'Flag'}
            </Button>
          </div>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-[#635BFF] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Question Jump Navigator */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {orderedQuestions.map((q, idx) => {
            const answered = isAnswered(q);
            const isFlag = flagged[q.id];
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={cn(
                  'h-8 w-8 rounded-md border text-xs font-medium tabular-nums transition-colors cursor-pointer',
                  idx === currentIdx
                    ? 'border-[#635BFF] bg-[#635BFF] text-white'
                    : isFlag
                    ? 'border-[#F59E0B] bg-amber-50 text-[#F59E0B] dark:bg-amber-950/30'
                    : answered
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-[#64748B] dark:border-slate-800 dark:bg-slate-950'
                )}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Active Question */}
      <Card className="p-6 sm:p-8">
        <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
          <span className="capitalize">
            {currentQuestion.questionType.replace('_', ' ')} · {currentQuestion.difficulty}
          </span>
          <span className="font-mono tabular-nums">{currentQuestion.points} pts</span>
        </div>

        <h2 className="mt-3 text-lg font-semibold leading-relaxed text-[#172033] dark:text-white">
          {currentQuestion.content}
        </h2>

        {currentQuestion.imageURL && (
          <img
            src={currentQuestion.imageURL}
            alt="Question illustration"
            referrerPolicy="no-referrer"
            className="mt-4 max-h-64 rounded-lg border border-slate-200 object-contain dark:border-slate-800"
          />
        )}

        {currentQuestion.codeSnippet && (
          <pre className="mt-4 overflow-x-auto rounded-lg bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{currentQuestion.codeSnippet}</code>
          </pre>
        )}

        <div className="mt-6 space-y-3">
          {(currentQuestion.questionType === 'single_choice' ||
            currentQuestion.questionType === 'true_false' ||
            currentQuestion.questionType === 'scenario') &&
            (currentQuestion.options || []).map((opt, idx) => {
              const selected = currentAnswer === opt;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAnswer(currentQuestion.id, opt)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg border px-4 py-3.5 text-left text-sm transition-colors cursor-pointer',
                    selected
                      ? 'border-[#635BFF] bg-[#635BFF]/8 text-[#172033] dark:text-white'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                      selected ? 'border-[#635BFF] bg-[#635BFF]' : 'border-slate-300 dark:border-slate-700'
                    )}
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-white" />}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}

          {currentQuestion.questionType === 'multiple_choice' &&
            (currentQuestion.options || []).map((opt, idx) => {
              const selectedArr = Array.isArray(currentAnswer) ? (currentAnswer as string[]) : [];
              const checked = selectedArr.includes(opt);
              const toggle = () => {
                const next = checked
                  ? selectedArr.filter((x) => x !== opt)
                  : [...selectedArr, opt];
                setAnswer(currentQuestion.id, next);
              };
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={toggle}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg border px-4 py-3.5 text-left text-sm transition-colors cursor-pointer',
                    checked
                      ? 'border-[#635BFF] bg-[#635BFF]/8 text-[#172033] dark:text-white'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950'
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    readOnly
                    className="h-4 w-4 rounded accent-[#635BFF]"
                  />
                  <span>{opt}</span>
                </button>
              );
            })}

          {(currentQuestion.questionType === 'fill_blank' ||
            currentQuestion.questionType === 'short_answer') && (
            <div>
              <label className="mb-2 block text-xs font-medium text-[#64748B]">
                Type your answer below
              </label>
              <Input
                value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                onChange={(e) => setAnswer(currentQuestion.id, e.target.value)}
                placeholder="Enter your answer..."
              />
            </div>
          )}

          {currentQuestion.questionType === 'ordering' && (
            <div className="space-y-2">
              <p className="text-xs text-[#64748B]">
                Use the arrows to arrange the items in the correct sequence:
              </p>
              {orderingItems.map((item, idx) => (
                <div
                  key={item}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-[#635BFF] tabular-nums">
                      {idx + 1}.
                    </span>
                    <span>{item}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveOrderingItem(idx, idx - 1)}
                      className="rounded p-1.5 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderingItems.length - 1}
                      onClick={() => moveOrderingItem(idx, idx + 1)}
                      className="rounded p-1.5 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {currentQuestion.questionType === 'matching' && (
            <div className="space-y-3">
              <p className="text-xs text-[#64748B]">
                Pair each item on the left with its matching description:
              </p>
              {(currentQuestion.options || []).map((leftKey) => {
                const mapVal =
                  currentAnswer && typeof currentAnswer === 'object'
                    ? (currentAnswer as Record<string, string>)
                    : {};
                return (
                  <div
                    key={leftKey}
                    className="grid items-center gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2 dark:border-slate-800"
                  >
                    <span className="text-sm font-medium text-[#172033] dark:text-slate-100">
                      {leftKey}
                    </span>
                    <Select
                      value={mapVal[leftKey] || ''}
                      onChange={(e) =>
                        setAnswer(currentQuestion.id, {
                          ...mapVal,
                          [leftKey]: e.target.value,
                        })
                      }
                    >
                      <option value="">Select a match...</option>
                      {(currentQuestion.matchTargets || []).map((target) => (
                        <option key={target} value={target}>
                          {target}
                        </option>
                      ))}
                    </Select>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {validationError && (
          <p className="mt-4 text-xs font-medium text-[#EF4444]">{validationError}</p>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          <Button
            variant="outline"
            disabled={currentIdx === 0 || quiz.allowPrevious === false}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          >
            Previous Question
          </Button>

          <div className="flex items-center gap-3">
            {currentIdx < orderedQuestions.length - 1 ? (
              <Button onClick={() => setCurrentIdx((i) => i + 1)}>Next Question</Button>
            ) : (
              <Button loading={submitting} onClick={() => void handleFinalSubmit(false)}>
                Submit Quiz
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

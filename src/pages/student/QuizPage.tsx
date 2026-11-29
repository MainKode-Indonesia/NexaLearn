import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getQuestionsForQuiz,
  getQuizById,
  listUserQuizAttempts,
  submitQuizAttempt,
} from '../../services/quizzes/quizService';
import { getPlatformSettings } from '../../services/achievements/gamificationService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { PlatformSettings, Question, Quiz, QuizAttempt } from '../../types/lms';
import { QuizEngine } from '../../components/quiz/QuizEngine';
import { Button, EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Primitives';

export function QuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const [searchParams] = useSearchParams();
  const returnCourseId = searchParams.get('courseId');
  const returnLessonId = searchParams.get('lessonId');

  const { firebaseUser, profile, isStaff } = useAuth();
  const navigate = useNavigate();

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!quizId || !firebaseUser) return;
      setLoading(true);
      setError(null);
      try {
        const [qz, prevAttempts, cfg] = await Promise.all([
          getQuizById(quizId),
          listUserQuizAttempts(firebaseUser.uid, quizId),
          getPlatformSettings(),
        ]);
        if (!mounted) return;
        setQuiz(qz);
        setAttempts(prevAttempts);
        setSettings(cfg);
        if (qz) {
          const qList = await getQuestionsForQuiz(qz.questionIds);
          if (mounted) setQuestions(qList);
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
  }, [quizId, firebaseUser]);

  const handleReturn = () => {
    if (returnCourseId && returnLessonId) {
      navigate(`/learn/${returnCourseId}/${returnLessonId}`);
    } else if (quiz?.courseId && quiz?.lessonId) {
      navigate(`/learn/${quiz.courseId}/${quiz.lessonId}`);
    } else {
      navigate('/dashboard');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 py-8">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl py-8">
        <ErrorBanner message={error} />
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="mx-auto max-w-3xl py-12">
        <EmptyState
          icon={<ArrowLeft className="h-6 w-6" />}
          title="Quiz not found"
          description="This assessment may have been unpublished or removed."
          action={<Button onClick={() => navigate('/dashboard')}>Back to Dashboard</Button>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button
        type="button"
        onClick={handleReturn}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Return to Lesson
      </button>

      <QuizEngine
        quiz={quiz}
        questions={questions}
        previousAttempts={attempts}
        isStaff={isStaff}
        cloudFunctionsEnabled={settings?.cloudFunctionsEnabled}
        onSubmitQuiz={async (answers, timeSpent, startedAtMs) => {
          if (!firebaseUser || !profile) {
            throw new Error('Authentication required');
          }
          return submitQuizAttempt({
            userId: firebaseUser.uid,
            userRole: profile.role,
            quiz,
            questions,
            answers,
            timeSpent,
            startedAtMs,
            cloudFunctionsEnabled: settings?.cloudFunctionsEnabled,
          });
        }}
        onReturnToLesson={handleReturn}
      />
    </div>
  );
}

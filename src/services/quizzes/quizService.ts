import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type {
  Question,
  QuestionAnswerKey,
  QuestionReviewResult,
  Quiz,
  QuizAttempt,
  UserRole,
} from '../../types/lms';
import { getLocalDateKey } from '../../utils/cn';
import { evaluateAndSyncAchievements, syncAdminUserProgress } from '../achievements/gamificationService';

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function evaluateAnswerLocally(
  question: Question,
  answerKey: QuestionAnswerKey,
  userAnswer: unknown
): { isCorrect: boolean; earnedPoints: number; maxPoints: number } {
  const maxPoints = Number(question.points || 1);
  const qType = question.questionType;
  const correctRaw = String(answerKey.correctAnswer || '');
  const acceptableAnswers = Array.isArray(answerKey.acceptableAnswers)
    ? answerKey.acceptableAnswers
    : [];

  let isCorrect = false;

  if (qType === 'single_choice' || qType === 'true_false' || qType === 'scenario') {
    isCorrect = String(userAnswer ?? '') === correctRaw;
  } else if (qType === 'multiple_choice') {
    try {
      const expected = JSON.parse(correctRaw || '[]') as string[];
      const actual = Array.isArray(userAnswer) ? (userAnswer as string[]) : [];
      const eSet = new Set(expected);
      const aSet = new Set(actual);
      isCorrect = eSet.size === aSet.size && [...eSet].every((v) => aSet.has(v));
    } catch {
      isCorrect = false;
    }
  } else if (qType === 'fill_blank' || qType === 'short_answer') {
    const normalized = normalizeText(String(userAnswer ?? ''));
    const valid = [correctRaw, ...acceptableAnswers].map(normalizeText).filter(Boolean);
    isCorrect = normalized.length > 0 && valid.includes(normalized);
  } else if (qType === 'ordering') {
    try {
      const expected = JSON.parse(correctRaw || '[]') as string[];
      const actual = Array.isArray(userAnswer) ? (userAnswer as string[]) : [];
      isCorrect =
        expected.length === actual.length && expected.every((val, idx) => val === actual[idx]);
    } catch {
      isCorrect = false;
    }
  } else if (qType === 'matching') {
    try {
      const expected = JSON.parse(correctRaw || '{}') as Record<string, string>;
      const actual =
        userAnswer && typeof userAnswer === 'object' ? (userAnswer as Record<string, string>) : {};
      const keys = Object.keys(expected);
      isCorrect = keys.length > 0 && keys.every((k) => actual[k] === expected[k]);
    } catch {
      isCorrect = false;
    }
  }

  return {
    isCorrect,
    earnedPoints: isCorrect ? maxPoints : 0,
    maxPoints,
  };
}

// =============================================================================
// Quizzes & Questions CRUD
// =============================================================================
export async function listQuizzes(includeDrafts = false): Promise<Quiz[]> {
  try {
    const col = collection(db, 'quizzes');
    const q = includeDrafts ? col : query(col, where('status', '==', 'published'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quiz, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizzes');
  }
}

export async function getQuizById(quizId: string): Promise<Quiz | null> {
  try {
    const snap = await getDoc(doc(db, 'quizzes', quizId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Quiz, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `quizzes/${quizId}`);
  }
}

export async function saveQuiz(
  quizId: string | null,
  input: Omit<Quiz, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = quizId || `quiz_${Date.now()}`;
  const ref = doc(db, 'quizzes', id);
  try {
    const existing = quizId ? await getDoc(ref) : null;
    const payload = {
      title: input.title.trim(),
      description: input.description?.trim() || '',
      courseId: input.courseId || null,
      lessonId: input.lessonId || null,
      questionIds: input.questionIds || [],
      passingScore: Number(input.passingScore ?? 70),
      timeLimit: Number(input.timeLimit ?? 0),
      maxAttempts: Number(input.maxAttempts ?? 0),
      shuffleQuestions: Boolean(input.shuffleQuestions),
      shuffleOptions: Boolean(input.shuffleOptions),
      allowPrevious: input.allowPrevious !== false,
      feedbackMode: input.feedbackMode || 'after_submit',
      xpReward: Number(input.xpReward ?? 50),
      status: input.status || 'draft',
      updatedAt: serverTimestamp(),
    };
    if (existing?.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `quizzes/${id}`);
  }
}

export async function deleteQuiz(quizId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'quizzes', quizId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quizzes/${quizId}`);
  }
}

export async function listQuestionsAdmin(): Promise<Question[]> {
  try {
    const snap = await getDocs(collection(db, 'questionBank'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Question, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'questionBank');
  }
}

export async function getQuestionsForQuiz(questionIds: string[]): Promise<Question[]> {
  if (!questionIds.length) return [];
  try {
    const snaps = await Promise.all(
      questionIds.map((id) => getDoc(doc(db, 'questionBank', id)))
    );
    return snaps
      .filter((s) => s.exists())
      .map((s) => ({ id: s.id, ...(s.data() as Omit<Question, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'questionBank');
  }
}

export async function getAnswerKeyAdmin(questionId: string): Promise<QuestionAnswerKey | null> {
  try {
    const snap = await getDoc(doc(db, 'questionAnswerKeys', questionId));
    if (!snap.exists()) return null;
    return snap.data() as QuestionAnswerKey;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `questionAnswerKeys/${questionId}`);
  }
}

export async function saveQuestionWithKey(
  questionId: string | null,
  questionInput: Omit<Question, 'id' | 'createdAt' | 'updatedAt'>,
  keyInput: Omit<QuestionAnswerKey, 'questionId' | 'updatedAt'>
): Promise<string> {
  const id = questionId || `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const qRef = doc(db, 'questionBank', id);
  const kRef = doc(db, 'questionAnswerKeys', id);
  try {
    const existing = questionId ? await getDoc(qRef) : null;
    const batch = writeBatch(db);
    const qPayload = {
      questionType: questionInput.questionType,
      content: questionInput.content.trim(),
      options: questionInput.options || [],
      matchTargets: questionInput.matchTargets || [],
      points: Math.max(1, Number(questionInput.points || 1)),
      difficulty: questionInput.difficulty || 'medium',
      categoryId: questionInput.categoryId || '',
      tags: (questionInput.tags || []).slice(0, 15),
      imageURL: questionInput.imageURL || '',
      codeSnippet: questionInput.codeSnippet || '',
      codeLanguage: questionInput.codeLanguage || 'typescript',
      updatedAt: serverTimestamp(),
    };
    if (existing?.exists()) {
      batch.update(qRef, qPayload);
    } else {
      batch.set(qRef, { ...qPayload, createdAt: serverTimestamp() });
    }
    batch.set(kRef, {
      questionId: id,
      correctAnswer: keyInput.correctAnswer,
      acceptableAnswers: keyInput.acceptableAnswers || [],
      explanation: keyInput.explanation.trim(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `questionBank/${id}`);
  }
}

export async function deleteQuestionWithKey(questionId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'questionBank', questionId));
    batch.delete(doc(db, 'questionAnswerKeys', questionId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `questionBank/${questionId}`);
  }
}

// =============================================================================
// Quiz Attempts & Grading
// =============================================================================
export async function listUserQuizAttempts(userId: string, quizId?: string): Promise<QuizAttempt[]> {
  try {
    const col = collection(db, 'quizAttempts');
    const q = quizId
      ? query(col, where('userId', '==', userId), where('quizId', '==', quizId))
      : query(col, where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizAttempts');
  }
}

export async function listAllQuizAttemptsAdmin(): Promise<QuizAttempt[]> {
  try {
    const snap = await getDocs(collection(db, 'quizAttempts'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttempt, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizAttempts');
  }
}

export async function submitQuizAttempt(params: {
  userId: string;
  userRole: UserRole;
  quiz: Quiz;
  questions: Question[];
  answers: Record<string, unknown>;
  timeSpent: number;
  startedAtMs: number;
  cloudFunctionsEnabled?: boolean;
}): Promise<{ attempt: QuizAttempt; usedCloudFunction: boolean }> {
  const {
    userId,
    userRole,
    quiz,
    questions,
    answers,
    timeSpent,
    startedAtMs,
    cloudFunctionsEnabled,
  } = params;

  if (cloudFunctionsEnabled) {
    try {
      const fn = httpsCallable<
        { quizId: string; answers: Record<string, unknown>; timeSpent: number; startedAtMs: number },
        {
          attemptId: string;
          score: number;
          maxScore: number;
          percentage: number;
          passed: boolean;
          xpAwarded: number;
          questionResults: QuestionReviewResult[];
        }
      >(functions, 'gradeQuizAttempt');
      const res = await fn({ quizId: quiz.id, answers, timeSpent, startedAtMs });
      const createdSnap = await getDoc(doc(db, 'quizAttempts', res.data.attemptId));
      if (createdSnap.exists()) {
        return {
          attempt: { id: createdSnap.id, ...(createdSnap.data() as Omit<QuizAttempt, 'id'>) },
          usedCloudFunction: true,
        };
      }
    } catch {
      // Cloud Function not deployed yet — proceed cleanly below
    }
  }

  try {
    const previousAttempts = await listUserQuizAttempts(userId, quiz.id);
    const attemptNumber = previousAttempts.length + 1;
    const isStaff = userRole === 'admin' || userRole === 'instructor';

    if (isStaff) {
      // Staff/Admin has permission to read questionAnswerKeys and persist graded attempts
      const keySnaps = await Promise.all(
        questions.map((q) => getDoc(doc(db, 'questionAnswerKeys', q.id)))
      );
      const questionResults: QuestionReviewResult[] = [];
      let totalScore = 0;
      let maxScore = 0;

      questions.forEach((q, idx) => {
        const keyData = keySnaps[idx]?.data() as QuestionAnswerKey | undefined;
        if (!keyData) return;
        const userAns = answers[q.id] ?? null;
        const res = evaluateAnswerLocally(q, keyData, userAns);
        totalScore += res.earnedPoints;
        maxScore += res.maxPoints;
        questionResults.push({
          questionId: q.id,
          questionContent: q.content,
          userAnswer: userAns,
          correctAnswer: keyData.correctAnswer,
          explanation: keyData.explanation,
          isCorrect: res.isCorrect,
          earnedPoints: res.earnedPoints,
          maxPoints: res.maxPoints,
        });
      });

      const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
      const passed = percentage >= quiz.passingScore;
      const alreadyPassed = previousAttempts.some((a) => a.passed);
      const xpAwarded = passed && !alreadyPassed ? quiz.xpReward : 0;

      const attemptRef = doc(collection(db, 'quizAttempts'));
      const dateKey = getLocalDateKey();
      const payload = {
        userId,
        quizId: quiz.id,
        quizTitle: quiz.title,
        courseId: quiz.courseId || '',
        answers,
        score: totalScore,
        maxScore,
        percentage,
        passed,
        status: 'graded' as const,
        questionResults,
        startedAt: Timestamp.fromMillis(startedAtMs),
        submittedAt: serverTimestamp(),
        timeSpent: Math.max(0, Math.round(timeSpent)),
        attemptNumber,
        xpAwarded,
      };
      await setDoc(attemptRef, payload);

      if (passed) {
        await setDoc(doc(collection(db, 'learningActivity')), {
          userId,
          activityType: 'quiz_passed',
          courseId: quiz.courseId || '',
          courseTitle: quiz.title,
          quizId: quiz.id,
          xpEarned: xpAwarded,
          dateKey,
          timestamp: serverTimestamp(),
        });
      }

      if (userRole === 'admin') {
        if (xpAwarded > 0) {
          await syncAdminUserProgress(userId, xpAwarded, dateKey);
        }
        await evaluateAndSyncAchievements(userId);
      }

      const savedSnap = await getDoc(attemptRef);
      return {
        attempt: { id: savedSnap.id, ...(savedSnap.data() as Omit<QuizAttempt, 'id'>) },
        usedCloudFunction: false,
      };
    }

    // Student without Cloud Functions deployed: submit pending_grading attempt safely without accessing answer keys
    const attemptRef = doc(collection(db, 'quizAttempts'));
    const maxScore = questions.reduce((sum, q) => sum + Number(q.points || 1), 0);
    await setDoc(attemptRef, {
      userId,
      quizId: quiz.id,
      quizTitle: quiz.title,
      courseId: quiz.courseId || '',
      answers,
      score: 0,
      maxScore,
      percentage: 0,
      passed: false,
      status: 'pending_grading',
      questionResults: [],
      startedAt: Timestamp.fromMillis(startedAtMs),
      submittedAt: serverTimestamp(),
      timeSpent: Math.max(0, Math.round(timeSpent)),
      attemptNumber,
      xpAwarded: 0,
    });
    const savedSnap = await getDoc(attemptRef);
    return {
      attempt: { id: savedSnap.id, ...(savedSnap.data() as Omit<QuizAttempt, 'id'>) },
      usedCloudFunction: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'quizAttempts');
  }
}

export async function gradePendingAttemptStaff(attempt: QuizAttempt): Promise<QuizAttempt> {
  try {
    const quiz = await getQuizById(attempt.quizId);
    if (!quiz) throw new Error('Associated quiz no longer exists.');
    const questions = await getQuestionsForQuiz(quiz.questionIds);
    const keySnaps = await Promise.all(
      questions.map((q) => getDoc(doc(db, 'questionAnswerKeys', q.id)))
    );

    const questionResults: QuestionReviewResult[] = [];
    let totalScore = 0;
    let maxScore = 0;

    questions.forEach((q, idx) => {
      const keyData = keySnaps[idx]?.data() as QuestionAnswerKey | undefined;
      if (!keyData) return;
      const userAns = attempt.answers[q.id] ?? null;
      const res = evaluateAnswerLocally(q, keyData, userAns);
      totalScore += res.earnedPoints;
      maxScore += res.maxPoints;
      questionResults.push({
        questionId: q.id,
        questionContent: q.content,
        userAnswer: userAns,
        correctAnswer: keyData.correctAnswer,
        explanation: keyData.explanation,
        isCorrect: res.isCorrect,
        earnedPoints: res.earnedPoints,
        maxPoints: res.maxPoints,
      });
    });

    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
    const passed = percentage >= quiz.passingScore;
    const xpAwarded = passed ? quiz.xpReward : 0;

    await updateDoc(doc(db, 'quizAttempts', attempt.id), {
      score: totalScore,
      maxScore,
      percentage,
      passed,
      status: 'graded',
      questionResults,
      xpAwarded,
    });

    if (xpAwarded > 0) {
      await syncAdminUserProgress(attempt.userId, xpAwarded, getLocalDateKey());
    }
    const updated = await getDoc(doc(db, 'quizAttempts', attempt.id));
    return { id: updated.id, ...(updated.data() as Omit<QuizAttempt, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `quizAttempts/${attempt.id}`);
  }
}

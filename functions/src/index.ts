import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';

admin.initializeApp();
const db = admin.firestore();

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function evaluateQuestion(
  question: Record<string, unknown>,
  answerKey: Record<string, unknown>,
  userAnswer: unknown
): { isCorrect: boolean; earnedPoints: number; maxPoints: number } {
  const maxPoints = Number(question.points || 1);
  const qType = String(question.questionType || 'single_choice');
  const correctRaw = String(answerKey.correctAnswer || '');
  const acceptableAnswers = Array.isArray(answerKey.acceptableAnswers)
    ? (answerKey.acceptableAnswers as string[])
    : [];

  let isCorrect = false;

  if (qType === 'single_choice' || qType === 'true_false' || qType === 'scenario') {
    isCorrect = String(userAnswer ?? '') === correctRaw;
  } else if (qType === 'multiple_choice') {
    const expected = JSON.parse(correctRaw || '[]') as string[];
    const actual = Array.isArray(userAnswer) ? (userAnswer as string[]) : [];
    const eSet = new Set(expected);
    const aSet = new Set(actual);
    isCorrect = eSet.size === aSet.size && [...eSet].every((v) => aSet.has(v));
  } else if (qType === 'fill_blank' || qType === 'short_answer') {
    const normalized = normalizeText(String(userAnswer ?? ''));
    const validOptions = [correctRaw, ...acceptableAnswers].map(normalizeText).filter(Boolean);
    isCorrect = normalized.length > 0 && validOptions.includes(normalized);
  } else if (qType === 'ordering') {
    const expected = JSON.parse(correctRaw || '[]') as string[];
    const actual = Array.isArray(userAnswer) ? (userAnswer as string[]) : [];
    isCorrect =
      expected.length === actual.length && expected.every((val, idx) => val === actual[idx]);
  } else if (qType === 'matching') {
    const expected = JSON.parse(correctRaw || '{}') as Record<string, string>;
    const actual =
      userAnswer && typeof userAnswer === 'object' ? (userAnswer as Record<string, string>) : {};
    const keys = Object.keys(expected);
    isCorrect = keys.length > 0 && keys.every((k) => actual[k] === expected[k]);
  }

  return {
    isCorrect,
    earnedPoints: isCorrect ? maxPoints : 0,
    maxPoints,
  };
}

/**
 * Authoritative server-side quiz grading, XP awarding, and learning activity logging.
 */
export const gradeQuizAttempt = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication is required to submit a quiz.');
  }

  const uid = request.auth.uid;
  const { quizId, answers, timeSpent, startedAtMs } = request.data as {
    quizId: string;
    answers: Record<string, unknown>;
    timeSpent: number;
    startedAtMs?: number;
  };

  if (!quizId || typeof quizId !== 'string') {
    throw new HttpsError('invalid-argument', 'Valid quizId is required.');
  }

  const quizSnap = await db.collection('quizzes').doc(quizId).get();
  if (!quizSnap.exists) {
    throw new HttpsError('not-found', 'Quiz not found.');
  }
  const quiz = quizSnap.data()!;
  const questionIds: string[] = Array.isArray(quiz.questionIds) ? quiz.questionIds : [];

  const existingAttempts = await db
    .collection('quizAttempts')
    .where('userId', '==', uid)
    .where('quizId', '==', quizId)
    .get();

  const attemptNumber = existingAttempts.size + 1;
  if (quiz.maxAttempts > 0 && existingAttempts.size >= quiz.maxAttempts) {
    throw new HttpsError('failed-precondition', 'Maximum quiz attempts reached.');
  }

  const questionResults: Array<Record<string, unknown>> = [];
  let totalScore = 0;
  let maxScore = 0;

  for (const qId of questionIds) {
    const [qSnap, kSnap] = await Promise.all([
      db.collection('questionBank').doc(qId).get(),
      db.collection('questionAnswerKeys').doc(qId).get(),
    ]);
    if (!qSnap.exists || !kSnap.exists) continue;
    const qData = qSnap.data()!;
    const kData = kSnap.data()!;
    const userAns = answers?.[qId] ?? null;
    const result = evaluateQuestion(qData, kData, userAns);
    totalScore += result.earnedPoints;
    maxScore += result.maxPoints;
    questionResults.push({
      questionId: qId,
      questionContent: qData.content,
      userAnswer: userAns,
      correctAnswer: kData.correctAnswer,
      explanation: kData.explanation,
      isCorrect: result.isCorrect,
      earnedPoints: result.earnedPoints,
      maxPoints: result.maxPoints,
    });
  }

  const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
  const passed = percentage >= Number(quiz.passingScore || 70);
  const alreadyPassed = existingAttempts.docs.some((d) => d.data().passed === true);
  const xpAwarded = passed && !alreadyPassed ? Number(quiz.xpReward || 50) : 0;

  const settingsSnap = await db.collection('platformSettings').doc('general').get();
  const xpPerLevel = Number(settingsSnap.data()?.xpPerLevel || 250);

  const attemptRef = db.collection('quizAttempts').doc();
  const now = admin.firestore.FieldValue.serverTimestamp();
  const todayKey = new Date().toISOString().slice(0, 10);

  await db.runTransaction(async (tx) => {
    const userRef = db.collection('users').doc(uid);
    const userSnap = await tx.get(userRef);

    tx.set(attemptRef, {
      userId: uid,
      quizId,
      quizTitle: quiz.title,
      courseId: quiz.courseId || '',
      answers: answers || {},
      score: totalScore,
      maxScore,
      percentage,
      passed,
      status: 'graded',
      questionResults,
      startedAt: startedAtMs
        ? admin.firestore.Timestamp.fromMillis(startedAtMs)
        : admin.firestore.Timestamp.now(),
      submittedAt: now,
      timeSpent: Math.max(0, Number(timeSpent || 0)),
      attemptNumber,
      xpAwarded,
    });

    if (userSnap.exists && xpAwarded > 0) {
      const userData = userSnap.data()!;
      const nextXP = Number(userData.totalXP || 0) + xpAwarded;
      const nextLevel = Math.floor(nextXP / xpPerLevel) + 1;
      const lastDate = String(userData.lastActivityDate || '');
      const nextStreak = lastDate === todayKey ? Number(userData.currentStreak || 1) : Number(userData.currentStreak || 0) + 1;
      const longestStreak = Math.max(Number(userData.longestStreak || 0), nextStreak);

      tx.update(userRef, {
        totalXP: nextXP,
        level: nextLevel,
        currentStreak: nextStreak,
        longestStreak,
        lastActivityDate: todayKey,
        updatedAt: now,
      });

      const lbRef = db.collection('leaderboard').doc(uid);
      tx.set(
        lbRef,
        {
          userId: uid,
          displayName: userData.displayName || 'Learner',
          photoURL: userData.photoURL || '',
          totalXP: nextXP,
          weeklyXP: admin.firestore.FieldValue.increment(xpAwarded),
          monthlyXP: admin.firestore.FieldValue.increment(xpAwarded),
          level: nextLevel,
          currentStreak: nextStreak,
          showOnLeaderboard: userData.privacySettings?.showOnLeaderboard !== false,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    if (passed) {
      const actRef = db.collection('learningActivity').doc();
      tx.set(actRef, {
        userId: uid,
        activityType: 'quiz_passed',
        courseId: quiz.courseId || '',
        courseTitle: quiz.title,
        quizId,
        xpEarned: xpAwarded,
        dateKey: todayKey,
        timestamp: now,
      });
    }
  });

  return {
    attemptId: attemptRef.id,
    score: totalScore,
    maxScore,
    percentage,
    passed,
    xpAwarded,
    questionResults,
  };
});

/**
 * Authoritative lesson completion, course completion, XP sync, and certificate issuance.
 */
export const completeLessonAndSync = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }

  const uid = request.auth.uid;
  const { courseId, lessonId, dateKey } = request.data as {
    courseId: string;
    lessonId: string;
    dateKey?: string;
  };

  const enrollmentId = `${uid}_${courseId}`;
  const enrollmentRef = db.collection('enrollments').doc(enrollmentId);
  const courseRef = db.collection('courses').doc(courseId);
  const userRef = db.collection('users').doc(uid);
  const todayKey = dateKey || new Date().toISOString().slice(0, 10);

  const [courseSnap, lessonsSnap, settingsSnap] = await Promise.all([
    courseRef.get(),
    courseRef.collection('lessons').where('status', '==', 'published').get(),
    db.collection('platformSettings').doc('general').get(),
  ]);

  if (!courseSnap.exists) {
    throw new HttpsError('not-found', 'Course not found.');
  }

  const course = courseSnap.data()!;
  const totalLessons = Math.max(1, lessonsSnap.size);
  const xpPerLesson = Number(settingsSnap.data()?.xpPerLesson || 35);
  const xpPerCourse = Number(settingsSnap.data()?.xpPerCourseComplete || 200);
  const xpPerLevel = Number(settingsSnap.data()?.xpPerLevel || 250);

  let awardedXP = 0;
  let certificateId: string | null = null;

  await db.runTransaction(async (tx) => {
    const [enrSnap, userSnap] = await Promise.all([tx.get(enrollmentRef), tx.get(userRef)]);
    if (!enrSnap.exists) {
      throw new HttpsError('failed-precondition', 'Not enrolled in course.');
    }
    const enr = enrSnap.data()!;
    const completedIds: string[] = Array.isArray(enr.completedLessonIds)
      ? [...enr.completedLessonIds]
      : [];

    if (!completedIds.includes(lessonId)) {
      completedIds.push(lessonId);
      awardedXP += xpPerLesson;
    }

    const progressPercentage = Math.min(100, Math.round((completedIds.length / totalLessons) * 100));
    const isNowComplete = progressPercentage === 100 && enr.status !== 'completed';
    if (isNowComplete) {
      awardedXP += xpPerCourse;
    }

    const now = admin.firestore.FieldValue.serverTimestamp();
    tx.update(enrollmentRef, {
      completedLessonIds: completedIds,
      currentLessonId: lessonId,
      progressPercentage,
      status: progressPercentage === 100 ? 'completed' : 'active',
      totalXP: Number(enr.totalXP || 0) + awardedXP,
      lastAccessedAt: now,
      completedAt: progressPercentage === 100 ? now : null,
      updatedAt: now,
    });

    if (userSnap.exists && awardedXP > 0) {
      const u = userSnap.data()!;
      const nextXP = Number(u.totalXP || 0) + awardedXP;
      const nextLevel = Math.floor(nextXP / xpPerLevel) + 1;
      const nextStreak =
        u.lastActivityDate === todayKey ? Number(u.currentStreak || 1) : Number(u.currentStreak || 0) + 1;

      tx.update(userRef, {
        totalXP: nextXP,
        level: nextLevel,
        currentStreak: nextStreak,
        longestStreak: Math.max(Number(u.longestStreak || 0), nextStreak),
        lastActivityDate: todayKey,
        updatedAt: now,
      });

      tx.set(
        db.collection('leaderboard').doc(uid),
        {
          userId: uid,
          displayName: u.displayName || 'Learner',
          photoURL: u.photoURL || '',
          totalXP: nextXP,
          weeklyXP: admin.firestore.FieldValue.increment(awardedXP),
          monthlyXP: admin.firestore.FieldValue.increment(awardedXP),
          level: nextLevel,
          currentStreak: nextStreak,
          showOnLeaderboard: u.privacySettings?.showOnLeaderboard !== false,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    if (isNowComplete && course.certificateEnabled) {
      certificateId = `cert_${uid}_${courseId}`;
      const certRef = db.collection('certificates').doc(certificateId);
      const userName = userSnap.data()?.displayName || 'Learner';
      tx.set(certRef, {
        userId: uid,
        courseId,
        studentName: userName,
        courseName: course.title,
        instructorName: course.instructorName || 'NexaLearn Faculty',
        issuedAt: now,
        verificationCode: `NL-${courseId.slice(0, 6).toUpperCase()}-${uid.slice(0, 6).toUpperCase()}`,
        status: 'valid',
      });
    }
  });

  return { awardedXP, certificateId };
});

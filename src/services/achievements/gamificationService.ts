import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type {
  Achievement,
  Certificate,
  Course,
  LearningActivity,
  LeaderboardEntry,
  PlatformSettings,
  UserAchievement,
  UserProfile,
  UserRole,
} from '../../types/lms';
import { computeLevelProgress, getLocalDateKey } from '../../utils/cn';

export const DEFAULT_PLATFORM_SETTINGS: Omit<PlatformSettings, 'updatedAt'> = {
  platformName: 'NexaLearn',
  tagline: 'Interactive reading-first mastery for modern builders.',
  xpPerLesson: 35,
  xpPerQuizPass: 75,
  xpPerCourseComplete: 200,
  xpPerLevel: 250,
  allowRegistration: true,
  leaderboardEnabled: true,
  requireSequentialLessons: false,
  cloudFunctionsEnabled: false,
  testimonials: [
    {
      name: 'Elena Rostova',
      role: 'Staff Frontend Architect',
      organization: 'Linearity Systems',
      quote:
        'Switching from passive video playlists to NexaLearn structured reading lessons and inline knowledge checks cut our team onboarding time in half.',
    },
    {
      name: 'Marcus Vance',
      role: 'Lead Data Engineer',
      organization: 'Northstar Analytics',
      quote:
        'Every concept is paired with clean diagrams, code blocks, and immediate checks for understanding. You retain far more when you actively read and test.',
    },
    {
      name: 'Priya Nair',
      role: 'Design Systems Lead',
      organization: 'Atelier Digital',
      quote:
        'The distraction-free reading workspace and verifiable completion certificates gave our designers a rigorous, measurable curriculum.',
    },
  ],
};

// =============================================================================
// Platform Settings
// =============================================================================
export async function getPlatformSettings(): Promise<PlatformSettings> {
  try {
    const snap = await getDoc(doc(db, 'platformSettings', 'general'));
    if (!snap.exists()) {
      return { ...DEFAULT_PLATFORM_SETTINGS, updatedAt: null };
    }
    return { ...DEFAULT_PLATFORM_SETTINGS, ...(snap.data() as PlatformSettings) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'platformSettings/general');
  }
}

export async function savePlatformSettings(
  settings: Omit<PlatformSettings, 'updatedAt'>
): Promise<void> {
  try {
    await setDoc(doc(db, 'platformSettings', 'general'), {
      ...settings,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platformSettings/general');
  }
}

// =============================================================================
// Learning Activity & Streak Helpers
// =============================================================================
export async function listUserLearningActivity(userId: string): Promise<LearningActivity[]> {
  try {
    const q = query(collection(db, 'learningActivity'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LearningActivity, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'learningActivity');
  }
}

export async function syncAdminUserProgress(
  userId: string,
  xpDelta: number,
  dateKey: string = getLocalDateKey()
): Promise<void> {
  try {
    const userRef = doc(db, 'users', userId);
    const lbRef = doc(db, 'leaderboard', userId);
    const [userSnap, settings] = await Promise.all([getDoc(userRef), getPlatformSettings()]);
    if (!userSnap.exists()) return;

    const u = userSnap.data() as UserProfile;
    const nextXP = Math.max(0, Number(u.totalXP || 0) + xpDelta);
    const { level } = computeLevelProgress(nextXP, settings.xpPerLevel);

    const lastDate = u.lastActivityDate || '';
    let nextStreak = Number(u.currentStreak || 0);
    if (lastDate !== dateKey) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayKey = getLocalDateKey(yesterday);
      nextStreak = lastDate === yesterdayKey ? nextStreak + 1 : 1;
    } else if (nextStreak === 0) {
      nextStreak = 1;
    }
    const longestStreak = Math.max(Number(u.longestStreak || 0), nextStreak);

    const batch = writeBatch(db);
    batch.update(userRef, {
      totalXP: nextXP,
      level,
      currentStreak: nextStreak,
      longestStreak,
      lastActivityDate: dateKey,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      lbRef,
      {
        userId,
        displayName: u.displayName,
        photoURL: u.photoURL || '',
        totalXP: nextXP,
        weeklyXP: nextXP,
        monthlyXP: nextXP,
        level,
        currentStreak: nextStreak,
        showOnLeaderboard: u.privacySettings?.showOnLeaderboard !== false,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
}

// =============================================================================
// Achievements
// =============================================================================
export async function listAchievements(includeArchived = false): Promise<Achievement[]> {
  try {
    const col = collection(db, 'achievements');
    const q = includeArchived ? col : query(col, where('status', '==', 'active'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Achievement, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'achievements');
  }
}

export async function saveAchievement(
  id: string | null,
  input: Omit<Achievement, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const achId = id || `ach_${Date.now()}`;
  const ref = doc(db, 'achievements', achId);
  try {
    if (id) {
      await updateDoc(ref, { ...input, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ...input,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return achId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `achievements/${achId}`);
  }
}

export async function deleteAchievement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'achievements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `achievements/${id}`);
  }
}

export async function listUserAchievements(userId: string): Promise<UserAchievement[]> {
  try {
    const q = query(collection(db, 'userAchievements'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserAchievement, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'userAchievements');
  }
}

export async function evaluateAndSyncAchievements(userId: string): Promise<UserAchievement[]> {
  try {
    const [achievements, earned, enrollments, attempts, userSnap] = await Promise.all([
      listAchievements(false),
      listUserAchievements(userId),
      getDocs(query(collection(db, 'enrollments'), where('userId', '==', userId))),
      getDocs(query(collection(db, 'quizAttempts'), where('userId', '==', userId))),
      getDoc(doc(db, 'users', userId)),
    ]);

    const earnedIds = new Set(earned.map((e) => e.achievementId));
    const totalLessonsCompleted = enrollments.docs.reduce(
      (sum, d) => sum + ((d.data().completedLessonIds as string[] | undefined)?.length || 0),
      0
    );
    const coursesEnrolled = enrollments.size;
    const coursesCompleted = enrollments.docs.filter((d) => d.data().status === 'completed').length;
    const quizzesPassed = attempts.docs.filter((d) => d.data().passed === true).length;
    const perfectScores = attempts.docs.filter((d) => d.data().percentage === 100).length;
    const currentStreak = Number(userSnap.data()?.currentStreak || 0);

    const newlyUnlocked: UserAchievement[] = [];
    for (const ach of achievements) {
      if (earnedIds.has(ach.id)) continue;
      let qualifies = false;
      if (ach.criteriaType === 'lessons_completed') qualifies = totalLessonsCompleted >= ach.threshold;
      if (ach.criteriaType === 'courses_enrolled') qualifies = coursesEnrolled >= ach.threshold;
      if (ach.criteriaType === 'courses_completed') qualifies = coursesCompleted >= ach.threshold;
      if (ach.criteriaType === 'quizzes_passed') qualifies = quizzesPassed >= ach.threshold;
      if (ach.criteriaType === 'perfect_score') qualifies = perfectScores >= ach.threshold;
      if (ach.criteriaType === 'streak_days') qualifies = currentStreak >= ach.threshold;

      if (qualifies) {
        const docId = `${userId}_${ach.id}`;
        await setDoc(doc(db, 'userAchievements', docId), {
          userId,
          achievementId: ach.id,
          achievementTitle: ach.title,
          achievementIcon: ach.icon,
          xpReward: ach.xpReward,
          earnedAt: serverTimestamp(),
        });
        if (ach.xpReward > 0) {
          await syncAdminUserProgress(userId, ach.xpReward, getLocalDateKey());
        }
        newlyUnlocked.push({
          id: docId,
          userId,
          achievementId: ach.id,
          achievementTitle: ach.title,
          achievementIcon: ach.icon,
          xpReward: ach.xpReward,
          earnedAt: new Date(),
        });
      }
    }
    return newlyUnlocked;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'userAchievements');
  }
}

// =============================================================================
// Leaderboard
// =============================================================================
export async function listLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('showOnLeaderboard', '==', true),
      orderBy('totalXP', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

// =============================================================================
// Certificates
// =============================================================================
export async function listUserCertificates(userId: string): Promise<Certificate[]> {
  try {
    const q = query(collection(db, 'certificates'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Certificate, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'certificates');
  }
}

export async function listAllCertificatesAdmin(): Promise<Certificate[]> {
  try {
    const snap = await getDocs(collection(db, 'certificates'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Certificate, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'certificates');
  }
}

export async function getCertificateById(certificateId: string): Promise<Certificate | null> {
  try {
    const snap = await getDoc(doc(db, 'certificates', certificateId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Certificate, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `certificates/${certificateId}`);
  }
}

export async function issueCertificateIfEligible(params: {
  userId: string;
  studentName: string;
  course: Course;
}): Promise<string> {
  const { userId, studentName, course } = params;
  const certId = `cert_${userId}_${course.id}`;
  const certRef = doc(db, 'certificates', certId);
  try {
    const existing = await getDoc(certRef);
    if (existing.exists()) return existing.id;
    const verificationCode = `NL-${course.id.slice(0, 6).toUpperCase()}-${userId
      .slice(0, 6)
      .toUpperCase()}`;
    await setDoc(certRef, {
      userId,
      courseId: course.id,
      studentName,
      courseName: course.title,
      instructorName: course.instructorName,
      issuedAt: serverTimestamp(),
      verificationCode,
      status: 'valid',
    });
    return certId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `certificates/${certId}`);
  }
}

export async function toggleCertificateStatus(
  certificateId: string,
  status: 'valid' | 'revoked'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'certificates', certificateId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `certificates/${certificateId}`);
  }
}

// =============================================================================
// Admin User Management
// =============================================================================
export async function listAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleAdmin(
  targetUser: UserProfile,
  newRole: UserRole,
  grantedByUid: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUser.uid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
    const adminRef = doc(db, 'admins', targetUser.uid);
    if (newRole === 'admin') {
      batch.set(adminRef, {
        uid: targetUser.uid,
        email: targetUser.email,
        grantedBy: grantedByUid,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(adminRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function toggleUserSuspensionAdmin(uid: string, isSuspended: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      isSuspended,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

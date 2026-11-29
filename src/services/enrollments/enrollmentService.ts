import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type { Course, Enrollment, UserRole } from '../../types/lms';
import { getLocalDateKey } from '../../utils/cn';
import { evaluateAndSyncAchievements, issueCertificateIfEligible, syncAdminUserProgress } from '../achievements/gamificationService';

export async function getEnrollment(userId: string, courseId: string): Promise<Enrollment | null> {
  const enrollmentId = `${userId}_${courseId}`;
  try {
    const snap = await getDoc(doc(db, 'enrollments', enrollmentId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Enrollment, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `enrollments/${enrollmentId}`);
  }
}

export async function listUserEnrollments(userId: string): Promise<Enrollment[]> {
  try {
    const q = query(collection(db, 'enrollments'), where('userId', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Enrollment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'enrollments');
  }
}

export async function listAllEnrollmentsAdmin(): Promise<Enrollment[]> {
  try {
    const snap = await getDocs(collection(db, 'enrollments'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Enrollment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'enrollments');
  }
}

export async function enrollInCourse(
  userId: string,
  course: Course,
  firstLessonId?: string,
  firstChapterTitle?: string,
  firstLessonTitle?: string
): Promise<Enrollment> {
  const enrollmentId = `${userId}_${course.id}`;
  const enrollmentRef = doc(db, 'enrollments', enrollmentId);
  const courseRef = doc(db, 'courses', course.id);

  try {
    const existing = await getDoc(enrollmentRef);
    if (existing.exists()) {
      return { id: existing.id, ...(existing.data() as Omit<Enrollment, 'id'>) };
    }

    const latestCourseSnap = await getDoc(courseRef);
    const currentCount = latestCourseSnap.exists()
      ? Number(latestCourseSnap.data().enrollmentCount || 0)
      : Number(course.enrollmentCount || 0);

    const batch = writeBatch(db);
    const newEnrollment = {
      userId,
      courseId: course.id,
      courseTitle: course.title,
      courseSlug: course.slug,
      courseThumbnailURL: course.thumbnailURL || '',
      status: 'active' as const,
      progressPercentage: 0,
      completedLessonIds: [] as string[],
      currentLessonId: firstLessonId || '',
      currentChapterTitle: firstChapterTitle || '',
      currentLessonTitle: firstLessonTitle || '',
      totalXP: 0,
      enrolledAt: serverTimestamp(),
      lastAccessedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(enrollmentRef, newEnrollment);
    batch.update(courseRef, {
      enrollmentCount: currentCount + 1,
      updatedAt: serverTimestamp(),
    });

    const actRef = doc(collection(db, 'learningActivity'));
    batch.set(actRef, {
      userId,
      activityType: 'enrollment',
      courseId: course.id,
      courseTitle: course.title,
      xpEarned: 0,
      dateKey: getLocalDateKey(),
      timestamp: serverTimestamp(),
    });

    await batch.commit();
    const createdSnap = await getDoc(enrollmentRef);
    return { id: createdSnap.id, ...(createdSnap.data() as Omit<Enrollment, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `enrollments/${enrollmentId}`);
  }
}

export async function updateLastAccessedLesson(
  userId: string,
  courseId: string,
  lessonId: string,
  chapterTitle: string,
  lessonTitle: string
): Promise<void> {
  const enrollmentId = `${userId}_${courseId}`;
  try {
    await updateDoc(doc(db, 'enrollments', enrollmentId), {
      currentLessonId: lessonId,
      currentChapterTitle: chapterTitle,
      currentLessonTitle: lessonTitle,
      lastAccessedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enrollments/${enrollmentId}`);
  }
}

export async function markLessonComplete(params: {
  userId: string;
  userRole: UserRole;
  userName: string;
  course: Course;
  lessonId: string;
  lessonTitle: string;
  chapterTitle: string;
  totalPublishedLessons: number;
  xpPerLesson: number;
  xpPerCourseComplete: number;
  cloudFunctionsEnabled?: boolean;
}): Promise<{
  alreadyCompleted: boolean;
  progressPercentage: number;
  xpEarned: number;
  courseCompleted: boolean;
  certificateId: string | null;
  usedCloudFunction: boolean;
}> {
  const {
    userId,
    userRole,
    userName,
    course,
    lessonId,
    lessonTitle,
    chapterTitle,
    totalPublishedLessons,
    xpPerLesson,
    xpPerCourseComplete,
    cloudFunctionsEnabled,
  } = params;

  const enrollmentId = `${userId}_${course.id}`;
  const enrollmentRef = doc(db, 'enrollments', enrollmentId);
  const dateKey = getLocalDateKey();

  if (cloudFunctionsEnabled) {
    try {
      const fn = httpsCallable<
        { courseId: string; lessonId: string; dateKey: string },
        { awardedXP: number; certificateId: string | null }
      >(functions, 'completeLessonAndSync');
      const result = await fn({ courseId: course.id, lessonId, dateKey });
      const updated = await getDoc(enrollmentRef);
      const data = updated.data() as Enrollment | undefined;
      return {
        alreadyCompleted: result.data.awardedXP === 0,
        progressPercentage: data?.progressPercentage ?? 100,
        xpEarned: result.data.awardedXP,
        courseCompleted: data?.status === 'completed',
        certificateId: result.data.certificateId,
        usedCloudFunction: true,
      };
    } catch {
      // Fall back to Firestore client sync when Cloud Functions are not deployed
    }
  }

  try {
    const snap = await getDoc(enrollmentRef);
    if (!snap.exists()) {
      throw new Error('Please enroll in this course before tracking lesson completion.');
    }

    const existing = snap.data() as Omit<Enrollment, 'id'>;
    const completedIds = Array.isArray(existing.completedLessonIds)
      ? [...existing.completedLessonIds]
      : [];

    const alreadyCompleted = completedIds.includes(lessonId);
    if (!alreadyCompleted) {
      completedIds.push(lessonId);
    }

    const denominator = Math.max(1, totalPublishedLessons);
    const progressPercentage = Math.min(100, Math.round((completedIds.length / denominator) * 100));
    const newlyCompletedCourse = progressPercentage === 100 && existing.status !== 'completed';
    const xpEarned = alreadyCompleted
      ? 0
      : xpPerLesson + (newlyCompletedCourse ? xpPerCourseComplete : 0);

    const batch = writeBatch(db);
    batch.update(enrollmentRef, {
      completedLessonIds: completedIds,
      currentLessonId: lessonId,
      currentChapterTitle: chapterTitle,
      currentLessonTitle: lessonTitle,
      progressPercentage,
      status: progressPercentage === 100 ? 'completed' : 'active',
      lastAccessedAt: serverTimestamp(),
      completedAt: progressPercentage === 100 ? existing.completedAt || serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });

    if (!alreadyCompleted) {
      const lessonActRef = doc(collection(db, 'learningActivity'));
      batch.set(lessonActRef, {
        userId,
        activityType: 'lesson_completed',
        courseId: course.id,
        courseTitle: course.title,
        lessonId,
        xpEarned: xpPerLesson,
        dateKey,
        timestamp: serverTimestamp(),
      });

      if (newlyCompletedCourse) {
        const courseActRef = doc(collection(db, 'learningActivity'));
        batch.set(courseActRef, {
          userId,
          activityType: 'course_completed',
          courseId: course.id,
          courseTitle: course.title,
          xpEarned: xpPerCourseComplete,
          dateKey,
          timestamp: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    let certificateId: string | null = null;
    if (userRole === 'admin') {
      if (xpEarned > 0) {
        await syncAdminUserProgress(userId, xpEarned, dateKey);
      }
      await evaluateAndSyncAchievements(userId);
      if (progressPercentage === 100 && course.certificateEnabled) {
        certificateId = await issueCertificateIfEligible({
          userId,
          studentName: userName,
          course,
        });
      }
    }

    return {
      alreadyCompleted,
      progressPercentage,
      xpEarned,
      courseCompleted: progressPercentage === 100,
      certificateId,
      usedCloudFunction: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enrollments/${enrollmentId}`);
  }
}

export async function getLessonNote(userId: string, courseId: string, lessonId: string): Promise<string> {
  const noteId = `${userId}_${courseId}_${lessonId}`;
  try {
    const snap = await getDoc(doc(db, 'lessonNotes', noteId));
    if (!snap.exists()) return '';
    return String(snap.data().content || '');
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `lessonNotes/${noteId}`);
  }
}

export async function saveLessonNote(
  userId: string,
  courseId: string,
  lessonId: string,
  content: string
): Promise<void> {
  const noteId = `${userId}_${courseId}_${lessonId}`;
  try {
    await setDoc(doc(db, 'lessonNotes', noteId), {
      userId,
      courseId,
      lessonId,
      content: content.slice(0, 10000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `lessonNotes/${noteId}`);
  }
}

export async function updateSectionProgress(params: {
  userId: string;
  courseId: string;
  sectionId: string;
  completed: boolean;
  totalCourseSections: number;
}): Promise<{ progressPercentage: number; courseCompleted: boolean }> {
  const { userId, courseId, sectionId, completed, totalCourseSections } = params;
  const enrollmentId = `${userId}_${courseId}`;
  const enrollmentRef = doc(db, 'enrollments', enrollmentId);

  try {
    const snap = await getDoc(enrollmentRef);
    if (!snap.exists()) {
      throw new Error('Enrollment not found.');
    }
    const data = snap.data() as Enrollment;
    const completedSections = new Set(data.completedSectionIds || []);
    if (completed) {
      completedSections.add(sectionId);
    } else {
      completedSections.delete(sectionId);
    }

    const denom = Math.max(1, totalCourseSections);
    const progressPercentage = Math.min(100, Math.round((completedSections.size / denom) * 100));
    const courseCompleted = progressPercentage === 100;

    await updateDoc(enrollmentRef, {
      completedSectionIds: Array.from(completedSections),
      progressPercentage,
      status: courseCompleted ? 'completed' : data.status,
      updatedAt: serverTimestamp(),
    });

    return { progressPercentage, courseCompleted };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enrollments/${enrollmentId}`);
  }
}


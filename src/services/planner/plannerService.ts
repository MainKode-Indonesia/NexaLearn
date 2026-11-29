import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { getLocalDateKey } from '../../utils/cn';

export interface DailyStudyPlan {
  id: string;
  userId: string;
  dateKey: string;
  plannedLessonIds: string[];
  completedPlanIds: string[];
  notes: string;
  updatedAt: unknown;
}

export async function getDailyStudyPlan(
  userId: string,
  dateKey: string = getLocalDateKey()
): Promise<DailyStudyPlan> {
  const planId = `${userId}_${dateKey}`;
  try {
    const snap = await getDoc(doc(db, 'dailyStudyPlans', planId));
    if (!snap.exists()) {
      return {
        id: planId,
        userId,
        dateKey,
        plannedLessonIds: [],
        completedPlanIds: [],
        notes: '',
        updatedAt: null,
      };
    }
    return { id: snap.id, ...(snap.data() as Omit<DailyStudyPlan, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `dailyStudyPlans/${planId}`);
  }
}

export async function saveDailyStudyPlan(
  userId: string,
  dateKey: string,
  input: { plannedLessonIds: string[]; completedPlanIds: string[]; notes: string }
): Promise<void> {
  const planId = `${userId}_${dateKey}`;
  try {
    await setDoc(
      doc(db, 'dailyStudyPlans', planId),
      {
        userId,
        dateKey,
        plannedLessonIds: input.plannedLessonIds,
        completedPlanIds: input.completedPlanIds,
        notes: input.notes.trim().slice(0, 2000),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `dailyStudyPlans/${planId}`);
  }
}

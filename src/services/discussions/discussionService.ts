import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import type { UserRole } from '../../types/lms';

export interface DiscussionReply {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  content: string;
  createdAt: unknown;
}

export interface DiscussionThread {
  id: string;
  courseId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  title: string;
  content: string;
  replies: DiscussionReply[];
  replyCount: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export async function listCourseDiscussions(courseId: string): Promise<DiscussionThread[]> {
  try {
    const col = collection(db, 'courseDiscussions');
    const q = query(col, where('courseId', '==', courseId), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiscussionThread, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `courseDiscussions?courseId=${courseId}`);
  }
}

export async function createDiscussionThread(params: {
  courseId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  title: string;
  content: string;
}): Promise<string> {
  const { courseId, userId, userName, userRole, title, content } = params;
  const threadId = `disc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'courseDiscussions', threadId), {
      courseId,
      userId,
      userName,
      userRole,
      title: title.trim(),
      content: content.trim(),
      replies: [],
      replyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `courseDiscussions/${threadId}`);
  }
}

export async function addDiscussionReply(params: {
  threadId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  content: string;
  existingReplies: DiscussionReply[];
}): Promise<void> {
  const { threadId, userId, userName, userRole, content, existingReplies } = params;
  const replyId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const newReply: DiscussionReply = {
    id: replyId,
    userId,
    userName,
    userRole,
    content: content.trim(),
    createdAt: new Date(),
  };
  const updatedReplies = [...existingReplies, newReply];
  try {
    await updateDoc(doc(db, 'courseDiscussions', threadId), {
      replies: updatedReplies,
      replyCount: updatedReplies.length,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `courseDiscussions/${threadId}`);
  }
}

export async function deleteDiscussionThread(threadId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courseDiscussions', threadId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `courseDiscussions/${threadId}`);
  }
}

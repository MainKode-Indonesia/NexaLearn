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
import type { Category, Chapter, Course, Lesson } from '../../types/lms';
import { buildSearchKeywords, slugify } from '../../utils/cn';

// =============================================================================
// Categories
// =============================================================================
export async function listCategories(includeArchived = false): Promise<Category[]> {
  try {
    const col = collection(db, 'categories');
    const q = includeArchived
      ? query(col, orderBy('order', 'asc'))
      : query(col, where('status', '==', 'active'), orderBy('order', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function saveCategory(
  id: string | null,
  input: Omit<Category, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const categoryId = id || slugify(input.slug || input.name) || `cat_${Date.now()}`;
  const ref = doc(db, 'categories', categoryId);
  try {
    if (id) {
      await updateDoc(ref, {
        ...input,
        slug: slugify(input.slug || input.name),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...input,
        slug: slugify(input.slug || input.name),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return categoryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${categoryId}`);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
  }
}

// =============================================================================
// Courses
// =============================================================================
export async function listPublishedCourses(): Promise<Course[]> {
  try {
    const q = query(collection(db, 'courses'), where('status', '==', 'published'));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }))
      .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'courses');
  }
}

export async function listAllCoursesAdmin(instructorOnlyUid?: string): Promise<Course[]> {
  try {
    const col = collection(db, 'courses');
    const q = instructorOnlyUid ? query(col, where('instructorId', '==', instructorOnlyUid)) : col;
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'courses');
  }
}

export async function getCourseBySlug(slug: string): Promise<Course | null> {
  try {
    const q = query(collection(db, 'courses'), where('slug', '==', slug), where('status', '==', 'published'));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...(d.data() as Omit<Course, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `courses?slug=${slug}`);
  }
}

export async function getCourseById(courseId: string): Promise<Course | null> {
  try {
    const snap = await getDoc(doc(db, 'courses', courseId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Course, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `courses/${courseId}`);
  }
}

export async function saveCourse(
  courseId: string | null,
  input: Omit<
    Course,
    | 'id'
    | 'createdAt'
    | 'updatedAt'
    | 'publishedAt'
    | 'searchKeywords'
    | 'enrollmentCount'
    | 'lessonCount'
    | 'quizCount'
  > & {
    enrollmentCount?: number;
    lessonCount?: number;
    quizCount?: number;
  }
): Promise<string> {
  const id = courseId || `course_${Date.now()}`;
  const ref = doc(db, 'courses', id);
  const cleanSlug = slugify(input.slug || input.title);
  const searchKeywords = buildSearchKeywords([
    input.title,
    input.shortDescription,
    input.categoryName,
    input.tags,
    input.skills,
  ]);

  try {
    const existing = courseId ? await getDoc(ref) : null;
    const payload = {
      title: input.title.trim(),
      slug: cleanSlug,
      shortDescription: input.shortDescription.trim(),
      description: input.description.trim(),
      thumbnailURL: input.thumbnailURL || '',
      categoryId: input.categoryId,
      categoryName: input.categoryName || '',
      instructorId: input.instructorId,
      instructorName: input.instructorName.trim(),
      difficulty: input.difficulty,
      estimatedDuration: Number(input.estimatedDuration || 60),
      learningObjectives: (input.learningObjectives || []).filter(Boolean).slice(0, 15),
      prerequisites: (input.prerequisites || []).filter(Boolean).slice(0, 15),
      skills: (input.skills || []).filter(Boolean).slice(0, 15),
      tags: (input.tags || []).filter(Boolean).slice(0, 15),
      searchKeywords,
      status: input.status,
      featured: Boolean(input.featured),
      enrollmentCount: existing?.exists() ? Number(existing.data().enrollmentCount || 0) : 0,
      lessonCount: existing?.exists() ? Number(existing.data().lessonCount || 0) : 0,
      quizCount: existing?.exists() ? Number(existing.data().quizCount || 0) : 0,
      completionRequirements: input.completionRequirements || {
        requireAllLessons: true,
        minimumQuizScore: 70,
      },
      certificateEnabled: Boolean(input.certificateEnabled),
      updatedAt: serverTimestamp(),
      publishedAt:
        input.status === 'published'
          ? existing?.exists() && existing.data().publishedAt
            ? existing.data().publishedAt
            : serverTimestamp()
          : null,
    };

    if (existing?.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `courses/${id}`);
  }
}

export async function deleteCourse(courseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}`);
  }
}

// =============================================================================
// Chapters & Lessons
// =============================================================================
export async function listChapters(courseId: string): Promise<Chapter[]> {
  try {
    const q = query(collection(db, 'courses', courseId, 'chapters'), orderBy('order', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Chapter, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `courses/${courseId}/chapters`);
  }
}

export async function saveChapter(
  courseId: string,
  chapterId: string | null,
  input: { title: string; description?: string; order: number }
): Promise<string> {
  const id = chapterId || `chap_${Date.now()}`;
  const ref = doc(db, 'courses', courseId, 'chapters', id);
  try {
    if (chapterId) {
      await updateDoc(ref, {
        title: input.title.trim(),
        description: input.description?.trim() || '',
        order: input.order,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        title: input.title.trim(),
        description: input.description?.trim() || '',
        order: input.order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `courses/${courseId}/chapters/${id}`);
  }
}

export async function deleteChapter(courseId: string, chapterId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courses', courseId, 'chapters', chapterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}/chapters/${chapterId}`);
  }
}

export async function reorderChapters(courseId: string, orderedIds: string[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    orderedIds.forEach((id, idx) => {
      batch.update(doc(db, 'courses', courseId, 'chapters', id), {
        order: idx,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `courses/${courseId}/chapters`);
  }
}

export async function listLessons(courseId: string, publishedOnly = false): Promise<Lesson[]> {
  try {
    const col = collection(db, 'courses', courseId, 'lessons');
    const q = publishedOnly
      ? query(col, where('status', '==', 'published'), orderBy('order', 'asc'))
      : query(col, orderBy('order', 'asc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lesson, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `courses/${courseId}/lessons`);
  }
}

export async function getLesson(courseId: string, lessonId: string): Promise<Lesson | null> {
  try {
    const snap = await getDoc(doc(db, 'courses', courseId, 'lessons', lessonId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Lesson, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `courses/${courseId}/lessons/${lessonId}`);
  }
}

export async function saveLesson(
  courseId: string,
  lessonId: string | null,
  input: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const id = lessonId || `lesson_${Date.now()}`;
  const ref = doc(db, 'courses', courseId, 'lessons', id);
  try {
    const existing = lessonId ? await getDoc(ref) : null;
    const payload = {
      chapterId: input.chapterId,
      title: input.title.trim(),
      slug: slugify(input.slug || input.title),
      description: input.description?.trim() || '',
      contentBlocks: (input.contentBlocks || []).slice(0, 60),
      resources: (input.resources || []).slice(0, 15),
      order: Number(input.order || 0),
      estimatedReadingTime: Math.max(1, Number(input.estimatedReadingTime || 5)),
      status: input.status,
      attachedQuizId: input.attachedQuizId || null,
      updatedAt: serverTimestamp(),
    };

    if (existing?.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }

    // Sync course lessonCount
    const allLessons = await getDocs(
      query(collection(db, 'courses', courseId, 'lessons'), where('status', '==', 'published'))
    );
    await updateDoc(doc(db, 'courses', courseId), {
      lessonCount: allLessons.size,
      updatedAt: serverTimestamp(),
    });

    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `courses/${courseId}/lessons/${id}`);
  }
}

export async function deleteLesson(courseId: string, lessonId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'courses', courseId, 'lessons', lessonId));
    const allLessons = await getDocs(
      query(collection(db, 'courses', courseId, 'lessons'), where('status', '==', 'published'))
    );
    await updateDoc(doc(db, 'courses', courseId), {
      lessonCount: allLessons.size,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}/lessons/${lessonId}`);
  }
}

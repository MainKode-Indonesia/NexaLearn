import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  FileText,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  deleteChapter,
  getCourseById,
  listCategories,
  listChapters,
  listLessons,
  reorderChapters,
  saveChapter,
  saveCourse,
} from '../../services/courses/courseService';
import { uploadFileToStorage } from '../../services/firebase/storage';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Category, Chapter, CourseStatus, DifficultyLevel, Lesson } from '../../types/lms';
import { slugify } from '../../utils/cn';
import {
  Button,
  Card,
  ConfirmModal,
  ErrorBanner,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '../../components/ui/Primitives';

const PRESET_THUMBNAILS = [
  { label: 'Web Architecture', url: '/src/assets/images/course_web_architecture_1795916269312.jpg' },
  { label: 'Product Design', url: '/src/assets/images/course_product_design_1795916270446.jpg' },
  { label: 'Data Systems', url: '/src/assets/images/course_data_systems_1795916270733.jpg' },
  { label: 'Algorithms & Logic', url: '/src/assets/images/course_algorithms_logic_1795916270878.jpg' },
];

export function AdminCourseFormPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const isEditing = Boolean(courseId);
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);

  // Course fields
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailURL, setThumbnailURL] = useState(PRESET_THUMBNAILS[0].url);
  const [categoryId, setCategoryId] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('beginner');
  const [estimatedDuration, setEstimatedDuration] = useState(120);
  const [objectivesText, setObjectivesText] = useState('');
  const [prerequisitesText, setPrerequisitesText] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [status, setStatus] = useState<CourseStatus>('draft');
  const [featured, setFeatured] = useState(false);
  const [certificateEnabled, setCertificateEnabled] = useState(true);
  const [requireAllLessons, setRequireAllLessons] = useState(true);
  const [minimumQuizScore, setMinimumQuizScore] = useState(70);

  // Chapter modal/inline form
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [newChapterDesc, setNewChapterDesc] = useState('');
  const [savingChapter, setSavingChapter] = useState(false);
  const [deleteChapterTarget, setDeleteChapterTarget] = useState<Chapter | null>(null);

  const loadForm = async () => {
    setLoading(true);
    setError(null);
    try {
      const cats = await listCategories(true);
      setCategories(cats);

      if (courseId) {
        const [course, chaps, less] = await Promise.all([
          getCourseById(courseId),
          listChapters(courseId),
          listLessons(courseId, false),
        ]);
        if (!course) {
          setError('Course not found.');
          return;
        }
        setTitle(course.title);
        setSlug(course.slug);
        setShortDescription(course.shortDescription);
        setDescription(course.description);
        setThumbnailURL(course.thumbnailURL || '');
        setCategoryId(course.categoryId);
        setDifficulty(course.difficulty);
        setEstimatedDuration(course.estimatedDuration || 90);
        setObjectivesText((course.learningObjectives || []).join('\n'));
        setPrerequisitesText((course.prerequisites || []).join('\n'));
        setSkillsText((course.skills || []).join(', '));
        setTagsText((course.tags || []).join(', '));
        setStatus(course.status);
        setFeatured(course.featured);
        setCertificateEnabled(course.certificateEnabled);
        setRequireAllLessons(course.completionRequirements?.requireAllLessons ?? true);
        setMinimumQuizScore(course.completionRequirements?.minimumQuizScore ?? 70);
        setChapters(chaps);
        setLessons(less);
      } else if (cats.length > 0) {
        setCategoryId(cats[0].id);
      }
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadForm();
  }, [courseId]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isEditing) {
      setSlug(slugify(val));
    }
  };

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThumb(true);
    try {
      const url = await uploadFileToStorage(file, 'course-thumbnails', courseId || 'new');
      setThumbnailURL(url);
      toast({ title: 'Thumbnail uploaded', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Upload failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!title.trim() || !shortDescription.trim() || !categoryId) {
      toast({
        title: 'Missing required fields',
        description: 'Please enter a title, short description, and category.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const selectedCat = categories.find((c) => c.id === categoryId);
      const savedId = await saveCourse(courseId || null, {
        title,
        slug: slug || slugify(title),
        shortDescription,
        description: description || shortDescription,
        thumbnailURL,
        categoryId,
        categoryName: selectedCat?.name || categoryId,
        instructorId: profile.uid,
        instructorName: profile.displayName,
        difficulty,
        estimatedDuration: Number(estimatedDuration),
        learningObjectives: objectivesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        prerequisites: prerequisitesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        tags: tagsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        status,
        featured,
        completionRequirements: {
          requireAllLessons,
          minimumQuizScore: Number(minimumQuizScore),
        },
        certificateEnabled,
      });

      toast({
        title: isEditing ? 'Course updated' : 'Course created',
        description: 'You can now organize chapters and reading lessons.',
        variant: 'success',
      });
      if (!isEditing) {
        navigate(`/admin/courses/${savedId}/edit`, { replace: true });
      }
    } catch (err) {
      toast({
        title: 'Save failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !newChapterTitle.trim()) return;
    setSavingChapter(true);
    try {
      await saveChapter(courseId, null, {
        title: newChapterTitle.trim(),
        description: newChapterDesc.trim(),
        order: chapters.length,
      });
      setNewChapterTitle('');
      setNewChapterDesc('');
      setChapters(await listChapters(courseId));
      toast({ title: 'Chapter added', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to add chapter',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setSavingChapter(false);
    }
  };

  const handleMoveChapter = async (idx: number, dir: -1 | 1) => {
    if (!courseId) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= chapters.length) return;
    const reordered = [...chapters];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, item);
    setChapters(reordered.map((c, i) => ({ ...c, order: i })));
    try {
      await reorderChapters(
        courseId,
        reordered.map((c) => c.id)
      );
    } catch (err) {
      toast({ title: 'Reorder failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const handleDeleteChapter = async () => {
    if (!courseId || !deleteChapterTarget) return;
    try {
      await deleteChapter(courseId, deleteChapterTarget.id);
      setChapters((prev) => prev.filter((c) => c.id !== deleteChapterTarget.id));
      setDeleteChapterTarget(null);
      toast({ title: 'Chapter removed', variant: 'info' });
    } catch (err) {
      toast({ title: 'Delete failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={() => void loadForm()} />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/admin/courses"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#635BFF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Courses
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#172033] dark:text-white">
            {isEditing ? `Edit Course: ${title}` : 'Create New Course'}
          </h1>
        </div>
        {isEditing && (
          <Link to={`/admin/lessons?courseId=${courseId}`}>
            <Button variant="outline">
              <FileText className="h-4 w-4" />
              Open Lesson Studio
            </Button>
          </Link>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">Core Details</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">Course Title *</label>
                <Input
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g., Modern TypeScript & Frontend Systems"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">URL Slug *</label>
                <Input
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  placeholder="modern-typescript-systems"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">Category *</label>
                <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                  {categories.length === 0 && <option value="general">General</option>}
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                Short Summary *
              </label>
              <Input
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="One-sentence summary shown on course cards"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                Full Syllabus Overview
              </label>
              <Textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed reading curriculum description..."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                  Learning Objectives (one per line)
                </label>
                <Textarea
                  rows={4}
                  value={objectivesText}
                  onChange={(e) => setObjectivesText(e.target.value)}
                  placeholder="Design strict domain types&#10;Build accessible interfaces"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                  Prerequisites (one per line)
                </label>
                <Textarea
                  rows={4}
                  value={prerequisitesText}
                  onChange={(e) => setPrerequisitesText(e.target.value)}
                  placeholder="Basic HTML & CSS familiarity"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                  Skills Covered (comma-separated)
                </label>
                <Input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="TypeScript, State Modeling, Testing"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                  Search Tags (comma-separated)
                </label>
                <Input
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="frontend, architecture, typescript"
                />
              </div>
            </div>
          </Card>

          {isEditing && (
            <Card className="space-y-5 p-6">
              <div>
                <h2 className="text-base font-semibold">Curriculum Chapters & Lessons</h2>
                <p className="text-xs text-[#64748B]">
                  Organize your course into structured chapters, then add reading lessons inside Lesson Studio.
                </p>
              </div>

              <form onSubmit={handleAddChapter} className="flex flex-col gap-3 sm:flex-row">
                <Input
                  value={newChapterTitle}
                  onChange={(e) => setNewChapterTitle(e.target.value)}
                  placeholder="New chapter title..."
                />
                <Input
                  value={newChapterDesc}
                  onChange={(e) => setNewChapterDesc(e.target.value)}
                  placeholder="Optional description"
                />
                <Button type="submit" loading={savingChapter} variant="outline">
                  <Plus className="h-4 w-4" />
                  Add Chapter
                </Button>
              </form>

              {chapters.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-[#64748B] dark:border-slate-800">
                  No chapters added yet. Add your first chapter above before authoring lessons.
                </p>
              ) : (
                <div className="space-y-3">
                  {chapters.map((chap, idx) => {
                    const chapLessons = lessons.filter((l) => l.chapterId === chap.id);
                    return (
                      <div
                        key={chap.id}
                        className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold">
                              Chapter {idx + 1}: {chap.title}
                            </p>
                            {chap.description && (
                              <p className="mt-0.5 text-xs text-[#64748B]">{chap.description}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveChapter(idx, -1)}
                              disabled={idx === 0}
                              className="rounded p-1.5 text-[#64748B] hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                              aria-label="Move chapter up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveChapter(idx, 1)}
                              disabled={idx === chapters.length - 1}
                              className="rounded p-1.5 text-[#64748B] hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                              aria-label="Move chapter down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteChapterTarget(chap)}
                              className="rounded p-1.5 text-[#64748B] hover:bg-red-50 hover:text-[#EF4444] dark:hover:bg-red-950/30 cursor-pointer"
                              aria-label="Delete chapter"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1.5 pl-3 border-l-2 border-slate-200 dark:border-slate-800">
                          {chapLessons.map((lesson) => (
                            <div
                              key={lesson.id}
                              className="flex items-center justify-between text-xs py-1"
                            >
                              <span className="font-medium text-[#172033] dark:text-slate-200">
                                {lesson.title}{' '}
                                <span className="text-[#64748B]">({lesson.estimatedReadingTime} min · {lesson.status})</span>
                              </span>
                              <Link
                                to={`/admin/lessons?courseId=${courseId}&lessonId=${lesson.id}`}
                                className="font-medium text-[#635BFF] hover:underline"
                              >
                                Edit Blocks
                              </Link>
                            </div>
                          ))}
                          <Link
                            to={`/admin/lessons?courseId=${courseId}&chapterId=${chap.id}`}
                            className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-[#635BFF] hover:underline"
                          >
                            <Plus className="h-3 w-3" />
                            Add Lesson to Chapter
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">Publication & Settings</h2>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#64748B]">Status</label>
              <Select value={status} onChange={(e) => setStatus(e.target.value as CourseStatus)}>
                <option value="draft">Draft (Hidden from catalog)</option>
                <option value="published">Published (Live in Explore)</option>
                <option value="archived">Archived</option>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">Difficulty</label>
                <Select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                  Duration (min)
                </label>
                <Input
                  type="number"
                  min={10}
                  value={estimatedDuration}
                  onChange={(e) => setEstimatedDuration(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                Minimum Quiz Passing Score (%)
              </label>
              <Input
                type="number"
                min={0}
                max={100}
                value={minimumQuizScore}
                onChange={(e) => setMinimumQuizScore(Number(e.target.value))}
              />
            </div>

            <div className="space-y-2.5 pt-2 text-sm">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#635BFF]"
                />
                <span>Feature on public homepage</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={certificateEnabled}
                  onChange={(e) => setCertificateEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#635BFF]"
                />
                <span>Issue certificate upon 100% completion</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireAllLessons}
                  onChange={(e) => setRequireAllLessons(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-[#635BFF]"
                />
                <span>Require all published lessons</span>
              </label>
            </div>

            <Button type="submit" className="w-full" loading={saving}>
              <Save className="h-4 w-4" />
              {isEditing ? 'Save Course Changes' : 'Create Course'}
            </Button>
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">Course Thumbnail</h2>
            {thumbnailURL && (
              <img
                src={thumbnailURL}
                alt="Course preview"
                className="aspect-[4/3] w-full rounded-lg border border-slate-200 object-cover dark:border-slate-800"
              />
            )}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#64748B]">Image URL</label>
              <Input
                value={thumbnailURL}
                onChange={(e) => setThumbnailURL(e.target.value)}
                placeholder="https://... or local asset path"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#64748B]">
                Upload to Firebase Storage
              </label>
              <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                {uploadingThumb ? 'Uploading...' : 'Upload Image (max 5MB)'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleThumbUpload}
                  className="hidden"
                  disabled={uploadingThumb}
                />
              </label>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-[#64748B]">Local Curated Presets</p>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_THUMBNAILS.map((p) => (
                  <button
                    key={p.url}
                    type="button"
                    onClick={() => setThumbnailURL(p.url)}
                    className={`rounded-md border px-2 py-1.5 text-left text-[11px] font-medium transition-colors cursor-pointer ${
                      thumbnailURL === p.url
                        ? 'border-[#635BFF] bg-[#635BFF]/10 text-[#635BFF]'
                        : 'border-slate-200 text-[#64748B] hover:border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </form>

      <ConfirmModal
        open={Boolean(deleteChapterTarget)}
        title="Delete Chapter"
        description={`Remove chapter "${deleteChapterTarget?.title}"? Existing lessons referencing it should be reassigned.`}
        confirmLabel="Delete Chapter"
        onConfirm={handleDeleteChapter}
        onCancel={() => setDeleteChapterTarget(null)}
      />
    </div>
  );
}

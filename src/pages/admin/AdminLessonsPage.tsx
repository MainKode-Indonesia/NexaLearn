import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  FileText,
  GripVertical,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  deleteLesson,
  listAllCoursesAdmin,
  listChapters,
  listLessons,
  saveLesson,
} from '../../services/courses/courseService';
import { listQuizzes } from '../../services/quizzes/quizService';
import { uploadFileToStorage } from '../../services/firebase/storage';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type {
  Chapter,
  Course,
  Lesson,
  LessonBlock,
  LessonBlockType,
  Quiz,
} from '../../types/lms';
import { slugify } from '../../utils/cn';
import { LessonRenderer } from '../../components/lessons/LessonRenderer';
import {
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  ErrorBanner,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '../../components/ui/Primitives';

const BLOCK_TYPE_OPTIONS: Array<{ type: LessonBlockType; label: string }> = [
  { type: 'heading', label: 'Heading (H2/H3/H4)' },
  { type: 'paragraph', label: 'Paragraph' },
  { type: 'rich_text', label: 'Rich Text (**bold**, `code`)' },
  { type: 'callout', label: 'Callout Box' },
  { type: 'code', label: 'Code Snippet' },
  { type: 'bullet_list', label: 'Bullet List' },
  { type: 'numbered_list', label: 'Numbered List' },
  { type: 'table', label: 'Comparison Table' },
  { type: 'image', label: 'Diagram / Image' },
  { type: 'image_gallery', label: 'Image Gallery' },
  { type: 'quote', label: 'Editorial Quote' },
  { type: 'steps', label: 'Step-by-Step Guide' },
  { type: 'comparison', label: 'Side-by-Side Comparison' },
  { type: 'accordion', label: 'Collapsible Accordion' },
  { type: 'interactive_example', label: 'Interactive Concept Lab' },
  { type: 'knowledge_check', label: 'Inline Knowledge Check' },
  { type: 'downloadable_resource', label: 'Downloadable Resource' },
];

function createDefaultBlock(type: LessonBlockType): LessonBlock {
  const id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  switch (type) {
    case 'heading':
      return { id, type, level: 2, content: 'Section Heading' };
    case 'paragraph':
    case 'rich_text':
      return { id, type, content: 'Write clear, structured reading prose with **key terms** and `inline code`.' };
    case 'callout':
      return { id, type, calloutType: 'key_takeaway', title: 'Key Takeaway', content: 'Summarize the core mental model here.' };
    case 'code':
      return { id, type, language: 'typescript', content: '// Example code\nexport function example(value: string) {\n  return value.trim();\n}' };
    case 'bullet_list':
    case 'numbered_list':
      return { id, type, items: ['First key point', 'Second key point'] };
    case 'table':
      return { id, type, headers: ['Concept', 'Behavior'], rows: [['Option A', 'Fast lookup'], ['Option B', 'Low memory']] };
    case 'image':
      return { id, type, url: '/src/assets/images/course_web_architecture_1795916269312.jpg', alt: 'Architecture diagram', caption: 'Diagram caption' };
    case 'image_gallery':
      return {
        id,
        type,
        images: [
          { url: '/src/assets/images/course_web_architecture_1795916269312.jpg', alt: 'View 1', caption: 'Diagram 1' },
          { url: '/src/assets/images/course_product_design_1795916270446.jpg', alt: 'View 2', caption: 'Diagram 2' },
        ],
      };
    case 'quote':
      return { id, type, content: 'Simplicity is prerequisite for reliability.', author: 'Edsger W. Dijkstra' };
    case 'steps':
      return {
        id,
        type,
        title: 'Execution Workflow',
        steps: [
          { title: 'Analyze Constraints', description: 'Define boundaries before choosing abstractions.' },
          { title: 'Verify Invariants', description: 'Check edge cases early.' },
        ],
      };
    case 'comparison':
      return {
        id,
        type,
        comparison: {
          leftTitle: 'Approach A',
          rightTitle: 'Approach B',
          leftItems: ['Pros of A', 'Tradeoff of A'],
          rightItems: ['Pros of B', 'Tradeoff of B'],
        },
      };
    case 'accordion':
      return {
        id,
        type,
        title: 'Deep Dive Questions',
        accordionItems: [{ title: 'When should I apply this pattern?', content: 'Use it when invariants must be enforced consistently.' }],
      };
    case 'interactive_example':
      return {
        id,
        type,
        title: 'Interactive State Explorer',
        interactiveConfig: {
          kind: 'concept_toggle',
          description: 'Toggle between states to compare outputs.',
          states: [
            { label: 'State A', title: 'Initial State', explanation: 'Description of state A.', code: 'const state = "initial";' },
            { label: 'State B', title: 'Updated State', explanation: 'Description of state B.', code: 'const state = "updated";' },
          ],
        },
      };
    case 'knowledge_check':
      return {
        id,
        type,
        knowledgeCheck: {
          question: 'Which principle best supports this concept?',
          options: ['Option A', 'Option B', 'Option C'],
          correctIndex: 0,
          explanation: 'Option A accurately reflects the invariant.',
        },
      };
    case 'downloadable_resource':
      return {
        id,
        type,
        resource: {
          title: 'Reference Checklist',
          description: 'Concise summary sheet',
          fileType: 'PDF',
          fileSize: '250 KB',
          url: '/explore',
        },
      };
    default:
      return { id, type: 'paragraph', content: '' };
  }
}

export function AdminLessonsPage() {
  const { profile, isAdmin } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState(searchParams.get('courseId') || '');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lesson | null>(null);

  // Active lesson form state
  const [editingLessonId, setEditingLessonId] = useState<string | null>(
    searchParams.get('lessonId') || null
  );
  const [chapterId, setChapterId] = useState(searchParams.get('chapterId') || '');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [estimatedReadingTime, setEstimatedReadingTime] = useState(8);
  const [order, setOrder] = useState(0);
  const [status, setStatus] = useState<'draft' | 'published'>('published');
  const [attachedQuizId, setAttachedQuizId] = useState<string>('');
  const [blocks, setBlocks] = useState<LessonBlock[]>([createDefaultBlock('heading'), createDefaultBlock('paragraph')]);
  const [newBlockType, setNewBlockType] = useState<LessonBlockType>('paragraph');

  useEffect(() => {
    const init = async () => {
      if (!profile) return;
      setLoading(true);
      try {
        const [cList, qList] = await Promise.all([
          listAllCoursesAdmin(isAdmin ? undefined : profile.uid),
          listQuizzes(true),
        ]);
        setCourses(cList);
        setQuizzes(qList);
        if (!selectedCourseId && cList.length > 0) {
          setSelectedCourseId(cList[0].id);
        }
      } catch (err) {
        setError(formatFirebaseErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    void init();
  }, [profile, isAdmin]);

  const loadCourseData = async (cId: string) => {
    if (!cId) return;
    try {
      const [chaps, less] = await Promise.all([listChapters(cId), listLessons(cId, false)]);
      setChapters(chaps);
      setLessons(less);
      if (chaps.length > 0 && !chaps.some((c) => c.id === chapterId)) {
        setChapterId(chaps[0].id);
      }
      const targetId = searchParams.get('lessonId');
      if (targetId) {
        const found = less.find((l) => l.id === targetId);
        if (found) loadLessonIntoEditor(found);
      }
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    }
  };

  useEffect(() => {
    if (selectedCourseId) {
      void loadCourseData(selectedCourseId);
    }
  }, [selectedCourseId]);

  const loadLessonIntoEditor = (lesson: Lesson) => {
    setEditingLessonId(lesson.id);
    setChapterId(lesson.chapterId);
    setTitle(lesson.title);
    setSlug(lesson.slug);
    setDescription(lesson.description || '');
    setEstimatedReadingTime(lesson.estimatedReadingTime || 8);
    setOrder(lesson.order);
    setStatus(lesson.status);
    setAttachedQuizId(lesson.attachedQuizId || '');
    setBlocks(lesson.contentBlocks || []);
  };

  const resetForNewLesson = () => {
    setEditingLessonId(null);
    setTitle('');
    setSlug('');
    setDescription('');
    setEstimatedReadingTime(8);
    setOrder(lessons.length);
    setStatus('published');
    setAttachedQuizId('');
    setBlocks([createDefaultBlock('heading'), createDefaultBlock('paragraph')]);
    setSearchParams({ courseId: selectedCourseId });
  };

  const updateBlock = (idx: number, updater: (prev: LessonBlock) => LessonBlock) => {
    setBlocks((prev) => prev.map((b, i) => (i === idx ? updater(b) : b)));
  };

  const moveBlock = (from: number, to: number) => {
    if (to < 0 || to >= blocks.length) return;
    setBlocks((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const handleUploadBlockFile = async (
    idx: number,
    file: File,
    folder: 'lesson-images' | 'resources'
  ) => {
    try {
      const url = await uploadFileToStorage(file, folder, selectedCourseId || 'general');
      updateBlock(idx, (b) =>
        folder === 'lesson-images'
          ? { ...b, url }
          : {
              ...b,
              resource: {
                title: b.resource?.title || file.name,
                description: b.resource?.description || '',
                fileType: file.name.split('.').pop()?.toUpperCase() || 'FILE',
                fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
                url,
              },
            }
      );
      toast({ title: 'File uploaded to Firebase Storage', variant: 'success' });
    } catch (err) {
      toast({ title: 'Upload failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !chapterId || !title.trim()) {
      toast({
        title: 'Missing fields',
        description: 'Select a course, chapter, and lesson title.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const savedId = await saveLesson(selectedCourseId, editingLessonId, {
        chapterId,
        title,
        slug: slug || slugify(title),
        description,
        contentBlocks: blocks,
        resources: [],
        order: Number(order),
        estimatedReadingTime: Number(estimatedReadingTime),
        status,
        attachedQuizId: attachedQuizId || null,
      });
      setEditingLessonId(savedId);
      await loadCourseData(selectedCourseId);
      toast({ title: 'Lesson saved', description: `${title} (${blocks.length} blocks)`, variant: 'success' });
    } catch (err) {
      toast({ title: 'Save failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLesson = async () => {
    if (!selectedCourseId || !deleteTarget) return;
    try {
      await deleteLesson(selectedCourseId, deleteTarget.id);
      if (editingLessonId === deleteTarget.id) resetForNewLesson();
      await loadCourseData(selectedCourseId);
      setDeleteTarget(null);
      toast({ title: 'Lesson deleted', variant: 'info' });
    } catch (err) {
      toast({ title: 'Delete failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const courseQuizzes = useMemo(
    () => quizzes.filter((q) => !q.courseId || q.courseId === selectedCourseId),
    [quizzes, selectedCourseId]
  );

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (error) return <ErrorBanner message={error} />;

  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="h-6 w-6" />}
        title="No courses available"
        description="Create a course first before adding chapters and structured reading lessons."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            Lesson Block Studio
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Author structured reading lessons with 17 interactive block types — zero video required.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={selectedCourseId}
            onChange={(e) => {
              setSelectedCourseId(e.target.value);
              resetForNewLesson();
            }}
            className="sm:w-64"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
          <Button variant="outline" onClick={resetForNewLesson}>
            <Plus className="h-4 w-4" />
            New Lesson
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lesson List Sidebar */}
        <Card className="p-4 lg:col-span-4 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Course Lessons ({lessons.length})</h2>
            <span className="text-xs text-[#64748B]">{chapters.length} chapters</span>
          </div>

          {chapters.length === 0 ? (
            <p className="text-xs text-[#F59E0B]">
              This course has no chapters yet. Add a chapter in Edit Course first.
            </p>
          ) : lessons.length === 0 ? (
            <p className="text-xs text-[#64748B]">No lessons in this course yet.</p>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {lessons.map((l) => {
                const chap = chapters.find((c) => c.id === l.chapterId);
                const active = editingLessonId === l.id;
                return (
                  <div
                    key={l.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      active
                        ? 'border-[#635BFF] bg-[#635BFF]/5'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => loadLessonIntoEditor(l)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-sm font-medium">{l.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {chap?.title || 'Unassigned'} · {l.contentBlocks?.length || 0} blocks ·{' '}
                          <span className={l.status === 'published' ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
                            {l.status}
                          </span>
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(l)}
                        className="rounded p-1 text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                        aria-label="Delete lesson"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Lesson Editor */}
        <form onSubmit={handleSaveLesson} className="space-y-5 lg:col-span-8">
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold">
                {editingLessonId ? 'Edit Lesson' : 'Create New Lesson'}
              </h2>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={previewMode ? 'primary' : 'outline'}
                  onClick={() => setPreviewMode((p) => !p)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  {previewMode ? 'Back to Editor' : 'Live Preview'}
                </Button>
                <Button type="submit" size="sm" loading={saving}>
                  <Save className="h-3.5 w-3.5" />
                  Save Lesson
                </Button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Lesson Title *</label>
                <Input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!editingLessonId) setSlug(slugify(e.target.value));
                  }}
                  placeholder="e.g., Discriminated Unions & Narrowing"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Chapter *</label>
                <Select value={chapterId} onChange={(e) => setChapterId(e.target.value)} required>
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Reading Time (min)</label>
                <Input
                  type="number"
                  min={1}
                  value={estimatedReadingTime}
                  onChange={(e) => setEstimatedReadingTime(Number(e.target.value))}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Order</label>
                  <Input
                    type="number"
                    min={0}
                    value={order}
                    onChange={(e) => setOrder(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">Status</label>
                  <Select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </Select>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Short Summary</label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief lesson introduction"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Attached End-of-Lesson Quiz</label>
                <Select value={attachedQuizId} onChange={(e) => setAttachedQuizId(e.target.value)}>
                  <option value="">None</option>
                  {courseQuizzes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </Card>

          {previewMode ? (
            <Card className="p-6 sm:p-8">
              <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-[#635BFF]">
                Live Student Reading Preview
              </p>
              <h2 className="font-display text-2xl font-bold mb-4">{title || 'Untitled Lesson'}</h2>
              <LessonRenderer blocks={blocks} />
            </Card>
          ) : (
            <div className="space-y-4">
              {blocks.map((block, idx) => (
                <Card
                  key={block.id}
                  className="p-4 transition-colors"
                >
                  <div
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== idx) {
                        moveBlock(dragIndex, idx);
                      }
                      setDragIndex(null);
                    }}
                    className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#635BFF]">
                      <GripVertical className="h-4 w-4 cursor-grab text-[#64748B]" />
                      <span className="uppercase tracking-wide">
                        {BLOCK_TYPE_OPTIONS.find((o) => o.type === block.type)?.label || block.type}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, idx - 1)}
                        disabled={idx === 0}
                        className="rounded p-1 text-[#64748B] hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, idx + 1)}
                        disabled={idx === blocks.length - 1}
                        className="rounded p-1 text-[#64748B] hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBlocks((prev) => [
                            ...prev.slice(0, idx + 1),
                            { ...block, id: `blk_${Date.now()}` },
                            ...prev.slice(idx + 1),
                          ])
                        }
                        className="rounded p-1 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Duplicate block"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlocks((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded p-1 text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                        title="Remove block"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Block-specific editors */}
                  {block.type === 'heading' && (
                    <div className="grid gap-3 sm:grid-cols-4">
                      <Select
                        value={block.level || 2}
                        onChange={(e) =>
                          updateBlock(idx, (b) => ({ ...b, level: Number(e.target.value) as 2 | 3 | 4 }))
                        }
                      >
                        <option value={2}>H2</option>
                        <option value={3}>H3</option>
                        <option value={4}>H4</option>
                      </Select>
                      <Input
                        className="sm:col-span-3"
                        value={block.content || ''}
                        onChange={(e) => updateBlock(idx, (b) => ({ ...b, content: e.target.value }))}
                        placeholder="Heading text"
                      />
                    </div>
                  )}

                  {(block.type === 'paragraph' || block.type === 'rich_text') && (
                    <Textarea
                      rows={3}
                      value={block.content || ''}
                      onChange={(e) => updateBlock(idx, (b) => ({ ...b, content: e.target.value }))}
                      placeholder="Supports **bold** and `inline code`..."
                    />
                  )}

                  {block.type === 'callout' && (
                    <div className="space-y-2.5">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Select
                          value={block.calloutType || 'info'}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              calloutType: e.target.value as LessonBlock['calloutType'],
                            }))
                          }
                        >
                          <option value="info">Info</option>
                          <option value="tip">Tip</option>
                          <option value="warning">Warning</option>
                          <option value="key_takeaway">Key Takeaway</option>
                        </Select>
                        <Input
                          className="sm:col-span-2"
                          value={block.title || ''}
                          onChange={(e) => updateBlock(idx, (b) => ({ ...b, title: e.target.value }))}
                          placeholder="Callout title"
                        />
                      </div>
                      <Textarea
                        rows={2}
                        value={block.content || ''}
                        onChange={(e) => updateBlock(idx, (b) => ({ ...b, content: e.target.value }))}
                      />
                    </div>
                  )}

                  {block.type === 'code' && (
                    <div className="space-y-2">
                      <Select
                        value={block.language || 'typescript'}
                        onChange={(e) => updateBlock(idx, (b) => ({ ...b, language: e.target.value }))}
                        className="sm:w-48"
                      >
                        <option value="typescript">TypeScript</option>
                        <option value="javascript">JavaScript</option>
                        <option value="sql">SQL</option>
                        <option value="css">CSS</option>
                        <option value="html">HTML</option>
                        <option value="bash">Bash</option>
                        <option value="json">JSON</option>
                      </Select>
                      <Textarea
                        rows={5}
                        className="font-mono text-xs"
                        value={block.content || ''}
                        onChange={(e) => updateBlock(idx, (b) => ({ ...b, content: e.target.value }))}
                      />
                    </div>
                  )}

                  {(block.type === 'bullet_list' || block.type === 'numbered_list') && (
                    <Textarea
                      rows={4}
                      value={(block.items || []).join('\n')}
                      onChange={(e) =>
                        updateBlock(idx, (b) => ({
                          ...b,
                          items: e.target.value.split('\n'),
                        }))
                      }
                      placeholder="One list item per line"
                    />
                  )}

                  {block.type === 'quote' && (
                    <div className="space-y-2">
                      <Textarea
                        rows={2}
                        value={block.content || ''}
                        onChange={(e) => updateBlock(idx, (b) => ({ ...b, content: e.target.value }))}
                        placeholder="Quote text"
                      />
                      <Input
                        value={block.author || ''}
                        onChange={(e) => updateBlock(idx, (b) => ({ ...b, author: e.target.value }))}
                        placeholder="Author attribution"
                      />
                    </div>
                  )}

                  {block.type === 'image' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          value={block.url || ''}
                          onChange={(e) => updateBlock(idx, (b) => ({ ...b, url: e.target.value }))}
                          placeholder="Image URL"
                        />
                        <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-800 shrink-0">
                          <Upload className="h-3.5 w-3.5" />
                          Upload
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadBlockFile(idx, f, 'lesson-images');
                            }}
                          />
                        </label>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          value={block.alt || ''}
                          onChange={(e) => updateBlock(idx, (b) => ({ ...b, alt: e.target.value }))}
                          placeholder="Alt text"
                        />
                        <Input
                          value={block.caption || ''}
                          onChange={(e) => updateBlock(idx, (b) => ({ ...b, caption: e.target.value }))}
                          placeholder="Caption"
                        />
                      </div>
                    </div>
                  )}

                  {block.type === 'image_gallery' && (
                    <Textarea
                      rows={4}
                      className="font-mono text-xs"
                      value={JSON.stringify(block.images || [], null, 2)}
                      onChange={(e) => {
                        try {
                          const parsed = JSON.parse(e.target.value);
                          if (Array.isArray(parsed)) updateBlock(idx, (b) => ({ ...b, images: parsed }));
                        } catch {
                          // Wait for valid JSON
                        }
                      }}
                    />
                  )}

                  {block.type === 'table' && (
                    <div className="space-y-2">
                      <Input
                        value={(block.headers || []).join(' | ')}
                        onChange={(e) =>
                          updateBlock(idx, (b) => ({
                            ...b,
                            headers: e.target.value.split('|').map((s) => s.trim()),
                          }))
                        }
                        placeholder="Header 1 | Header 2 | Header 3"
                      />
                      <Textarea
                        rows={3}
                        value={(block.rows || []).map((r) => r.join(' | ')).join('\n')}
                        onChange={(e) =>
                          updateBlock(idx, (b) => ({
                            ...b,
                            rows: e.target.value
                              .split('\n')
                              .filter(Boolean)
                              .map((line) => line.split('|').map((s) => s.trim())),
                          }))
                        }
                        placeholder="Cell 1 | Cell 2 | Cell 3 (one row per line)"
                      />
                    </div>
                  )}

                  {block.type === 'steps' && (
                    <div className="space-y-2">
                      <Input
                        value={block.title || ''}
                        onChange={(e) => updateBlock(idx, (b) => ({ ...b, title: e.target.value }))}
                        placeholder="Workflow Title"
                      />
                      <Textarea
                        rows={4}
                        value={(block.steps || [])
                          .map((s) => `${s.title} :: ${s.description}`)
                          .join('\n')}
                        onChange={(e) =>
                          updateBlock(idx, (b) => ({
                            ...b,
                            steps: e.target.value
                              .split('\n')
                              .filter(Boolean)
                              .map((line) => {
                                const [st, sd = ''] = line.split('::');
                                return { title: st.trim(), description: sd.trim() };
                              }),
                          }))
                        }
                        placeholder="Step Title :: Step description (one per line)"
                      />
                    </div>
                  )}

                  {block.type === 'comparison' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Input
                          value={block.comparison?.leftTitle || ''}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              comparison: {
                                leftTitle: e.target.value,
                                rightTitle: b.comparison?.rightTitle || '',
                                leftItems: b.comparison?.leftItems || [],
                                rightItems: b.comparison?.rightItems || [],
                              },
                            }))
                          }
                          placeholder="Left Column Title"
                        />
                        <Textarea
                          rows={3}
                          value={(block.comparison?.leftItems || []).join('\n')}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              comparison: {
                                leftTitle: b.comparison?.leftTitle || '',
                                rightTitle: b.comparison?.rightTitle || '',
                                leftItems: e.target.value.split('\n'),
                                rightItems: b.comparison?.rightItems || [],
                              },
                            }))
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Input
                          value={block.comparison?.rightTitle || ''}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              comparison: {
                                leftTitle: b.comparison?.leftTitle || '',
                                rightTitle: e.target.value,
                                leftItems: b.comparison?.leftItems || [],
                                rightItems: b.comparison?.rightItems || [],
                              },
                            }))
                          }
                          placeholder="Right Column Title"
                        />
                        <Textarea
                          rows={3}
                          value={(block.comparison?.rightItems || []).join('\n')}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              comparison: {
                                leftTitle: b.comparison?.leftTitle || '',
                                rightTitle: b.comparison?.rightTitle || '',
                                leftItems: b.comparison?.leftItems || [],
                                rightItems: e.target.value.split('\n'),
                              },
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {block.type === 'accordion' && (
                    <div className="space-y-2">
                      <Input
                        value={block.title || ''}
                        onChange={(e) => updateBlock(idx, (b) => ({ ...b, title: e.target.value }))}
                        placeholder="Accordion Section Title"
                      />
                      <Textarea
                        rows={4}
                        value={(block.accordionItems || [])
                          .map((a) => `${a.title} :: ${a.content}`)
                          .join('\n')}
                        onChange={(e) =>
                          updateBlock(idx, (b) => ({
                            ...b,
                            accordionItems: e.target.value
                              .split('\n')
                              .filter(Boolean)
                              .map((line) => {
                                const [at, ac = ''] = line.split('::');
                                return { title: at.trim(), content: ac.trim() };
                              }),
                          }))
                        }
                        placeholder="Question Title :: Answer Content (one per line)"
                      />
                    </div>
                  )}

                  {block.type === 'interactive_example' && (
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          value={block.title || ''}
                          onChange={(e) => updateBlock(idx, (b) => ({ ...b, title: e.target.value }))}
                          placeholder="Interactive Lab Title"
                        />
                        <Select
                          value={block.interactiveConfig?.kind || 'concept_toggle'}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              interactiveConfig: {
                                ...(b.interactiveConfig || {}),
                                kind: e.target.value as NonNullable<LessonBlock['interactiveConfig']>['kind'],
                              },
                            }))
                          }
                        >
                          <option value="concept_toggle">Concept State Switcher</option>
                          <option value="complexity_explorer">Big-O Complexity Explorer</option>
                          <option value="flexbox_simulator">CSS Flexbox Simulator</option>
                          <option value="grid_playground">CSS Grid Playground</option>
                        </Select>
                      </div>
                      <Input
                        value={block.interactiveConfig?.description || ''}
                        onChange={(e) =>
                          updateBlock(idx, (b) => ({
                            ...b,
                            interactiveConfig: {
                              ...(b.interactiveConfig || { kind: 'concept_toggle' }),
                              description: e.target.value,
                            },
                          }))
                        }
                        placeholder="Instructional prompt for the interactive widget"
                      />
                    </div>
                  )}

                  {block.type === 'knowledge_check' && (
                    <div className="space-y-2">
                      <Input
                        value={block.knowledgeCheck?.question || ''}
                        onChange={(e) =>
                          updateBlock(idx, (b) => ({
                            ...b,
                            knowledgeCheck: {
                              question: e.target.value,
                              options: b.knowledgeCheck?.options || ['', ''],
                              correctIndex: b.knowledgeCheck?.correctIndex ?? 0,
                              explanation: b.knowledgeCheck?.explanation || '',
                            },
                          }))
                        }
                        placeholder="Inline check question"
                      />
                      <Textarea
                        rows={3}
                        value={(block.knowledgeCheck?.options || []).join('\n')}
                        onChange={(e) =>
                          updateBlock(idx, (b) => ({
                            ...b,
                            knowledgeCheck: {
                              question: b.knowledgeCheck?.question || '',
                              options: e.target.value.split('\n'),
                              correctIndex: b.knowledgeCheck?.correctIndex ?? 0,
                              explanation: b.knowledgeCheck?.explanation || '',
                            },
                          }))
                        }
                        placeholder="One answer option per line"
                      />
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Input
                          type="number"
                          min={0}
                          value={block.knowledgeCheck?.correctIndex ?? 0}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              knowledgeCheck: {
                                question: b.knowledgeCheck?.question || '',
                                options: b.knowledgeCheck?.options || [],
                                correctIndex: Number(e.target.value),
                                explanation: b.knowledgeCheck?.explanation || '',
                              },
                            }))
                          }
                          placeholder="0-based correct index"
                        />
                        <Input
                          className="sm:col-span-2"
                          value={block.knowledgeCheck?.explanation || ''}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              knowledgeCheck: {
                                question: b.knowledgeCheck?.question || '',
                                options: b.knowledgeCheck?.options || [],
                                correctIndex: b.knowledgeCheck?.correctIndex ?? 0,
                                explanation: e.target.value,
                              },
                            }))
                          }
                          placeholder="Explanation shown after answering"
                        />
                      </div>
                    </div>
                  )}

                  {block.type === 'downloadable_resource' && (
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Input
                          value={block.resource?.title || ''}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              resource: {
                                title: e.target.value,
                                fileType: b.resource?.fileType || 'PDF',
                                url: b.resource?.url || '',
                                description: b.resource?.description || '',
                                fileSize: b.resource?.fileSize || '',
                              },
                            }))
                          }
                          placeholder="Resource Title"
                        />
                        <Input
                          value={block.resource?.fileType || ''}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              resource: {
                                title: b.resource?.title || '',
                                fileType: e.target.value,
                                url: b.resource?.url || '',
                                description: b.resource?.description || '',
                                fileSize: b.resource?.fileSize || '',
                              },
                            }))
                          }
                          placeholder="PDF / MD / ZIP"
                        />
                        <Input
                          value={block.resource?.fileSize || ''}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              resource: {
                                title: b.resource?.title || '',
                                fileType: b.resource?.fileType || 'PDF',
                                url: b.resource?.url || '',
                                description: b.resource?.description || '',
                                fileSize: e.target.value,
                              },
                            }))
                          }
                          placeholder="e.g., 420 KB"
                        />
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          value={block.resource?.url || ''}
                          onChange={(e) =>
                            updateBlock(idx, (b) => ({
                              ...b,
                              resource: {
                                title: b.resource?.title || '',
                                fileType: b.resource?.fileType || 'PDF',
                                url: e.target.value,
                                description: b.resource?.description || '',
                                fileSize: b.resource?.fileSize || '',
                              },
                            }))
                          }
                          placeholder="Download URL"
                        />
                        <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-800 shrink-0">
                          <Upload className="h-3.5 w-3.5" />
                          Upload Resource
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadBlockFile(idx, f, 'resources');
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </Card>
              ))}

              {/* Add Block Bar */}
              <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <Select
                  value={newBlockType}
                  onChange={(e) => setNewBlockType(e.target.value as LessonBlockType)}
                  className="flex-1"
                >
                  {BLOCK_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.type} value={opt.type}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setBlocks((prev) => [...prev, createDefaultBlock(newBlockType)])}
                >
                  <Plus className="h-4 w-4" />
                  Add Block
                </Button>
                <Button type="submit" loading={saving}>
                  <Save className="h-4 w-4" />
                  Save Lesson
                </Button>
              </Card>
            </div>
          )}
        </form>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Lesson"
        description={`Delete "${deleteTarget?.title}"? This will update the course's published lesson count.`}
        confirmLabel="Delete Lesson"
        onConfirm={handleDeleteLesson}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

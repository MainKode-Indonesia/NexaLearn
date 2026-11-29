import React, { useEffect, useMemo, useState } from 'react';
import { Edit, FileQuestion, Plus, Save, Search, Trash2, Upload } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { listCategories } from '../../services/courses/courseService';
import {
  deleteQuestionWithKey,
  getAnswerKeyAdmin,
  listQuestionsAdmin,
  saveQuestionWithKey,
} from '../../services/quizzes/quizService';
import { uploadFileToStorage } from '../../services/firebase/storage';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Category, Question, QuestionType } from '../../types/lms';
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

const QUESTION_TYPES: Array<{ value: QuestionType; label: string }> = [
  { value: 'single_choice', label: 'Multiple Choice (Single Answer)' },
  { value: 'multiple_choice', label: 'Multiple Select (All That Apply)' },
  { value: 'true_false', label: 'True / False' },
  { value: 'fill_blank', label: 'Fill in the Blank' },
  { value: 'matching', label: 'Matching Pairs' },
  { value: 'ordering', label: 'Ordering / Sequencing' },
  { value: 'scenario', label: 'Scenario-Based Choice' },
  { value: 'short_answer', label: 'Short Text Answer' },
];

export function AdminQuestionsPage() {
  const { toast } = useToast();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | QuestionType>('all');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Question | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionType, setQuestionType] = useState<QuestionType>('single_choice');
  const [content, setContent] = useState('');
  const [optionsText, setOptionsText] = useState('Option A\nOption B\nOption C\nOption D');
  const [matchTargetsText, setMatchTargetsText] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('Option A');
  const [acceptableAnswersText, setAcceptableAnswersText] = useState('');
  const [explanation, setExplanation] = useState('');
  const [points, setPoints] = useState(10);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [categoryId, setCategoryId] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [codeLanguage, setCodeLanguage] = useState('typescript');
  const [imageURL, setImageURL] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [qList, cList] = await Promise.all([listQuestionsAdmin(), listCategories(true)]);
      setQuestions(qList);
      setCategories(cList);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setQuestionType('single_choice');
    setContent('');
    setOptionsText('Option A\nOption B\nOption C\nOption D');
    setMatchTargetsText('');
    setCorrectAnswer('Option A');
    setAcceptableAnswersText('');
    setExplanation('');
    setPoints(10);
    setDifficulty('medium');
    setCategoryId(categories[0]?.id || '');
    setTagsText('');
    setCodeSnippet('');
    setCodeLanguage('typescript');
    setImageURL('');
  };

  const handleEdit = async (q: Question) => {
    setEditingId(q.id);
    setQuestionType(q.questionType);
    setContent(q.content);
    setOptionsText((q.options || []).join('\n'));
    setMatchTargetsText((q.matchTargets || []).join('\n'));
    setPoints(q.points);
    setDifficulty(q.difficulty);
    setCategoryId(q.categoryId || '');
    setTagsText((q.tags || []).join(', '));
    setCodeSnippet(q.codeSnippet || '');
    setCodeLanguage(q.codeLanguage || 'typescript');
    setImageURL(q.imageURL || '');
    try {
      const key = await getAnswerKeyAdmin(q.id);
      setCorrectAnswer(key?.correctAnswer || '');
      setAcceptableAnswersText((key?.acceptableAnswers || []).join(', '));
      setExplanation(key?.explanation || '');
    } catch (err) {
      toast({ title: 'Could not load answer key', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadFileToStorage(file, 'lesson-images', 'questions');
      setImageURL(url);
      toast({ title: 'Question image uploaded', variant: 'success' });
    } catch (err) {
      toast({ title: 'Upload failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !correctAnswer.trim() || !explanation.trim()) {
      toast({
        title: 'Missing required fields',
        description: 'Question prompt, correct answer, and explanation are required.',
        variant: 'error',
      });
      return;
    }

    const parsedOptions =
      questionType === 'true_false'
        ? ['True', 'False']
        : optionsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);

    const parsedTargets = matchTargetsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      await saveQuestionWithKey(
        editingId,
        {
          questionType,
          content,
          options: parsedOptions,
          matchTargets: parsedTargets,
          points: Number(points),
          difficulty,
          categoryId,
          tags: tagsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          imageURL,
          codeSnippet,
          codeLanguage,
        },
        {
          correctAnswer: correctAnswer.trim(),
          acceptableAnswers: acceptableAnswersText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          explanation,
        }
      );
      toast({
        title: editingId ? 'Question & answer key updated' : 'Question added to bank',
        variant: 'success',
      });
      resetForm();
      await loadData();
    } catch (err) {
      toast({ title: 'Save failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteQuestionWithKey(deleteTarget.id);
      setDeleteTarget(null);
      toast({ title: 'Question deleted', variant: 'info' });
      await loadData();
    } catch (err) {
      toast({ title: 'Delete failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (typeFilter !== 'all' && q.questionType !== typeFilter) return false;
      if (search.trim()) {
        const s = search.toLowerCase();
        return (
          q.content.toLowerCase().includes(s) ||
          (q.tags || []).some((t) => t.toLowerCase().includes(s))
        );
      }
      return true;
    });
  }, [questions, typeFilter, search]);

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (error) return <ErrorBanner message={error} onRetry={() => void loadData()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            Question Bank & Answer Keys
          </h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
            Answer keys are stored in a staff-only Firestore collection (`questionAnswerKeys`) isolated from student clients.
          </p>
        </div>
        <Button onClick={resetForm}>
          <Plus className="h-4 w-4" />
          New Question
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <Card className="p-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search questions or tags..."
                  className="pl-9"
                />
              </div>
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | QuestionType)}
                className="sm:w-48"
              >
                <option value="all">All Types</option>
                {QUESTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
          </Card>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<FileQuestion className="h-6 w-6" />}
              title="No questions found"
              description="Create questions across 8 interactive formats using the editor."
            />
          ) : (
            <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
              {filtered.map((q) => (
                <Card key={q.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#172033] dark:text-slate-100">
                        {q.content}
                      </p>
                      <p className="mt-1 font-mono text-xs text-[#64748B]">
                        {q.questionType} · {q.difficulty} · {q.points} pts
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleEdit(q)}
                        className="rounded p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#635BFF] dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(q)}
                        className="rounded p-1.5 text-[#64748B] hover:bg-red-50 hover:text-[#EF4444] dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSave} className="lg:col-span-6">
          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">
              {editingId ? 'Edit Question & Answer Key' : 'Create Question'}
            </h2>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Question Type</label>
                <Select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value as QuestionType)}
                >
                  {QUESTION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Points</label>
                <Input
                  type="number"
                  min={1}
                  value={points}
                  onChange={(e) => setPoints(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Question Prompt *</label>
              <Textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
              />
            </div>

            {questionType !== 'true_false' &&
              questionType !== 'fill_blank' &&
              questionType !== 'short_answer' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#64748B]">
                    Options / Items (one per line)
                  </label>
                  <Textarea
                    rows={4}
                    value={optionsText}
                    onChange={(e) => setOptionsText(e.target.value)}
                  />
                </div>
              )}

            {questionType === 'matching' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Match Targets (one per line)
                </label>
                <Textarea
                  rows={3}
                  value={matchTargetsText}
                  onChange={(e) => setMatchTargetsText(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">
                Correct Answer *{' '}
                <span className="font-normal">
                  (For multiple_choice/ordering use JSON array; for matching use JSON object)
                </span>
              </label>
              <Input
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
                placeholder='e.g. Option A or ["Option A","Option B"]'
                required
              />
            </div>

            {(questionType === 'fill_blank' || questionType === 'short_answer') && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Acceptable Alternate Answers (comma-separated)
                </label>
                <Input
                  value={acceptableAnswersText}
                  onChange={(e) => setAcceptableAnswersText(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Explanation *</label>
              <Textarea
                rows={2}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Difficulty</label>
                <Select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Category</label>
                <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">General</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Tags</label>
                <Input value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Optional Code Snippet
                </label>
                <Textarea
                  rows={2}
                  className="font-mono text-xs"
                  value={codeSnippet}
                  onChange={(e) => setCodeSnippet(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">
                  Optional Diagram Image
                </label>
                <div className="flex gap-2">
                  <Input
                    value={imageURL}
                    onChange={(e) => setImageURL(e.target.value)}
                    placeholder="Image URL"
                  />
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-200 px-3 text-xs font-medium hover:bg-slate-50 dark:border-slate-800 shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel
                </Button>
              )}
              <Button type="submit" loading={saving}>
                <Save className="h-4 w-4" />
                {editingId ? 'Save Question' : 'Add Question'}
              </Button>
            </div>
          </Card>
        </form>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Question"
        description="Delete this question and its secured answer key from Firestore?"
        confirmLabel="Delete Question"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download, Edit, ExternalLink, FolderTree, GraduationCap, Plus, Save, Trash2 } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import {
  deleteCategory,
  listAllCoursesAdmin,
  listCategories,
  saveCategory,
} from '../../services/courses/courseService';
import {
  deleteAchievement,
  issueCertificateIfEligible,
  listAchievements,
  listAllCertificatesAdmin,
  listAllUsersAdmin,
  saveAchievement,
  toggleCertificateStatus,
} from '../../services/achievements/gamificationService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Achievement, Category, Certificate, Course, UserProfile } from '../../types/lms';
import { formatFirestoreDate, slugify } from '../../utils/cn';
import { downloadCertificatePdf } from '../../utils/pdfCertificate';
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

// =============================================================================
// 1. Admin Categories Page
// =============================================================================
export function AdminCategoriesPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#635BFF');
  const [order, setOrder] = useState(1);
  const [status, setStatus] = useState<'active' | 'archived'>('active');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setCategories(await listCategories(true));
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const reset = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setDescription('');
    setColor('#635BFF');
    setOrder(categories.length + 1);
    setStatus('active');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await saveCategory(editingId, {
        name: name.trim(),
        slug: slug || slugify(name),
        description: description.trim(),
        icon: 'BookOpen',
        color,
        status,
        order: Number(order),
      });
      toast({ title: editingId ? 'Category updated' : 'Category created', variant: 'success' });
      reset();
      await load();
    } catch (err) {
      toast({ title: 'Save failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCategory(deleteTarget.id);
      setDeleteTarget(null);
      toast({ title: 'Category deleted', variant: 'info' });
      await load();
    } catch (err) {
      toast({ title: 'Delete failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  if (loading) return <Skeleton className="h-72 w-full" />;
  if (error) return <ErrorBanner message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            Course Categories
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">Organize public catalog tracks and filters.</p>
        </div>
        <Button onClick={reset} variant="outline">
          <Plus className="h-4 w-4" />
          New Category
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {categories.length === 0 ? (
            <EmptyState
              icon={<FolderTree className="h-6 w-6" />}
              title="No categories yet"
              description="Add your first learning track category on the right."
            />
          ) : (
            categories.map((cat) => (
              <Card key={cat.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold">{cat.name}</p>
                  <p className="text-xs text-[#64748B]">
                    /{cat.slug} · Order {cat.order} · {cat.status}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(cat.id);
                      setName(cat.name);
                      setSlug(cat.slug);
                      setDescription(cat.description || '');
                      setColor(cat.color || '#635BFF');
                      setOrder(cat.order);
                      setStatus(cat.status);
                    }}
                    className="rounded p-1.5 text-[#64748B] hover:text-[#635BFF] cursor-pointer"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(cat)}
                    className="rounded p-1.5 text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>

        <form onSubmit={handleSave} className="lg:col-span-5">
          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">
              {editingId ? 'Edit Category' : 'Add Category'}
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Name *</label>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!editingId) setSlug(slugify(e.target.value));
                }}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Slug</label>
              <Input value={slug} onChange={(e) => setSlug(slugify(e.target.value))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Description</label>
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Order</label>
                <Input type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Accent</label>
                <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="p-1" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Status</label>
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'active' | 'archived')}
                >
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </Select>
              </div>
            </div>
            <Button type="submit" className="w-full" loading={saving}>
              <Save className="h-4 w-4" />
              Save Category
            </Button>
          </Card>
        </form>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Category"
        description={`Delete category "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// =============================================================================
// 2. Admin Achievements Page
// =============================================================================
export function AdminAchievementsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Achievement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [criteriaType, setCriteriaType] = useState<Achievement['criteriaType']>('lessons_completed');
  const [threshold, setThreshold] = useState(1);
  const [xpReward, setXpReward] = useState(50);
  const [status, setStatus] = useState<'active' | 'archived'>('active');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listAchievements(true));
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCriteriaType('lessons_completed');
    setThreshold(1);
    setXpReward(50);
    setStatus('active');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSaving(true);
    try {
      await saveAchievement(editingId, {
        title: title.trim(),
        description: description.trim(),
        icon: 'Award',
        criteriaType,
        threshold: Math.max(1, Number(threshold)),
        xpReward: Math.max(0, Number(xpReward)),
        status,
      });
      toast({ title: editingId ? 'Achievement updated' : 'Achievement created', variant: 'success' });
      reset();
      await load();
    } catch (err) {
      toast({ title: 'Save failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAchievement(deleteTarget.id);
      setDeleteTarget(null);
      toast({ title: 'Achievement removed', variant: 'info' });
      await load();
    } catch (err) {
      toast({ title: 'Delete failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  if (loading) return <Skeleton className="h-72 w-full" />;
  if (error) return <ErrorBanner message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
            Achievements & Milestones
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Configure automatic XP milestone badges awarded to learners.
          </p>
        </div>
        <Button onClick={reset} variant="outline">
          <Plus className="h-4 w-4" />
          New Achievement
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {items.length === 0 ? (
            <EmptyState
              icon={<Award className="h-6 w-6" />}
              title="No achievements configured"
              description="Define milestone rules on the right to reward learner consistency."
            />
          ) : (
            items.map((ach) => (
              <Card key={ach.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold">{ach.title}</p>
                  <p className="text-xs text-[#64748B]">{ach.description}</p>
                  <p className="mt-1 font-mono text-[11px] text-[#635BFF]">
                    {ach.criteriaType} &ge; {ach.threshold} · +{ach.xpReward} XP · {ach.status}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(ach.id);
                      setTitle(ach.title);
                      setDescription(ach.description);
                      setCriteriaType(ach.criteriaType);
                      setThreshold(ach.threshold);
                      setXpReward(ach.xpReward);
                      setStatus(ach.status);
                    }}
                    className="rounded p-1.5 text-[#64748B] hover:text-[#635BFF] cursor-pointer"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ach)}
                    className="rounded p-1.5 text-[#64748B] hover:text-[#EF4444] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))
          )}
        </div>

        <form onSubmit={handleSave} className="lg:col-span-5">
          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">
              {editingId ? 'Edit Achievement' : 'Add Achievement'}
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Title *</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Description *</label>
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#64748B]">Criteria Type</label>
              <Select
                value={criteriaType}
                onChange={(e) => setCriteriaType(e.target.value as Achievement['criteriaType'])}
              >
                <option value="lessons_completed">Lessons Completed</option>
                <option value="quizzes_passed">Quizzes Passed</option>
                <option value="perfect_score">Perfect Quiz Score (100%)</option>
                <option value="streak_days">Streak Days</option>
                <option value="courses_enrolled">Courses Enrolled</option>
                <option value="courses_completed">Courses Completed</option>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Threshold</label>
                <Input type="number" min={1} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">XP Bonus</label>
                <Input type="number" min={0} value={xpReward} onChange={(e) => setXpReward(Number(e.target.value))} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Status</label>
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'active' | 'archived')}
                >
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </Select>
              </div>
            </div>
            <Button type="submit" className="w-full" loading={saving}>
              <Save className="h-4 w-4" />
              Save Achievement
            </Button>
          </Card>
        </form>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Achievement"
        description={`Delete achievement "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// =============================================================================
// 3. Admin Certificates Page
// =============================================================================
export function AdminCertificatesPage() {
  const { toast } = useToast();
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [certList, userList, courseList] = await Promise.all([
        listAllCertificatesAdmin(),
        listAllUsersAdmin(),
        listAllCoursesAdmin(),
      ]);
      setCerts(certList);
      setUsers(userList);
      setCourses(courseList);
      if (userList.length > 0 && !selectedUserId) setSelectedUserId(userList[0].uid);
      if (courseList.length > 0 && !selectedCourseId) setSelectedCourseId(courseList[0].id);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleIssueManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = users.find((u) => u.uid === selectedUserId);
    const course = courses.find((c) => c.id === selectedCourseId);
    if (!user || !course) return;
    setIssuing(true);
    try {
      const certId = await issueCertificateIfEligible({
        userId: user.uid,
        studentName: user.displayName,
        course,
      });
      toast({ title: 'Certificate issued', description: `ID: ${certId}`, variant: 'success' });
      await load();
    } catch (err) {
      toast({ title: 'Issue failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setIssuing(false);
    }
  };

  const handleToggleRevoke = async (cert: Certificate) => {
    const next = cert.status === 'valid' ? 'revoked' : 'valid';
    try {
      await toggleCertificateStatus(cert.id, next);
      setCerts((prev) => prev.map((c) => (c.id === cert.id ? { ...c, status: next } : c)));
      toast({ title: `Certificate ${next}`, variant: 'info' });
    } catch (err) {
      toast({ title: 'Update failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    }
  };

  if (loading) return <Skeleton className="h-72 w-full" />;
  if (error) return <ErrorBanner message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Certificates & Verification Registry
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Issue verifiable PDF credentials, download copies, or revoke invalidated certificates.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleIssueManual} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-[#64748B]">Learner</label>
            <Select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}>
              {users.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-xs font-medium text-[#64748B]">Course</label>
            <Select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" loading={issuing}>
            <Plus className="h-4 w-4" />
            Issue Certificate
          </Button>
        </form>
      </Card>

      {certs.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="No certificates issued yet"
          description="Certificates are issued automatically on 100% completion or manually above."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Learner</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Verification Code</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Issued</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {certs.map((cert) => (
                  <tr key={cert.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium">{cert.studentName}</td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{cert.courseName}</td>
                    <td className="px-4 py-3 font-mono text-xs">{cert.verificationCode}</td>
                    <td className="px-4 py-3 text-xs font-semibold capitalize">
                      <span className={cert.status === 'valid' ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                        {cert.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#64748B]">
                      {formatFirestoreDate(cert.issuedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => downloadCertificatePdf(cert)}
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#635BFF] dark:hover:bg-slate-800 cursor-pointer"
                          title="Download PDF"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <Link
                          to={`/verify/${cert.id}`}
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#635BFF] dark:hover:bg-slate-800"
                          title="Public verify page"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleToggleRevoke(cert)}
                        >
                          {cert.status === 'valid' ? 'Revoke' : 'Reinstate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

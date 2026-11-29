import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { updateOwnProfile } from '../../services/auth/authService';
import { listCategories } from '../../services/courses/courseService';
import { uploadFileToStorage } from '../../services/firebase/storage';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { Category } from '../../types/lms';
import { Button, Card, Input, Textarea } from '../../components/ui/Primitives';

export function ProfilePage() {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);
  const [publicProfile, setPublicProfile] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setBio(profile.bio || '');
      setPhotoURL(profile.photoURL || '');
      setInterests(profile.interests || []);
      setShowOnLeaderboard(profile.privacySettings?.showOnLeaderboard !== false);
      setPublicProfile(profile.privacySettings?.publicProfile !== false);
    }
  }, [profile]);

  useEffect(() => {
    void listCategories(false).then(setCategories).catch(() => {});
  }, []);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    try {
      setUploadPct(1);
      const url = await uploadFileToStorage(file, 'avatars', firebaseUser.uid, (pct) =>
        setUploadPct(pct)
      );
      setPhotoURL(url);
      toast({ title: 'Avatar uploaded', description: 'Click Save Profile to apply.', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Avatar upload failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setUploadPct(null);
    }
  };

  const toggleInterest = (id: string) => {
    setInterests((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 10)
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !displayName.trim()) return;
    setSaving(true);
    try {
      await updateOwnProfile(firebaseUser.uid, {
        displayName,
        bio,
        photoURL,
        interests,
        privacySettings: { showOnLeaderboard, publicProfile },
      });
      await refreshProfile();
      toast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      toast({
        title: 'Update failed',
        description: formatFirebaseErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Profile Settings
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Manage your public learner identity, interests, avatar, and privacy preferences.
        </p>
      </div>

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleSave} className="space-y-6">
          <div className="flex flex-wrap items-center gap-5">
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full border border-slate-200 object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#635BFF] text-xl font-bold text-white">
                {(displayName || 'L')[0].toUpperCase()}
              </div>
            )}
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadPct !== null ? `Uploading ${uploadPct}%...` : 'Upload Avatar'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleAvatarUpload}
                />
              </label>
              <p className="mt-1.5 text-[11px] text-[#64748B]">
                Stored securely in Firebase Storage (max 5 MB).
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium">Display Name</label>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium">Email (Read-Only)</label>
              <Input value={profile?.email || firebaseUser?.email || ''} disabled />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium">Bio</label>
            <Textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share what topics you are focused on mastering..."
            />
          </div>

          {categories.length > 0 && (
            <div>
              <label className="mb-2 block text-xs font-medium">Learning Interests</label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const selected = interests.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleInterest(cat.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#635BFF] bg-[#635BFF]/10 text-[#635BFF]'
                          : 'border-slate-200 text-[#64748B] hover:border-slate-300 dark:border-slate-800'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h3 className="text-sm font-semibold">Privacy & Appearance</h3>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={showOnLeaderboard}
                onChange={(e) => setShowOnLeaderboard(e.target.checked)}
                className="h-4 w-4 rounded accent-[#635BFF]"
              />
              <span>Show my display name and XP on the public leaderboard</span>
            </label>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={publicProfile}
                onChange={(e) => setPublicProfile(e.target.checked)}
                className="h-4 w-4 rounded accent-[#635BFF]"
              />
              <span>Allow certificate verification display</span>
            </label>

            <div className="flex items-center gap-3 pt-2">
              <span className="text-xs font-medium text-[#64748B]">Theme:</span>
              <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                {(['light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className={`rounded-md px-3 py-1 text-xs font-medium capitalize cursor-pointer ${
                      theme === t
                        ? 'bg-white text-[#172033] shadow-xs dark:bg-slate-950 dark:text-white'
                        : 'text-[#64748B]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

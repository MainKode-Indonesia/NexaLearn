import React, { useEffect, useState } from 'react';
import { Save, ShieldAlert, Terminal } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import {
  DEFAULT_PLATFORM_SETTINGS,
  getPlatformSettings,
  savePlatformSettings,
} from '../../services/achievements/gamificationService';
import { formatFirebaseErrorMessage } from '../../services/firebase/errors';
import type { TestimonialItem } from '../../types/lms';
import { Button, Card, ErrorBanner, Input, Skeleton, Textarea } from '../../components/ui/Primitives';

export function AdminSettingsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [platformName, setPlatformName] = useState(DEFAULT_PLATFORM_SETTINGS.platformName);
  const [tagline, setTagline] = useState(DEFAULT_PLATFORM_SETTINGS.tagline || '');
  const [xpPerLesson, setXpPerLesson] = useState(DEFAULT_PLATFORM_SETTINGS.xpPerLesson);
  const [xpPerQuizPass, setXpPerQuizPass] = useState(DEFAULT_PLATFORM_SETTINGS.xpPerQuizPass);
  const [xpPerCourseComplete, setXpPerCourseComplete] = useState(
    DEFAULT_PLATFORM_SETTINGS.xpPerCourseComplete
  );
  const [xpPerLevel, setXpPerLevel] = useState(DEFAULT_PLATFORM_SETTINGS.xpPerLevel);
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [leaderboardEnabled, setLeaderboardEnabled] = useState(true);
  const [requireSequentialLessons, setRequireSequentialLessons] = useState(false);
  const [cloudFunctionsEnabled, setCloudFunctionsEnabled] = useState(false);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(
    DEFAULT_PLATFORM_SETTINGS.testimonials || []
  );

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await getPlatformSettings();
      setPlatformName(s.platformName);
      setTagline(s.tagline || '');
      setXpPerLesson(s.xpPerLesson);
      setXpPerQuizPass(s.xpPerQuizPass);
      setXpPerCourseComplete(s.xpPerCourseComplete);
      setXpPerLevel(s.xpPerLevel);
      setAllowRegistration(s.allowRegistration);
      setLeaderboardEnabled(s.leaderboardEnabled);
      setRequireSequentialLessons(Boolean(s.requireSequentialLessons));
      setCloudFunctionsEnabled(Boolean(s.cloudFunctionsEnabled));
      setTestimonials(s.testimonials || DEFAULT_PLATFORM_SETTINGS.testimonials || []);
    } catch (err) {
      setError(formatFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await savePlatformSettings({
        platformName: platformName.trim() || 'NexaLearn',
        tagline: tagline.trim(),
        xpPerLesson: Number(xpPerLesson),
        xpPerQuizPass: Number(xpPerQuizPass),
        xpPerCourseComplete: Number(xpPerCourseComplete),
        xpPerLevel: Math.max(50, Number(xpPerLevel)),
        allowRegistration,
        leaderboardEnabled,
        requireSequentialLessons,
        cloudFunctionsEnabled,
        testimonials,
      });
      toast({ title: 'Platform settings saved', variant: 'success' });
    } catch (err) {
      toast({ title: 'Save failed', description: formatFirebaseErrorMessage(err), variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (error) return <ErrorBanner message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033] dark:text-white">
          Platform Settings & Deployment Setup
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          Configure XP progression formulas, learner visibility, and Firebase Cloud Functions status.
        </p>
      </div>

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">Branding & Gamification Rules</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Platform Name</label>
                <Input value={platformName} onChange={(e) => setPlatformName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">Tagline</label>
                <Input value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">XP / Lesson</label>
                <Input
                  type="number"
                  min={0}
                  value={xpPerLesson}
                  onChange={(e) => setXpPerLesson(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">XP / Quiz Pass</label>
                <Input
                  type="number"
                  min={0}
                  value={xpPerQuizPass}
                  onChange={(e) => setXpPerQuizPass(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">XP / Course</label>
                <Input
                  type="number"
                  min={0}
                  value={xpPerCourseComplete}
                  onChange={(e) => setXpPerCourseComplete(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#64748B]">XP / Level</label>
                <Input
                  type="number"
                  min={50}
                  value={xpPerLevel}
                  onChange={(e) => setXpPerLevel(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 text-sm">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowRegistration}
                  onChange={(e) => setAllowRegistration(e.target.checked)}
                  className="h-4 w-4 accent-[#635BFF]"
                />
                <span>Allow public student account registration</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={leaderboardEnabled}
                  onChange={(e) => setLeaderboardEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#635BFF]"
                />
                <span>Enable student leaderboard rankings</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireSequentialLessons}
                  onChange={(e) => setRequireSequentialLessons(e.target.checked)}
                  className="h-4 w-4 accent-[#635BFF]"
                />
                <span>Enforce sequential lesson completion order</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cloudFunctionsEnabled}
                  onChange={(e) => setCloudFunctionsEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#635BFF]"
                />
                <span>
                  Call deployed Firebase Cloud Functions (<code className="font-mono text-xs">gradeQuizAttempt</code> &{' '}
                  <code className="font-mono text-xs">completeLessonAndSync</code>)
                </span>
              </label>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="text-base font-semibold">Homepage Testimonials</h2>
            {testimonials.map((t, idx) => (
              <div key={idx} className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    value={t.name}
                    onChange={(e) =>
                      setTestimonials((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                      )
                    }
                    placeholder="Name"
                  />
                  <Input
                    value={t.role}
                    onChange={(e) =>
                      setTestimonials((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, role: e.target.value } : item))
                      )
                    }
                    placeholder="Role"
                  />
                  <Input
                    value={t.organization}
                    onChange={(e) =>
                      setTestimonials((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, organization: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Organization"
                  />
                </div>
                <Textarea
                  rows={2}
                  value={t.quote}
                  onChange={(e) =>
                    setTestimonials((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, quote: e.target.value } : item))
                    )
                  }
                />
              </div>
            ))}
          </Card>

          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" />
            Save All Settings
          </Button>
        </div>

        <div className="space-y-5">
          <Card className="space-y-3 p-5 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
              <ShieldAlert className="h-4 w-4 text-[#635BFF]" />
              <span>Firebase Console Checklist</span>
            </div>
            <p>
              <strong>1. Enable Email/Password Auth:</strong> Google Sign-In is enabled automatically. In Firebase Console → Authentication → Sign-in method, enable <strong>Email/Password</strong> for form logins.
            </p>
            <p>
              <strong>2. Bootstrap Admin:</strong> Sign in with verified Google account <code className="font-mono">mainkode4@gmail.com</code> to auto-register <code className="font-mono">admins/{'{uid}'}</code>. Additional staff can be promoted in Admin → Users.
            </p>
            <p>
              <strong>3. App Check:</strong> Set <code className="font-mono">VITE_FIREBASE_RECAPTCHA_SITE_KEY</code> to activate App Check enforcement.
            </p>
          </Card>

          <Card className="space-y-3 p-5 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#172033] dark:text-white">
              <Terminal className="h-4 w-4 text-[#635BFF]" />
              <span>Cloud Functions (Blaze Plan)</span>
            </div>
            <p>
              Server-authoritative quiz grading and XP syncing source lives in <code className="font-mono">/functions/src/index.ts</code>. Cloud Functions require the Firebase Blaze plan to deploy.
            </p>
            <pre className="overflow-x-auto rounded-lg bg-[#0F172A] p-3 font-mono text-[11px] text-slate-200">
              cd functions && npm install && npm run build{'\n'}
              firebase deploy --only functions
            </pre>
            <p>
              Once deployed, toggle <strong>Call deployed Firebase Cloud Functions</strong> on the left so student quiz submissions grade instantaneously server-side.
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}

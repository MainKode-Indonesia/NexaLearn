import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { listCategories, listPublishedCourses } from '../services/courses/courseService';
import {
  DEFAULT_PLATFORM_SETTINGS,
  getPlatformSettings,
} from '../services/achievements/gamificationService';
import type { Category, Course, PlatformSettings } from '../types/lms';
import { CourseCard } from '../components/courses/CourseCard';
import { Button, Card, Skeleton } from '../components/ui/Primitives';

export function LandingPage() {
  const { firebaseUser } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>({
    ...DEFAULT_PLATFORM_SETTINGS,
    updatedAt: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [cList, catList, cfg] = await Promise.all([
          listPublishedCourses(),
          listCategories(false),
          getPlatformSettings(),
        ]);
        if (!mounted) return;
        setCourses(cList);
        setCategories(catList);
        setSettings(cfg);
      } catch {
        // Public landing gracefully shows non-numeric editorial fallback if Firestore is empty/offline
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const featuredCourses = courses.filter((c) => c.featured).slice(0, 3);
  const displayCourses = featuredCourses.length > 0 ? featuredCourses : courses.slice(0, 3);
  const totalLessons = courses.reduce((sum, c) => sum + Number(c.lessonCount || 0), 0);
  const totalEnrollments = courses.reduce((sum, c) => sum + Number(c.enrollmentCount || 0), 0);

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="border-b border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl items-stretch gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20 lg:px-8">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#635BFF]">
              Reading-first interactive learning
            </p>
            <h1
              className="mt-3 font-display font-bold tracking-tight text-[#172033] dark:text-white"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                lineHeight: 1.08,
                textWrap: 'balance',
              }}
            >
              Learn something new.
              <br />
              Build something meaningful.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#64748B] dark:text-slate-400">
              Discover practical courses, master new skills, and test your knowledge through
              interactive learning experiences. Structured written guides, visual diagrams, and
              assessments—without passive video lectures.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/explore">
                <Button size="lg">
                  Explore Courses
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to={firebaseUser ? '/dashboard' : '/register'}>
                <Button size="lg" variant="outline">
                  Start Learning
                </Button>
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6 text-xs dark:border-slate-800">
              <div>
                <p className="font-semibold text-[#172033] dark:text-slate-100">Structured Text</p>
                <p className="mt-0.5 text-[#64748B] dark:text-slate-400">17 rich content block types</p>
              </div>
              <div>
                <p className="font-semibold text-[#172033] dark:text-slate-100">Active Checks</p>
                <p className="mt-0.5 text-[#64748B] dark:text-slate-400">8 interactive question modes</p>
              </div>
              <div>
                <p className="font-semibold text-[#172033] dark:text-slate-100">Verified Proof</p>
                <p className="mt-0.5 text-[#64748B] dark:text-slate-400">PDF & public verification</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC] dark:border-slate-800 dark:bg-slate-900">
              <img
                src="/src/assets/images/hero_nexalearn_workspace_1795916269728.jpg"
                alt="NexaLearn distraction-free editorial reading desk"
                referrerPolicy="no-referrer"
                className="aspect-[16/9] w-full object-cover"
              />
              <div className="grid gap-4 border-t border-slate-200 bg-white p-5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                    Interactive Knowledge Check
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#172033] dark:text-slate-100">
                    Instant explanations & XP feedback
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#22C55E] font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Reading progress synced to Firestore</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
                    <span>Lesson Mastery</span>
                    <span className="font-mono font-semibold text-[#635BFF] tabular-nums">85%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div className="h-full w-[85%] rounded-full bg-[#635BFF]" />
                  </div>
                  <p className="mt-2 text-[11px] text-[#64748B] dark:text-slate-400">
                    Quizzes, code sandboxes, and downloadable guides
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Courses */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#635BFF]">
              Curated Curriculum
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#172033] sm:text-3xl dark:text-white">
              Featured courses
            </h2>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#635BFF] hover:underline"
          >
            Browse full catalog
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="grid gap-6 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-96 w-full" />
              ))}
            </div>
          ) : displayCourses.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayCourses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center">
              <BookOpen className="mx-auto h-8 w-8 text-[#635BFF]" />
              <h3 className="mt-3 text-base font-semibold text-[#172033] dark:text-slate-100">
                Catalog ready for publishing
              </h3>
              <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
                Sign in as an administrator to publish your first reading courses or initialize the starter curriculum from Admin Studio.
              </p>
              <div className="mt-5 flex justify-center gap-3">
                <Link to="/login">
                  <Button size="sm">Sign In to Studio</Button>
                </Link>
              </div>
            </Card>
          )}
        </div>
      </section>

      {/* 3. Popular Learning Paths */}
      <section
        id="learning-paths"
        className="border-y border-slate-200/80 bg-white py-16 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#635BFF]">
              Focused Tracks
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#172033] sm:text-3xl dark:text-white">
              Popular learning paths
            </h2>
            <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400">
              Follow structured subject domains curated by instructors and tracked across your personal learning workspace.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(categories.length > 0
              ? categories
              : [
                  { id: 'web-development', name: 'Web Development', slug: 'web-development', description: 'Modern TypeScript architecture, state systems, and clean frontend engineering.' },
                  { id: 'design', name: 'Design', slug: 'design', description: 'Swiss grid typography, visual hierarchy, and dual-theme UI systems.' },
                  { id: 'data', name: 'Data', slug: 'data', description: 'Scalable document modeling, indexing, and query optimization.' },
                ]
            ).map((cat) => (
              <Link
                key={cat.id}
                to={`/explore?category=${encodeURIComponent(cat.id)}`}
                className="group rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 transition-colors hover:border-[#635BFF]/50 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <Compass className="h-5 w-5 text-[#635BFF]" />
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#635BFF]" />
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-[#172033] dark:text-white">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
                  {cat.description || 'Explore structured lessons and quizzes in this track.'}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. How NexaLearn Works & Learning Benefits */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#635BFF]">
              How NexaLearn works
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#172033] sm:text-3xl dark:text-white">
              Active comprehension over passive watching
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#64748B] dark:text-slate-400">
              Every course is authored for deep reading, visual inspection, and immediate practice so you move at your own pace without scrubbing through timelines.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-3 lg:col-span-7">
            {[
              {
                num: '01. Read & Inspect',
                desc: 'Work through crisp chapters combining rich prose, syntax-highlighted code, comparison matrices, and architectural diagrams.',
                icon: BookOpen,
              },
              {
                num: '02. Experiment & Recall',
                desc: 'Manipulate interactive parameter simulators, record personal study notes, and solve inline knowledge checks.',
                icon: Layers,
              },
              {
                num: '03. Verify Mastery',
                desc: 'Complete multi-format quizzes, maintain daily streaks, unlock achievements, and download verifiable certificates.',
                icon: GraduationCap,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <Card key={step.num} className="p-5">
                  <Icon className="h-5 w-5 text-[#635BFF]" />
                  <h3 className="mt-4 text-sm font-semibold text-[#172033] dark:text-white">
                    {step.num}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                    {step.desc}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>

        {/* 5. Real Platform Statistics (or Non-Numeric Editorial Strip when empty) */}
        <div className="mt-14 rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          {courses.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-3 tabular-nums">
              <div>
                <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                  Published Courses
                </p>
                <p className="mt-1 font-display text-3xl font-bold text-[#172033] dark:text-white">
                  {courses.length}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                  Interactive Reading Lessons
                </p>
                <p className="mt-1 font-display text-3xl font-bold text-[#172033] dark:text-white">
                  {totalLessons}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                  Recorded Course Enrollments
                </p>
                <p className="mt-1 font-display text-3xl font-bold text-[#635BFF]">
                  {totalEnrollments}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-3">
              <div>
                <p className="text-sm font-semibold text-[#172033] dark:text-white">
                  Zero Video Distractions
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  Scan, search, and revisit technical explanations at reading speed.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#172033] dark:text-white">
                  Real Progress Telemetry
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  Every lesson completion, quiz attempt, and streak is backed by Cloud Firestore.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#172033] dark:text-white">
                  Verifiable Credentials
                </p>
                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                  Generate PDF completion certificates with public verification URLs.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. Testimonials */}
      {settings.testimonials && settings.testimonials.length > 0 && (
        <section className="border-t border-slate-200/80 bg-white py-16 dark:border-slate-800 dark:bg-slate-950">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#635BFF]">
                Community Perspectives
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#172033] dark:text-white">
                Built for focused learners and teams
              </h2>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {settings.testimonials.map((t, idx) => (
                <Card key={idx} className="flex flex-col justify-between p-6">
                  <p className="text-sm leading-relaxed text-[#334155] dark:text-slate-300">
                    “{t.quote}”
                  </p>
                  <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <p className="text-sm font-semibold text-[#172033] dark:text-white">{t.name}</p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {t.role} · {t.organization}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. Final Call to Action */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-slate-200 bg-[#172033] p-8 text-white sm:flex-row sm:items-center sm:p-10 dark:border-slate-800">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#8B85FF]">
              <Sparkles className="h-4 w-4" />
              <span>Ready to begin</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">
              Start your first interactive course today
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Create your free learner profile, track streaks and XP, and earn verifiable completion certificates.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link to={firebaseUser ? '/dashboard' : '/register'}>
              <Button size="lg">{firebaseUser ? 'Go to Dashboard' : 'Create Free Account'}</Button>
            </Link>
            <Link to="/explore">
              <Button
                size="lg"
                variant="outline"
                className="border-slate-600 bg-transparent text-white hover:bg-slate-800"
              >
                Explore Catalog
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

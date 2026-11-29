import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import { buildSearchKeywords } from '../../utils/cn';
import { DEFAULT_PLATFORM_SETTINGS } from '../achievements/gamificationService';
import type { LessonBlock } from '../../types/lms';

export async function seedInitialCatalog(adminUid: string, adminName: string): Promise<{
  coursesCreated: number;
  lessonsCreated: number;
  quizzesCreated: number;
}> {
  try {
    const existingCourses = await getDocs(collection(db, 'courses'));
    if (!existingCourses.empty) {
      return { coursesCreated: 0, lessonsCreated: 0, quizzesCreated: 0 };
    }

    const batch = writeBatch(db);

    // 1. Platform Settings
    batch.set(doc(db, 'platformSettings', 'general'), {
      ...DEFAULT_PLATFORM_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    // 2. Categories
    const categories = [
      { id: 'web-development', name: 'Web Development', slug: 'web-development', description: 'Modern frontend architecture, TypeScript, and resilient web systems.', icon: 'Code2', color: '#635BFF', order: 1 },
      { id: 'design', name: 'Design', slug: 'design', description: 'Visual hierarchy, typography, grid systems, and product interfaces.', icon: 'Compass', color: '#0EA5E9', order: 2 },
      { id: 'data', name: 'Data', slug: 'data', description: 'Relational modeling, query optimization, and analytical storytelling.', icon: 'BarChart3', color: '#22C55E', order: 3 },
      { id: 'programming', name: 'Programming', slug: 'programming', description: 'Algorithms, data structures, and systematic problem solving.', icon: 'Cpu', color: '#F59E0B', order: 4 },
      { id: 'technology', name: 'Technology', slug: 'technology', description: 'Distributed systems, cloud architecture, and security engineering.', icon: 'ShieldCheck', color: '#635BFF', order: 5 },
      { id: 'productivity', name: 'Productivity', slug: 'productivity', description: 'Technical writing, deliberate practice, and deep focus systems.', icon: 'BookOpen', color: '#8B85FF', order: 6 },
    ];

    categories.forEach((cat) => {
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        icon: cat.icon,
        color: cat.color,
        status: 'active',
        order: cat.order,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    // 3. Achievements
    const achievements = [
      { id: 'first-lesson', title: 'First Lesson', description: 'Complete your very first reading lesson on NexaLearn.', icon: 'BookCheck', criteriaType: 'lessons_completed', threshold: 1, xpReward: 25 },
      { id: 'quick-learner', title: 'Quick Learner', description: 'Complete five structured lessons across any courses.', icon: 'Zap', criteriaType: 'lessons_completed', threshold: 5, xpReward: 75 },
      { id: 'course-explorer', title: 'Course Explorer', description: 'Enroll in at least two courses to broaden your skills.', icon: 'Compass', criteriaType: 'courses_enrolled', threshold: 2, xpReward: 50 },
      { id: 'quiz-master', title: 'Quiz Master', description: 'Pass three interactive assessments across the catalog.', icon: 'Award', criteriaType: 'quizzes_passed', threshold: 3, xpReward: 100 },
      { id: 'perfect-score', title: 'Perfect Score', description: 'Achieve 100% accuracy on any graded quiz.', icon: 'Target', criteriaType: 'perfect_score', threshold: 1, xpReward: 120 },
      { id: 'consistent-learner', title: 'Consistent Learner', description: 'Maintain a seven-day continuous learning streak.', icon: 'Flame', criteriaType: 'streak_days', threshold: 7, xpReward: 150 },
      { id: 'completionist', title: 'Completionist', description: 'Finish 100% of a course and earn your certificate.', icon: 'GraduationCap', criteriaType: 'courses_completed', threshold: 1, xpReward: 200 },
    ];

    achievements.forEach((ach) => {
      batch.set(doc(db, 'achievements', ach.id), {
        title: ach.title,
        description: ach.description,
        icon: ach.icon,
        criteriaType: ach.criteriaType,
        threshold: ach.threshold,
        xpReward: ach.xpReward,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    // 4. Question Bank + Answer Keys
    const questions: Array<{
      id: string;
      q: Record<string, unknown>;
      key: { correctAnswer: string; acceptableAnswers?: string[]; explanation: string };
    }> = [
      {
        id: 'q_ts_narrowing',
        q: {
          questionType: 'single_choice',
          content: 'Which TypeScript construct guarantees exhaustive compile-time checking in a discriminated union switch statement?',
          options: ['The never type', 'The any type', 'The unknown type', 'Optional chaining (?.)'],
          points: 10,
          difficulty: 'medium',
          categoryId: 'web-development',
          tags: ['typescript', 'type-system'],
          codeSnippet: `type Shape = { kind: 'circle'; r: number } | { kind: 'square'; s: number };\nfunction area(shape: Shape): number {\n  switch (shape.kind) {\n    case 'circle': return Math.PI * shape.r ** 2;\n    case 'square': return shape.s * shape.s;\n    default: const _exhaustive: never = shape; return _exhaustive;\n  }\n}`,
          codeLanguage: 'typescript',
        },
        key: {
          correctAnswer: 'The never type',
          explanation: 'Assigning the default branch to never causes a compile error whenever a new union variant is added without a matching case.',
        },
      },
      {
        id: 'q_web_state_principles',
        q: {
          questionType: 'multiple_choice',
          content: 'Select all practices that reduce unnecessary component re-renders in large React applications:',
          options: [
            'Colocating state closest to where it is consumed',
            'Deriving computed values during render instead of duplicating in state',
            'Splitting context providers by update frequency',
            'Storing every API response inside a single global context',
          ],
          points: 15,
          difficulty: 'medium',
          categoryId: 'web-development',
          tags: ['react', 'architecture'],
        },
        key: {
          correctAnswer: JSON.stringify([
            'Colocating state closest to where it is consumed',
            'Deriving computed values during render instead of duplicating in state',
            'Splitting context providers by update frequency',
          ]),
          explanation: 'Colocating state, deriving values during render, and separating fast-changing contexts prevent cascading re-renders across unrelated subtrees.',
        },
      },
      {
        id: 'q_web_true_false',
        q: {
          questionType: 'true_false',
          content: 'Server-derived state should always be synchronized manually into localStorage before reading it in React.',
          options: ['True', 'False'],
          points: 10,
          difficulty: 'easy',
          categoryId: 'web-development',
          tags: ['state', 'persistence'],
        },
        key: {
          correctAnswer: 'False',
          explanation: 'Production persistence should live in an authoritative database like Cloud Firestore rather than duplicating mutable server state into localStorage.',
        },
      },
      {
        id: 'q_web_fill_blank',
        q: {
          questionType: 'fill_blank',
          content: 'In TypeScript, the utility type that constructs a type with all properties of T set to read-only is ________<T>.',
          points: 10,
          difficulty: 'easy',
          categoryId: 'web-development',
          tags: ['typescript'],
        },
        key: {
          correctAnswer: 'Readonly',
          acceptableAnswers: ['readonly'],
          explanation: 'Readonly<T> marks every top-level property on T as readonly at compile time.',
        },
      },
      {
        id: 'q_design_order',
        q: {
          questionType: 'ordering',
          content: 'Order these visual hierarchy steps from broadest structural decision to finest detail:',
          options: [
            'Define spatial grid & 60-30-10 surface budget',
            'Establish typographic scale & contrast ratios',
            'Assign primary accent to the single dominant CTA',
            'Fine-tune micro-interaction transitions (<= 200ms)',
          ],
          points: 15,
          difficulty: 'medium',
          categoryId: 'design',
          tags: ['hierarchy', 'systems'],
        },
        key: {
          correctAnswer: JSON.stringify([
            'Define spatial grid & 60-30-10 surface budget',
            'Establish typographic scale & contrast ratios',
            'Assign primary accent to the single dominant CTA',
            'Fine-tune micro-interaction transitions (<= 200ms)',
          ]),
          explanation: 'Strong interfaces flow from spatial architecture and typography down to focal accents and motion polish.',
        },
      },
      {
        id: 'q_design_match',
        q: {
          questionType: 'matching',
          content: 'Match each color allocation tier in the 60-30-10 design rule to its primary role:',
          options: ['60% Canvas', '30% Structural Surfaces', '10% Focal Accent'],
          matchTargets: [
            'Calm neutral page backdrop that prevents eye fatigue',
            'Cards, hairline dividers, and subdued navigation panels',
            'Primary CTAs, active tabs, and critical focus rings',
          ],
          points: 15,
          difficulty: 'easy',
          categoryId: 'design',
          tags: ['color-theory'],
        },
        key: {
          correctAnswer: JSON.stringify({
            '60% Canvas': 'Calm neutral page backdrop that prevents eye fatigue',
            '30% Structural Surfaces': 'Cards, hairline dividers, and subdued navigation panels',
            '10% Focal Accent': 'Primary CTAs, active tabs, and critical focus rings',
          }),
          explanation: 'Reserving 10% for your primary accent ensures users immediately notice primary actions without visual noise.',
        },
      },
      {
        id: 'q_data_scenario',
        q: {
          questionType: 'scenario',
          content: 'A team stores an unbounded array of 50,000 event logs directly inside a single Firestore user document. Within weeks, writes begin failing. What is the correct architectural fix?',
          options: [
            'Move event logs into a dedicated top-level or subcollection with indexed timestamp queries',
            'Compress the array as a JSON string inside the same user document',
            'Split the user profile into two fields inside the same document',
            'Disable Firestore security rules validation',
          ],
          points: 15,
          difficulty: 'hard',
          categoryId: 'data',
          tags: ['firestore', 'data-modeling'],
        },
        key: {
          correctAnswer: 'Move event logs into a dedicated top-level or subcollection with indexed timestamp queries',
          explanation: 'Firestore documents have a strict 1 MiB size limit and 1 write/sec sustained contention ceiling. Unbounded lists belong in subcollections or top-level collections.',
        },
      },
      {
        id: 'q_algo_short',
        q: {
          questionType: 'short_answer',
          content: 'What is the worst-case time complexity (in Big-O notation) of searching a balanced Binary Search Tree with N nodes?',
          points: 10,
          difficulty: 'easy',
          categoryId: 'programming',
          tags: ['algorithms', 'trees'],
        },
        key: {
          correctAnswer: 'O(log n)',
          acceptableAnswers: ['O(log N)', 'log n', 'O(log2 n)'],
          explanation: 'A height-balanced binary search tree halves the remaining search space at every comparison, yielding O(log n) lookup time.',
        },
      },
    ];

    questions.forEach((item) => {
      batch.set(doc(db, 'questionBank', item.id), {
        ...item.q,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'questionAnswerKeys', item.id), {
        questionId: item.id,
        correctAnswer: item.key.correctAnswer,
        acceptableAnswers: item.key.acceptableAnswers || [],
        explanation: item.key.explanation,
        updatedAt: serverTimestamp(),
      });
    });

    // 5. Quizzes
    const quizzes = [
      {
        id: 'quiz_web_arch',
        title: 'TypeScript & Resilient Frontend Architecture Assessment',
        description: 'Verify your mastery of discriminated unions, state colocation, and production persistence boundaries.',
        courseId: 'course_web_architecture',
        lessonId: 'lesson_web_2',
        questionIds: ['q_ts_narrowing', 'q_web_state_principles', 'q_web_true_false', 'q_web_fill_blank'],
        passingScore: 70,
        timeLimit: 10,
        maxAttempts: 0,
        shuffleQuestions: false,
        shuffleOptions: false,
        allowPrevious: true,
        feedbackMode: 'immediate',
        xpReward: 75,
        status: 'published',
      },
      {
        id: 'quiz_design_systems',
        title: 'Editorial Typography & Spatial Hierarchy Check',
        description: 'Assess your command of grid proportions, 60-30-10 color budgeting, and progressive visual hierarchy.',
        courseId: 'course_product_design',
        lessonId: 'lesson_design_2',
        questionIds: ['q_design_order', 'q_design_match'],
        passingScore: 70,
        timeLimit: 8,
        maxAttempts: 0,
        shuffleQuestions: false,
        shuffleOptions: false,
        allowPrevious: true,
        feedbackMode: 'after_submit',
        xpReward: 75,
        status: 'published',
      },
      {
        id: 'quiz_data_modeling',
        title: 'Scalable NoSQL & Relational Modeling Quiz',
        description: 'Evaluate schema tradeoffs, subcollection partitioning, and query performance.',
        courseId: 'course_data_systems',
        lessonId: 'lesson_data_1',
        questionIds: ['q_data_scenario', 'q_web_true_false'],
        passingScore: 70,
        timeLimit: 0,
        maxAttempts: 0,
        shuffleQuestions: false,
        shuffleOptions: false,
        allowPrevious: true,
        feedbackMode: 'immediate',
        xpReward: 75,
        status: 'published',
      },
      {
        id: 'quiz_algorithms_core',
        title: 'Trees, Complexity & Asymptotic Reasoning',
        description: 'Test your ability to reason about logarithmic bounds and balanced decision structures.',
        courseId: 'course_algorithms_logic',
        lessonId: 'lesson_algo_1',
        questionIds: ['q_algo_short', 'q_design_order'],
        passingScore: 70,
        timeLimit: 0,
        maxAttempts: 0,
        shuffleQuestions: false,
        shuffleOptions: false,
        allowPrevious: true,
        feedbackMode: 'final_only',
        xpReward: 75,
        status: 'published',
      },
    ];

    quizzes.forEach((qz) => {
      batch.set(doc(db, 'quizzes', qz.id), {
        ...qz,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    // 6. Courses + Chapters + Multi-Block Lessons
    const webLesson1Blocks: LessonBlock[] = [
      {
        id: 'b1',
        type: 'heading',
        level: 2,
        content: 'Why Reading-First Architecture Matters',
      },
      {
        id: 'b2',
        type: 'rich_text',
        content:
          'Modern frontend applications succeed or fail on **state boundaries**. When UI state, server cache, and form drafts blur together, components become brittle and hard to test. In this lesson, you will examine a layered TypeScript architecture that keeps domain logic pure and predictable.',
      },
      {
        id: 'b3',
        type: 'callout',
        calloutType: 'key_takeaway',
        title: 'Core Mental Model',
        content:
          'Treat Firestore as your single source of truth for persistent state, derive everything computable during render, and reserve local React state strictly for ephemeral UI interactions.',
      },
      {
        id: 'b4',
        type: 'image',
        url: '/src/assets/images/course_web_architecture_1795916269312.jpg',
        alt: 'Layered TypeScript and component architecture planes',
        caption: 'Figure 1.1 — Separating UI presentation, state orchestration, and Firebase service boundaries.',
      },
      {
        id: 'b5',
        type: 'comparison',
        title: 'Derived Values vs. Duplicated State',
        comparison: {
          leftTitle: 'Fragile Pattern (Avoid)',
          rightTitle: 'Resilient Pattern (Recommended)',
          leftItems: [
            'Copying filtered lists into a separate useState hook',
            'Syncing progress percentages manually in useEffect',
            'Mutating nested arrays in place across components',
          ],
          rightItems: [
            'Computing filtered lists directly with useMemo or pure helpers',
            'Calculating progress from completedLessonIds.length / total',
            'Returning immutable snapshots from typed service functions',
          ],
        },
      },
      {
        id: 'b6',
        type: 'code',
        language: 'typescript',
        title: 'Discriminated Union for Async Resource States',
        content: `export type AsyncState<T> =\n  | { status: 'loading' }\n  | { status: 'error'; message: string }\n  | { status: 'ready'; data: T };\n\nexport function renderHeadline(state: AsyncState<string[]>): string {\n  switch (state.status) {\n    case 'loading': return 'Loading modules...';\n    case 'error': return state.message;\n    case 'ready': return \`\${state.data.length} modules ready\`;\n  }\n}`,
      },
      {
        id: 'b7',
        type: 'knowledge_check',
        knowledgeCheck: {
          question: 'Why does a discriminated union eliminate impossible UI states like loading=true AND error="Failed"?',
          options: [
            'Because each variant explicitly models one mutually exclusive state',
            'Because TypeScript automatically retries failed network requests',
            'Because React deletes old DOM nodes during switch statements',
          ],
          correctIndex: 0,
          explanation:
            'Discriminated unions make invalid combinations unrepresentable at compile time, so you can never render a spinner and an error banner simultaneously by accident.',
        },
      },
    ];

    const webLesson2Blocks: LessonBlock[] = [
      {
        id: 'w2_1',
        type: 'heading',
        level: 2,
        content: 'Interactive State & Service Contracts',
      },
      {
        id: 'w2_2',
        type: 'paragraph',
        content:
          'Every service module in a scalable LMS separates transport validation from UI rendering. Below is a breakdown of the recommended responsibilities across layers.',
      },
      {
        id: 'w2_3',
        type: 'table',
        title: 'Layer Responsibility Matrix',
        headers: ['Layer', 'Responsibility', 'Forbidden Concern'],
        rows: [
          ['Components', 'Accessible UI, keyboard shortcuts, optimistic loading feedback', 'Direct Firestore query syntax'],
          ['Services', 'Typed Firestore reads/writes, Zod validation, error wrapping', 'DOM manipulation or routing'],
          ['Security Rules', 'Zero-trust RBAC, immutable fields, size bounds', 'Client-only UI visibility logic'],
        ],
      },
      {
        id: 'w2_4',
        type: 'steps',
        title: 'How an Enrollment Mutation Executes Safely',
        steps: [
          { title: 'Deterministic Document ID', description: 'Compose `${userId}_${courseId}` so duplicate enrollments are mathematically impossible.' },
          { title: 'Atomic Write Batch', description: 'Create the enrollment document and increment course enrollmentCount inside a single Firestore writeBatch.' },
          { title: 'Activity Telemetry', description: 'Record a timestamped learningActivity event for real dashboard analytics.' },
        ],
      },
      {
        id: 'w2_5',
        type: 'interactive_example',
        title: 'Explore Architectural Modes',
        interactiveConfig: {
          kind: 'concept_toggle',
          description: 'Switch between architectural strategies to inspect tradeoffs.',
          states: [
            {
              label: 'Local State Only',
              title: 'Ephemeral UI State',
              explanation: 'Ideal for collapsible drawers, active tabs, and form draft inputs before submission.',
              code: 'const [isSidebarOpen, setIsSidebarOpen] = useState(true);',
            },
            {
              label: 'Firestore Batch',
              title: 'Atomic Persistent State',
              explanation: 'Required whenever two documents must stay synchronized—such as enrollment creation and course count updates.',
              code: 'const batch = writeBatch(db);\nbatch.set(enrollmentRef, payload);\nbatch.update(courseRef, { enrollmentCount: count + 1 });\nawait batch.commit();',
            },
            {
              label: 'Cloud Function',
              title: 'Server-Authoritative Grading',
              explanation: 'Keeps quiz answer keys completely inaccessible from client browsers while awarding verified XP.',
              code: 'const grade = httpsCallable(functions, "gradeQuizAttempt");\nawait grade({ quizId, answers });',
            },
          ],
        },
      },
      {
        id: 'w2_6',
        type: 'quote',
        content: 'Simplicity is prerequisite to reliability.',
        author: 'Edsger W. Dijkstra',
      },
      {
        id: 'w2_7',
        type: 'accordion',
        title: 'Frequently Asked Architecture Questions',
        accordionItems: [
          {
            title: 'When should I use a subcollection instead of an array field?',
            content: 'Whenever the list can grow unbounded (lessons, comments, attempts, activity logs). Reserve arrays for strictly bounded metadata like up to 15 tags.',
          },
          {
            title: 'Why store quiz answer keys in a separate collection?',
            content: 'Firestore document reads return the entire document. Isolating answer keys in questionAnswerKeys prevents curious students from inspecting network payloads for answers.',
          },
        ],
      },
      {
        id: 'w2_8',
        type: 'downloadable_resource',
        resource: {
          title: 'TypeScript Architecture Checklist (Markdown Reference)',
          description: 'Summary of union patterns, Firestore batching rules, and security boundaries.',
          fileType: 'Guide',
          fileSize: 'Quick Reference',
          url: '/explore',
        },
      },
    ];

    const designLesson1Blocks: LessonBlock[] = [
      {
        id: 'd1_1',
        type: 'heading',
        level: 2,
        content: 'Swiss Grid Proportions & Editorial Rhythm',
      },
      {
        id: 'd1_2',
        type: 'paragraph',
        content:
          'Great reading interfaces feel effortless because every element obeys clear spatial math. Instead of crowding screens with bordered boxes inside bordered boxes, editorial SaaS interfaces rely on generous whitespace, hairline rules, and deliberate typographic contrast.',
      },
      {
        id: 'd1_3',
        type: 'image_gallery',
        title: 'Visual System Studies',
        images: [
          {
            url: '/src/assets/images/course_product_design_1795916270446.jpg',
            alt: 'Swiss typographic grid proportions diagram',
            caption: 'Swiss Grid Ratios & Modular Scale',
          },
          {
            url: '/src/assets/images/hero_nexalearn_workspace_1795916269728.jpg',
            alt: 'Calm editorial study desk workspace',
            caption: 'Distraction-Free Reading Surface',
          },
        ],
      },
      {
        id: 'd1_4',
        type: 'bullet_list',
        title: 'Four Pillars of Readable Courseware',
        items: [
          'Keep prose line lengths between 60 and 75 characters for comfortable eye tracking.',
          'Enforce tabular numerals (tabular-nums) on every progress counter, score, and table.',
          'Limit primary accent color (#635BFF) to 10% of the viewport to anchor primary actions.',
          'Maintain WCAG AA contrast (4.5:1) across both light and dark surface themes.',
        ],
      },
      {
        id: 'd1_5',
        type: 'numbered_list',
        title: 'Screen Audit Sequence',
        items: [
          'Squint test: Identify the single dominant focal anchor on the page.',
          'Metadata audit: Replace noisy pill capsules with clean unboxed text separators.',
          'Interactive affordance check: Confirm every button and link has a real outcome.',
        ],
      },
    ];

    const designLesson2Blocks: LessonBlock[] = [
      {
        id: 'd2_1',
        type: 'heading',
        level: 2,
        content: 'Interactive Spacing & Contrast Sandbox',
      },
      {
        id: 'd2_2',
        type: 'interactive_example',
        title: 'Container Padding vs. Child Gap Simulator',
        interactiveConfig: {
          kind: 'grid_playground',
          description: 'Adjust container outer padding and inner radius to observe nested radius math (r_inner = r_outer - padding).',
          controls: [
            { label: 'Outer Radius', key: 'outerRadius', min: 8, max: 24, defaultValue: 16, unit: 'px' },
            { label: 'Container Padding', key: 'padding', min: 8, max: 24, defaultValue: 16, unit: 'px' },
          ],
        },
      },
      {
        id: 'd2_3',
        type: 'callout',
        calloutType: 'tip',
        title: 'Practical Rule of Thumb',
        content: 'Always make container outer padding greater than or equal to the gap between inner children so cards feel intentionally framed rather than cramped.',
      },
    ];

    const dataLesson1Blocks: LessonBlock[] = [
      {
        id: 'da1_1',
        type: 'heading',
        level: 2,
        content: 'Designing Scalable Document Schemas',
      },
      {
        id: 'da1_2',
        type: 'paragraph',
        content:
          'Unlike relational tables joined at query time, document databases optimize for predictable read paths. You model collections around how screens query data while enforcing strict boundaries on document growth.',
      },
      {
        id: 'da1_3',
        type: 'image',
        url: '/src/assets/images/course_data_systems_1795916270733.jpg',
        alt: 'Isometric data systems graph and metrics illustration',
        caption: 'Partitioning operational events from summary metrics.',
      },
      {
        id: 'da1_4',
        type: 'callout',
        calloutType: 'warning',
        title: 'Avoid Unbounded Arrays',
        content: 'Never append unlimited activity logs or student lists into a single document array. Use dedicated collections keyed by composite IDs or indexed queries.',
      },
    ];

    const algoLesson1Blocks: LessonBlock[] = [
      {
        id: 'al1_1',
        type: 'heading',
        level: 2,
        content: 'Logarithmic Search & Balanced Trees',
      },
      {
        id: 'al1_2',
        type: 'paragraph',
        content:
          'Every time an algorithm eliminates half of the remaining candidate space in a single comparison, total work grows logarithmically rather than linearly. That difference transforms a 1,000,000-step scan into just 20 comparisons.',
      },
      {
        id: 'al1_3',
        type: 'image',
        url: '/src/assets/images/course_algorithms_logic_1795916270878.jpg',
        alt: 'Balanced decision trees and asymptotic growth curves',
        caption: 'Comparing linear O(n) growth with logarithmic O(log n) search.',
      },
      {
        id: 'al1_4',
        type: 'interactive_example',
        title: 'Complexity Growth Explorer',
        interactiveConfig: {
          kind: 'complexity_explorer',
          description: 'Drag the input size slider (N) to compare operations required for O(1), O(log N), O(N), and O(N log N).',
          controls: [
            { label: 'Input Size (N)', key: 'n', min: 10, max: 10000, defaultValue: 1024, unit: 'items' },
          ],
        },
      },
    ];

    const coursesData = [
      {
        id: 'course_web_architecture',
        title: 'Resilient TypeScript & Web Architecture',
        slug: 'resilient-typescript-web-architecture',
        shortDescription: 'Master state boundaries, discriminated unions, and full-stack Firestore integration without guesswork.',
        description:
          'An interactive reading-driven curriculum covering TypeScript domain modeling, React state colocation, atomic Firestore transactions, and zero-trust security architecture.',
        thumbnailURL: '/src/assets/images/course_web_architecture_1795916269312.jpg',
        categoryId: 'web-development',
        categoryName: 'Web Development',
        difficulty: 'intermediate',
        estimatedDuration: 95,
        featured: true,
        learningObjectives: [
          'Model mutually exclusive UI states with TypeScript discriminated unions',
          'Design deterministic Firestore document IDs and atomic write batches',
          'Separate student-facing questions from protected server answer keys',
        ],
        prerequisites: ['Basic familiarity with JavaScript or TypeScript syntax'],
        skills: ['TypeScript', 'React Architecture', 'Cloud Firestore', 'Security Rules'],
        tags: ['typescript', 'react', 'firestore', 'architecture'],
        chapters: [
          { id: 'chap_web_1', title: 'Chapter 1: Foundations of Predictable State', description: 'Eliminate impossible UI states with strong types.', order: 0 },
          { id: 'chap_web_2', title: 'Chapter 2: Service Contracts & Security', description: 'Bridge React components with Firestore safely.', order: 1 },
        ],
        lessons: [
          {
            id: 'lesson_web_1',
            chapterId: 'chap_web_1',
            title: 'State Boundaries & Discriminated Unions',
            slug: 'state-boundaries-discriminated-unions',
            description: 'Learn why colocating state and modeling exclusive variants eliminates race conditions.',
            contentBlocks: webLesson1Blocks,
            order: 0,
            estimatedReadingTime: 8,
            attachedQuizId: null,
          },
          {
            id: 'lesson_web_2',
            chapterId: 'chap_web_2',
            title: 'Atomic Batches & Service Architecture',
            slug: 'atomic-batches-service-architecture',
            description: 'Understand layered service boundaries, writeBatch atomicity, and quiz protection.',
            contentBlocks: webLesson2Blocks,
            order: 1,
            estimatedReadingTime: 10,
            attachedQuizId: 'quiz_web_arch',
          },
        ],
      },
      {
        id: 'course_product_design',
        title: 'Editorial Design Systems & Visual Hierarchy',
        slug: 'editorial-design-systems-visual-hierarchy',
        shortDescription: 'Craft calm, legible SaaS and educational interfaces grounded in Swiss grid math and typographic restraint.',
        description:
          'Go beyond generic templates. Learn spatial rhythm, 60-30-10 color budgeting, tabular data presentation, and accessible light/dark surface pairing.',
        thumbnailURL: '/src/assets/images/course_product_design_1795916270446.jpg',
        categoryId: 'design',
        categoryName: 'Design',
        difficulty: 'beginner',
        estimatedDuration: 75,
        featured: true,
        learningObjectives: [
          'Apply nested radius and container padding math consistently',
          'Eliminate pill clutter in favor of crisp typographic metadata',
          'Structure dual-theme light and dark surface contrast pairs',
        ],
        prerequisites: ['Curiosity about digital product design and layout systems'],
        skills: ['Visual Hierarchy', 'Typography', 'Color Systems', 'Accessibility'],
        tags: ['design-systems', 'typography', 'ui', 'accessibility'],
        chapters: [
          { id: 'chap_design_1', title: 'Chapter 1: Spatial & Typographic Discipline', description: 'Structure pages with clarity and editorial calm.', order: 0 },
        ],
        lessons: [
          {
            id: 'lesson_design_1',
            chapterId: 'chap_design_1',
            title: 'Swiss Grid Proportions & Readability',
            slug: 'swiss-grid-proportions-readability',
            description: 'Explore prose measure, tabular figures, and focal anchors.',
            contentBlocks: designLesson1Blocks,
            order: 0,
            estimatedReadingTime: 7,
            attachedQuizId: null,
          },
          {
            id: 'lesson_design_2',
            chapterId: 'chap_design_1',
            title: 'Nested Radius & Spacing Simulator',
            slug: 'nested-radius-spacing-simulator',
            description: 'Experiment interactively with container padding and inner corner radii.',
            contentBlocks: designLesson2Blocks,
            order: 1,
            estimatedReadingTime: 6,
            attachedQuizId: 'quiz_design_systems',
          },
        ],
      },
      {
        id: 'course_data_systems',
        title: 'Scalable Data Modeling & Query Engineering',
        slug: 'scalable-data-modeling-query-engineering',
        shortDescription: 'Design fast, cost-predictable NoSQL schemas, composite indexes, and PII-isolated collections.',
        description:
          'Learn practical data modeling patterns for production applications: partitioning unbounded collections, isolating PII from public projections, and enforcing invariants in security rules.',
        thumbnailURL: '/src/assets/images/course_data_systems_1795916270733.jpg',
        categoryId: 'data',
        categoryName: 'Data',
        difficulty: 'intermediate',
        estimatedDuration: 80,
        featured: true,
        learningObjectives: [
          'Partition high-volume event streams away from user profile documents',
          'Isolate PII fields from public leaderboard projections',
          'Design indexed queries that remain fast as collections scale',
        ],
        prerequisites: ['Basic familiarity with JSON objects and database queries'],
        skills: ['Data Modeling', 'PII Isolation', 'Indexing', 'Query Design'],
        tags: ['data', 'firestore', 'nosql', 'privacy'],
        chapters: [
          { id: 'chap_data_1', title: 'Chapter 1: Partitioning & Isolation', description: 'Keep reads fast and user data private.', order: 0 },
        ],
        lessons: [
          {
            id: 'lesson_data_1',
            chapterId: 'chap_data_1',
            title: 'Subcollections vs. Bounded Arrays',
            slug: 'subcollections-vs-bounded-arrays',
            description: 'Avoid the 1 MiB document trap with clean collection hierarchies.',
            contentBlocks: dataLesson1Blocks,
            order: 0,
            estimatedReadingTime: 9,
            attachedQuizId: 'quiz_data_modeling',
          },
        ],
      },
      {
        id: 'course_algorithms_logic',
        title: 'Algorithms, Trees & Complexity Intuition',
        slug: 'algorithms-trees-complexity-intuition',
        shortDescription: 'Build lasting intuition for Big-O bounds, balanced search trees, and algorithmic tradeoffs.',
        description:
          'Interactive visual explanations and mathematical comparisons that make time complexity, logarithmic search, and balanced trees click without rote memorization.',
        thumbnailURL: '/src/assets/images/course_algorithms_logic_1795916270878.jpg',
        categoryId: 'programming',
        categoryName: 'Programming',
        difficulty: 'beginner',
        estimatedDuration: 65,
        featured: false,
        learningObjectives: [
          'Compare constant, logarithmic, linear, and linearithmic growth interactively',
          'Explain why balanced search trees maintain O(log n) lookup time',
        ],
        prerequisites: ['None — designed for intuitive visual reasoning'],
        skills: ['Big-O Analysis', 'Binary Trees', 'Problem Solving'],
        tags: ['algorithms', 'trees', 'complexity'],
        chapters: [
          { id: 'chap_algo_1', title: 'Chapter 1: Asymptotic Intuition', description: 'Measure algorithmic scaling visually.', order: 0 },
        ],
        lessons: [
          {
            id: 'lesson_algo_1',
            chapterId: 'chap_algo_1',
            title: 'Logarithmic Search & Balanced Trees',
            slug: 'logarithmic-search-balanced-trees',
            description: 'See how halving the problem space scales to millions of items.',
            contentBlocks: algoLesson1Blocks,
            order: 0,
            estimatedReadingTime: 8,
            attachedQuizId: 'quiz_algorithms_core',
          },
        ],
      },
    ];

    let totalLessons = 0;

    for (const c of coursesData) {
      const courseRef = doc(db, 'courses', c.id);
      batch.set(courseRef, {
        title: c.title,
        slug: c.slug,
        shortDescription: c.shortDescription,
        description: c.description,
        thumbnailURL: c.thumbnailURL,
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        instructorId: adminUid,
        instructorName: adminName || 'NexaLearn Faculty',
        difficulty: c.difficulty,
        estimatedDuration: c.estimatedDuration,
        learningObjectives: c.learningObjectives,
        prerequisites: c.prerequisites,
        skills: c.skills,
        tags: c.tags,
        searchKeywords: buildSearchKeywords([c.title, c.shortDescription, c.categoryName, c.tags, c.skills]),
        status: 'published',
        featured: c.featured,
        enrollmentCount: 0,
        lessonCount: c.lessons.length,
        quizCount: 1,
        completionRequirements: {
          requireAllLessons: true,
          minimumQuizScore: 70,
        },
        certificateEnabled: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        publishedAt: serverTimestamp(),
      });

      for (const ch of c.chapters) {
        batch.set(doc(db, 'courses', c.id, 'chapters', ch.id), {
          title: ch.title,
          description: ch.description,
          order: ch.order,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const ls of c.lessons) {
        totalLessons += 1;
        batch.set(doc(db, 'courses', c.id, 'lessons', ls.id), {
          chapterId: ls.chapterId,
          title: ls.title,
          slug: ls.slug,
          description: ls.description,
          contentBlocks: ls.contentBlocks,
          resources: [],
          order: ls.order,
          estimatedReadingTime: ls.estimatedReadingTime,
          status: 'published',
          attachedQuizId: ls.attachedQuizId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return {
      coursesCreated: coursesData.length,
      lessonsCreated: totalLessons,
      quizzesCreated: quizzes.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'courses');
  }
}

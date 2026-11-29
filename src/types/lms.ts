export type UserRole = 'student' | 'instructor' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  bio?: string;
  interests?: string[];
  totalXP: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastActivityDate?: string;
  isSuspended: boolean;
  privacySettings?: {
    showOnLeaderboard: boolean;
    publicProfile: boolean;
  };
  createdAt: unknown;
  updatedAt: unknown;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  photoURL?: string;
  totalXP: number;
  weeklyXP: number;
  monthlyXP: number;
  level: number;
  currentStreak: number;
  showOnLeaderboard: boolean;
  updatedAt: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  color?: string;
  status: 'active' | 'archived';
  order: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';
export type CourseStatus = 'draft' | 'published' | 'archived';

export interface Course {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  thumbnailURL?: string;
  categoryId: string;
  categoryName?: string;
  instructorId: string;
  instructorName: string;
  difficulty: DifficultyLevel;
  estimatedDuration: number;
  learningObjectives?: string[];
  prerequisites?: string[];
  skills?: string[];
  tags?: string[];
  searchKeywords?: string[];
  status: CourseStatus;
  featured: boolean;
  enrollmentCount: number;
  lessonCount: number;
  quizCount: number;
  completionRequirements?: {
    requireAllLessons: boolean;
    minimumQuizScore: number;
  };
  certificateEnabled: boolean;
  createdAt: unknown;
  updatedAt: unknown;
  publishedAt?: unknown;
}

export interface Chapter {
  id: string;
  title: string;
  description?: string;
  order: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export type LessonBlockType =
  | 'rich_text'
  | 'heading'
  | 'paragraph'
  | 'image'
  | 'image_gallery'
  | 'quote'
  | 'callout'
  | 'code'
  | 'table'
  | 'bullet_list'
  | 'numbered_list'
  | 'interactive_example'
  | 'knowledge_check'
  | 'downloadable_resource'
  | 'accordion'
  | 'comparison'
  | 'steps';

export interface LessonBlock {
  id: string;
  type: LessonBlockType;
  title?: string;
  content?: string;
  level?: 2 | 3 | 4;
  url?: string;
  alt?: string;
  caption?: string;
  images?: Array<{ url: string; alt: string; caption?: string }>;
  author?: string;
  calloutType?: 'info' | 'tip' | 'warning' | 'key_takeaway';
  language?: string;
  headers?: string[];
  rows?: string[][];
  items?: string[];
  accordionItems?: Array<{ title: string; content: string }>;
  comparison?: {
    leftTitle: string;
    rightTitle: string;
    leftItems: string[];
    rightItems: string[];
  };
  steps?: Array<{ title: string; description: string }>;
  interactiveConfig?: {
    kind: 'complexity_explorer' | 'grid_playground' | 'flexbox_simulator' | 'concept_toggle';
    description?: string;
    controls?: Array<{ label: string; key: string; min: number; max: number; defaultValue: number; unit?: string }>;
    states?: Array<{ label: string; title: string; explanation: string; code?: string }>;
  };
  knowledgeCheck?: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
  resource?: {
    title: string;
    description?: string;
    fileType: string;
    fileSize?: string;
    url: string;
  };
}

export interface Lesson {
  id: string;
  chapterId: string;
  title: string;
  slug: string;
  description?: string;
  contentBlocks: LessonBlock[];
  resources?: Array<{ title: string; fileType: string; url: string }>;
  order: number;
  estimatedReadingTime: number;
  status: 'draft' | 'published';
  attachedQuizId?: string | null;
  createdAt: unknown;
  updatedAt: unknown;
}

export type QuestionType =
  | 'single_choice'
  | 'multiple_choice'
  | 'true_false'
  | 'fill_blank'
  | 'matching'
  | 'ordering'
  | 'scenario'
  | 'short_answer';

export interface Question {
  id: string;
  questionType: QuestionType;
  content: string;
  options?: string[];
  matchTargets?: string[];
  points: number;
  difficulty: 'easy' | 'medium' | 'hard';
  categoryId?: string;
  tags?: string[];
  imageURL?: string;
  codeSnippet?: string;
  codeLanguage?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface QuestionAnswerKey {
  questionId: string;
  correctAnswer: string;
  acceptableAnswers?: string[];
  explanation: string;
  updatedAt: unknown;
}

export type FeedbackMode = 'immediate' | 'after_submit' | 'final_only';

export interface Quiz {
  id: string;
  title: string;
  description?: string;
  courseId?: string | null;
  lessonId?: string | null;
  questionIds: string[];
  passingScore: number;
  timeLimit: number;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  allowPrevious?: boolean;
  feedbackMode: FeedbackMode;
  xpReward: number;
  status: 'draft' | 'published';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface QuestionReviewResult {
  questionId: string;
  questionContent: string;
  userAnswer: unknown;
  correctAnswer: string;
  explanation: string;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
}

export interface QuizAttempt {
  id: string;
  userId: string;
  quizId: string;
  quizTitle?: string;
  courseId?: string;
  answers: Record<string, unknown>;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  status: 'pending_grading' | 'graded';
  questionResults?: QuestionReviewResult[];
  startedAt: unknown;
  submittedAt: unknown;
  timeSpent: number;
  attemptNumber: number;
  xpAwarded: number;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  courseTitle?: string;
  courseSlug?: string;
  courseThumbnailURL?: string;
  status: 'active' | 'completed';
  progressPercentage: number;
  completedLessonIds: string[];
  completedSectionIds?: string[];
  currentLessonId?: string;
  currentChapterTitle?: string;
  currentLessonTitle?: string;
  totalXP: number;
  enrolledAt: unknown;
  lastAccessedAt: unknown;
  completedAt?: unknown;
  updatedAt: unknown;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  criteriaType:
    | 'lessons_completed'
    | 'quizzes_passed'
    | 'perfect_score'
    | 'streak_days'
    | 'courses_enrolled'
    | 'courses_completed';
  threshold: number;
  xpReward: number;
  status: 'active' | 'archived';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserAchievement {
  id: string;
  userId: string;
  achievementId: string;
  achievementTitle: string;
  achievementIcon?: string;
  xpReward: number;
  earnedAt: unknown;
}

export interface Certificate {
  id: string;
  userId: string;
  courseId: string;
  studentName: string;
  courseName: string;
  instructorName?: string;
  issuedAt: unknown;
  verificationCode: string;
  status: 'valid' | 'revoked';
}

export interface LearningActivity {
  id: string;
  userId: string;
  activityType: 'lesson_completed' | 'quiz_passed' | 'course_completed' | 'enrollment';
  courseId?: string;
  courseTitle?: string;
  lessonId?: string;
  quizId?: string;
  xpEarned: number;
  dateKey: string;
  timestamp: unknown;
}

export interface TestimonialItem {
  name: string;
  role: string;
  organization: string;
  quote: string;
}

export interface PlatformSettings {
  platformName: string;
  tagline?: string;
  xpPerLesson: number;
  xpPerQuizPass: number;
  xpPerCourseComplete: number;
  xpPerLevel: number;
  allowRegistration: boolean;
  leaderboardEnabled: boolean;
  requireSequentialLessons?: boolean;
  cloudFunctionsEnabled?: boolean;
  testimonials?: TestimonialItem[];
  updatedAt: unknown;
}

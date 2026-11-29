import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { AppErrorBoundary } from './components/ui/Primitives';
import { PublicLayout } from './layouts/PublicLayout';
import { StudentLayout } from './layouts/StudentLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { AdminRoute, ProtectedRoute } from './routes/ProtectedRoute';

// Public pages
import { LandingPage } from './pages/LandingPage';
import { ExplorePage } from './pages/ExplorePage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { PublicVerifyCertificatePage } from './pages/PublicVerifyCertificatePage';

// Student pages
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { MyLearningPage } from './pages/student/MyLearningPage';
import { LearningWorkspacePage } from './pages/student/LearningWorkspacePage';
import { QuizPage } from './pages/student/QuizPage';
import { AchievementsPage } from './pages/student/AchievementsPage';
import { LeaderboardPage } from './pages/student/LeaderboardPage';
import { CertificatesPage } from './pages/student/CertificatesPage';
import { ProfilePage } from './pages/student/ProfilePage';

// Admin pages
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminCoursesPage } from './pages/admin/AdminCoursesPage';
import { AdminCourseFormPage } from './pages/admin/AdminCourseFormPage';
import { AdminLessonsPage } from './pages/admin/AdminLessonsPage';
import { AdminQuizzesPage } from './pages/admin/AdminQuizzesPage';
import { AdminQuestionsPage } from './pages/admin/AdminQuestionsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminEnrollmentsPage } from './pages/admin/AdminEnrollmentsPage';
import {
  AdminAchievementsPage,
  AdminCategoriesPage,
  AdminCertificatesPage,
} from './pages/admin/AdminCategoriesAchievementsCertsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

export default function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/courses/:slug" element={<CourseDetailPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/verify/:certificateId" element={<PublicVerifyCertificatePage />} />
                </Route>

                {/* Protected Student Routes */}
                <Route
                  element={
                    <ProtectedRoute>
                      <StudentLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<StudentDashboardPage />} />
                  <Route path="/my-learning" element={<MyLearningPage />} />
                  <Route path="/quiz/:quizId" element={<QuizPage />} />
                  <Route path="/achievements" element={<AchievementsPage />} />
                  <Route path="/leaderboard" element={<LeaderboardPage />} />
                  <Route path="/certificates" element={<CertificatesPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                </Route>

                {/* Distraction-Free Reading Workspace */}
                <Route
                  path="/learn/:courseId/:lessonId"
                  element={
                    <ProtectedRoute>
                      <LearningWorkspacePage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin / Instructor Studio Routes */}
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminLayout />
                    </AdminRoute>
                  }
                >
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="courses" element={<AdminCoursesPage />} />
                  <Route path="courses/create" element={<AdminCourseFormPage />} />
                  <Route path="courses/:courseId/edit" element={<AdminCourseFormPage />} />
                  <Route path="categories" element={<AdminCategoriesPage />} />
                  <Route path="lessons" element={<AdminLessonsPage />} />
                  <Route path="quizzes" element={<AdminQuizzesPage />} />
                  <Route path="questions" element={<AdminQuestionsPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="enrollments" element={<AdminEnrollmentsPage />} />
                  <Route path="achievements" element={<AdminAchievementsPage />} />
                  <Route path="certificates" element={<AdminCertificatesPage />} />
                  <Route path="analytics" element={<AdminAnalyticsPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}

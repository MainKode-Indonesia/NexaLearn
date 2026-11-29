<div align="center">

# 🚀 NexaLearn — Interactive Reading-First Learning Management System

[![React](https://img.shields.io/badge/React-19.0-635BFF?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-38BDF8?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore_%7C_Auth_%7C_Storage-FFCA28?style=for-the-badge&logo=firebase)](https://firebase.google.com/)
[![Gemini API](https://img.shields.io/badge/Google_Gemini-2.5_Flash-8E75B2?style=for-the-badge&logo=google)](https://ai.google.dev/)

*A production-grade, reading-first LMS designed for modern builders with AI-powered Study Buddy tutoring, real-time section progress tracking, and verifiable completion credentials.*

</div>

---

## ✨ Core Features

### 📖 1. Reading-First Curriculum & 17 Block Types
- **Zero Video Workflows**: Entirely focused on structured reading comprehension, diagrams, code blocks, and knowledge checks.
- **17 Interactive Content Blocks**: Rich text, H2/H3/H4 headings, callout boxes, syntax-highlighted code snippets, bullet & numbered lists, comparison tables, image diagrams & galleries, quotes, multi-step workflows, accordions, interactive concept explorers, inline knowledge checks, and downloadable resources.

### 🤖 2. Gemini-Powered AI Study Buddy & Flashcards
- **Study Buddy AI Chat**: Ask questions about the current lesson content based directly on the lesson text.
- **AI Digital Flashcard Generator**: Automatically generates a deck of rigorous active-recall flashcards from any lesson for interactive flip-card review.

### 📊 3. Real-Time Section Progress & Gamification
- **Real-Time Section Progress**: Check off sections as you read to instantly update your progress percentage in Cloud Firestore.
- **XP & Streaks**: Earn XP for completing lessons and passing quizzes, level up, and maintain daily learning streaks.
- **Global Leaderboard**: Compete with other learners on XP and streak leaderboards.

### 🎓 4. Verifiable PDF Certificates
- **jsPDF Integration**: Complete 100% of a course to instantly generate and download a pristine editorial certificate with secure verification codes.
- **Public Verification Page**: Anyone can verify certificate authenticity via `/verify/{certificateId}`.

### 🛡️ 5. Admin & Instructor Studio
- **Full Course & Chapter CRUD**: Organize curriculum hierarchy, publish/unpublish, and manage thumbnail assets via Firebase Storage.
- **Lesson Block Builder**: Drag-and-drop or reorder blocks with live student preview.
- **8-Type Question Bank & Quiz Engine**: Single choice, multiple select, true/false, fill-in-the-blank, matching, ordering, scenario, and short answer with isolated `questionAnswerKeys` security rules.
- **User & Role Management**: Promote instructors, suspend/reactivate accounts, and inspect student learning activity.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, React Router v7, React Hook Form, Zod.
- **Backend & Database**: Firebase Authentication (Google & Email/Password), Cloud Firestore, Firebase Storage, Firebase Security Rules (`firestore.rules` & `storage.rules`), Firebase Cloud Functions (`functions/`).
- **AI**: `@google/genai` TypeScript SDK (`gemini-2.5-flash`).
- **PDF Generation**: `jspdf`.

---

## ⚙️ Getting Started & Local Development

1. **Clone & Install Dependencies**:
   ```bash
   npm install
   ```
2. **Configure Environment Variables**:
   Copy `.env.example` to `.env` and fill in your Firebase and Gemini API keys:
   ```bash
   cp .env.example .env
   ```
3. **Run Development Server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## 🔐 Security & Deployment

- **Firestore Security Rules**: Hardened security rules covering PII isolation on `users`, restricted `questionAnswerKeys` access to staff (`isAdmin() || isInstructor()`), and atomic course enrollment counters.
- **Cloud Functions**: Authoritative server-side grading and XP syncing located in `/functions/`. Enable the Firebase Blaze plan to deploy production functions.

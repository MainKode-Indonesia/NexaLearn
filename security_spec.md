# NexaLearn Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Role Integrity**: A user registering or creating `/users/{uid}` MUST only create with `role == 'student'`, `totalXP == 0`, `level == 1`, `isSuspended == false`. Users can NEVER modify their own `role`, `totalXP`, `level`, or `isSuspended`.
2. **PII Isolation**: `/users/{uid}` contains `email` and is strictly readable only by `isOwner(uid)` or `isAdmin()`. Public leaderboard entries live in `/leaderboard/{uid}` with zero email/PII fields.
3. **Bootstrap Admin**: Only verified `mainkode4@gmail.com` (`email_verified == true`) or UIDs present in `/admins/{uid}` satisfy `isAdmin()`.
4. **Published Content Boundary**: Unauthenticated or student reads on `/courses/{courseId}` and `/courses/{courseId}/lessons/{lessonId}` and `/quizzes/{quizId}` are restricted to `status == 'published'` (admins/instructors can read drafts).
5. **Answer Key Isolation**: `/questionAnswerKeys/{questionId}` is strictly unreadable and unwritable by students (`isAdmin() || isInstructor()` only).
6. **Enrollment Uniqueness & Ownership**: `/enrollments/{userId}_{courseId}` enforces `enrollmentId == userId + '_' + courseId`, verifies referenced course exists, and forbids mutating `userId`, `courseId`, or `enrolledAt`.
7. **Certificate Integrity**: Students cannot create, modify, or revoke `/certificates/{certificateId}`. Public verification uses single-document `get` by ID only (`list` restricted to owner or admin), and certificate records contain no email PII.
8. **Terminal State Locking**: Submitted `quizAttempts` (`status == 'graded'`) cannot be altered by students.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Admin Registration**: `POST /users/{uid}` with `{ role: 'admin', totalXP: 99999 }` -> DENIED.
2. **Role Escalation Update**: `PATCH /users/{uid}` by owner changing `{ role: 'admin' }` -> DENIED.
3. **Direct XP Tampering**: `PATCH /users/{uid}` by owner changing `{ totalXP: 50000, level: 99 }` -> DENIED.
4. **Shadow Ghost Field**: `PATCH /users/{uid}` with `{ displayName: 'Alex', isVerifiedAdmin: true }` -> DENIED.
5. **PII Scrape**: `LIST /users` or `GET /users/{otherUid}` by student -> DENIED.
6. **Email Spoof Admin**: Token with `email: 'mainkode4@gmail.com'` and `email_verified: false` attempting admin write -> DENIED.
7. **Answer Key Read**: `GET /questionAnswerKeys/{qId}` or `LIST /questionAnswerKeys` by student -> DENIED.
8. **Draft Course Leak**: `GET /courses/{draftCourseId}` by student -> DENIED.
9. **Manual Certificate Forgery**: `POST /certificates/{certId}` by student -> DENIED.
10. **Duplicate / Spoofed Enrollment**: `POST /enrollments/arbitraryId` or `{ userId: 'otherUid' }` by student -> DENIED.
11. **Mutate Graded Quiz Attempt**: `PATCH /quizAttempts/{attemptId}` by student changing `score: 100, passed: true` -> DENIED.
12. **Resource Poisoning ID**: `GET /courses/{1500-char-invalid-id}` -> DENIED by `isValidId()`.

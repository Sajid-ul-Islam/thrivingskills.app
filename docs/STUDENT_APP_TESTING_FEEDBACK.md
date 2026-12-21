# Student App Testing – Feedback & Required Corrections

> **Updated On:** 2026-12-21  
> **Source:** App Tester Initial Review  
> **Status Tracker:**
> - **1. Login & Logout:** Resolved (`177b0f1`, `a096680`, `a2cb976`) — `AuthModal` and `ModernPopup` converted to in-surface overlays; `onNavigateTab('Home')` runs before `logout()`; `logoutTransition.test.tsx` passing (`3/3`). Published via APK `v4.0.10` + `production` OTA update.
> - **1b. Student vs. Admin Dashboard Redirection:** Verified in code (`isUserAdmin` strict role check in `AuthContext.tsx`) — needs fresh student account device verification.
> - **2. Course Enrollment & Auto-Add to My Courses:** Verified in code & unit tests (`usePaymentCheckout.ts` `runAutoPoll` + `performEnrollmentSync`; `PaymentModal.test.tsx` & `enrollmentFlows.test.tsx` passing).
> - **3. Course Rewatching After Completion & Certificate:** Verified in code & unit tests (`CourseDetailScreen.tsx` `resolveInitialLessonId` / `handleSelectLesson` + `MyLearningTabPanels.tsx` `rewatchLessonId`; `lessonRewatchAndRoleIsolation.test.tsx` passing).
> - **4. Certificate Generation (90% Video + Quizzes + Review + Auto-Generate & PDF Download):** Implemented & covered by `certificateEligibility.test.ts` / `reviewAndCertificateSync.test.tsx` — needs E2E device verification.
> - **5. End-to-End Student Journey – Video Demonstration:** Pending on-device recording (requires Android device/emulator).
> - **6. Deliverables for Further Testing:** Production APK `v4.0.10` released on GitHub (`https://github.com/Sajid-ul-Islam/thrivingskills.app/releases/tag/v4.0.10`, previous APKs removed); 7-tap version Developer Mode enabled; `production` OTA update published.  
> **Bugfix Log:** [docs/BUGFIX.md](./BUGFIX.md)  
> **Implementation Plan:** [docs/superpowers/plans/2026-12-14-student-app-testing-corrections.md](./superpowers/plans/2026-12-14-student-app-testing-corrections.md)

---

## Original Tester Feedback (Verbatim)

### 1. Login, Logout & Dashboard
- After logging in with the provided credentials, I am redirected to the Admin Dashboard instead of the Student Dashboard.
- Logout displays a blank screen and does not work properly.
- After reopening the app, I am automatically logged in as Admin again.

**Required:** Fix authentication, role-based redirection, and logout functionality.

### 2. Course Enrollment
- The provided account is already enrolled in two courses.
- I could not test the complete purchase-to-enrollment process.

**Required:** Provide a fresh student account and ensure courses are automatically added to My Courses after successful payment.

### 3. Course Rewatching
- After completing a course and receiving a certificate, I could not rewatch completed lessons.

**Required:** Students must be able to access and rewatch completed lessons at any time.

### 4. Certificate Generation & Course Review

*Required Workflow:*
1. Watch at least 90% of the total course videos.
2. Complete all required quizzes (if applicable).
3. Unlock the Certificate Collection option.
4. Submit a course review and rating.
5. Automatically generate the certificate and make it available for download.

### 5. End-to-End Student Journey – Video Demonstration

I would also like you to record a complete screen-recording video by using the app as a new student.

Please demonstrate the entire student journey:

1. Open the app and register a new student account.
2. Log in successfully.
3. Explore available courses and view course details.
4. Select a course and complete the enrollment process.
5. Complete the payment process (using a test payment environment if necessary).
6. Access the enrolled course from My Courses.
7. Open and watch the course lessons.
8. Demonstrate course progress tracking and certificate generation.

**Purpose:** I want to review the complete student experience and verify that all major features work correctly from registration to course completion.

### 6. Required for Further Testing
Please provide:
- An updated APK after fixing the issues.
- A fresh student test account.
- Confirmation that the payment and enrollment process is ready for testing.
- A complete screen-recording video demonstrating the end-to-end student journey.

*Note: These are the issues identified during my initial testing. I will share further feedback after testing the updated version.*

---

## Codebase Inspection & Root-Cause Matrix

| # | Requirement | Current Codebase State & Root Cause | Target Resolution |
|---|---|---|---|
| **1a** | **Login & Logout Stability** | **Resolved** in `src/services/api/httpClient.ts`, `src/services/api/authService.ts`, `src/context/AuthContext.tsx`, and `backend-plugin/ts-mobile-bridge/ts-mobile-bridge.php`. Staging JWTs were leaking to production fallback on transient errors, triggering global `401` auto-logout. | Already fixed & covered by unit/integration tests (`httpClient.test.ts`, `authService.test.ts`, `sessionLifecycle.test.tsx`). |
| **1b** | **Student vs. Admin Dashboard** | 1. The previously supplied test account in `.env.local` has the WordPress `administrator` role, activating `ADMINISTRATOR` badges, `Administrator Management Console` (`ProfilePreferencesSection.tsx`), and `Play Course (Admin)` (`CourseStickyBottomBar.tsx`).<br>2. In `src/context/AuthContext.tsx:310`, `canBypassCourseLocks = isAdmin \|\| isDevMode` grants admin/dev bypass banners even to normal `subscriber` students in `__DEV__` builds.<br>3. `ProfileScreen.tsx` labels the learner profile `"Executive Account" / "SaaS Profile & Preferences"`. | 1. Restrict `canBypassCourseLocks` strictly to `isAdmin` (`subscriber` students never see admin/dev bypass UI in any build).<br>2. Gate Admin Console & admin badges strictly behind verified `isAdmin` (or optional opt-in Admin Mode toggle for admins) and use student-friendly dashboard/profile titles for learners.<br>3. Issue a pure `subscriber` student account for testing. |
| **2** | **Course Enrollment -> Auto-Add to My Courses** | 1. Previous test account already had 2 enrolled courses.<br>2. `usePaymentCheckout.ts` only polls `verifyServerEnrollment` for ~8s (`[0, 1500, 2500, 4000]`), which can time out before slower SSLCommerz/WooCommerce IPN callbacks complete.<br>3. If a newly purchased course is not yet in the first page of `catalog.courses`, `useMyLearningState.ts` (`courses.filter(c => !!userProgress[c.id])`) can omit it until a full catalog refresh completes.<br>4. Post-payment `onPaymentSuccess` jumps straight to Lesson 1 or stays on `CourseDetailScreen` without confirming/routing through **My Courses**. | 1. Extend post-checkout verification polling (~25s progressive backoff) and trigger immediate `loadCourseDetail` + `syncUserEnrollments` hydration so purchased courses (and bundle sub-courses) appear in **My Courses** (`MyLearningScreen`) immediately.<br>2. Update post-payment confirmation to navigate cleanly to **My Courses** (with direct "Start Learning" action).<br>3. Provision a fresh 0-enrollment student test account. |
| **3** | **Rewatching Completed Lessons Anytime** | **4 blocking bugs confirmed:**<br>1. `MyLearningTabPanels.tsx:187-245` replaces the `Resume`/`Watch` CTA with `Certificate` once `courseStatus === 'passed'`—leaving no `Rewatch` button on completed course cards in **My Courses** (same in `ProfileCourseSummary.tsx`).<br>2. `useLessonPlayerState.ts:275-281` restores `savedPos` at `95%–100%` (the end of the video) when reopening a completed lesson.<br>3. `useLessonPlayerState.ts:310-316` & `574-576` check `if (allDone && isEnrolled)`, immediately calling `setIsPlaying(false)` and popping `CertificateModal` / `MandatoryReviewModal`, halting video playback on completed courses.<br>4. `CourseDetailScreen.tsx` opens the *final* completed lesson (`lastAccessedLessonId`) instead of Lesson 1 when rewatching a completed course. | 1. Keep a dedicated **Rewatch** CTA alongside **Certificate** / **Collect Certificate** in `MyLearningTabPanels.tsx`, `ProfileCourseSummary.tsx`, and `CourseStickyBottomBar.tsx`.<br>2. Reset `initialResumeSeconds` to `0` whenever opening an already-completed lesson (or when `savedPos >= 90%` of duration).<br>3. In rewatch mode (`wasCourseAlreadyCompleted`), do **not** stop playback or auto-pop `CertificateModal` at lesson end; smoothly autoplay/advance to the next lesson.<br>4. Start course-level "Rewatch Course" from Lesson 1 while allowing direct tap on any lesson in the syllabus/playlist. |
| **4** | **Certificate & Review 5-Step Workflow** | 1. **90% Video Rule Missing:** `LessonActionBar.tsx` allows clicking `"Complete"` at `0s` watched, and `LearningContext` only stores last playhead position (not high-water `maxWatchedSeconds`), without calculating `>= 90%` of total course video duration.<br>2. **Quiz Gating Gap:** `QuizPlayerModal.tsx` does not enqueue `finishQuiz` into `SyncQueueManager` for offline/retry resilience, and certificate unlock does not explicitly check required quizzes + 90% video watch together.<br>3. **Certificate Collection UI:** No dedicated progress checklist (`Video >= 90%` + `Quizzes Completed`) unlocking a **"Collect Certificate"** button.<br>4. **PDF Download Broken:** `CertificateModal.tsx:92-106` uses a fake `1200ms` timeout calling `Share.share({ message })` with plain text instead of generating/downloading an actual PDF file; `CourseCertificatePreviewModal.tsx` lacks a download button and uses `#D4AF37` gold borders (violating brand palette rules). | 1. Track monotonic `maxWatchedSeconds` per video lesson (client + `/thrivingskill/v1/engagement-sync`) and compute total course video watch percentage; enforce `>= 90%` video watch before lesson/course certificate eligibility.<br>2. Require all course quizzes (if any exist) to be passed and synced.<br>3. Unlock **"Collect Certificate"** CTA once `videoWatchPercent >= 90%` and `allQuizzesPassed`.<br>4. Prompt `MandatoryReviewModal` (rating + review) on Collect Certificate if not yet reviewed.<br>5. Auto-generate server-verified certificate immediately after review submission and implement **real PDF certificate download** (`expo-print` + `expo-sharing` / downloadable certificate PDF/HTML endpoint) adhering strictly to `#102F53`, `#E34234`, and `#FFFFFF`. |
| **5 & 6** | **E2E Video Demo, Updated APK, Fresh Test Account & Payment Readiness** | Operational & QA release deliverables required after code verification. | Provide reproducible staging/test payment verification script, fresh `subscriber` student credentials (`0` courses), EAS/Gradle Android APK build, and recorded 8-step E2E new-student screen recording. |

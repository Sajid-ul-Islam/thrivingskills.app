# Student App Testing Corrections & End-to-End Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve all remaining findings from [docs/STUDENT_APP_TESTING_FEEDBACK.md](../../STUDENT_APP_TESTING_FEEDBACK.md)—strict Student vs. Admin dashboard isolation, automatic post-payment course addition to **My Courses**, unrestricted lesson rewatching after course completion/certificate issuance, the 5-step 90%-video + quiz + review + auto-generated downloadable PDF certificate workflow, and operational QA deliverables (fresh student account, payment verification, updated APK, and 8-step E2E video demonstration).

**Architecture:**
1. **Role & Session Isolation (`AuthContext`):** Strip implicit `__DEV__` course-lock bypasses from non-admin users so `subscriber` students always experience the authentic Student Dashboard, enrollment gates, and learner profile labels across all build variants (`development`, `preview`, `production`).
2. **Authoritative Enrollment -> My Courses Pipeline (`usePaymentCheckout` + `LearningContext`):** Extend post-checkout polling for gateway webhook latency, immediately hydrate newly enrolled course details into `catalog.courses`, and route post-purchase confirmation directly into **My Courses** (`MyLearningScreen`) so paid/free enrollments appear immediately without app restart.
3. **Non-Intrusive Rewatch Engine (`useLessonPlayerState` + `MyLearningTabPanels` + `CourseDetailScreen`):** Decouple *first-time completion* from *rewatch playback*. Completed lessons reopen at `00:00` (instead of seeking to the 100% end timestamp), completed course cards retain an explicit **Rewatch** CTA alongside **Certificate**, and finishing a rewatched lesson auto-advances to the next lecture rather than halting playback with certificate/review popups.
4. **90% Video Watch + Required Quizzes + Review -> Real PDF Certificate (`certificateEligibility` + `LearningContext` + `CertificatePdfService` + `ts-mobile-bridge.php`):** Track monotonic per-lesson `watchedSecondsByLesson` high-water marks (synced client <-> WordPress), gate certificate collection on `>= 90%` total course video watch + `100%` required quizzes passed, trigger mandatory rating/review on **Collect Certificate**, auto-issue the server-verified certificate immediately upon review submission, and generate/download a real branded `.pdf` file via `expo-print` + `expo-sharing` (plus a server printable/downloadable fallback endpoint).

**Tech Stack:** React Native 0.88 / Expo SDK 58 (TypeScript 6 strict mode), Jest + `@testing-library/react-native`, `expo-print` & `expo-sharing` (PDF certificate export), WordPress / LearnPress / WooCommerce + `ts-mobile-bridge` PHP companion plugin.

**Workspace Guardrails ([.agents/rules/AGENTS.md](../../../.agents/rules/AGENTS.md)):**
- **Type Safety:** `npm run typecheck` must exit `0` after every task; zero `any` or `@ts-ignore` suppressions.
- **Strict Brand Palette:** Deep Navy `#102F53`, Accent Crimson `#E34234`, Pure White `#FFFFFF`, Dark `#0B1420` / `#162538` / `#24364B`, Light `#FFFFFF` / `#F5F7FA`. Yellow/gold `#FFB606` is reserved **exclusively** for course rating stars (`colors.starColor`)—remove `#D4AF37` gold borders from certificate modals.
- **Timer Hygiene:** Use `ReturnType<typeof setTimeout>` / `ReturnType<typeof setInterval>` stored in `useRef` and cleared on unmount.
- **UI/UX Laws:** `>= 44x44 dp` (`MIN_TOUCH_TARGET`) on all buttons, `SpringPressable` + `triggerHaptic`, WCAG AA contrast in light & dark themes, bilingual EN/BN labels.

---

## File Map (Files to Create or Modify)

### New Files
- `src/utils/certificateEligibility.ts` — Pure domain calculator for per-lesson 90% video watch threshold, total course video watch percentage (`>= 90%`), required quiz completion check, and certificate collection unlock state.
- `src/services/certificates/certificatePdfService.ts` — Branded HTML-to-PDF certificate generator and native file download/share service (`expo-print` + `expo-sharing` + web/fallback URL support).
- `src/__tests__/certificateEligibility.test.ts` — Unit tests covering 0%, 89%, 90%, and 100% video watch, courses with/without quizzes, non-video lessons, and review/certificate state transitions.
- `src/__tests__/lessonRewatchAndRoleIsolation.test.tsx` — Regression tests verifying `subscriber` students never get `canBypassCourseLocks` in `__DEV__`, completed lessons reset resume position to `0`, rewatch completion does not halt playback with `CertificateModal`, and `MyLearningTabPanels` renders both `Rewatch` and `Certificate` actions.
- `src/__tests__/certificatePdfService.test.ts` — Unit tests for branded PDF HTML template (`#102F53` / `#E34234`, zero `#D4AF37`), filename sanitization, and `expo-print` / `expo-sharing` invocation.
- `scripts/verify_student_testing_readiness.js` — Standalone Node verification script (Windows PowerShell safe per Rule 4) to validate fresh student account role (`subscriber`), `0` initial enrollments, and REST endpoints before APK delivery.

### Modified Files
- `src/context/AuthContext.tsx` — Change `canBypassCourseLocks` from `isAdmin || isDevMode` to `isAdmin` so student accounts never trigger admin/dev course bypasses; expose clean student role helpers.
- `src/screens/ProfileScreen.tsx` & `src/components/profile/ProfilePreferencesSection.tsx` — Show learner-appropriate header titles (`My Student Profile` / `Learning Profile & Preferences`) for students while keeping `Administrator Management Console` strictly gated to `isAdmin`.
- `src/types/index.ts` — Add `watchedSecondsByLesson?: Record<string, number>` and `passedQuizIds?: string[]` to `UserCourseProgress`; add `CertificateEligibility` interface.
- `src/components/modals/payment/usePaymentCheckout.ts` — Expand post-checkout verification backoff to ~25s (`[0, 1500, 2500, 4000, 5000, 6000, 6000]`) for SSLCommerz/WooCommerce webhook latency and await course catalog hydration on success.
- `src/context/LearningContext.tsx` — Hydrate missing enrolled course objects via `catalog.loadCourseDetail` inside `confirmServerEnrollments`, persist monotonic `watchedSecondsByLesson` + `passedQuizIds`, sync them via `CompanionService.syncEngagementState`, and expose `getCertificateEligibility(courseId)` and `recordQuizPassed(courseId, quizLessonId)`.
- `src/screens/CourseDetailScreen.tsx`, `src/components/course-detail/CourseStickyBottomBar.tsx`, & `src/components/course-detail/CourseDetailHero.tsx` — Route post-payment confirmation cleanly so students can jump directly to **My Courses** (`MyLearning`) or start Lesson 1; display **Rewatch Course** (starting at Lesson 1) + **Collect Certificate** / **View Certificate** progress card when enrolled/completed.
- `src/screens/my-learning/MyLearningTabPanels.tsx` & `src/components/profile/ProfileCourseSummary.tsx` — Keep a `>= 44dp` **Rewatch** CTA on every completed/passed course card alongside **Collect Certificate** / **Certificate** so completed lessons are always 1 tap away from **My Courses**.
- `src/screens/lesson-player/useLessonPlayerState.ts`, `src/components/player/LessonActionBar.tsx`, `src/components/player/LessonPlaylistTab.tsx`, & `src/screens/lesson-player/LessonPlayerModals.tsx`:
  - Reset `initialResumeSeconds` to `0` when opening an already-completed lesson or near-end (`>= 90%`) saved position.
  - Prevent `completeCurrentLessonAndAdvance` from stopping playback or popping `CertificateModal` when rewatching an already-completed course; auto-advance to next lesson instead.
  - Accumulate live watched seconds, auto-complete video lessons at `>= 90%` watched, guard premature manual `"Mark Complete"` on playable video lessons below `90%`, enqueue `FINISH_QUIZ` on quiz pass, and render the **Certificate Collection** progress/unlock banner in `LessonPlaylistTab`.
- `src/components/modals/CertificateModal.tsx` & `src/components/course-detail/CourseCertificatePreviewModal.tsx` — Replace mock `setTimeout` text share with real PDF generation & download via `CertificatePdfService`, remove `#D4AF37` gold borders in favor of `#102F53` / `#E34234`, and auto-present `CertificateModal` immediately after `MandatoryReviewModal` submission.
- `backend-plugin/ts-mobile-bridge/ts-mobile-bridge.php` & `backend-plugin/tests/Unit/TsMobileBridgeTest.php` — Persist `watched_seconds` in `/thrivingskill/v1/engagement-sync`, honor `>= 90%` course video watch + `100%` required `lp_quiz` completion in `verify_and_finalize_course_completion` / `submit_course_review`, and upgrade `?tsmb_cert=<code>` with `?download=1` printable A4 landscape certificate HTML (`window.print()` / Save as PDF ready).
- `package.json` — Add `expo-print` and `expo-sharing` compatible with Expo SDK 58.

---

## Task-by-Task Implementation Steps

### Task 1: Student vs. Admin Role Isolation & Dashboard Cleanliness (Requirement 1b)

**Files:**
- Modify: `src/context/AuthContext.tsx`
- Modify: `src/screens/ProfileScreen.tsx`
- Modify: `src/components/profile/ProfilePreferencesSection.tsx`
- Test: `src/__tests__/lessonRewatchAndRoleIsolation.test.tsx`

- [ ] **Step 1: Write failing tests for student role isolation**
  Create `src/__tests__/lessonRewatchAndRoleIsolation.test.tsx` asserting that:
  1. When `user` has `roles: ['subscriber']` (even when `__DEV__ === true`), `useAuth().isAdmin` is `false` and `useAuth().canBypassCourseLocks` is `false`.
  2. When `user` has `roles: ['administrator']`, `isAdmin` is `true` and `canBypassCourseLocks` is `true`.
  3. `ProfileScreen` / `ProfilePreferencesSection` does **not** render `Administrator Management Console` or `ADMINISTRATOR` badge for a `subscriber` student, and displays student-friendly profile header copy (`My Profile` / `Learning Profile & Settings`).

- [ ] **Step 2: Run Jest to confirm failure**
  Run: `npx jest src/__tests__/lessonRewatchAndRoleIsolation.test.tsx --no-coverage`
  Expected: FAIL (`canBypassCourseLocks` currently evaluates to `true` in `__DEV__` for `subscriber`).

- [ ] **Step 3: Fix `canBypassCourseLocks` and student profile titles**
  1. In `src/context/AuthContext.tsx#L309-L310`, set:
     ```ts
     const isAdmin = isUserAdmin(user);
     const canBypassCourseLocks = isAdmin;
     ```
     Update any existing unit tests that previously assumed `__DEV__` granted admin bypass to guests/subscribers.
  2. In `src/screens/ProfileScreen.tsx#L87-L90`, display student-centric titles for non-admins (`isBangla ? 'আমার প্রোফাইল' : 'Student Profile'` and subtitle `isBangla ? 'লার্নিং প্রোফাইল ও সেটিংস' : 'Learning Profile & Preferences'`) while showing `'Admin Account'` only when `isAdmin` is true.
  3. Confirm `ProfilePreferencesSection.tsx#L107` strictly checks `isAdmin` before rendering the Administrator Management Console.

- [ ] **Step 4: Run tests & typecheck**
  Run:
  ```powershell
  npx jest src/__tests__/lessonRewatchAndRoleIsolation.test.tsx src/__tests__/sessionLifecycle.test.tsx --no-coverage
  npm run typecheck
  ```
  Expected: PASS with 0 TypeScript errors.

---

### Task 2: Payment-to-Enrollment Reliability & Automatic Addition to My Courses (Requirement 2)

**Files:**
- Modify: `src/components/modals/payment/usePaymentCheckout.ts`
- Modify: `src/context/LearningContext.tsx`
- Modify: `src/screens/CourseDetailScreen.tsx`
- Modify: `src/navigation/RootNavigator.tsx` (if `onNavigateToMyCourses` prop needs wiring)
- Test: `src/__tests__/paymentCheckoutSync.test.ts` (or extend existing checkout test suite)

- [ ] **Step 1: Write failing tests for post-payment My Courses hydration & extended webhook polling**
  Assert that:
  1. When `verifyServerEnrollment` returns `enrolled: false` (`reason: 'order_pending'`) for the first 3 attempts (~8s) and `enrolled: true` on attempt 5 (~15s), `usePaymentCheckout.verifyCheckoutCompletionOnServer` succeeds automatically without dropping the user onto the manual error screen.
  2. When `confirmServerEnrollments(['99101'])` is called for a course ID not yet hydrated in `catalog.courses`, `LearningContext` invokes `catalog.loadCourseDetail('99101')` and `syncUserEnrollments()` so `enrolledList` in `useMyLearningState` immediately includes course `99101`.

- [ ] **Step 2: Run Jest to confirm failure**
  Run: `npx jest src/__tests__/paymentCheckoutSync.test.ts --no-coverage`
  Expected: FAIL on attempt 5 timeout and unhydrated catalog item.

- [ ] **Step 3: Implement extended backoff, immediate catalog hydration, and My Courses post-payment routing**
  1. In `src/components/modals/payment/usePaymentCheckout.ts#L20-L21`, update:
     ```ts
     export const MAX_SYNC_ATTEMPTS = 7;
     export const RETRY_DELAYS_MS = [0, 1500, 2500, 4000, 5000, 6000, 6000];
     ```
     (Total ~25s automatic polling window while displaying `"Confirming payment & adding course to My Courses..."`, properly cancelled via `timeoutRef` on unmount/close).
  2. In `src/context/LearningContext.tsx` (`confirmServerEnrollments`), after writing `userProgress` entries for `confirmedIds`, check if any `id` is missing from `coursesById` or lacks `modules`, and trigger `catalog.loadCourseDetail(id)` + background `syncUserEnrollments()` so **My Courses** (`All` and `In Progress` tabs) immediately displays the full course card.
  3. In `src/screens/CourseDetailScreen.tsx` & `usePaymentCheckout.ts`, update the post-purchase success alert/toast and `onPaymentSuccess` callback so the newly enrolled course is immediately accessible in **My Courses** (offering `"Go to My Courses"` and `"Start Lesson 1"` actions, defaulting to **My Courses** or opening Lesson 1 cleanly once modules hydrate).

- [ ] **Step 4: Run tests & typecheck**
  Run:
  ```powershell
  npx jest src/__tests__/paymentCheckoutSync.test.ts --no-coverage
  npm run typecheck
  ```
  Expected: PASS with 0 errors.

---

### Task 3: Unrestricted Lesson Rewatching After Completion & Certificate (Requirement 3)

**Files:**
- Modify: `src/screens/my-learning/MyLearningTabPanels.tsx`
- Modify: `src/components/profile/ProfileCourseSummary.tsx`
- Modify: `src/screens/lesson-player/useLessonPlayerState.ts`
- Modify: `src/screens/CourseDetailScreen.tsx`
- Modify: `src/components/course-detail/CourseStickyBottomBar.tsx`
- Test: `src/__tests__/lessonRewatchAndRoleIsolation.test.tsx`

- [ ] **Step 1: Write failing tests for all 4 rewatch entry points and playback continuity**
  Extend `src/__tests__/lessonRewatchAndRoleIsolation.test.tsx` to assert:
  1. In `EnrolledCoursesGrid` (`MyLearningTabPanels.tsx`), a course with `courseStatus === 'passed'` and an issued `Certificate` renders **both** a **Rewatch** CTA (calling `onNavigateToLesson(course.id, firstLessonId)`) and a **Certificate** CTA (`>= 44dp` touch targets).
  2. In `useLessonPlayerState`, opening a lesson that is already in `progress.completedLessonIds` (or whose saved watch position is `>= 90%` of `totalLessonSeconds`) sets `initialResumeSeconds` to `0` (not the end-of-video timestamp).
  3. In `useLessonPlayerState`, when `wasCourseCompletedOnMount` is `true` (rewatching a completed course), `completeCurrentLessonAndAdvance()` does **not** open `CertificateModal` or `MandatoryReviewModal` and instead triggers `autoplayCountdown = 5` to advance to the next lesson.

- [ ] **Step 2: Run Jest to confirm failure**
  Run: `npx jest src/__tests__/lessonRewatchAndRoleIsolation.test.tsx --no-coverage`
  Expected: FAIL on all 3 assertions.

- [ ] **Step 3: Implement seamless rewatch UX across My Courses, Course Detail, and Lesson Player**
  1. **`MyLearningTabPanels.tsx` (`EnrolledCoursesGrid` lines 187–245) & `ProfileCourseSummary.tsx`:**
     - Always render a primary/secondary **Rewatch** (`isBangla ? 'পুনরায় দেখুন' : 'Rewatch'`) button on completed/passed courses (opening Lesson 1 or the user's chosen lecture) alongside **Certificate** (if unlocked) or **Collect Certificate** (if review pending). Ensure all buttons have `minHeight: MIN_TOUCH_TARGET` (`44dp`).
  2. **`CourseDetailScreen.tsx` & `CourseStickyBottomBar.tsx`:**
     - When `isCompleted` is `true`, label the primary play CTA `"Rewatch Course"` (`"পুনরায় কোর্স দেখুন"`), resolve initial lesson to `course.modules?.[0]?.lessons?.[0]?.id` (Lesson 1) when tapping `"Rewatch Course"`, and allow tapping any completed lesson in `CurriculumAccordion` or `LessonPlaylistTab` at any time.
  3. **`useLessonPlayerState.ts`:**
     - Compute `isLessonAlreadyCompleted = Boolean(progress?.completedLessonIds.includes(currentLesson.id))`.
     - When hydrating `savedPos` on lesson load (`lines 275–281`), if `isLessonAlreadyCompleted` is `true` OR `(totalLessonSeconds > 0 && savedPos >= totalLessonSeconds * 0.9)`, set `initialResumeSeconds = 0` and `currentPositionSeconds = 0` so the video plays from the beginning.
     - Track `wasCourseAlreadyCompletedRef` when entering/playing a lesson (`Boolean(progress?.isCompleted)`). In `completeCurrentLessonAndAdvance()` and `handleMarkComplete()`, only auto-open `MandatoryReviewModal` / `CertificateModal` on **first-time** transition to course eligibility—when rewatching an already-completed course, trigger `setAutoplayCountdown(5)` if `currentLessonIndex < allLessons.length - 1` (or show a non-blocking toast on the final lecture) while keeping the `"View Certificate"` banner button available inside `LessonPlaylistTab`.

- [ ] **Step 4: Run tests & audits**
  Run:
  ```powershell
  npx jest src/__tests__/lessonRewatchAndRoleIsolation.test.tsx --no-coverage
  npm run typecheck
  node scripts/audit_app.js
  ```
  Expected: PASS with 0 issues.

---

### Task 4: 90% Course Video Watch + Required Quizzes + Certificate Collection Unlock (Requirement 4, Steps 1–3)

**Files:**
- Create: `src/utils/certificateEligibility.ts`
- Create: `src/__tests__/certificateEligibility.test.ts`
- Modify: `src/types/index.ts`
- Modify: `src/context/LearningContext.tsx`
- Modify: `src/screens/lesson-player/useLessonPlayerState.ts`
- Modify: `src/components/player/LessonActionBar.tsx`
- Modify: `src/components/player/LessonPlaylistTab.tsx`
- Modify: `src/components/modals/QuizPlayerModal.tsx`
- Modify: `backend-plugin/ts-mobile-bridge/ts-mobile-bridge.php`
- Modify: `backend-plugin/tests/Unit/TsMobileBridgeTest.php`

- [ ] **Step 1: Write failing unit tests for `computeCertificateEligibility`**
  In `src/__tests__/certificateEligibility.test.ts`, test:
  1. Course with 3 video lessons totaling `1000s`:
     - At `890s` watched (`89%`), `isVideoThresholdMet` is `false` and `canCollectCertificate` is `false`.
     - At `900s` watched (`90%`) with 0 quizzes in course, `isVideoThresholdMet` is `true` and `canCollectCertificate` is `true`.
  2. Course with 3 video lessons (`92%` watched) + 2 required quizzes (`1/2` passed):
     - `areQuizzesCompleted` is `false` and `canCollectCertificate` is `false`.
     - Once `2/2` quizzes are passed, `areQuizzesCompleted` is `true` and `canCollectCertificate` is `true`.
  3. Rewinding a video from `450s` back to `10s` preserves `watchedSecondsByLesson[lessonId] === 450` (high-water mark never regresses on rewatch!).
  4. Manual `"Mark Complete"` guard on a playable video lesson rejects completion below `90%` watched duration and unlocks at `>= 90%`.

- [ ] **Step 2: Run Jest to confirm failure**
  Run: `npx jest src/__tests__/certificateEligibility.test.ts --no-coverage`
  Expected: FAIL (`certificateEligibility.ts` not created yet).

- [ ] **Step 3: Implement `certificateEligibility.ts`, high-water video tracking, quiz sync, and backend alignment**
  1. **`src/types/index.ts`:**
     Add `watchedSecondsByLesson?: Record<string, number>` and `passedQuizIds?: string[]` to `UserCourseProgress`, plus `CertificateEligibility`:
     ```ts
     export interface CertificateEligibility {
       videoWatchPercent: number;
       watchedVideoSeconds: number;
       totalVideoSeconds: number;
       isVideoThresholdMet: boolean; // >= 90%
       requiredQuizIds: string[];
       completedQuizIds: string[];
       areQuizzesCompleted: boolean;
       canCollectCertificate: boolean; // enrolled && isVideoThresholdMet && areQuizzesCompleted
       hasReviewed: boolean;
       isCertificateIssued: boolean;
     }
     ```
  2. **`src/utils/certificateEligibility.ts`:**
     - Parse lesson durations (`durationSeconds` / `"MM:SS"` / `"HH:MM:SS"`), classify playable video lessons vs quiz items (`lesson.type === 'quiz'` || `Boolean(lesson.quizId)` || `(lesson.quiz?.length ?? 0) > 0`), clamp per-lesson `maxWatched = Math.min(durationSec, Math.max(recordedMaxWatched, isCompleted ? durationSec : 0))`, compute `videoWatchPercent`, and evaluate `VIDEO_COMPLETION_THRESHOLD = 0.90`.
  3. **`src/context/LearningContext.tsx` & `src/screens/lesson-player/useLessonPlayerState.ts`:**
     - Update `recordWatchPosition` (or dedicated `recordWatchedProgress(courseId, lessonId, currentSec, durationSec)`) so `watchedSecondsByLesson[lessonId]` stores `Math.max(prevMax, clampedSec)` (never decreasing when a user seeks backward to rewatch!).
     - Auto-mark a video lesson completed when `currentSec / totalLessonSeconds >= 0.90` (without stopping playback until actual video `onEnd`!).
     - Guard `handleMarkComplete()` in `useLessonPlayerState.ts`: if `hasPlayableVideo && totalLessonSeconds > 0` and `(maxWatchedSeconds / totalLessonSeconds) < 0.90`, show an informative warning toast (`"Watch at least 90% of this video to complete the lesson"`) instead of prematurely marking complete.
     - Enqueue `FINISH_QUIZ` via `SyncQueueManager` and call `recordQuizPassed(courseId, quizLessonId)` when `QuizPlayerModal` scores `>= 70%`.
     - Expose `getCertificateEligibility(courseId)` on `LearningContext`.
  4. **`backend-plugin/ts-mobile-bridge/ts-mobile-bridge.php`:**
     - Persist `watched_seconds` per course/lesson in `sync_engagement_state` (`tsmb_watched_seconds` user meta) and return it in `get_learning_state`.
     - In `verify_and_finalize_course_completion`, when all required `lp_quiz` items are completed AND either all `lp_lesson` items are completed OR synced course video watch ratio is `>= 90%`, finalize LearnPress course completion (`finished` / `passed`) so `/thrivingskill/v1/courses/{id}/submit-review` authorizes certificate generation at `>= 90%` video watch + all quizzes passed.
  5. **Certificate Collection UI (`LessonPlaylistTab.tsx`, `CourseDetailScreen.tsx`, `MyLearningTabPanels.tsx`):**
     - Show a clear **Certificate Collection** status card:
       - While locked: progress checklist (`1. Watch 90% of course videos: X%/90%`, `2. Complete required quizzes: M/N` if applicable).
       - Once `canCollectCertificate && !isCertificateIssued`: unlocked **`Collect Certificate`** button (`#E34234` / `#102F53`, `>= 44dp`) that opens `MandatoryReviewModal`.

- [ ] **Step 4: Run tests & typecheck**
  Run:
  ```powershell
  npx jest src/__tests__/certificateEligibility.test.ts --no-coverage
  npm run typecheck
  ```
  Expected: PASS with 0 errors.

---

### Task 5: Course Review -> Automatic Certificate Generation & Real PDF Download (Requirement 4, Steps 4–5)

**Files:**
- Modify: `package.json` (install `expo-print` and `expo-sharing`)
- Create: `src/services/certificates/certificatePdfService.ts`
- Create: `src/__tests__/certificatePdfService.test.ts`
- Modify: `src/components/modals/CertificateModal.tsx`
- Modify: `src/components/course-detail/CourseCertificatePreviewModal.tsx`
- Modify: `backend-plugin/ts-mobile-bridge/ts-mobile-bridge.php`

- [ ] **Step 1: Install Expo SDK 58 compatible PDF print/share packages**
  Run: `npx expo install expo-print expo-sharing`
  Verify `package.json` and `npm run typecheck`.

- [ ] **Step 2: Write failing unit tests for `CertificatePdfService`**
  In `src/__tests__/certificatePdfService.test.ts`, assert:
  1. `buildCertificateHtml(certificate)` produces valid A4 landscape HTML containing `certificate.studentName`, `certificate.courseTitle`, `certificate.instructorName`, `certificate.issueDate`, `certificate.credentialId`, and `certificate.verificationUrl`.
  2. Strict Brand Rule 2 compliance: HTML and styles use `#102F53`, `#E34234`, and `#FFFFFF`, and contain **zero** `#D4AF37` or `#FFB606` hex codes.
  3. `downloadCertificatePdf(certificate)` invokes `Print.printToFileAsync({ html })` and triggers native file save/share via `Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' })` (or web print/download fallback on web).

- [ ] **Step 3: Run Jest to confirm failure**
  Run: `npx jest src/__tests__/certificatePdfService.test.ts --no-coverage`
  Expected: FAIL (`certificatePdfService.ts` does not exist yet).

- [ ] **Step 4: Implement `CertificatePdfService`, automatic post-review generation, and real PDF download**
  1. Create `src/services/certificates/certificatePdfService.ts` with XSS-escaped HTML interpolation (`escapeHtml`), A4 landscape `@page { size: A4 landscape; margin: 0; }` CSS, official Thriving Skills Limited branding (`#102F53` / `#E34234` / `#FFFFFF`), and `downloadCertificatePdf(certificate)` returning `{ uri, shared }`.
  2. Update `CertificateModal.tsx#L92-L106`:
     - Replace the mock `setTimeout(..., 1200)` plain-text `Share.share` with `await CertificatePdfService.downloadCertificatePdf(certificate)`, proper loading state, haptic feedback, and error toast recovery.
  3. Update `CourseCertificatePreviewModal.tsx`:
     - Replace all `#D4AF37` gold border colors with brand `#102F53` / `#E34234` (Rule 2).
     - Add **Download PDF Certificate** button when `isUnlocked` is `true`.
  4. Verify all review submission handlers (`useLessonPlayerState.handleSubmitReview`, `CourseDetailScreen.handleSubmitMandatoryReview`, `MyLearningScreen`) immediately store the returned `Certificate` and open `CertificateModal` automatically so Step 4 -> Step 5 (`Submit review -> Automatically generate certificate & make available for download`) happens in one seamless flow.
  5. In `backend-plugin/ts-mobile-bridge/ts-mobile-bridge.php` (`maybe_render_public_certificate_page`), enhance `?tsmb_cert=<code>` (and `?tsmb_cert=<code>&print=1`) to render a full branded A4 printable certificate page with a `"Download / Print PDF"` button (`window.print()`) so verification links opened in any browser can also save a PDF directly.

- [ ] **Step 5: Run full automated verification suite**
  Run:
  ```powershell
  npm run typecheck
  npx jest src/__tests__/certificateEligibility.test.ts src/__tests__/certificatePdfService.test.ts src/__tests__/lessonRewatchAndRoleIsolation.test.tsx src/__tests__/paymentCheckoutSync.test.ts --no-coverage
  node scripts/audit_app.js
  node scripts/verify_wcag_contrast.js
  node scripts/verify_ux_principles.js
  node scripts/verify_ui_ux_laws.js
  node scripts/verify_layout_and_safe_areas.js
  ```
  Expected: All commands exit with code `0`.

---

### Task 6: Operational QA Deliverables — Fresh Student Account, Payment Verification, Updated APK & 8-Step E2E Video (Requirements 5 & 6)

**Files:**
- Create: `scripts/verify_student_testing_readiness.js`
- Build & Release Artifacts: Updated `ts-mobile-bridge` plugin upload, Android APK, fresh student credentials, and E2E screen-recording video.

- [ ] **Step 1: Deploy updated `ts-mobile-bridge` companion plugin**
  Package `backend-plugin/ts-mobile-bridge` and deploy to the target WordPress environment (`staging.thrivingskill.com` for `preview` APK and/or `thrivingskill.com` for `production-apk`).

- [ ] **Step 2: Provision & verify a fresh Student Test Account (`0` courses enrolled)**
  1. Register/create a dedicated student test account (WordPress role: `subscriber`, `0` enrolled courses—never `administrator`).
  2. Run `node scripts/verify_student_testing_readiness.js` to verify:
     - Login succeeds and returns `roles: ['subscriber']` (`isAdmin === false`).
     - `/wp-json/thrivingskill/v1/learning-state` returns `enrolled_course_ids: []` (`0` courses).
     - Checkout WebView handoff (`/wp-json/thrivingskill/v1/auth/webview-handoff`) and WooCommerce/SSLCommerz test checkout endpoint respond `200 OK`.

- [ ] **Step 3: Build the updated Android APK**
  - For staging/test-payment QA (`staging.thrivingskill.com` primary + public fallback):
    ```powershell
    npm run build:preview
    ```
  - For live production (`thrivingskill.com` strict):
    ```powershell
    npm run build:prod:apk
    ```
  *(Or local Gradle release APK via `npm run build:apk` with matching `.env` profile.)*

- [ ] **Step 4: Record the 8-Step End-to-End Student Journey Video**
  Using a clean Android device/emulator (`adb shell screenrecord` / system screen recorder) with a brand-new student registration:
  1. Open the app and register a new student account (+ OTP verification).
  2. Log in and verify landing on the **Student Dashboard** (no Admin badges or Admin Console).
  3. Explore available courses in Catalog/Home and open `CourseDetailScreen`.
  4. Tap **Enroll Now** to start enrollment.
  5. Complete payment in the checkout flow (using sandbox/test payment environment).
  6. Verify the course is automatically added to **My Courses** (`MyLearningScreen`) and open it from **My Courses**.
  7. Open and watch the course lessons, demonstrating live progress tracking across `>= 90%` of course videos (+ required quizzes if present).
  8. Tap the unlocked **Collect Certificate** button -> submit course rating & review -> show automatic certificate generation -> tap **Download PDF Certificate** to save/open the `.pdf` -> return to **My Courses** and tap **Rewatch** to prove completed lessons play again from `00:00` at any time.

- [ ] **Step 5: Package Tester Handover Summary**
  Deliver to the tester:
  - Updated APK download link / file
  - Fresh student test account credentials (`0` pre-enrolled courses, `subscriber` role)
  - Written confirmation of test payment & automatic My Courses enrollment readiness
  - Complete E2E student journey screen-recording video (`.mp4`)

# Tech Stack & Architecture Analysis: Implementing Latest Client Requirements

**Document**: Technical Stack, Architecture, and Integration Specification  
**Project**: Thriving Skills Mobile Application (React Native 0.88.1 / Expo SDK 58 / React 19.3 + WordPress/LearnPress)  
**Date**: 18 September 2026  
**Target Requirements**: CR-01 (Behavioral Recommendations), CR-02 (Mandatory Reviews), CR-03 (Video Auto-Play), CR-04 (Native WordPress / LearnPress JWT Authentication)

---

## 1. Executive System Architecture

```
┌────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                 SYSTEM INTEGRATION ARCHITECTURE                                │
└────────────────────────────────────────────────────────────────────────────────────────────────┘

 ┌─────────────────────────────────────────────────────────────────────────────────────────────┐
 │                               REACT NATIVE MOBILE CLIENT (EXPO)                            │
 │                                                                                             │
 │  ┌─────────────────────────┐  ┌─────────────────────────┐  ┌─────────────────────────────┐  │
 │  │  Recommendation Engine  │  │  VideoTransitionEngine  │  │  AuthContext (WP/LP JWT)    │  │
 │  │  - Interaction Logging  │  │  - Playhead Monitor     │  │  - Username/Email + Password│  │
 │  │  - On-Device Scoring    │  │  - 5s Countdown Modal   │  │  - Email Verification Flow  │  │
 │  │  - "For You" Shelf UI   │  │  - Auto-Advance Hook    │  │  - SecureStore JWT Storage  │  │
 │  └───────────┬─────────────┘  └───────────┬─────────────┘  └──────────────┬──────────────┘  │
 │              │                            │                               │                 │
 │              ▼                            ▼                               ▼                 │
 │  ┌───────────────────────────────────────────────────────────────────────────────────────┐  │
 │  │                       ReviewGatingInterceptor (CourseDetail & Player)                  │  │
 │  │  - 100% Completion Interception  - Mandatory 1-5★ Selector  - Server-Verified Certs   │  │
 │  └────────────────────────────────────────┬──────────────────────────────────────────────┘  │
 └───────────────────────────────────────────┼─────────────────────────────────────────────────┘
                                             │ HTTPS REST Calls
                                             ▼
 ┌─────────────────────────────────────────────────────────────────────────────────────────────┐
 │                     WORDPRESS BACKEND ("ts-mobile-bridge" COMPANION PLUGIN)                 │
 │                                                                                             │
 │  ┌───────────────────────────────────┐             ┌─────────────────────────────────────┐  │
 │  │  LearnPress Core & REST APIs      │             │  Companion Bridge Endpoints         │  │
 │  │  - /learnpress/v1/token           │             │  - POST /thrivingskill/v1/register  │  │
 │  │  - /learnpress/v1/courses         │             │  - POST /thrivingskill/v1/verify-*  │  │
 │  │  - /learnpress/v1/lessons/finish  │             │  - GET  /thrivingskill/v1/enroll*   │  │
 │  └───────────────────────────────────┘             └─────────────────────────────────────┘  │
 └─────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Detailed Technical Stack Breakdown by Requirement

### Requirement 1: User Behavior-Based Course Recommendation Engine (`CR-01`)

#### A. Architecture Approach: On-Device Edge Recommendation vs. Server-Side ML
| Evaluation Metric | On-Device Scoring (Recommended) | Server-Side ML Engine |
| :--- | :--- | :--- |
| **Response Latency** | **0 ms (Instant offline/online cache)** | 350–700 ms API network roundtrip |
| **WordPress Server Load** | **Zero additional CPU/DB queries** | High database query load per home screen load |
| **User Privacy** | Local interaction history stays on device | Interaction logs must be stored in database |
| **Implementation Complexity** | Low–Medium (React Context + AsyncStorage) | High (Python/FastAPI or heavy SQL analytics) |

#### B. Frontend Stack & Libraries
- **State Management**: `UserBehaviorContext.tsx` integrated with `LearningContext.tsx`.
- **Local Persistence**: `@react-native-async-storage/async-storage` for storing interaction event logs:
  ```typescript
  interface UserBehaviorProfile {
    categoryAffinities: Record<string, number>; // e.g. { 'AI & Technology': 14, 'Leadership': 8 }
    searchKeywords: string[];                   // e.g. ['excel', 'python', 'supply chain']
    enrolledCategories: string[];
    viewedCourseIds: string[];
    completedSkillLevels: ('Beginner' | 'Intermediate' | 'Advanced')[];
    lastUpdated: number;
  }
  ```
- **Scoring Algorithm**:
  $$\text{Relevance}(C) = w_1 \cdot \text{CategoryOverlap} + w_2 \cdot \text{SearchKeywordMatch} + w_3 \cdot \text{DifficultyFit} + w_4 \cdot \text{CourseRating} - w_5 \cdot \text{IsEnrolled}$$
- **UI Components**:
  - Horizontal recommendation shelf on [`HomeScreen.tsx`](./src/screens/HomeScreen.tsx) with personalized badge: *"Because you are studying Artificial Intelligence"*.

---

### Requirement 2: Mandatory Course Review (1–5 Stars + Text Feedback) before Certificate Unlock (`CR-02`)

#### A. Flow Interception Architecture
1. **Completion Trigger**: When all modules reach 100% in `LessonPlayerScreen.tsx` or `QuizPlayerModal.tsx`.
2. **Gating State Machine**:
   - State `UNREVIEWED`: Certificate button displays 🔒 *"Review Course to Unlock Certificate"*.
   - State `REVIEW_MODAL_OPEN`: Non-dismissible overlay with 1–5 star rating and mandatory multi-line feedback.
   - State `REVIEWED_UNLOCKED`: Verified certificate is generated and previewed via `CertificateModal.tsx`.

#### B. Frontend Stack
- **Component**: `MandatoryReviewModal.tsx` embedded in `CourseDetailScreen.tsx` and `LessonPlayerScreen.tsx`.
- **Form Controls**:
  - Interactive star rating component (5 scalable `Ionicons` star icons with haptic feedback).
  - Multi-line `TextInput` with character counter (minimum 15 characters required).
  - Validation: Submit button remains disabled until both a star rating ($\ge 1$) and feedback text are entered.
- **Local Persistence**: `AsyncStorage` key `@tsl_course_reviews_{courseId}` storing review state for instant offline recognition.

#### C. Backend Stack & Endpoints
- **WordPress Table**: `wp_comments` and `wp_commentmeta`.
- **API Endpoint**: `POST /wp-json/thrivingskill/v1/courses/{id}/review`
  - Headers: `Authorization: Bearer <JWT_TOKEN>`
  - Request Body:
    ```json
    {
      "rating": 5,
      "review_title": "Outstanding Executive Masterclass",
      "review_content": "The case studies on hybrid leadership transformed our department workflow."
    }
    ```
  - Backend Action: Inserts record into `wp_comments` (`comment_type = 'review'`) and updates average rating in course metadata (`_lp_course_rating`).

---

### Requirement 3: Continuous Video Auto-Play Engine (`CR-03`)

#### A. Playback Monitor & Transition State Machine
- **Event Listener**:
  - `status.positionMillis` and `status.durationMillis` checked via playback status callback.
  - Trigger threshold: `positionMillis >= durationMillis - 1200` (within 1.2s of video finish) OR native `onEnd` event.
- **Countdown Overlay Component**:
  - Displays a glassmorphism floating overlay:
    - Text: *"Next Lecture Starting in **5** seconds..."*
    - Visual circular timer progress indicator.
    - **"Play Now"** button (bypasses timer immediately).
    - **"Cancel Auto-Play"** button (dismisses timer and pauses player).

#### B. Frontend Stack
- **Video Engine**: `expo-video` (`NativeMedia3Player`) and hardened WebView embeds (`LessonVideoContainer.tsx`) with `useRef` playback timers.
- **Timer Hook**: `useAutoPlayTimer(onTrigger: () => void, durationSeconds = 5)`.
- **Navigation Action**: Calls `onSelectLesson(courseId, nextLesson.id)` and auto-triggers `setIsPlaying(true)` on mount.

---

### Requirement 4: Native WordPress / LearnPress JWT Authentication (`CR-04`)

> **Superseded Notice:** An earlier draft considered phone-only SMS verification. Production and staging strictly follow `https://thrivingskill.com` as the single source of truth: native WordPress username/email + password login, email-verified registration, and standard email password reset (zero SMS gateway dependency and zero demo bypass codes).

#### A. Production Authentication Stack
```
┌──────────────────────────────────────────────────────────────────────────────────┐
│                     NATIVE WORDPRESS / LEARNPRESS JWT STACK                      │
├───────────────────┬──────────────────────────────────────────────────────────────┤
│ Layer             │ Technologies & Standards                                     │
├───────────────────┼──────────────────────────────────────────────────────────────┤
│ Client Input      │ AuthModal.tsx (Username/Email + Password, Email Verification)│
│ Token Storage     │ expo-secure-store (Encrypted Keychain / Keystore)            │
│ State Management  │ AuthContext.tsx, LanguageContext.tsx (Bilingual EN/BN)       │
│ Backend API       │ LearnPress JWT (/learnpress/v1/token) + ts-mobile-bridge     │
│ Session Security  │ Token revocation (/revoke-token), password-change invalidation│
└───────────────────┴──────────────────────────────────────────────────────────────┘
```

#### B. Active Endpoints (`ts-mobile-bridge` + LearnPress)
- `POST /wp-json/learnpress/v1/token` — Authenticates username/email + password and issues a JWT Bearer token.
- `POST /wp-json/thrivingskill/v1/register` — Registers a new learner with username, email, and password (dispatches email verification).
- `POST /wp-json/thrivingskill/v1/verify-registration` & `POST /wp-json/thrivingskill/v1/resend-registration` — Completes email verification with server-side rate limiting.
- `POST /wp-json/thrivingskill/v1/auth/reset-password/confirm` — Confirms email password resets and invalidates prior mobile tokens.
- `POST /wp-json/thrivingskill/v1/revoke-token` — Revokes the current or all device tokens on logout.

---

## 3. Security & Anti-Abuse Architecture

1. **Rate Limiting & Fail-Closed Proxy Trust**:
   - All auth, registration, and verification routes enforce IP + account rate limits in `TSMB_Security::consume_rate_limit()`.
   - Proxy IP headers (`CF-Connecting-IP` / `X-Real-IP`) are ignored unless `tsmb_trust_proxy_headers` is enabled **and** `REMOTE_ADDR` matches an explicitly configured `tsmb_trusted_proxy_ips` entry (fail-closed).
2. **Checkout Handoff & Cookie Isolation**:
   - Single-use WebView checkout handoff tokens (`/auth/webview-handoff`) are blocked for privileged accounts (`manage_options` / `edit_users`), restricted strictly to `/checkout`, `/cart`, and `/my-account`, and opened in an ephemeral `incognito` WebView (`sharedCookiesEnabled={false}`).
3. **Token Lifecycle**:
   - Tokens are stored in `expo-secure-store` (never plain AsyncStorage) and revoked on logout or password change.

---

## 4. Implementation Effort & Timeline

| Component | Frontend Effort (React Native) | Backend Effort (WordPress Plugin) | Third-Party Dependencies |
| :--- | :--- | :--- | :--- |
| **CR-01: Behavioral Recommendations** | 6–8 Hours | 0 Hours (On-Device Engine) | None |
| **CR-02: Mandatory Review Gating** | 4–6 Hours | 2 Hours (Review Hook) | None |
| **CR-03: Continuous Video Auto-Play** | 3–4 Hours | 0 Hours | None |
| **CR-04: Native LearnPress JWT Auth** | 6–8 Hours | 4–6 Hours (`ts-mobile-bridge`) | None (WordPress Native) |
| **Total Engineering Time** | **19–26 Hours** | **6–8 Hours** | **None** |

---

*Authored for Thriving Skills Limited technical evaluation.*

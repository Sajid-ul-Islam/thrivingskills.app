# Navigation & Modals Codemap

## Stack & Tab Hierarchy (`src/navigation/AppNavigator.tsx`)

- **Native Stack (`Stack.Navigator`, `freezeOnBlur: true`)**
  - `MainTabs` (`Tab.Navigator`, `lazy: true`, `freezeOnBlur: true`)
    - `Home` → `HomeScreen`
    - `Courses` → `CoursesScreen`
    - `MyLearning` → `MyLearningScreen` (4 focused tabs: `In Progress`, `Completed`, `Saved`, `Certificates`)
    - `Workshops` → `WorkshopsScreen`
    - `Profile` → `ProfileScreen`
  - `CourseDetail` → `CourseDetailScreen` (`courseId`)
  - `LessonPlayer` → `LessonPlayerScreen` (`courseId`, `lessonId`)
  - `YouTubeVideos` → `YouTubeVideosScreen`

- **Navigation Safety Rules:**
  - `enableFreeze(true)` (`react-native-screens`) freezes off-screen tabs/routes to stop background re-renders.
  - `goBackNavigation()` falls back to `MainTabs → Home` if `canGoBack()` is `false` (prevents back-button traps on deep-linked cold starts).
  - Deep links & push notification payloads are parsed via `src/navigation/deepLinking.ts` and queued if `navigationRef` is not yet ready (`flushPendingNavigation()`).

## Centralized Modal Host (`src/components/common/AppModalHost.tsx`)

All app-wide modals are controlled via `ModalContext` (`activeModal`):
- `drawer` → `BrandDrawer`
- `support` → `SupportContactModal`
- `update` → `AppUpdateModal`
- `subscription` → `SubscriptionModal`
- `notifications` → `NotificationModal`
- `assessment` → `SkillAssessmentModal`
- `corporate` → `CorporateInquiryModal`
- `search` → `UniversalSearchModal`
- Auth overlay → `AuthModal` (controlled by `AuthContext.isAuthModalVisible` + session state; guest cancel returns to browsing rather than splash screen)
- Splash overlay → `BrandSplashScreen`

**Transition Rules:**
- Switching from `BrandDrawer` to another modal or screen uses `deferAfterModalClose()` (`140–180ms`) so two native `<Modal>`s never race on the same frame.
- Navigating from a modal (`UniversalSearchModal`, `NotificationModal`, `SkillAssessmentModal`) to a stack screen calls `closeModal()` and defers navigation by one `requestAnimationFrame`.

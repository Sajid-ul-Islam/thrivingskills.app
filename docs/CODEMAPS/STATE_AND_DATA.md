# State, Data Fetching & AI Codemap

## Context Providers (`App.tsx`)

Outer-to-inner composition order:
1. `ThemeProvider` (`src/context/ThemeContext.tsx`) — light/dark mode & brand color tokens.
2. `LanguageProvider` (`src/context/LanguageContext.tsx`) — English / Bangla (`en` / `bn`) dictionary.
3. `NetworkProvider` (`src/context/NetworkContext.tsx`) — live reachability probes & `isOffline` flag.
4. `FeedbackProvider` (`src/context/FeedbackContext.tsx`) — split into `FeedbackActionsContext` + `FeedbackContext` to prevent toast-triggered re-renders on cards.
5. `AuthProvider` (`src/context/AuthContext.tsx`) — JWT Bearer session (`expo-secure-store`), guest mode, sign-in/out, session-expiry notices.
6. `GamificationProvider` (`src/context/GamificationContext.tsx`) — streaks, daily study minutes, XP & badges.
7. `SaaSProvider` (`src/context/SaaSContext.tsx`) — subscription tier & offline sync queue polling.
8. `LearningProvider` (`src/context/LearningContext.tsx`) — split into `LearningActionsContext` + `LearningContext`; catalog sync (`useCatalogAndBrandingSync.ts`, 5-min active heartbeat, 250ms deferred branding sync), enrollments, progress, bookmarks, notes, watch positions.
9. `YouTubeProvider` (`src/context/YouTubeContext.tsx`) — mini-player & modal YouTube playback state.
10. `ModalProvider` (`src/context/ModalContext.tsx`) — split into `ModalActionsContext` + `ModalContext`.

## Networking & Offline Layer
- **`src/services/api/httpClient.ts`**: Unified `AbortController` timeouts, in-flight GET request deduplication, retry backoff, and JWT Authorization header injection.
- **`src/services/api/coursesService.ts`**: Hydrates cached catalog synchronously on boot, fetches `/wp-json/thrivingskill/v1/feed` (`medium_large` thumbnails) with LearnPress fallback.
- **`src/services/offline/syncQueue.ts`**: Persists offline progress/engagement mutations and replays allowlisted endpoints once connectivity recovers.
- **`src/services/api/userService.ts`**: Profile edits and multipart avatar/cover uploads (`POST` / `DELETE /wp-json/thrivingskill/v1/profile/media`).

## AI Stack
- **BYOK Multi-Provider (`src/services/ai/byokAiService.ts` + `aiTutorService.ts`)**: Supports 13 providers (Google Gemini, Groq, OpenAI, Anthropic, DeepSeek, Mistral, OpenRouter, xAI Grok, Qwen, Zhipu GLM, Meta Llama, Together, Perplexity) with multiple saved keys in `expo-secure-store` and automatic silent fallback on quota/HTTP errors.
- **On-Device AI (`modules/on-device-ai/`)**: Autolinked Expo Module exposing `LiteRtModule` and `GeminiNanoModule` on Android (API 31+ for AICore) with graceful fallback.

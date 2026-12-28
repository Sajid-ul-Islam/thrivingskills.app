# Video Player Improvements — TODO List

This tracks the remaining video-rendering improvements that require **backend/hosting changes** or a **new native binary build** (not OTA-safe).

## Completed (OTA-safe)
- [x] Hide Vimeo's unsupported in-iframe PiP button (`pip: '0'`) and remove `picture-in-picture` from WebView iframe `allow` attributes (`be1c790`).
- [x] Extract `buildLessonVideoHtml` and `WebViewPlayerController` into `src/components/player/videoEmbedHtml.ts` (re-exported from `LessonVideoContainer.tsx`).
- [x] Fix WebView loading timeout: track real player readiness (`hasPlayerReadyRef`), remove `videoHtml` from timeout effect deps, restart timeout on `webViewReloadKey` retry, and show an honest retry/open-browser error after 12s if the iframe player never initializes.
- [x] Clarify `PiPFloatingPlayer.tsx` as a bilingual **Mini Controller** rather than a simulated live video PiP preview.

- [x] Unify `YouTubePlayerModal.tsx` with `videoEmbedHtml.ts` (shared hardened `WebView` embed, `allowsFullscreenVideo={false}`, `fs: '0'`, and honest 12s ready timeout).

## Backend / Hosting Upgrades (Highest Impact)
- [ ] **Serve direct HLS (`.m3u8`) or MP4 stream URLs** instead of Vimeo/YouTube `<iframe>` embeds (e.g., Vimeo Standard/Pro+ video file links, Bunny Stream, or Cloudflare Stream).
  - Unlocks native OS Picture-in-Picture, reliable background audio in Commute Mode, real offline downloads, hardware buffering, and `VideoPlayerGestureOverlay` controls through the existing `NativeMedia3Player.tsx` (`expo-video`) without a UI rewrite.
- [ ] **Populate `_tsmb_transcript` post meta** on WordPress lessons so Skill Assistant and the Transcript tab receive real course audio/video transcripts.

## Installed & Wired (Next Native Build Required)
- [x] **Installed `expo-screen-orientation`** and wired OS landscape lock/unlock in `LessonVideoContainer.tsx` (plugin registered in `app.json`).
- [x] **Installed `expo-keep-awake`** and wired wake-lock during active non-commute video playback in `LessonVideoContainer.tsx`.

## Future Native Binary Build
- [ ] **Adaptive quality selection & caching** inside `NativeMedia3Player.tsx`: wire `streamQuality` to real HLS bitrate/track selection in `expo-video`.

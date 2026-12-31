# Thriving Skills (`thrivingskill.com`)

[![React Native](https://img.shields.io/badge/React_Native-Expo_SDK_58-20232A?style=flat-square&logo=react)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Bilingual](https://img.shields.io/badge/Language-English_%7C_বাংলা-10B981?style=flat-square)](https://thrivingskill.com)
[![Release](https://img.shields.io/badge/Release-v1.4.3-blue?style=flat-square)](./docs/CHANGELOG.md)

Official bilingual (English & বাংলা) mobile learning app for [Thriving Skills Limited](https://thrivingskill.com), built with Expo / React Native and powered by WordPress + LearnPress REST APIs.

---

## Quick Start

```bash
npm install
cp .env.example .env
npx expo start
```

### Verification

```bash
npm run typecheck
npm run lint
node scripts/audit_app.js
node scripts/run_all_tests.js
npm test
```

### Developer & AI Agent Codemaps

Start here to understand the repository quickly without reading every file:
- [Architecture Codemap](./docs/CODEMAPS/ARCHITECTURE.md) — folder map, design tokens, Expo modules, and standards
- [Navigation & Modals](./docs/CODEMAPS/NAVIGATION_AND_MODALS.md) — React Navigation v7 stack/tabs, `AppModalHost`, deep links
- [State, Data & AI](./docs/CODEMAPS/STATE_AND_DATA.md) — Context providers, offline sync queue, BYOK & on-device AI
- [Backend WordPress Plugin](./docs/CODEMAPS/BACKEND_PLUGIN.md) — `ts-mobile-bridge` REST API, security model, and PHP tests

---

## Core Features

- **Course Catalog & Live Workshops:** Real-time LearnPress courses, search, filtering, and live workshop streams.
- **Video & Audio Learning:** Embedded/direct video playback, PiP, Audio Focus Mode, continuous auto-play, and study notes.
- **Skill Assistant (AI Tutor):** On-device / BYOK AI tutor grounded in course, lesson, transcript, and student note context, plus Practice Coach.
- **Auth & Profile Sync:** LearnPress JWT login, registration, password reset, and two-way profile/progress sync.
- **Certificates & Gamification:** Course completion tracking, mandatory review gate, verifiable certificates, and streaks.

---

## Project Structure

### Application & Backend
- `src/` — Screens, components, navigation, contexts, services, and theme (`#102F53` Navy, `#E34234` Crimson, `#FFFFFF` White).
- `backend-plugin/ts-mobile-bridge/` — WordPress companion plugin (`/wp-json/thrivingskill/v1/*`).
- `scripts/` — Audit, UI/UX, WCAG contrast, and version verification scripts.

### Documentation (`.md` Files)
All project specifications, architecture notes, and release documentation are consolidated in `docs/`:
- [docs/README.md](./docs/README.md) — Central documentation index.
- [docs/PRD.md](./docs/PRD.md) & [docs/TRD.md](./docs/TRD.md) — Product and technical requirements.
- [docs/IMPLEMENTATION_STATUS.md](./docs/IMPLEMENTATION_STATUS.md) & [docs/TODO.md](./docs/TODO.md) — Feature status and backlog.
- [docs/CHANGELOG.md](./docs/CHANGELOG.md) — Release history.

### Agent Skills (`.agents/skills/`)
All AI agent skills and lockfile metadata are organized in `.agents/skills/` (tracked via `skills-lock.json`):
- **Expo & EAS**: `expo-overview`, `expo-native-ui`, `expo-router`, `expo-animation`, `expo-data-fetching`, `expo-design-system`, `expo-dev-client`, `expo-module`, `expo-upgrade`, `eas-app-stores`, `eas-update`, `eas-update-insights`, `eas-workflows`, `eas-observe`, `eas-simulator`, `eas-hosting`.
- **UI/UX & Workspace**: `ui-ux-design-laws`, `ux-audit`, `atlas`, `atlas-self-configure`, `remember`.

## Verification & Release

```powershell
# Run full static verification
npm run version:check; if ($LASTEXITCODE -eq 0) { npm run typecheck }; if ($LASTEXITCODE -eq 0) { npm run lint }; if ($LASTEXITCODE -eq 0) { node scripts/audit_app.js }

# Publish production OTA update
npx eas update --channel production --environment production --message "<summary>"

# Build & submit to Google Play Store
npx --yes eas-cli@latest build -p android --profile production
npx --yes eas-cli@latest submit -p android --profile production --id <BUILD_ID>
```

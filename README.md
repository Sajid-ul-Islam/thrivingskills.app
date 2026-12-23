# Thriving Skills (`thrivingskill.com`)

[![React Native](https://img.shields.io/badge/React_Native-Expo_SDK_58-20232A?style=flat-square&logo=react)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Bilingual](https://img.shields.io/badge/Language-English_%7C_বাংলা-10B981?style=flat-square)](https://thrivingskill.com)
[![Release](https://img.shields.io/badge/Release-v1.4.0-blue?style=flat-square)](./docs/CHANGELOG.md)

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
node scripts/audit_app.js
```

---

## Core Features

- **Course Catalog & Live Workshops:** Real-time LearnPress courses, search, filtering, and live workshop streams.
- **Video & Audio Learning:** Embedded/direct video playback, PiP, Audio Focus Mode, continuous auto-play, and study notes.
- **Skill Assistant (AI Tutor):** On-device / BYOK AI tutor grounded in course, lesson, transcript, and student note context, plus Practice Coach.
- **Auth & Profile Sync:** LearnPress JWT login, registration, password reset, and two-way profile/progress sync.
- **Certificates & Gamification:** Course completion tracking, mandatory review gate, verifiable certificates, and streaks.

---

## Project Structure

- `src/` — Screens, components, navigation, contexts, services, and theme (`#102F53` Navy, `#E34234` Crimson, `#FFFFFF` White).
- `backend-plugin/ts-mobile-bridge/` — WordPress companion plugin (`/wp-json/thrivingskill/v1/*`).
- `scripts/` — Audit, UI/UX, WCAG contrast, and version verification scripts.
- `docs/` — Full specifications, architecture, and changelogs ([docs/README.md](./docs/README.md)).

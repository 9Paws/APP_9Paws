# AGENTS.md — 9Paws Project

> Universal agent rules for **Antigravity**, **Claude Code**, **Codex**, **Cursor**, and all other AI coding agents.
> Read this file fully at the start of every session. Never skip sections.

---

## 1. Project Identity

**9Paws** — Expo / React Native mobile app: personal expense tracking + smart group bill splitting.

| Layer | Technology |
|---|---|
| Runtime | Expo SDK 58 (CNG), React Native 0.88.1, React 19 |
| Styling | NativeWind v4 (Tailwind CSS) — `tailwind.config.ts` |
| State | Zustand v5 (atomic selectors, no selector re-renders) |
| Data fetching | TanStack Query v5, Axios (custom 401-refresh queue client) |
| Navigation | Expo Router v4 — routes live in `src/app/` |
| Auth | JWT + `expo-secure-store` + biometric (`expo-local-authentication`) |
| i18n | i18next + react-i18next — `src/i18n/index.ts` |
| Validation | Zod (all API request & response payloads) |
| Animations | Reanimated 4 + Gesture Handler 3 (UI-thread worklets, 120fps) |
| Build/Deploy | EAS Build + EAS Update — CNG mode, no `ios/` or `android/` folders |

---

## 2. Installed Plugins & Skills (Active This Session)

> These are installed and enabled for all agents in this project.
> **Load and apply the relevant skill before writing any code for that domain.**

### Plugins (always-on for Claude Code)

| Plugin | Purpose |
|---|---|
| **Ponytail** | Laziest-senior-dev mode — YAGNI, 7-rung ladder, minimal code |
| **Superpowers** | Structured workflow: brainstorm → plan → TDD → implement → verify |
| **Graphify** | Codebase knowledge graph: symbol lookup, dependency tracing, impact analysis |

### Skills (`.agents/skills/` for Antigravity · `.claude/skills/` for Claude Code)

| Skill | Trigger |
|---|---|
| `ponytail` | Every coding task — anti-overengineering decision ladder |
| `ponytail-review` | Before any commit or PR; use `/ponytail-review` |
| `ponytail-audit` | Full repo quality check; use `/ponytail-audit` |
| `ponytail-debt` | Harvest deferred `shortcut:` comments; use `/ponytail-debt` |
| `ui-ux-pro-max` | Any screen, component, layout, or design system task |
| `vercel-react-native-skills` | RN components, lists, animations, Expo APIs, native modules |
| `vercel-composition-patterns` | Component API design, compound components, React 19 patterns |
| `bundle-optimizer` | APK/JS bundle size, tree-shaking, assets, Hermes |
| `senior-react-native-patterns` | Crash prevention, error boundaries, InteractionManager |
| `swmansion-reanimated` | Reanimated 4 worklets, Gesture Handler 3, 120fps animations |
| `performance-optimization` | FlatList virtualization, expo-image, atomic Zustand selectors |
| `resilient-api-query` | Axios 401 refresh queue, TanStack Query v5, Zod schema validation |

---

## 3. Vibe Coding Workflow (Mandatory — Do Not Skip)

Every task follows this sequence powered by **Superpowers** + **Ponytail**:

```
ORIENT      → Read AGENTS.md + touch all files you will modify first
BRAINSTORM  → Consider 3+ approaches; eliminate the complex ones
PLAN        → Write a short bullet plan; agree on scope before touching code
IMPLEMENT   → Write the minimum working solution (Ponytail 7-rung check)
UI/UX       → Apply ui-ux-pro-max for any visual or layout work
VERIFY      → npm run lint → npx tsc --noEmit → fix all errors (zero tolerance)
COMMIT      → Atomic semantic commit immediately after each unit of work
REFLECT     → Note shortcuts with prefix `shortcut:` for Ponytail Debt ledger
```

### Ponytail 7-Rung Check (before writing any new code)

1. Does this requirement actually need to exist? (YAGNI)
2. Is it already in `src/components/ui/`, `src/lib/`, `src/hooks/`?
3. Does the JS/TS standard library handle it?
4. Does an installed Expo module handle it? (`expo-clipboard`, `expo-secure-store`, etc.)
5. Does an already-installed dependency handle it? (`zustand`, `zod`, `axios`, `i18next`, `lucide-react-native`)
6. Can it be expressed cleanly in 1–5 lines?
7. Only then: write the minimal working code.

---

## 4. Expo-Specific Guards (Never Trust Training Data)

Expo ships **breaking changes every SDK release**. APIs you remember are likely renamed, moved, or removed.

**Before writing any Expo/EAS/React Native code:**
1. Read `package.json` → find the `expo` major version (currently **58**).
2. Fetch the versioned docs: `https://docs.expo.dev/versions/v58.0.0/`
3. For anything unclear: `https://docs.expo.dev/llms.txt` — corrections to common LLM misconceptions.

**CNG rules (Continuous Native Generation):**
- `ios/` and `android/` folders do **NOT** exist and must **never** be created by hand.
- All native configuration goes in `app.json` + config plugins.
- After adding any library with native code → rebuild: `eas build --profile development`.

**Navigation:**
- All routes use **Expo Router v4** — files in `src/app/` are screens; `_layout.tsx` files define navigators.
- Import `Link`, `router`, `useLocalSearchParams` from `expo-router`.
- Docs: `https://docs.expo.dev/router/introduction.md`

**Dependencies:**
- Always `npx expo install <package>` — never `npm add` / `yarn add` / `pnpm add` directly.
- Run `npx expo install --fix` after any version conflict.

---

## 5. Essential Commands

```bash
# Dev server
npm start -c                        # Clean cache dev server (press 'a' → Android)
npx expo start --android            # Android emulator directly
npx expo start --ios                # iOS simulator directly

# Code quality — ALWAYS run both before declaring any task done
npm run lint                        # ESLint (zero warnings policy)
npx tsc --noEmit                    # TypeScript strict check (zero errors policy)

# Diagnostics
npx expo-doctor                     # Dependency & config health

# Dependencies
npx expo install <package>          # Always use this — SDK-compatible versions
npx expo install --fix              # Resolve version conflicts

# Build & Deploy
npx eas-cli build --profile preview     # Internal test APK
npx eas-cli build --profile production  # Production APK
npx eas-cli update --branch staging     # OTA update (EAS Update)
```

---

## 6. Architecture & Key Files

```
src/
├── app/                     # Expo Router screens
│   ├── _layout.tsx          # Root: auth guard, biometric, font loading
│   ├── (auth)/              # Login, register, forgot-password
│   └── (tabs)/              # Tab navigator + tab screens
├── components/
│   └── ui/                  # Atomic shared components: Button, Input, Card…
├── hooks/                   # Custom React hooks
├── lib/
│   └── api.ts               # Axios: Bearer token + 401 refresh queue
├── stores/
│   └── auth.store.ts        # Zustand: JWT tokens, session, biometric state
├── i18n/
│   └── index.ts             # i18next: language detection, namespace loading
└── types/                   # TypeScript interfaces & Zod schemas
```

**Always read these files before modifying their domain:**

| File | Domain |
|---|---|
| `app.json` | Expo config, CNG plugins, app scheme, permissions |
| `tailwind.config.ts` | Design tokens: colors, fonts, spacing |
| `src/app/_layout.tsx` | Auth guard, biometric, font loading |
| `src/lib/api.ts` | Axios client + 401 auto-refresh queue |
| `src/stores/auth.store.ts` | Auth session, JWT, biometric state |
| `src/i18n/index.ts` | i18n setup and language detection |

---

## 7. Code Quality Rules (Non-Negotiable)

### Commits
- Commit immediately after each completed unit of work. Never batch unrelated changes.
- Conventional Commits: `feat`, `fix`, `chore`, `refactor`, `perf`, `docs`, `test`.
- Message = domain intent ("add expense split screen"), never mechanical ("add file", "fix whitespace").
- Never use `git add .` — stage only the files relevant to the commit.

### Versioning
- `feat` → bump MINOR; `fix` → bump PATCH; breaking → bump MAJOR.
- Always sync `package.json` `version` ↔ `app.json` `version` + `versionCode` + `buildNumber`.

### Code hygiene
- **Banned:** `any`, magic numbers, commented-out dead code, stray `console.log`.
- **Required:** early returns / guard clauses over nested `if/else`.
- **Files:** no trailing empty lines at end of file.

### Bundle & assets
- Named icon imports only — never `import * as Icons`.
- No `moment`, `lodash`, or other heavy polyfill libraries.
- All bitmaps: WebP or SVG, compressed under 150 KB.

### UI/UX (all visual work)
- Minimum touch targets: 44×44pt (iOS) / 48×48dp (Android). Use `hitSlop` for small icons.
- Always wrap form screens in `KeyboardAvoidingView`.
- Safe area insets via `useSafeAreaInsets()` — never hardcode heights.
- WCAG AA contrast (4.5:1 body, 3:1 large headers).
- Never leave blank screens — always show meaningful empty/error states with a CTA.

---

## 8. Security & Compliance (Non-Negotiable)

- Never bypass authentication checks, token refresh logic, or `expo-secure-store` reads.
- Always validate external API payloads with Zod schemas before use.
- Always handle network errors, 401 states, and device permission denials gracefully.
- Vietnamese legal compliance required: PDPD Decree 13/2023, Decree 52/2024, Cybersecurity Law.
  - See `.claude/rules/compliance.md` for full details.
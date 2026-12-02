# CLAUDE.md

> Guidance for **Claude Code** (claude.ai/code) when working in the **9Paws** repository.
> Read this file in full at the start of every session. Never skip sections.

---

## 1. Project Identity

**9Paws** — Expo / React Native mobile app: personal expense tracking + smart group bill splitting.

| Layer | Technology |
|---|---|
| Runtime | Expo SDK 58 (CNG), React Native 0.88.1, React 19 |
| Styling | NativeWind v4 (Tailwind CSS) |
| State | Zustand v5 (atomic selectors) |
| Data fetching | TanStack Query v5, Axios (custom 401-refresh client) |
| Navigation | Expo Router v4 (`src/app/`) |
| Auth | JWT + SecureStore + biometric (expo-local-authentication) |
| i18n | i18next + react-i18next |
| Validation | Zod (all API payloads) |
| Animations | Reanimated 4 + Gesture Handler 3 (120fps worklets) |
| Build/Deploy | EAS Build + EAS Update (CNG — no `ios/` / `android/` folders) |

---

## 2. Installed Plugins & Skills (Active This Session)

> These plugins are enabled in `.claude/settings.json` and auto-loaded by Claude Code.
> **Read and apply them before writing any code.**

### Plugins (always-on)

| Plugin | Purpose | Trigger |
|---|---|---|
| **Ponytail** (`ponytail@ponytail`) | Laziest-senior-dev mode: YAGNI, minimal code, 7-rung decision ladder | Every coding task |
| **Superpowers** (`superpowers@superpowers-marketplace`) | Structured engineering workflow: brainstorm → plan → TDD → execute → verify | Every feature/bugfix |
| **Graphify** (`graphify@graphify`) | Codebase knowledge graph: symbol lookup, dependency tracing, impact analysis | Architecture questions, refactoring |

### Skills (`.claude/skills/` — load on demand)

| Skill | File | When to load |
|---|---|---|
| **Ponytail** (core) | `ponytail/` | Always — anti-overengineering |
| **Ponytail Review** | `ponytail-review/` | Before any PR / `/review` command |
| **Ponytail Audit** | `ponytail-audit/` | Full repo quality check |
| **Ponytail Debt** | `ponytail-debt/` | Harvesting shortcut comments |
| **UI/UX Pro Max** | `ui-ux-pro-max/` | Any screen, component, or design task |
| **Vercel React Native Skills** | `vercel-react-native-skills/` | RN components, lists, animations, native APIs |
| **Vercel Composition Patterns** | `vercel-composition-patterns/` | Component API design, compound components, React 19 |
| Bundle Optimizer | `bundle-optimizer.md` | APK size, tree-shaking, assets |
| Senior RN Patterns | `senior-react-native-patterns.md` | Crash prevention, error boundaries |
| SW Mansion Reanimated | `swmansion-reanimated.md` | Animations, gestures, worklets |
| Performance Optimization | `performance-optimization.md` | FlatList, image caching, selectors |
| Resilient API Query | `resilient-api-query.md` | Axios client, TanStack Query, Zod |

---

## 3. Vibe Coding Workflow (Follow This Every Task)

This project uses **Superpowers** workflow. Never skip steps.

```
Step 1 — ORIENT      Read CLAUDE.md + relevant rules + touch any files you'll edit
Step 2 — BRAINSTORM  Think through 3+ approaches; pick the simplest one (Ponytail)
Step 3 — PLAN        Write a short bullet plan before coding; confirm scope
Step 4 — IMPLEMENT   Code the minimal solution; apply UI/UX Pro Max for any UI work
Step 5 — VERIFY      npm run lint → npx tsc --noEmit → fix all errors
Step 6 — COMMIT      Atomic, semantic commit immediately after each unit of work
Step 7 — REFLECT     Note any shortcuts taken (prefix: `shortcut:`) for Ponytail Debt
```

> **Ponytail check before writing any new code:**
> 1. Does this need to exist? (YAGNI)
> 2. Is it already in `src/components/ui/`, `src/lib/`, `src/hooks/`?
> 3. Does JS/TS stdlib do it? Does Expo module do it? Does an installed dep do it?
> 4. Can it be done in 1–5 lines?
> 5. Only then: write the minimum working code.

---

## 4. Essential Commands

```bash
# Development
npm start -c                        # Dev server with clean cache (press 'a' → Android)
npx expo start --android            # Android emulator directly
npx expo start --ios                # iOS simulator directly

# Code Quality (run BOTH before declaring done — zero error policy)
npm run lint                        # ESLint
npx tsc --noEmit                    # TypeScript typecheck

# Diagnostics
npx expo-doctor                     # Dependency & config health check

# Dependencies — ALWAYS use expo install, never npm/yarn/pnpm add directly
npx expo install <package>          # SDK-compatible version resolution
npx expo install --fix              # Fix incompatible packages

# Build
npx eas-cli build --profile preview     # Internal test APK
npx eas-cli build --profile production  # Production APK
npx eas-cli update --branch staging     # OTA update
```

---

## 5. Custom Slash Commands (`.claude/commands/`)

| Command | What it does |
|---|---|
| `/check` | `npx expo-doctor` → `npm run lint` → `npx tsc --noEmit` in sequence |
| `/review` | Pre-commit security, type-safety, and Conventional Commit audit |
| `/bump-version` | Bump + sync version across `package.json` and `app.json` |
| `/size-audit` | Audit imports, asset weights, and bundle bloat |
| `/ponytail-review` | Critical diff review by laziest-senior-dev persona |
| `/ponytail-audit` | Full repo quality and bloat audit |
| `/ponytail-debt` | List all `shortcut:` deferred items |

---

## 6. Core Operational Rules

### 6.1 Commits
- Commit immediately after each unit of work. Never batch unrelated changes.
- Never `git add .` — stage only relevant files.
- Use Conventional Commits: `feat`, `fix`, `chore`, `refactor`, `perf`, `docs`, `test`.
- Message describes domain intent, not mechanical action ("add expense split screen" not "add file").

### 6.2 Versioning
- `feat` → bump MINOR; `fix` → bump PATCH. Breaking change → bump MAJOR.
- Always sync `package.json` `version` ↔ `app.json` `version` + `versionCode` + `buildNumber`.
- Use `/bump-version` command to avoid manual errors.

### 6.3 Bundle & Assets
- No wildcard icon imports (`import * as Icons`). Named imports only.
- No `moment`, `lodash` or other weight-heavy polyfill libraries.
- All bitmaps: WebP or SVG, compressed under 150 KB.

### 6.4 Code Quality
- No `any`, no magic numbers, no commented-out code, no `console.log` left in.
- Early returns and guard clauses over nested `if/else`.
- No trailing empty lines at end of files.

### 6.5 Runtime Feedback Loop
After every edit: `npm run lint` → `npx tsc --noEmit` → fix all → then start dev server if needed.
Never declare done while there are lint or type errors.

---

## 7. Architecture & Key Files

```
src/
├── app/                  # Expo Router screens (_layout.tsx = navigator)
│   ├── _layout.tsx       # Root layout: auth guard, biometric prompt, font loading
│   ├── (auth)/           # Login, register, forgot-password screens
│   └── (tabs)/           # Main tab navigator and tab screens
├── components/
│   └── ui/               # Shared atomic components (Button, Input, Card…)
├── hooks/                # Custom React hooks
├── lib/
│   └── api.ts            # Axios instance: Bearer token + 401 refresh queue
├── stores/
│   └── auth.store.ts     # Zustand: JWT tokens, session, biometric state
├── i18n/
│   └── index.ts          # Language detection, namespace loading
└── types/                # Shared TypeScript interfaces and Zod schemas
```

**Always check these files before touching their domains:**

| File | Domain |
|---|---|
| `app.json` | Expo config, CNG plugins, app scheme, permissions |
| `tailwind.config.ts` | Design tokens: colors, font family, spacing |
| `src/app/_layout.tsx` | Auth guards, biometric, font loading |
| `src/lib/api.ts` | Axios client + 401 refresh queue |
| `src/stores/auth.store.ts` | Auth session, JWT, biometric state |
| `src/i18n/index.ts` | i18n setup and language detection |

---

## 8. Detailed Rules Reference (`.claude/rules/`)

| Rule file | Covers |
|---|---|
| `clean-code.md` | Naming, formatting, code smell elimination |
| `versioning.md` | SemVer, `versionCode`/`buildNumber` sync |
| `bundle-size-and-assets.md` | Bundle limits, Hermes, R8/ProGuard, assets |
| `verification-loop.md` | Lint → typecheck → runtime feedback loop |
| `git-workflow.md` | Atomic commits, Conventional Commits, 3-branch pipeline |
| `architecture.md` | Directory layout, auth flow, Axios, SecureStore, i18n |
| `build-and-env.md` | `.env` variables, EAS profiles |
| `compliance.md` | Vietnamese law: PDPD Decree 13/2023, Decree 52/2024 |

---

## 9. Expo-Specific Guards

- **Never trust training data for Expo APIs** — versions change every SDK release.
  - Always read: `https://docs.expo.dev/versions/v58.0.0/`
  - For unknowns: fetch `https://docs.expo.dev/llms.txt` first.
- **CNG project** — `ios/` and `android/` folders do NOT exist. Never create them.
  - All native config goes in `app.json` + config plugins.
- **After adding any native-code library** → rebuild with `eas build --profile development`.
- **Always `npx expo install`** — bare `npm install` skips SDK version compatibility checks.
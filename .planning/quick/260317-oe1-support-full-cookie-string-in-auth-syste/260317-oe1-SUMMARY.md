---
phase: quick
plan: oe1
subsystem: auth
tags: [auth, credentials, keyring, cli, cookie]
dependency_graph:
  requires: []
  provides: [cookie-credential-storage, loginWithCookie, whoami-auth-mode, logout-full-clear]
  affects: [src/auth/credential.ts, src/auth/session.ts, src/auth/login.ts, src/commands/auth.ts]
tech_stack:
  added: []
  patterns: [separate-keyring-account, tdd-red-green, mutual-exclusivity-validation]
key_files:
  created: []
  modified:
    - src/auth/credential.ts
    - src/auth/credential.test.ts
    - src/auth/session.ts
    - src/auth/session.test.ts
    - src/auth/login.ts
    - src/commands/auth.ts
    - src/commands/auth.test.ts
decisions:
  - "Full cookie string stored in separate keyring account ('meituan-cookie') to keep it independent of token account ('meituan-session')"
  - "buildSession uses null-coalescing: cookieOverride ?? `token=${token}` — clean fallback without extra conditionals"
  - "whoami authMode is 'cookie' when any cookie is stored, regardless of whether token also exists"
  - "logout clears both token and cookie so a single command achieves full credential reset"
  - "CLI uses formatError (not Commander .error()) for validation failures so error format is consistent with rest of CLI"
metrics:
  duration: 149s
  completed_date: "2026-03-17"
  tasks_completed: 2
  files_changed: 7
---

# Quick Task oe1: Support Full Cookie String in Auth System Summary

**One-liner:** Full cookie string auth added via separate keyring account with CLI --cookie option, mutual exclusivity enforcement, and authMode display in whoami.

## What Was Built

Added support for users who capture full browser cookie strings (containing token, userId, uuid, WEBDFPID, etc.) to supply them to the CLI. The single `token=xxx` cookie was insufficient for many Meituan H5 API endpoints; this change allows the richer credential to be stored and used transparently.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Add cookie credential storage and update session builder | d9c52bd | credential.ts, credential.test.ts, session.ts, session.test.ts |
| 2 | Add loginWithCookie, update whoami/logout, wire CLI --cookie | a087e6d | login.ts, auth.ts, auth.test.ts |

## Key Changes

**credential.ts** — Added `saveCookie`, `loadCookie`, `deleteCookie` using a separate keyring account `'meituan-cookie'` (vs existing `'meituan-session'` for token). Both accounts live under the same `'mt-cli'` service.

**session.ts** — `requireAuth()` now calls `loadCookie()` and passes the result to `buildSession(token, cookieOverride)`. `buildSession` uses `cookieOverride ?? \`token=${token}\`` so cookie takes precedence when available.

**login.ts** — Added `loginWithCookie(cookie)` storing via `saveCookie()`. `logout()` now calls both `deleteToken()` and `deleteCookie()`. `whoami()` return type extended with `authMode: 'token' | 'cookie'` and `cookiePreview`.

**auth.ts** — `login` subcommand changed from `.requiredOption('--token')` to two optional options `.option('--token')` and `.option('--cookie')`. Action handler validates mutual exclusivity (both provided = error) and at-least-one (neither provided = error).

## Test Coverage

- 9 new tests in credential.test.ts (5 cookie paths + 1 independence test + 4 existing)
- 4 new tests in session.test.ts (prefer cookie, fallback to token=xxx, throw when no token despite cookie)
- 6 new tests in auth.test.ts (--cookie login, --json, no-options error, mutual exclusivity, whoami authMode, logout clears cookie)
- All 146 tests pass (14 test files)

## Deviations from Plan

None - plan executed exactly as written.

## Self-Check

- [x] credential.ts exports saveCookie, loadCookie, deleteCookie
- [x] session.ts buildSession prefers full cookie string when available
- [x] login.ts exports loginWithToken, loginWithCookie, logout, whoami
- [x] auth.ts has --cookie option alongside --token
- [x] All 146 tests pass

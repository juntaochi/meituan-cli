---
phase: 02-restaurant-discovery
plan: "04"
subsystem: cli
tags: [commander, vitest, tdd, waimai, restaurant, search, compare]

requires:
  - phase: 02-restaurant-discovery
    provides: searchRestaurants and getRestaurantDetail service functions, getActiveAddress from address service
  - phase: 02-restaurant-discovery
    provides: buildWaimaiCommand skeleton with address subcommands

provides:
  - buildSearchCommand: keyword search with filter/sort/pagination/--all flags, active address guard
  - buildDetailCommand: restaurant key-value detail view
  - buildCompareCommand: side-by-side comparison of 2-5 restaurants via Promise.allSettled

affects: [03-cart-management, 04-order-placement]

tech-stack:
  added: []
  patterns:
    - "Commander extra-typings requires any-cast for addCommand when subcommand has typed args/opts"
    - "--all pagination stops on empty page (length===0), not on results < limit"
    - "Promise.allSettled for partial fault tolerance in multi-fetch commands"
    - "vi.clearAllMocks() in beforeEach required alongside vi.resetModules() to reset call counts"

key-files:
  created: []
  modified:
    - src/commands/waimai.ts
    - src/commands/waimai.test.ts

key-decisions:
  - "--all pagination uses empty-page stop condition (results.length===0) not less-than-limit, matching test expectations and plan's 'until empty result' wording"
  - "Commander Command<any,any,any> cast for buildSearchCommand/buildDetailCommand/buildCompareCommand return types to satisfy addCommand signature"
  - "vi.clearAllMocks() added to beforeEach in new describe block to isolate mock call counts across search/detail/compare tests"
  - "Promise.allSettled for compare: partial fetch failures show [not found: <id>] in table header, null in JSON output"

patterns-established:
  - "buildXxxCommand(): Command<any,any,any> pattern for subcommands with arguments"
  - "Active address guard at command layer before calling service"
  - "Side-by-side comparison table: metric name in first column, restaurant names as subsequent headers"

requirements-completed: [DISC-03, DISC-04, DISC-05, DISC-06]

duration: 8min
completed: 2026-03-17
---

# Phase 2 Plan 4: Waimai Search, Detail, and Compare Commands Summary

**CLI waimai group extended with search (keyword/filter/sort/--all pagination), detail (key-value view), and compare (Promise.allSettled side-by-side table) subcommands wired to restaurant service**

## Performance

- **Duration:** 8 min
- **Started:** 2026-03-16T22:22:59Z
- **Completed:** 2026-03-16T22:31:00Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- `mt waimai search <keyword>` renders Name/Rating/Delivery Fee/Min Order/ETA table, guards on active address, supports --sort/--min-rating/--max-delivery-fee/--page/--limit/--all flags
- `mt waimai detail <id>` renders key-value restaurant info, supports --json
- `mt waimai compare <ids...>` uses Promise.allSettled for 2-5 restaurants, shows side-by-side metrics table with [not found] for failed fetches
- Full project test suite green: 80 tests across 10 test files

## Task Commits

Each task was committed atomically:

1. **Task 1 RED: Search and detail failing tests** - `5b2c2a7` (test)
2. **Task 1 GREEN: Search and detail implementation** - `757552d` (feat)
3. **Task 2 RED: Compare failing tests** - `8b8c888` (test)
4. **Task 2 GREEN: Compare implementation** - `9ecc39b` (feat)

**Plan metadata:** (docs commit — see below)

_Note: TDD tasks have multiple commits (test RED → feat GREEN)_

## Files Created/Modified
- `src/commands/waimai.ts` - Added buildSearchCommand, buildDetailCommand, buildCompareCommand
- `src/commands/waimai.test.ts` - Added 12 new tests (7 search/detail + 5 compare)

## Decisions Made
- `--all` stops when page returns 0 results (not when results < limit) — matches "until empty result" wording in plan
- Commander's extra-typings requires `Command<any, any, any>` return type annotation for subcommand builders that have typed arguments; plain `Command` causes TS2322
- `vi.clearAllMocks()` is required alongside `vi.resetModules()` in `beforeEach` to reset mock call counts between tests in the same file
- `Promise.allSettled` for compare: individual failures produce `null` in JSON, `[not found: <id>]` header in table

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed --all pagination stopping condition**
- **Found during:** Task 1 (search command implementation)
- **Issue:** Plan code used `results.length < limit` as stop condition; test expected `results.length === 0` (empty page) as stop — "until empty result" in plan description
- **Fix:** Changed while-loop break condition to `if (results.length === 0) break`
- **Files modified:** src/commands/waimai.ts
- **Verification:** `search --all fetches pages sequentially until empty result` test passes
- **Committed in:** 757552d (Task 1 GREEN commit)

**2. [Rule 3 - Blocking] Fixed TypeScript error: Commander extra-typings addCommand type mismatch**
- **Found during:** Task 1 (after GREEN implementation)
- **Issue:** `npx tsc --noEmit` reported TS2322 — `buildSearchCommand` and `buildDetailCommand` returned `Command<[string], opts, {}>` which is not assignable to `Command<[], {}, {}>` expected by `addCommand`
- **Fix:** Changed return type annotations to `Command<any, any, any>` with eslint-disable comment
- **Files modified:** src/commands/waimai.ts
- **Verification:** `npx tsc --noEmit` exits 0
- **Committed in:** 757552d (Task 1 GREEN commit)

**3. [Rule 1 - Bug] Fixed mock call count isolation between test suites**
- **Found during:** Task 1 (first GREEN test run showing 4 calls instead of 2)
- **Issue:** Without `vi.clearAllMocks()`, mock call counts accumulated across test describe blocks within the same test file
- **Fix:** Added `vi.clearAllMocks()` to `beforeEach` in the search/detail and compare describe blocks
- **Files modified:** src/commands/waimai.test.ts
- **Verification:** `search --all fetches pages sequentially` test now shows expected 2 calls
- **Committed in:** 757552d (Task 1 GREEN commit)

---

**Total deviations:** 3 auto-fixed (1 logic bug, 1 blocking TypeScript error, 1 test isolation bug)
**Impact on plan:** All auto-fixes corrected plan code or test infrastructure. No scope creep.

## Issues Encountered
- Commander `@commander-js/extra-typings` generic type inference for `addCommand` is stricter than plain `commander` — requires `any` cast for subcommands with typed arguments

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Full waimai command group ready: address management (list/set) + search/detail/compare
- Phase 3 (cart management) can import from waimai command patterns established here
- All restaurant discovery requirements satisfied (DISC-03 through DISC-06)

## Self-Check: PASSED

All files and commits verified present.

---
*Phase: 02-restaurant-discovery*
*Completed: 2026-03-17*

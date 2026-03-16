---
phase: 04-ordering-and-tracking
plan: "02"
subsystem: api
tags: [commander, vitest, tdd, order, dry-run, safety-gate]

# Dependency graph
requires:
  - phase: 04-01
    provides: placeOrder, getOrderStatus service functions + OrderResult/OrderStatus types
  - phase: 03-menu-and-cart
    provides: getCart, getActiveAddress, renderCartSummary, renderKeyValue
provides:
  - renderOrderPreview() output helper composing cart summary + delivery details
  - buildOrderCommand() CLI group with 'place' (confirm/dry-run safety gate) and 'status' subcommands
  - 9 new order command tests covering all safety-gate paths
affects: [05-agent-integration]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - --confirm safety gate pattern: absent flag defaults to dry-run preview (exit code 0), present flag executes real action with WARNING
    - Guard-first ordering: address check before auth, cart check before order call

key-files:
  created: []
  modified:
    - src/output/table.ts
    - src/commands/waimai.ts
    - src/commands/waimai.test.ts

key-decisions:
  - "Order place without --confirm exits code 0 (dry-run is normal flow, not error state)"
  - "Address guard runs before requireAuth to fail fast without network call"
  - "DRY RUN uses renderOrderPreview (human) or JSON envelope with dryRun:true (machine)"
  - "WARNING message written to stderr so stdout stays parseable for --json consumers"

patterns-established:
  - "Safety-gate pattern: default behavior is always safe/idempotent; destructive action requires explicit --confirm"
  - "Guard ordering: synchronous guards (address) before async ones (auth, cart) for fastest fail path"

requirements-completed: [ORDR-01, ORDR-02, ORDR-03]

# Metrics
duration: 8min
completed: 2026-03-17
---

# Phase 4 Plan 02: Order CLI Commands Summary

**`mt waimai order place` with --confirm safety gate, DRY RUN preview via renderOrderPreview, and `order status` — 9 new tests all green, full suite 114/114**

## Performance

- **Duration:** ~8 min
- **Started:** 2026-03-16T23:15:00Z
- **Completed:** 2026-03-16T23:18:18Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- Added `renderOrderPreview()` to table.ts composing `renderCartSummary` + `renderKeyValue` with delivery address and payment method fields
- Implemented `buildOrderCommand()` with `place` (--confirm/--dry-run safety gate, address guard, empty cart guard) and `status` subcommands
- Wrote 9 TDD tests covering dry-run path, confirmed path, empty cart error, no address error, WARNING stderr, and status human/JSON output

## Task Commits

Each task was committed atomically:

1. **Task 1: renderOrderPreview output helper in table.ts** - `43b5645` (feat)
2. **TDD RED: Failing order command tests** - `0a5b1d9` (test)
3. **Task 2 GREEN: Order CLI commands (place + status)** - `614420b` (feat)

**Plan metadata:** (docs commit follows)

_Note: Task 2 used TDD — test commit (RED) precedes implementation commit (GREEN)_

## Files Created/Modified
- `src/output/table.ts` - Added `RenderOrderPreviewData` interface and `renderOrderPreview()` function
- `src/commands/waimai.ts` - Added imports for order service + renderOrderPreview, registered `buildOrderCommand()`, implemented `buildOrderPlaceCommand()` and `buildOrderStatusCommand()`
- `src/commands/waimai.test.ts` - Added `vi.mock('../services/order.js')` and 9-test 'order commands' describe block

## Decisions Made
- Order place without `--confirm` exits code 0 — dry-run is the normal expected flow, not an error state
- Address guard (synchronous) runs before `requireAuth` (async) to fail fast without a network round-trip
- DRY RUN path writes `[DRY RUN]` prefix to stderr and the preview table to stdout, keeping channels separate for --json consumers
- WARNING about real money written to stderr so JSON envelope on stdout stays clean for agent consumption

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 4 complete: full ordering CLI surface available (search, detail, menu, cart, order place/status)
- Phase 5 (agent integration) can use `mt waimai order place --confirm` and `mt waimai order status` as final workflow steps
- All 114 tests green, no regressions

---
*Phase: 04-ordering-and-tracking*
*Completed: 2026-03-17*

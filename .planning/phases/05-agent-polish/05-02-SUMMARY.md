---
phase: 05-agent-polish
plan: 02
subsystem: api
tags: [zod, commander, nock, vitest, coupon, promotions]

# Dependency graph
requires:
  - phase: 05-01
    provides: OrderHistoryResponseSchema pattern, reorder command structure in waimai.ts
  - phase: 04-ordering-and-tracking
    provides: HTTP client POST pattern, order service structure
provides:
  - CouponResultSchema and CouponResponseSchema in types.ts
  - couponApply endpoint constant in endpoints.ts
  - applyCoupon service function (src/services/coupon.ts)
  - mt waimai coupon apply <code> --restaurant <id> CLI command
affects: [agent consumers relying on --json coupon result, future discount/promotion phases]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "coupon.ts mirrors order.ts POST service pattern: client.post(endpoint, {json}).json() -> schema parse -> code check -> data check"
    - "buildCouponCommand() container + buildCouponApplyCommand() leaf follows cart/order command group pattern"

key-files:
  created:
    - src/services/coupon.ts
    - src/services/coupon.test.ts
  modified:
    - src/client/types.ts
    - src/client/endpoints.ts
    - src/commands/waimai.ts
    - src/commands/waimai.test.ts

key-decisions:
  - "CouponResultSchema uses .passthrough() consistent with all other Phase 5 response schemas"
  - "Discount displayed as '- ¥10.00' with minus sign prefix to make it visually clear as a reduction"
  - "couponApply endpoint is LOW confidence placeholder — one-line replacement when live interception confirms real path"

patterns-established:
  - "New service files follow: import endpoints + response schema, define Params interface, export service fn, throw on non-zero code, throw on missing data"

requirements-completed: [ORDR-05]

# Metrics
duration: 3min
completed: 2026-03-17
---

# Phase 5 Plan 02: Coupon Apply Command Summary

**`mt waimai coupon apply <code> --restaurant <id>` command applying coupon codes to cart with CouponResultSchema, nock-tested service, and dual human/JSON output**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-16T23:31:45Z
- **Completed:** 2026-03-16T23:34:22Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- CouponResultSchema and CouponResponseSchema added to types.ts with .passthrough() for forward compatibility
- applyCoupon service sends POST to couponApply endpoint, validates response, throws descriptive errors
- `mt waimai coupon apply SAVE10 --restaurant rest-123` shows key-value display with discount and adjusted total
- Invalid/expired coupon errors shown clearly with exit code 1
- Full test suite at 132 tests (14 files), all green

## Task Commits

Each task was committed atomically:

1. **Task 1: RED - Failing coupon service tests** - `8dba089` (test)
2. **Task 1: GREEN - Coupon schema, endpoint, service** - `3a3b130` (feat)
3. **Task 2: Wire coupon CLI command with tests** - `858cfd2` (feat)

_Note: TDD task had separate RED commit before implementation_

## Files Created/Modified

- `src/services/coupon.ts` - applyCoupon function: POST to waimai/coupon/apply, parse CouponResponseSchema, throw on error/missing data
- `src/services/coupon.test.ts` - 3 nock-based tests: success path, non-zero error code, missing data
- `src/client/types.ts` - CouponResultSchema and CouponResponseSchema added after Phase 5 block
- `src/client/endpoints.ts` - couponApply: 'waimai/coupon/apply' added to endpoints object
- `src/commands/waimai.ts` - buildCouponCommand + buildCouponApplyCommand added; applyCoupon imported
- `src/commands/waimai.test.ts` - vi.mock for coupon service + 4 test cases in 'waimai coupon commands' describe block

## Decisions Made

- CouponResultSchema uses `.passthrough()` consistent with all other result schemas in Phase 5 — allows unknown fields from real API without parsing errors
- Discount displayed as `- ¥10.00` (with minus prefix) to make it visually clear as a reduction to the agent/user
- couponApply endpoint path `waimai/coupon/apply` is LOW confidence placeholder, same pattern as all Phase 3-5 endpoints

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 5 Plan 02 complete; coupon apply command available for agent use
- All prior commands (address, search, detail, compare, menu, cart, order, reorder, coupon) operational
- Phase 5 agent polish complete — full food delivery workflow CLI is feature-complete
- Remaining blocker: mtgsig reverse engineering needed before any commands work against real Meituan API

## Self-Check: PASSED

All created files exist and all task commits verified in git history.

---
*Phase: 05-agent-polish*
*Completed: 2026-03-17*

---
phase: 04-ordering-and-tracking
plan: "01"
subsystem: api
tags: [zod, nock, vitest, got, order-service, meituan]

# Dependency graph
requires:
  - phase: 03-menu-and-cart
    provides: CartResponseSchema pattern, cart.ts POST/GET service patterns, nock test structure
  - phase: 02-restaurant-discovery
    provides: endpoints object in endpoints.ts, z.union id transform pattern
provides:
  - OrderResultSchema, OrderResponseSchema, OrderStatusSchema, OrderStatusResponseSchema in types.ts
  - orderPlace and orderStatus endpoint constants in endpoints.ts
  - placeOrder() and getOrderStatus() service functions in order.ts
  - 6 nock-based tests for order service in order.test.ts
affects: [04-ordering-and-tracking-plan02]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Order schema passthrough pattern: all order schemas use .passthrough() for forward-compat with unknown API fields"
    - "status as plain string (not enum): 'unknown' is a valid status right after placement (Pitfall 4)"
    - "Optional checkoutToken in OrderPlaceParams: prepared for CSRF-equivalent token support (Pitfall 1)"

key-files:
  created:
    - src/services/order.ts
    - src/services/order.test.ts
  modified:
    - src/client/types.ts
    - src/client/endpoints.ts

key-decisions:
  - "OrderStatusSchema uses z.string() for status (not enum) — 'unknown' is valid immediately after placement per Pitfall 4"
  - "orderPlace and orderStatus endpoint paths are LOW confidence placeholders (waimai/order/create, waimai/order/status) — one-line replacement when live interception confirms real paths"
  - "getOrderStatus returns {orderId, status:'unknown'} fallback when data absent (not an error) — mirrors getCart fallback pattern"
  - "placeOrder accepts optional checkoutToken for future CSRF-equivalent token support per Pitfall 1"

patterns-established:
  - "Order service mirrors cart.ts exactly: POST mutation throws on missing data, GET returns fallback"
  - "TDD: failing test commit (RED) then implementation commit (GREEN) per task"

requirements-completed: [ORDR-01, ORDR-02, ORDR-03]

# Metrics
duration: 2min
completed: 2026-03-17
---

# Phase 4 Plan 01: Order Schemas and Service Summary

**Zod order schemas (OrderResultSchema, OrderStatusSchema) and order service (placeOrder + getOrderStatus) with 6 nock-based tests, mirroring cart.ts patterns**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-16T23:12:47Z
- **Completed:** 2026-03-16T23:14:34Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Added 4 Zod schemas (OrderResultSchema, OrderResponseSchema, OrderStatusSchema, OrderStatusResponseSchema) with passthrough() and union id transforms
- Extended endpoints.ts with orderPlace and orderStatus constants (LOW confidence placeholders)
- Implemented placeOrder() and getOrderStatus() following cart.ts patterns exactly
- 6 nock-based tests all passing — no real order endpoints called

## Task Commits

Each task was committed atomically:

1. **Task 1: Order Zod schemas in types.ts + endpoint constants in endpoints.ts** - `2d4c9e6` (feat)
2. **Task 2: Failing order service tests (RED)** - `8091106` (test)
3. **Task 2: placeOrder and getOrderStatus implementation (GREEN)** - `b5a5671` (feat)

_Note: TDD tasks have separate test and feat commits_

## Files Created/Modified
- `src/client/types.ts` - Added 4 order schemas with passthrough and id union transforms; exported OrderResult and OrderStatus types
- `src/client/endpoints.ts` - Added orderPlace and orderStatus endpoint constants
- `src/services/order.ts` - placeOrder() and getOrderStatus() service functions
- `src/services/order.test.ts` - 6 nock-based tests for order service

## Decisions Made
- `status` field in OrderStatusSchema uses `z.string()` (not enum) — the value "unknown" is valid immediately after order placement (per Pitfall 4 in RESEARCH.md)
- Endpoint paths are LOW confidence placeholders: `waimai/order/create` and `waimai/order/status` — one-line replacement when live traffic interception confirms real paths
- `getOrderStatus` returns `{orderId, status: 'unknown'}` fallback (not an error) when API returns `code: 0` but no data — matches documented behavior per Pitfall 4
- `OrderPlaceParams` includes optional `checkoutToken` field for future CSRF-equivalent support per Pitfall 1

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Order service layer complete — ready for Plan 02 CLI commands (waimai order place / waimai order status)
- Endpoint paths will need updating once live traffic interception confirms real API paths
- checkoutToken support in place structurally; actual token retrieval flow is a future concern

---
*Phase: 04-ordering-and-tracking*
*Completed: 2026-03-17*

## Self-Check: PASSED

- FOUND: src/client/types.ts
- FOUND: src/client/endpoints.ts
- FOUND: src/services/order.ts
- FOUND: src/services/order.test.ts
- FOUND: .planning/phases/04-ordering-and-tracking/04-01-SUMMARY.md
- FOUND commit: 2d4c9e6 (feat: add order Zod schemas and endpoint constants)
- FOUND commit: 8091106 (test: add failing tests for placeOrder and getOrderStatus)
- FOUND commit: b5a5671 (feat: implement placeOrder and getOrderStatus order service)

---
phase: 03-menu-and-cart
plan: "02"
subsystem: api
tags: [got, nock, zod, vitest, cart, post]

# Dependency graph
requires:
  - phase: 03-01
    provides: CartItemSchema, CartSummarySchema, CartResponseSchema in types.ts; cartGet/cartAdd/cartRemove/cartClear endpoints in endpoints.ts
provides:
  - addToCart service function (POST with restaurantId, itemId, qty, addressId)
  - getCart service function (GET with restaurantId)
  - removeFromCart service function (POST with restaurantId, itemId)
  - clearCart service function (POST with restaurantId)
affects: [03-menu-and-cart, 04-order-placement, cart CLI commands]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "POST service pattern: client.post(endpoint, { json: body }).json() — first mutable service in codebase"
    - "nock POST body matching: .post(path, bodyObject) for mutation test isolation"
    - "Empty cart fallback: parsed.data ?? { items:[], subtotal:0, deliveryFee:0, total:0 }"

key-files:
  created:
    - src/services/cart.ts
    - src/services/cart.test.ts
  modified: []

key-decisions:
  - "POST service functions use client.post(endpoint, { json: body }).json() — symmetric with GET pattern using searchParams"
  - "Cart scoped to restaurantId on all operations (add/get/remove/clear) per locked Phase 03 decision"
  - "addToCart requires addressId parameter — throws error on add if no active address per locked decision"
  - "getCart and clearCart return empty CartSummary fallback when data missing; addToCart and removeFromCart throw"

patterns-established:
  - "POST service pattern: client.post(endpoint, { json: body }) — use for all cart/order mutations"
  - "nock POST body matching for mutation test isolation — no real HTTP calls, no real money risk"

requirements-completed: [CART-02, CART-03, CART-04]

# Metrics
duration: 2min
completed: 2026-03-17
---

# Phase 3 Plan 02: Cart Service Summary

**Four POST/GET cart service functions with TDD — first mutable (POST) service layer in the codebase, covering add/view/remove/clear operations via got + nock**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-03-16T22:50:55Z
- **Completed:** 2026-03-16T22:52:08Z
- **Tasks:** 1 (TDD: 2 commits — test + feat)
- **Files modified:** 2

## Accomplishments
- Created `cart.ts` with four service functions: `addToCart`, `getCart`, `removeFromCart`, `clearCart`
- Established first POST-based service pattern in the project (client.post with json body)
- 7 nock-based tests green with POST body matching for mutations and GET query for view
- Full 91-test suite still passes, zero TypeScript errors

## Task Commits

Each task was committed atomically:

1. **Task 1 RED: Failing cart tests** - `efa1567` (test)
2. **Task 1 GREEN: Cart service implementation** - `c2401a4` (feat)

**Plan metadata:** (docs commit following)

_Note: TDD task used two commits (test RED → feat GREEN). No REFACTOR needed — implementation was clean._

## Files Created/Modified
- `src/services/cart.ts` - Four cart service functions using CartResponseSchema and cart endpoints
- `src/services/cart.test.ts` - 7 nock-based tests for all cart operations (POST body matching)

## Decisions Made
- POST service functions use `client.post(endpoint, { json: body }).json()` — symmetric with the GET pattern from Phase 2 (which uses `searchParams`)
- `getCart` and `clearCart` return empty CartSummary fallback when `data` is absent (no data = empty cart is valid); `addToCart` and `removeFromCart` throw since missing data indicates an API error
- Cart operations scoped to `restaurantId` on all four functions per Phase 03 locked decision

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Cart service is complete and tested; ready for CLI command wiring in Phase 03 Plan 03
- All four functions exported from `src/services/cart.ts` for use by cart commands
- POST pattern established — Phase 4 order placement commands can follow same pattern

---
*Phase: 03-menu-and-cart*
*Completed: 2026-03-17*

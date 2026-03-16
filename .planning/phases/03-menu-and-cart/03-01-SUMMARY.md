---
phase: 03-menu-and-cart
plan: "01"
subsystem: api
tags: [zod, nock, vitest, menu, cart, types, endpoints]

# Dependency graph
requires:
  - phase: 02-restaurant-discovery
    provides: Zod schema patterns (passthrough, id coercion), got HTTP client, nock test pattern, endpoint constants structure
provides:
  - MenuItemSchema, MenuCategorySchema, MenuResponseSchema Zod schemas in types.ts
  - CartItemSchema, CartSummarySchema, CartResponseSchema Zod schemas in types.ts
  - menuDetail, cartGet, cartAdd, cartRemove, cartClear endpoint constants
  - getRestaurantMenu service returning MenuCategory[] from API
  - menu.test.ts with 4 nock-based passing tests
affects: [03-02-cart-service, 03-03-cli-commands]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - .passthrough() on all object schemas to tolerate undocumented Meituan API fields
    - z.union([z.string(), z.number()]).transform(String) for all ID fields
    - Zod schema exports paired with TypeScript type exports (z.infer<typeof Schema>)
    - TDD: failing test commit (RED) then implementation commit (GREEN)

key-files:
  created:
    - src/services/menu.ts
    - src/services/menu.test.ts
  modified:
    - src/client/types.ts
    - src/client/endpoints.ts

key-decisions:
  - "Phase 3 cart schemas placed in 03-01 (not 03-02) to avoid file ownership conflicts — Plan 02 focuses purely on cart.ts logic"
  - "menuDetail endpoint path 'waimai/shop/foods' is LOW confidence placeholder — one-line replacement once live interception confirms real path"

patterns-established:
  - "Schema passthrough pattern: all object schemas use .passthrough() to tolerate undocumented fields"
  - "Service pattern: import endpoint constant, parse with Zod, check code !== 0, return data ?? []"

requirements-completed: [CART-01]

# Metrics
duration: 2min
completed: 2026-03-17
---

# Phase 3 Plan 01: Menu & Cart Shared Contracts + Menu Service Summary

**Six Zod schemas (menu + cart types) and five endpoint constants extended into shared contracts, plus getRestaurantMenu service with 4 nock-based tests using TDD**

## Performance

- **Duration:** 2 min
- **Started:** 2026-03-16T22:48:11Z
- **Completed:** 2026-03-16T22:49:46Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Extended types.ts with all Phase 3 schemas (MenuItemSchema, MenuCategorySchema, MenuResponseSchema, CartItemSchema, CartSummarySchema, CartResponseSchema) using .passthrough() and id coercion patterns from Phase 2
- Extended endpoints.ts with 5 new Phase 3 constants (menuDetail, cartGet, cartAdd, cartRemove, cartClear)
- Implemented getRestaurantMenu service mirroring the restaurant.ts service pattern
- All 84 existing tests still pass (no regressions)

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend shared contracts with all Phase 3 Zod schemas and endpoint constants** - `fde243c` (feat)
2. **Task 2: RED — failing tests for getRestaurantMenu** - `95a9730` (test)
3. **Task 2: GREEN — implement getRestaurantMenu service** - `c0f5e95` (feat)

_Note: TDD tasks have multiple commits (test RED → feat GREEN)_

## Files Created/Modified

- `src/client/types.ts` - Added 6 Phase 3 Zod schemas and TypeScript types for menu and cart
- `src/client/endpoints.ts` - Added 5 Phase 3 endpoint constants (menuDetail, cartGet, cartAdd, cartRemove, cartClear)
- `src/services/menu.ts` - getRestaurantMenu service: fetches /waimai/shop/foods, validates with Zod, returns MenuCategory[]
- `src/services/menu.test.ts` - 4 nock-based tests: categories returned, ID coercion, non-zero code error, missing data empty array

## Decisions Made

- Cart schemas (CartItemSchema, CartSummarySchema, CartResponseSchema) placed in this plan rather than 03-02 to avoid file ownership conflicts — Plan 02 can own cart.ts exclusively
- Phase 3 endpoint paths are LOW confidence placeholders per RESEARCH.md, designed for one-line replacement when live traffic interception confirms real paths

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- types.ts and endpoints.ts fully set up for Plan 02 (cart service) to consume without modification
- Plan 02 can import CartItemSchema, CartSummarySchema, CartResponseSchema directly from types.ts
- Plan 02 can import cartGet, cartAdd, cartRemove, cartClear from endpoints.ts
- TypeScript compiles cleanly, all 84 tests green

---
*Phase: 03-menu-and-cart*
*Completed: 2026-03-17*

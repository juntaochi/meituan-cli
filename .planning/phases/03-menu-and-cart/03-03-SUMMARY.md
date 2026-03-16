---
phase: 03-menu-and-cart
plan: "03"
subsystem: cli
tags: [commander, chalk, vitest, typescript]

# Dependency graph
requires:
  - phase: 03-menu-and-cart plan 01
    provides: getRestaurantMenu service and MenuCategory/CartSummary types
  - phase: 03-menu-and-cart plan 02
    provides: addToCart, getCart, removeFromCart, clearCart cart services
provides:
  - renderMenu helper in table.ts for category-grouped menu display with bold headers, item IDs, prices
  - renderCartSummary helper in table.ts for cart item table with subtotal/delivery fee/total
  - buildMenuCommand: mt waimai menu <restaurant-id> in human and JSON mode
  - buildCartCommand group: mt waimai cart add/view/remove/clear subcommands
  - Active address guard in cart add (errors before API call if no address set)
affects: [04-order-placement, any phase reading CART-01 through CART-04]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "renderMenu/renderCartSummary use local render interfaces (RenderMenuCategory/RenderCartData) decoupled from API types"
    - "buildCartCommand returns plain Command (not any-cast) as parent container; subcommands use Command<any,any,any>"
    - "Cart subcommands use --restaurant <id> required option (not positional) for explicit restaurant scoping"

key-files:
  created: []
  modified:
    - src/output/table.ts
    - src/commands/waimai.ts
    - src/commands/waimai.test.ts

key-decisions:
  - "renderMenu and renderCartSummary use local interfaces (RenderMenuCategory, RenderCartData) to keep output layer decoupled from API layer"
  - "Cart add guards active address BEFORE creating HTTP client or calling API — errors immediately with helpful message"
  - "JSON mode for menu: {categories: [...]} envelope (not bare array) to enable future metadata additions"
  - "--restaurant is a required option on all cart subcommands (not positional) since cart is restaurant-scoped — explicit for agents"
  - "Cart clear: empty cart confirmed on stderr ('Cart cleared.'), non-empty residual shown via renderCartSummary on stdout"

patterns-established:
  - "buildCartCommand pattern: parent Command with addCommand for each subcommand (add/view/remove/clear)"
  - "Active address guard: call getActiveAddress() first (synchronous), error if null, then proceed with async auth/API"

requirements-completed: [CART-01, CART-02, CART-03, CART-04]

# Metrics
duration: 3min
completed: 2026-03-17
---

# Phase 3 Plan 03: Menu and Cart CLI Commands Summary

**renderMenu/renderCartSummary output helpers plus 6 new subcommands (menu, cart add/view/remove/clear) wired to Phase 3 services with active address guard and 8 new tests**

## Performance

- **Duration:** 3 min
- **Started:** 2026-03-16T22:53:27Z
- **Completed:** 2026-03-16T22:56:38Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- Added renderMenu to table.ts: bold category headers, indented items showing [id] name price description
- Added renderCartSummary to table.ts: item table (Item/Qty/Unit Price/Subtotal) plus key-value totals block
- Wired buildMenuCommand (mt waimai menu <id>) and buildCartCommand group (mt waimai cart add/view/remove/clear) into buildWaimaiCommand
- Active address guard in cart add checks getActiveAddress() synchronously before any API call
- 8 new tests for menu and cart commands (human + JSON modes, active address guard, all subcommands)

## Task Commits

Each task was committed atomically:

1. **Task 1: renderMenu helper and menu/cart CLI commands** - `4c78432` (feat)
2. **Task 2: Tests for menu and cart CLI commands** - `90f3a40` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified
- `src/output/table.ts` - Added renderMenu, renderCartSummary and their local render interfaces (RenderMenuItem, RenderMenuCategory, RenderCartItem, RenderCartData)
- `src/commands/waimai.ts` - Added buildMenuCommand, buildCartCommand, buildCartAddCommand, buildCartViewCommand, buildCartRemoveCommand, buildCartClearCommand; registered in buildWaimaiCommand
- `src/commands/waimai.test.ts` - Added vi.mock for menu.ts and cart.ts; added describe 'menu command' (2 tests) and describe 'cart commands' (6 tests)

## Decisions Made
- renderMenu/renderCartSummary use local render interfaces to keep output layer decoupled from API types (avoids import coupling between output/ and client/types.ts)
- Cart add calls getActiveAddress() first — if null, formats error and returns immediately without auth or HTTP calls
- JSON mode for menu wraps in {categories: [...]} envelope (not bare array) to maintain consistency with future metadata
- --restaurant is required option on all cart subcommands for explicitness (agents benefit from named options over positionals)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- All Phase 3 requirements (CART-01 through CART-04) are satisfied: menu browsing and full cart management available via CLI
- Phase 4 (order placement) can import from src/services/cart.ts and src/services/menu.ts directly
- mt waimai menu/cart commands are ready for agent-driven food delivery workflows once mtgsig signing is implemented

---
*Phase: 03-menu-and-cart*
*Completed: 2026-03-17*

## Self-Check: PASSED

- FOUND: src/output/table.ts
- FOUND: src/commands/waimai.ts
- FOUND: src/commands/waimai.test.ts
- FOUND: .planning/phases/03-menu-and-cart/03-03-SUMMARY.md
- FOUND commit: 4c78432 (feat: renderMenu/renderCartSummary helpers and menu/cart CLI commands)
- FOUND commit: 90f3a40 (feat: tests for menu and cart CLI commands)

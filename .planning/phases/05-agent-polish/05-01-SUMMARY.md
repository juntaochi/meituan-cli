---
phase: 05-agent-polish
plan: "01"
subsystem: reorder-from-history
tags: [reorder, order-history, cli, tdd, services, commands]
dependency_graph:
  requires: [04-02-SUMMARY.md]
  provides: [reorder-from-history feature]
  affects: [src/services/order.ts, src/commands/waimai.ts]
tech_stack:
  added: []
  patterns: [TDD red-green, nock HTTP mocking, vi.mock command testing]
key_files:
  created: []
  modified:
    - src/client/types.ts
    - src/client/endpoints.ts
    - src/services/order.ts
    - src/services/order.test.ts
    - src/commands/waimai.ts
    - src/commands/waimai.test.ts
decisions:
  - "OrderHistoryItem items array uses same z.union([z.string(), z.number()]).transform(String) pattern for itemId consistency with rest of codebase"
  - "orderHistory endpoint path 'waimai/order/detail' is LOW confidence placeholder — one-line replacement when live interception confirms real path"
  - "reorderFromHistory catches individual addToCart failures per item, collecting unavailable names without aborting remaining items"
  - "Address guard runs synchronously before requireAuth in reorder command — same pattern as cart add and order place commands"
metrics:
  duration: 228s
  completed_date: "2026-03-17"
  tasks_completed: 2
  files_modified: 6
---

# Phase 5 Plan 01: Reorder From History Summary

**One-liner:** Reorder command that fetches previous order by ID via `waimai/order/detail`, clears cart, and adds each item back with partial-failure tolerance collecting unavailable items.

## Tasks Completed

| # | Name | Commit | Files |
|---|------|--------|-------|
| 1 | Add order history schema, endpoint, and service functions with tests | 5cf6e91 | src/client/types.ts, src/client/endpoints.ts, src/services/order.ts, src/services/order.test.ts |
| 2 | Wire reorder CLI command into waimai command group with tests | 0f1180b | src/commands/waimai.ts, src/commands/waimai.test.ts |

## What Was Built

- `OrderHistoryItemSchema` and `OrderHistoryResponseSchema` Zod schemas in `types.ts`
- `orderHistory: 'waimai/order/detail'` endpoint constant in `endpoints.ts`
- `getOrderHistory(client, orderId)` — GET to orderHistory endpoint, throws on non-zero code or missing data
- `reorderFromHistory(client, orderId, restaurantId, addressId)` — clears cart, loops over history items calling addToCart, returns `{ added, unavailable }`
- `mt waimai reorder <order-id> --restaurant <id>` command registered in waimai command group
- Address guard runs before any network call in reorder command
- Human output: table of added items with warning on stderr for unavailable items
- JSON output: `{ added: [...], unavailable: [...] }` in standard `{ok, schema_version, data}` envelope

## Test Coverage

- 6 new service tests (3 for getOrderHistory, 3 for reorderFromHistory) using nock HTTP mocking
- 5 new command tests for waimai reorder using vi.mock
- Full test suite: 125 tests passing across 13 test files

## Decisions Made

1. **OrderHistoryItem items array typing** — used same `z.union([z.string(), z.number()]).transform(String)` pattern for itemId fields, consistent with rest of codebase handling Meituan's inconsistent ID typing.

2. **orderHistory endpoint path** — `'waimai/order/detail'` is a LOW confidence placeholder per Phase 5 approach. One-line change when live traffic interception confirms real path.

3. **Partial failure handling** — `reorderFromHistory` catches exceptions per item in a `try/catch` inside a `for...of` loop. Failed items go into the `unavailable` string array (item name, not ID) for human-readable warnings. Remaining items continue processing.

4. **Address guard placement** — synchronous check for active address runs before `requireAuth()` in `buildReorderCommand`, matching established pattern from cart add and order place commands (fail fast without network call).

## Deviations from Plan

### Auto-fixed Issues

None. Plan executed exactly as written, with one minor simplification: the `ReorderResult` type import into `waimai.ts` was omitted since the type wasn't needed at the command layer (the function signature infers it from the service return type).

## Self-Check

- [x] `src/client/types.ts` — OrderHistoryItemSchema, OrderHistoryResponseSchema present
- [x] `src/client/endpoints.ts` — orderHistory endpoint present
- [x] `src/services/order.ts` — getOrderHistory, reorderFromHistory, ReorderResult exported
- [x] `src/services/order.test.ts` — getOrderHistory and reorderFromHistory describe blocks present
- [x] `src/commands/waimai.ts` — buildReorderCommand defined and registered
- [x] `src/commands/waimai.test.ts` — 'waimai reorder command' describe block with 5 tests
- [x] Commit 5cf6e91 — Task 1
- [x] Commit 0f1180b — Task 2

## Self-Check: PASSED

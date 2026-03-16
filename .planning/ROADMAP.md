# Roadmap: Meituan CLI

## Overview

Five phases that build outward from the hardest problem: the infrastructure layer that makes every Meituan API call possible. Phase 1 solves authentication, signing, and the output contract. Phase 2 proves the client works with read-only discovery. Phase 3 introduces server-side mutations via cart management. Phase 4 delivers the core value — a complete food delivery workflow. Phase 5 adds agent-optimization features that make repeat use frictionless.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Infrastructure** - HTTP client, auth/session, mtgsig signing, output formatter, rate limiting (completed 2026-03-16)
- [x] **Phase 2: Restaurant Discovery** - Address listing, restaurant search with filters, restaurant details and comparison (completed 2026-03-16)
- [x] **Phase 3: Menu and Cart** - Full menu browsing, add/view/remove/clear cart (completed 2026-03-16)
- [x] **Phase 4: Ordering and Tracking** - Place order, track status, dry-run guard (completed 2026-03-16)
- [x] **Phase 5: Agent Polish** - Reorder from history, coupon application, session auto-refresh (completed 2026-03-16)

## Phase Details

### Phase 1: Infrastructure
**Goal**: The CLI can authenticate with Meituan, sign requests, and produce structured output — every subsequent phase builds on this layer
**Depends on**: Nothing (first phase)
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, AGNT-01, AGNT-02, AGNT-03, AGNT-04
**Success Criteria** (what must be TRUE):
  1. User can run `mt auth login` with a cookie/session token and the credential is stored in the OS keychain — never in a plaintext file
  2. User can run `mt auth whoami` to verify an active session without re-entering credentials
  3. Every CLI command outputs human-readable text by default and switches to `{ok, schema_version, data, error}` JSON envelope with `--json` flag
  4. JSON output goes to stdout and all human-readable progress/error text goes to stderr, so agent pipelines receive only parseable data
  5. CLI exits with non-zero code when any error occurs and every Meituan API call is automatically rate-limited with jitter to prevent account bans
**Plans:** 3/3 plans complete

Plans:
- [x] 01-01-PLAN.md — Project scaffold, output formatter (AGNT-01/02/03/04), config store (AUTH-03)
- [x] 01-02-PLAN.md — Credential storage (AUTH-01), session guard (AUTH-05), signing stub (AUTH-02)
- [x] 01-03-PLAN.md — HTTP client (AUTH-04/05), CLI entry point with auth commands (AUTH-01)

### Phase 2: Restaurant Discovery
**Goal**: Users can find restaurants near a saved address, browse details, and compare options — entirely through read-only API calls that validate the auth layer end-to-end
**Depends on**: Phase 1
**Requirements**: DISC-01, DISC-02, DISC-03, DISC-04, DISC-05, DISC-06
**Success Criteria** (what must be TRUE):
  1. User can run `mt waimai address list` to see their saved Meituan delivery addresses and select one by label (e.g., "home", "office")
  2. User can search nearby restaurants by keyword and cuisine type and see results filtered by rating, price, and delivery time without manual pagination
  3. User can view full restaurant details — name, rating, delivery fee, minimum order, estimated delivery time — for any result
  4. User can compare multiple restaurants side-by-side (e.g., top 3 Thai places ranked by rating) in a single command
**Plans:** 4/4 plans complete

Plans:
- [x] 02-01-PLAN.md — Shared contracts (Zod schemas, endpoints, config) + address service (DISC-01, DISC-02)
- [x] 02-02-PLAN.md — Restaurant service: search with filters/pagination + detail (DISC-03, DISC-04, DISC-05)
- [x] 02-03-PLAN.md — Waimai command group: address list/set subcommands + CLI registration (DISC-01, DISC-02)
- [x] 02-04-PLAN.md — Search, detail, compare subcommands (DISC-03, DISC-04, DISC-05, DISC-06)

### Phase 3: Menu and Cart
**Goal**: Users can browse a restaurant's full menu and manage a server-side cart — first mutable operations, building the cart state that ordering depends on
**Depends on**: Phase 2
**Requirements**: CART-01, CART-02, CART-03, CART-04
**Success Criteria** (what must be TRUE):
  1. User can browse a restaurant's complete menu with items grouped by category and prices displayed
  2. User can add a menu item to the cart with a specified quantity and immediately see the updated cart
  3. User can view the current cart showing all items, subtotal, delivery fee, and total
  4. User can remove individual items from the cart or clear the entire cart
**Plans:** 3/3 plans complete

Plans:
- [ ] 03-01-PLAN.md — Shared contracts (Zod schemas, endpoints) + menu service with TDD (CART-01)
- [ ] 03-02-PLAN.md — Cart service with TDD: add, view, remove, clear (CART-02, CART-03, CART-04)
- [ ] 03-03-PLAN.md — Menu and cart CLI commands wired into waimai group (CART-01, CART-02, CART-03, CART-04)

### Phase 4: Ordering and Tracking
**Goal**: Users can place a real food delivery order from a populated cart and track its status — the core value proposition of the CLI
**Depends on**: Phase 3
**Requirements**: ORDR-01, ORDR-02, ORDR-03
**Success Criteria** (what must be TRUE):
  1. User can preview an order with `--dry-run` to see the full order payload (address, items, total, payment method) without submitting it
  2. User can place an order by specifying a saved address ID and the CLI requires an explicit `--confirm` flag before submitting — no accidental orders
  3. User can track order status with `mt order status <order-id>` and see state transitions (confirmed, preparing, picked up, delivered) with estimated delivery time
**Plans:** 2/2 plans complete

Plans:
- [ ] 04-01-PLAN.md — Order Zod schemas, endpoint constants, order service (placeOrder + getOrderStatus) with nock tests (ORDR-01, ORDR-02, ORDR-03)
- [ ] 04-02-PLAN.md — Order CLI commands (place with confirm/dry-run gate, status) + renderOrderPreview + command tests (ORDR-01, ORDR-02, ORDR-03)

### Phase 5: Agent Polish
**Goal**: The full workflow is smooth for repeat agent use — reorder from history, apply promotions, session persists across long periods without re-login
**Depends on**: Phase 4
**Requirements**: ORDR-04, ORDR-05
**Success Criteria** (what must be TRUE):
  1. User can reorder from a previous order by ID without re-browsing menus — the cart is populated from history
  2. User can apply a coupon or promotion code to an order before placement and see the adjusted total
**Plans:** 2/2 plans complete

Plans:
- [ ] 05-01-PLAN.md — Order history schema, service (getOrderHistory + reorderFromHistory), reorder CLI command (ORDR-04)
- [ ] 05-02-PLAN.md — Coupon schema, service (applyCoupon), coupon apply CLI command (ORDR-05)

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Infrastructure | 3/3 | Complete    | 2026-03-16 |
| 2. Restaurant Discovery | 4/4 | Complete    | 2026-03-16 |
| 3. Menu and Cart | 3/3 | Complete    | 2026-03-16 |
| 4. Ordering and Tracking | 2/2 | Complete   | 2026-03-16 |
| 5. Agent Polish | 2/2 | Complete   | 2026-03-16 |

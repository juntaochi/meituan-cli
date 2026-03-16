# Requirements: Meituan CLI

**Defined:** 2026-03-17
**Core Value:** An AI agent can complete a full food delivery workflow — from searching nearby restaurants to placing an order — entirely through CLI commands.

## v1 Requirements

### Authentication & Infrastructure

- [x] **AUTH-01**: User can authenticate by loading Meituan cookie/session token from config file
- [x] **AUTH-02**: CLI signs every API request with mtgsig cryptographic signature
- [x] **AUTH-03**: CLI persists device fingerprint (xid/dfpid) across runs to avoid triggering risk engine
- [x] **AUTH-04**: CLI applies rate limiting with jitter between API requests to prevent account bans
- [x] **AUTH-05**: CLI persists session to disk and auto-refreshes when expired

### Output & Agent UX

- [x] **AGNT-01**: All commands output human-readable format by default
- [x] **AGNT-02**: All commands support --json flag outputting consistent `{ok, schema_version, data, error}` envelope
- [x] **AGNT-03**: JSON output goes to stdout, human-readable rich output goes to stderr
- [x] **AGNT-04**: CLI exits with non-zero code on errors

### Restaurant Discovery

- [x] **DISC-01**: User can fetch saved delivery addresses from Meituan account
- [x] **DISC-02**: User can select address by label (e.g., "home", "office")
- [x] **DISC-03**: User can search nearby restaurants by keyword and cuisine type
- [x] **DISC-04**: User can filter restaurants by rating, price, delivery time (server-side filtering)
- [x] **DISC-05**: User can view restaurant details (name, rating, delivery fee, min order, ETA)
- [x] **DISC-06**: User can compare multiple restaurants side-by-side (e.g., "top 3 Thai places by rating")

### Menu & Cart

- [x] **CART-01**: User can browse a restaurant's full menu (items, prices, categories)
- [x] **CART-02**: User can add items to cart with quantity
- [x] **CART-03**: User can view current cart (items, subtotal, delivery fee, total)
- [x] **CART-04**: User can remove items from cart or clear entire cart

### Ordering & Tracking

- [x] **ORDR-01**: User can place an order (cart → selected address → existing payment method)
- [x] **ORDR-02**: User can track order status with state transitions (confirmed → preparing → picked up → delivered)
- [x] **ORDR-03**: User can preview order with --dry-run flag without actually submitting
- [x] **ORDR-04**: User can reorder from order history
- [x] **ORDR-05**: User can apply coupon/promotion code to an order

## v2 Requirements

### Platform Extensions

- **PLAT-01**: MCP server wrapper for direct agent tool calling
- **PLAT-02**: 美团买菜 (grocery) support via --service flag
- **PLAT-03**: Order cancellation within Meituan's cancellation window

### Account Management

- **ACCT-01**: Saved address management (add/edit/delete)
- **ACCT-02**: QR code login in terminal (alternative to cookie extraction)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Adding new payment methods | Sensitive credential handling; use existing methods in Meituan account |
| Real-time GPS driver tracking | WebSocket complexity; status polling is sufficient for CLI |
| Interactive TUI (ncurses) | Clashes with agent-first design; output is not pipeable |
| Browser automation fallback | Doubles maintenance burden; PROJECT.md explicitly excludes |
| Push notifications | Requires daemon process; not appropriate for CLI tool |
| Multi-account support | Multiplies auth complexity; unclear agent use case |
| Hotel/travel/movie tickets | v1 is food delivery only |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 1 | Complete |
| AUTH-02 | Phase 1 | Complete |
| AUTH-03 | Phase 1 | Complete |
| AUTH-04 | Phase 1 | Complete |
| AUTH-05 | Phase 1 | Complete |
| AGNT-01 | Phase 1 | Complete |
| AGNT-02 | Phase 1 | Complete |
| AGNT-03 | Phase 1 | Complete |
| AGNT-04 | Phase 1 | Complete |
| DISC-01 | Phase 2 | Complete |
| DISC-02 | Phase 2 | Complete |
| DISC-03 | Phase 2 | Complete |
| DISC-04 | Phase 2 | Complete |
| DISC-05 | Phase 2 | Complete |
| DISC-06 | Phase 2 | Complete |
| CART-01 | Phase 3 | Complete |
| CART-02 | Phase 3 | Complete |
| CART-03 | Phase 3 | Complete |
| CART-04 | Phase 3 | Complete |
| ORDR-01 | Phase 4 | Complete |
| ORDR-02 | Phase 4 | Complete |
| ORDR-03 | Phase 4 | Complete |
| ORDR-04 | Phase 5 | Complete |
| ORDR-05 | Phase 5 | Complete |

**Coverage:**
- v1 requirements: 24 total
- Mapped to phases: 24
- Unmapped: 0 ✓

---
*Requirements defined: 2026-03-17*
*Last updated: 2026-03-17 after roadmap creation*

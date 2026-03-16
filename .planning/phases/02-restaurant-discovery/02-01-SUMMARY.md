---
phase: 02-restaurant-discovery
plan: 01
subsystem: api
tags: [zod, got, nock, vitest, config]

# Dependency graph
requires:
  - phase: 01-infrastructure
    provides: "HTTP client factory, config store, Signer interface, Session types"
provides:
  - "MeituanAddressSchema and RestaurantSchema Zod schemas in types.ts"
  - "Three endpoint constants (addressList, restaurantSearch, restaurantDetail) in endpoints.ts"
  - "ConfigSchema extended with 5 activeAddress fields"
  - "fetchAddresses() — calls address list API, parses with Zod, returns MeituanAddress[]"
  - "setActiveAddress() — persists address id, label, lat, lng, cityId to config"
  - "getActiveAddress() — returns ActiveAddress or null from config"
affects: [02-restaurant-discovery, 03-ordering]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Zod schemas for each API response shape (discriminated by code field)"
    - "Service layer imports client + schema, throws on non-zero code, returns typed data"
    - "Config layer stores active context for subsequent commands"
    - "nock-mocked HTTP in service tests (no real session needed)"

key-files:
  created:
    - src/services/address.ts
    - src/services/address.test.ts
  modified:
    - src/client/types.ts
    - src/client/endpoints.ts
    - src/config/config.ts
    - src/config/config.test.ts

key-decisions:
  - "Endpoint paths (waimai/address/list etc.) are LOW confidence placeholders per RESEARCH.md — one-line change when live interception reveals real paths"
  - "id fields use z.union([z.string(), z.number()]).transform(String) to handle numeric or string IDs from API"
  - "activeAddress config fields persist full address context (id, label, lat, lng, cityId) enabling stateless subsequent commands"

patterns-established:
  - "Phase 2 service pattern: import typed client + Zod schema, call endpoint, parse, check code !== 0, return data or []"
  - "Config persistence pattern: setActive* writes all context fields, getActive* returns null when primary ID is empty"

requirements-completed: [DISC-01, DISC-02]

# Metrics
duration: 6min
completed: 2026-03-17
---

# Phase 2 Plan 01: Shared Contracts and Address Service Summary

**Zod address/restaurant schemas, three endpoint constants, 5 activeAddress config fields, and full address service (fetch/set/get) with nock-based TDD**

## Performance

- **Duration:** ~6 min
- **Started:** 2026-03-16T22:13:20Z
- **Completed:** 2026-03-16T22:19:00Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Extended types.ts with MeituanAddressSchema, RestaurantSchema, and three response schemas using defensive .optional() on non-identity fields
- Added three endpoint constants (addressList, restaurantSearch, restaurantDetail) as one-line-change placeholders per RESEARCH.md LOW confidence
- Extended ConfigSchema with 5 activeAddress fields and defaults; added config test for new defaults
- Implemented address service: fetchAddresses (HTTP + Zod parse + error throw), setActiveAddress (config persist), getActiveAddress (config read or null)
- All 52 tests pass (up from 45 baseline); TypeScript compiles cleanly

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend shared contracts** - `8458f6b` (feat)
2. **Task 2: Address service with TDD** - `8618cc5` (feat)

_Note: TDD tasks — test written first (RED), implementation added (GREEN), no separate REFACTOR commit needed._

## Files Created/Modified
- `src/client/types.ts` - Added MeituanAddressSchema, RestaurantSchema, AddressListResponseSchema, RestaurantListResponseSchema, RestaurantDetailResponseSchema
- `src/client/endpoints.ts` - Added addressList, restaurantSearch, restaurantDetail endpoint constants
- `src/config/config.ts` - Extended ConfigSchema and defaults with 5 activeAddress fields
- `src/config/config.test.ts` - Added test for activeAddress defaults
- `src/services/address.ts` - New: fetchAddresses, setActiveAddress, getActiveAddress, ActiveAddress interface
- `src/services/address.test.ts` - New: 6 TDD tests with nock-mocked HTTP

## Decisions Made
- Endpoint paths are LOW confidence placeholders (per RESEARCH.md) — designed for one-line replacement once live traffic interception confirms real paths
- `id` fields use `z.union([z.string(), z.number()]).transform(String)` to handle Meituan's inconsistent ID typing
- Full address context stored in config (not just ID) so subsequent commands (restaurant search, etc.) can read lat/lng/cityId without re-fetching

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed TypeScript strict array index error in test**
- **Found during:** Task 2 (address service TDD)
- **Issue:** `addresses[0].id` fails TypeScript strict mode — array indexing returns `T | undefined`
- **Fix:** Extracted `const first = addresses[0]` and used optional chaining `first?.id`
- **Files modified:** src/services/address.test.ts
- **Verification:** `npx tsc --noEmit` exits 0
- **Committed in:** 8618cc5 (Task 2 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - TypeScript strict array index)
**Impact on plan:** Minor test code fix for type safety. No scope creep.

## Issues Encountered
None.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All Phase 2 type contracts are in place (schemas, endpoints, config)
- Address service ready for use by restaurant search commands
- Endpoint paths need live traffic interception to confirm — see RESEARCH.md and existing blocker in STATE.md

---
*Phase: 02-restaurant-discovery*
*Completed: 2026-03-17*

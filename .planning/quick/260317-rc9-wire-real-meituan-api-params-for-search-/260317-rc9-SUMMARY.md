---
phase: quick-rc9
plan: "01"
subsystem: api-client
tags: [api-params, endpoints, menu, cart, order, types]
dependency_graph:
  requires: []
  provides: [correct-api-params, categorized-menu, cart-location, order-post]
  affects: [src/client/endpoints.ts, src/client/types.ts, src/services/menu.ts, src/services/cart.ts, src/services/order.ts, src/services/restaurant.ts]
tech_stack:
  added: []
  patterns: [food_spu_tags categorized menu, form-encoded POST body, lat*1e6 integer coords, stateless cart calculateprice]
key_files:
  created: []
  modified:
    - src/client/endpoints.ts
    - src/client/types.ts
    - src/services/restaurant.ts
    - src/services/menu.ts
    - src/services/cart.ts
    - src/services/order.ts
    - src/services/menu.test.ts
    - src/services/cart.test.ts
    - src/services/order.test.ts
    - src/commands/waimai.test.ts
decisions:
  - "menuCategories uses openapi/v1/poi/food (categorized, food_spu_tags[]) not openh5/v2/poi/food/collect (flat recommended items)"
  - "cartRemove/cartClear removed — research confirmed these endpoints do not exist; all cart ops go through calculateprice"
  - "cart POST body now includes complete data JSON with extra_info, shopping_cart_poi_param, goods_coupon_view_id etc per RESEARCH.md Section 8"
  - "getOrderStatus switched from GET to POST with form-encoded body (optimus_code, uuid etc) matching RESEARCH.md Section 9"
  - "getRestaurantMenu returns real category names from tag.name (e.g. 招牌菜, 配菜) instead of raw tag IDs"
metrics:
  duration: 565s
  completed_date: "2026-03-17"
  tasks_completed: 3
  files_modified: 10
---

# Quick Task rc9: Wire Real Meituan API Params for Search

## One-liner

All service layers updated with exact POST body parameters from live traffic research: categorized menu via `openapi/v1/poi/food`, cart location coords added, order status switched to POST, dead `cartRemove`/`cartClear` endpoints removed.

## What Was Built

### Task 1: Endpoints and Types (commit 08a64bb)

**endpoints.ts:**
- Removed `cartRemove` and `cartClear` — confirmed nonexistent via live traffic interception
- Added `menuCategories: 'openapi/v1/poi/food'` — returns full categorized `food_spu_tags` structure
- Renamed `cartAdd`/`cartGet` to single `cartCalculate: 'openh5/v6/shoppingcart/wm/calculateprice'`
- Added `searchSuggest: 'openh5/search/suggestv8'` for future autocomplete

**types.ts:**
- Added `MenuSkuSchema`, `MenuSpuSchema`, `FoodSpuTagSchema` for categorized menu parsing
- Added `CategorizedMenuResponseSchema` for `openapi/v1/poi/food` response
- Extended `CalculatePriceResponseSchema` with `origin_total_price`, `discount_price`, `threshold_price`, `shipping_fee_tip`, `wm_poi_id`
- Added `total_price` and `price` optional fields to `CartProductSchema` (present in response, not request)

### Task 2: Service Layer Updates (commit 4e205ee)

**restaurant.ts:** Added 6 optional params that real browser sends: `wm_appversion`, `wm_dversion`, `personalized`, `search_cursor`, `search_page_type`, `category_type`

**menu.ts:** Completely rewritten to use `openapi/v1/poi/food`:
- Full POST body with 20 params including `geoType`, `platform`, `partner`, `riskLevel`, `optimusCode`, lat/lng coords
- `getMenuItems` flattens `food_spu_tags[].spus[]` into a single array with `tag` preserved per item
- `getRestaurantMenu` returns `{ name: tagName, items: [] }` using real category names
- Both functions import `getActiveAddress()` for lat/lng (falls back to `'0'` if no active address)

**cart.ts:**
- Added `getActiveAddress` import for location params
- `buildCalculateBody` now sends `wm_latitude`, `wm_longitude`, `wm_actual_latitude`, `wm_actual_longitude`
- Complete `data` JSON includes `extra_info: ''`, `has_required_tag: false`, `poi_sp_type: 0`, `shopping_cart_poi_param: { orderType: { businessBrandId: '0' } }`, `link_identifier_info: ''`, `support_multi_item_coupon: 0`, `activity_callback_Info: ''`
- Each product_list item now includes `goods_coupon_view_id: ''`, `spu_coupon_view_ids: []`, `sku_coupon_view_ids: []`
- Renamed `endpoints.cartAdd` → `endpoints.cartCalculate`

**order.ts:**
- Added `config` import
- `getOrderStatus` rewritten from `client.get()` to `client.post()` with form-encoded body: `optimus_code`, `optimus_risk_level`, `wmUuidDeregistration`, `wmUserIdDeregistration`, `openh5_uuid`, `uuid`

### Task 3: Test Updates (commit 419788e)

**menu.test.ts:** Completely rewritten:
- All nock interceptors use `post(/openapi\/v1\/poi\/food$/)` regex (exact match, not `/food/scheme`)
- Mock responses use `food_spu_tags` categorized shape with two categories (招牌菜, 配菜)
- Config mock includes `activeAddressLat`/`activeAddressLng` for `getActiveAddress()`
- `getMenuItems` tests assert flat items with `tag` field from their parent category
- `getRestaurantMenu` tests assert real category names (`招牌菜`, `配菜`) not raw tag IDs

**cart.test.ts:**
- Config mock extended with address coordinates (`activeAddressLat: 22.719432`, `activeAddressLng: 113.827272`)
- Body assertion test updated to check `'wm_latitude' in body`

**order.test.ts:**
- All three `getOrderStatus` tests changed from `nock.get()` to `nock.post()` with body matcher `'optimus_code' in body && 'uuid' in body`
- Removed `.query({ orderId: '...' })` (real API doesn't take orderId as query param)

**waimai.test.ts:**
- `sampleCategories` mock updated to include all `MenuSpuItem` required fields (`tag`, `unit`, `picture`, `month_saled`, `skus`)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] waimai.test.ts TypeScript error from MenuSpuItem type mismatch**
- **Found during:** Task 3 — TypeScript compilation
- **Issue:** `sampleCategories` in `waimai.test.ts` used old `MenuItem` shape missing `tag`, `unit`, `picture`, `month_saled`, `skus` fields required by new `MenuSpuItem` interface
- **Fix:** Updated `sampleCategories` items to include all required `MenuSpuItem` fields (with `undefined` for optional ones)
- **Files modified:** `src/commands/waimai.test.ts`
- **Commit:** 419788e

## Verification Results

- `npx tsc --noEmit` — 0 errors
- `npx vitest run` — 150/150 tests pass, 14/14 test suites pass
- `grep -r 'cartRemove\|cartClear' src/` — 0 matches
- `grep 'openapi/v1/poi/food' src/client/endpoints.ts` — `menuCategories: 'openapi/v1/poi/food'`
- `grep 'wm_latitude' src/services/cart.ts` — `wm_latitude: lat`

## Self-Check: PASSED

All modified files exist. All task commits verified:
- 08a64bb: feat(rc9-01): update endpoints and types for real Meituan API shapes
- 4e205ee: feat(rc9-01): update service layers to use real Meituan API parameters
- 419788e: test(rc9-01): update test files for new API shapes and endpoints

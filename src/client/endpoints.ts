export const MEITUAN_BASE_URL = 'https://i.waimai.meituan.com';

// Common query params appended to all API requests
export function commonQueryParams(): Record<string, string> {
  return {
    _: String(Date.now()),
    yodaReady: 'h5',
    csecplatform: '4',
    csecversion: '4.2.0',
  };
}

// API path builders — confirmed via live traffic interception 2026-03-17
export const endpoints = {
  // Phase 2 — CONFIRMED
  addressList: 'openh5/address/list',
  restaurantSearch: 'openh5/search/globalpage',       // CONFIRMED via traffic intercept
  restaurantDetail: 'openh5/search/globalpage',       // no separate detail endpoint, same as search
  searchSuggest: 'openh5/search/suggestv8',           // CONFIRMED — autocomplete
  // Phase 3 — CONFIRMED via traffic intercept
  menuCategories: 'openapi/v1/poi/food',              // CONFIRMED — categorized menu (food_spu_tags)
  menuDetail: 'openh5/v2/poi/food/collect',           // CONFIRMED — flat item array, not categories
  cartCalculate: 'openh5/v6/shoppingcart/wm/calculateprice', // CONFIRMED — only cart endpoint
  // Phase 4 — LOW confidence placeholders
  orderPlace: 'openh5/order/create',
  orderStatus: 'openh5/order/manager/v3/myuncompleteorder',
  // Phase 5 — LOW confidence placeholders
  orderHistory: 'openh5/order/detail',
  couponApply: 'openh5/coupon/apply',
} as const;

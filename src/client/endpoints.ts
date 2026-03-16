export const MEITUAN_BASE_URL = 'https://h5.waimai.meituan.com';

// API path builders — expanded in Phase 2+
export const endpoints = {
  addressList: 'waimai/address/list',
  restaurantSearch: 'waimai/search/shoplist',
  restaurantDetail: 'waimai/shop/detail',
} as const;

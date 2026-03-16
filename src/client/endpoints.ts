export const MEITUAN_BASE_URL = 'https://h5.waimai.meituan.com';

// API path builders — expanded in Phase 2+
export const endpoints = {
  // Phase 2
  addressList: 'waimai/address/list',
  restaurantSearch: 'waimai/search/shoplist',
  restaurantDetail: 'waimai/shop/detail',
  // Phase 3 — LOW confidence placeholders, one-line change when live interception confirms real paths
  menuDetail: 'waimai/shop/foods',
  cartGet: 'waimai/cart/detail',
  cartAdd: 'waimai/cart/add',
  cartRemove: 'waimai/cart/remove',
  cartClear: 'waimai/cart/clear',
  // Phase 4 — LOW confidence placeholders, one-line change when live interception confirms real paths
  orderPlace: 'waimai/order/create',
  orderStatus: 'waimai/order/status',
  // Phase 5 — LOW confidence placeholders, one-line change when live interception confirms real paths
  orderHistory: 'waimai/order/detail',
} as const;

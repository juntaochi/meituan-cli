import { z } from 'zod';

/**
 * Generic Meituan API response wrapper.
 * Real API returns code as number OR string (e.g. "0", "2001").
 * code=0 means success. Non-zero codes are errors.
 */
export const MeituanResponseSchema = z.object({
  code: z.union([z.number(), z.string()]).transform(Number),
  data: z.unknown(),
  msg: z.string().optional(),
});

export type MeituanResponse = z.infer<typeof MeituanResponseSchema>;

/** Known session-expiry error codes from Meituan H5 API.
 * Note: code=1 means "通用参数不合法" (invalid params), NOT session expired. */
export const SESSION_EXPIRED_CODES = [401, 10001] as const;

// --- Phase 2: Restaurant Discovery schemas ---

// Matches real Meituan API response: addressId, poi, lat/lng as integers (×1e-6 for degrees)
export const MeituanAddressSchema = z.object({
  addressId: z.number(),
  poi: z.string().optional(),
  address: z.string(),
  lat: z.number(),
  lng: z.number(),
  name: z.string().optional(),
  phone: z.string().optional(),
  isDefault: z.number().optional(),
}).passthrough().transform((a) => ({
  id: String(a.addressId),
  label: a.poi ?? '',
  address: a.address,
  latitude: a.lat / 1e6,
  longitude: a.lng / 1e6,
  cityId: undefined as number | undefined,
  name: a.name,
  phone: a.phone,
  isDefault: a.isDefault,
}));
export type MeituanAddress = z.infer<typeof MeituanAddressSchema>;

export const AddressListResponseSchema = z.object({
  code: z.union([z.number(), z.string()]).transform(Number),
  data: z.object({ list: z.array(MeituanAddressSchema) }).optional(),
  msg: z.string().optional(),
});

/**
 * Restaurant shape after parsing real API search results.
 * The raw API returns fields like poi_id_str, wm_poi_score, etc. inside
 * a JSON string_data blob — the service layer parses and maps to this schema.
 */
export const RestaurantSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  rating: z.number().optional(),
  distance: z.string().optional(),
  deliveryTime: z.string().optional(),
  shippingFee: z.string().optional(),
  monthSales: z.string().optional(),
  minOrderAmount: z.number().optional(),
  deliveryFee: z.number().optional(),
});
export type Restaurant = z.infer<typeof RestaurantSchema>;

/**
 * Real Meituan search response: POST openh5/search/globalpage
 * { code: 0|"0", data: { module_list: [...] } }
 * Each module has string_data (JSON string) with shop fields.
 */
export const RestaurantListResponseSchema = z.object({
  code: z.union([z.number(), z.string()]).transform(Number),
  data: z.object({
    module_list: z.array(z.object({
      string_data: z.string().optional(),
    }).passthrough()).optional(),
  }).optional(),
  msg: z.string().optional(),
});

export const RestaurantDetailResponseSchema = z.object({
  code: z.union([z.number(), z.string()]).transform(Number),
  data: RestaurantSchema.optional(),
  msg: z.string().optional(),
});

// --- Phase 3: Menu & Cart schemas ---

/**
 * Real Meituan menu item from POST openh5/v2/poi/food/collect.
 * Data is a FLAT array of items (not grouped by category).
 * Each item has skus array with pricing info.
 */
export const MenuItemSkuSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  spec: z.string().optional(),
  price: z.number(),
  stock: z.number().optional(),
}).passthrough();
export type MenuItemSku = z.infer<typeof MenuItemSkuSchema>;

export const MenuItemSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  min_price: z.number(),
  unit: z.string().optional(),
  description: z.string().optional(),
  picture: z.string().optional(),
  month_saled: z.number().optional(),
  tag: z.string().optional(),
  skus: z.array(MenuItemSkuSchema).optional(),
}).passthrough();
export type MenuItem = z.infer<typeof MenuItemSchema>;

/**
 * Kept for backward compatibility with waimai.ts menu command display.
 * The real API does not use categories — items are flat.
 * The service may group by tag if needed.
 */
export const MenuCategorySchema = z.object({
  name: z.string(),
  items: z.array(MenuItemSchema),
}).passthrough();
export type MenuCategory = z.infer<typeof MenuCategorySchema>;

export const MenuResponseSchema = z.object({
  code: z.union([z.number(), z.string()]).transform(Number),
  data: z.array(MenuItemSchema).optional(),
  msg: z.string().optional(),
});

/**
 * Categorized menu schemas for POST openapi/v1/poi/food.
 * The response contains food_spu_tags[].spus[] structure.
 */
export const MenuSkuSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(Number),
  spec: z.string().optional(),
  price: z.number(),
  origin_price: z.number().optional(),
  box_num: z.number().optional(),
  box_price: z.number().optional(),
  min_order_count: z.number().optional(),
  status: z.number().optional(),
  stock: z.number().optional(),
}).passthrough();
export type MenuSku = z.infer<typeof MenuSkuSchema>;

export const MenuSpuSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(Number),
  name: z.string(),
  min_price: z.number(),
  unit: z.string().optional(),
  description: z.string().optional(),
  picture: z.string().optional(),
  month_saled: z.number().optional(),
  status: z.number().optional(),
  skus: z.array(MenuSkuSchema).optional(),
}).passthrough();
export type MenuSpu = z.infer<typeof MenuSpuSchema>;

export const FoodSpuTagSchema = z.object({
  tag: z.string(),
  name: z.string(),
  type: z.number().optional(),
  sequence: z.number().optional(),
  spus: z.array(MenuSpuSchema),
}).passthrough();
export type FoodSpuTag = z.infer<typeof FoodSpuTagSchema>;

export const CategorizedMenuResponseSchema = z.object({
  code: z.union([z.number(), z.string()]).transform(Number),
  data: z.object({
    food_spu_tags: z.array(FoodSpuTagSchema).optional(),
  }).passthrough().optional(),
  msg: z.string().optional(),
});

/**
 * Cart product item as sent/received from the calculateprice API.
 * The real API uses spu_id/sku_id/name/origin_price/count/spec/tag etc.
 */
export const CartProductSchema = z.object({
  spu_id: z.union([z.string(), z.number()]).transform(Number),
  sku_id: z.union([z.string(), z.number()]).transform(Number),
  name: z.string(),
  origin_price: z.number(),
  count: z.number(),
  spec: z.string().optional(),
  tag: z.string().optional(),
  cart_id: z.number().optional(),
  box_price: z.number().optional(),
  box_num: z.number().optional(),
  modify_type: z.number().optional(),
  modify_count: z.number().optional(),
  total_price: z.number().optional(),
  price: z.number().optional(),
  attrs: z.array(z.object({
    id: z.union([z.string(), z.number()]).transform(Number),
    value: z.string(),
  }).passthrough()).optional(),
}).passthrough();
export type CartProduct = z.infer<typeof CartProductSchema>;

/**
 * Backward-compatible CartItem — the CLI display layer uses these field names.
 * We map from the real CartProduct in the service layer.
 */
export const CartItemSchema = z.object({
  itemId: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  qty: z.number(),
  unitPrice: z.number(),
}).passthrough();
export type CartItem = z.infer<typeof CartItemSchema>;

export const CartSummarySchema = z.object({
  items: z.array(CartItemSchema),
  subtotal: z.number(),
  deliveryFee: z.number(),
  total: z.number(),
}).passthrough();
export type CartSummary = z.infer<typeof CartSummarySchema>;

/**
 * Real calculateprice response shape.
 * { code: 0, data: { total_price: N, cart_info: [{ product_list: [...] }], tip_info: {...} } }
 */
export const CalculatePriceResponseSchema = z.object({
  code: z.union([z.number(), z.string()]).transform(Number),
  data: z.object({
    wm_poi_id: z.number().optional(),
    total_price: z.number().optional(),
    origin_total_price: z.number().optional(),
    discount_price: z.number().optional(),
    threshold_price: z.number().optional(),
    shipping_fee_tip: z.string().optional(),
    cart_info: z.array(z.object({
      cart_id: z.number().optional(),
      product_list: z.array(CartProductSchema).optional(),
    }).passthrough()).optional(),
    tip_info: z.unknown().optional(),
  }).passthrough().optional(),
  msg: z.string().optional(),
});

/** Legacy CartResponseSchema kept for order/coupon tests that still use it */
export const CartResponseSchema = z.object({
  code: z.union([z.number(), z.string()]).transform(Number),
  data: CartSummarySchema.optional(),
  msg: z.string().optional(),
});

// --- Phase 4: Ordering & Tracking schemas ---

export const OrderResultSchema = z.object({
  orderId: z.union([z.string(), z.number()]).transform(String),
  estimatedDeliveryTime: z.number().optional(),
  paymentMethod: z.string().optional(),
}).passthrough();
export type OrderResult = z.infer<typeof OrderResultSchema>;

export const OrderResponseSchema = z.object({
  code: z.number(),
  data: OrderResultSchema.optional(),
  msg: z.string().optional(),
});

export const OrderStatusSchema = z.object({
  orderId: z.union([z.string(), z.number()]).transform(String),
  status: z.string(),
  statusLabel: z.string().optional(),
  estimatedDeliveryTime: z.number().optional(),
  updatedAt: z.string().optional(),
}).passthrough();
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const OrderStatusResponseSchema = z.object({
  code: z.number(),
  data: OrderStatusSchema.optional(),
  msg: z.string().optional(),
});

// --- Phase 5: Reorder & Coupon schemas ---

export const OrderHistoryItemSchema = z.object({
  orderId: z.union([z.string(), z.number()]).transform(String),
  restaurantId: z.union([z.string(), z.number()]).transform(String),
  restaurantName: z.string().optional(),
  items: z.array(z.object({
    itemId: z.union([z.string(), z.number()]).transform(String),
    name: z.string(),
    qty: z.number(),
    unitPrice: z.number(),
  })),
  total: z.number().optional(),
  createdAt: z.string().optional(),
}).passthrough();
export type OrderHistoryItem = z.infer<typeof OrderHistoryItemSchema>;

export const OrderHistoryResponseSchema = z.object({
  code: z.number(),
  data: OrderHistoryItemSchema.optional(),
  msg: z.string().optional(),
});

// --- Phase 5 Plan 02: Coupon schemas ---

export const CouponResultSchema = z.object({
  couponCode: z.string(),
  description: z.string().optional(),
  discount: z.number(),
  adjustedTotal: z.number(),
  minOrderAmount: z.number().optional(),
  expiresAt: z.string().optional(),
}).passthrough();
export type CouponResult = z.infer<typeof CouponResultSchema>;

export const CouponResponseSchema = z.object({
  code: z.number(),
  data: CouponResultSchema.optional(),
  msg: z.string().optional(),
});

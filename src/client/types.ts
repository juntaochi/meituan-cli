import { z } from 'zod';

/**
 * Generic Meituan API response wrapper.
 * Most H5 API endpoints return { code: number, data: T, msg: string }.
 * code=0 means success. Non-zero codes are errors.
 */
export const MeituanResponseSchema = z.object({
  code: z.number(),
  data: z.unknown(),
  msg: z.string().optional(),
});

export type MeituanResponse = z.infer<typeof MeituanResponseSchema>;

/** Known session-expiry error codes from Meituan H5 API */
export const SESSION_EXPIRED_CODES = [1, 401, 10001] as const;

// --- Phase 2: Restaurant Discovery schemas ---

export const MeituanAddressSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  label: z.string().optional(),
  address: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  cityId: z.number().optional(),
});
export type MeituanAddress = z.infer<typeof MeituanAddressSchema>;

export const AddressListResponseSchema = z.object({
  code: z.number(),
  data: z.object({ list: z.array(MeituanAddressSchema) }).optional(),
  msg: z.string().optional(),
});

export const RestaurantSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  rating: z.number().optional(),
  deliveryFee: z.number().optional(),
  minOrderAmount: z.number().optional(),
  deliveryTime: z.number().optional(),
  distance: z.number().optional(),
});
export type Restaurant = z.infer<typeof RestaurantSchema>;

export const RestaurantListResponseSchema = z.object({
  code: z.number(),
  data: z.object({ shopList: z.array(RestaurantSchema) }).optional(),
  msg: z.string().optional(),
});

export const RestaurantDetailResponseSchema = z.object({
  code: z.number(),
  data: RestaurantSchema.optional(),
  msg: z.string().optional(),
});

// --- Phase 3: Menu & Cart schemas ---

export const MenuItemSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  price: z.number(),
  description: z.string().optional(),
}).passthrough();
export type MenuItem = z.infer<typeof MenuItemSchema>;

export const MenuCategorySchema = z.object({
  name: z.string(),
  items: z.array(MenuItemSchema),
}).passthrough();
export type MenuCategory = z.infer<typeof MenuCategorySchema>;

export const MenuResponseSchema = z.object({
  code: z.number(),
  data: z.object({
    categories: z.array(MenuCategorySchema),
  }).optional(),
  msg: z.string().optional(),
});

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

export const CartResponseSchema = z.object({
  code: z.number(),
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

import { endpoints } from '../client/endpoints.js';
import { CartResponseSchema } from '../client/types.js';
import type { CartSummary } from '../client/types.js';
import type { createHttpClient } from '../client/http.js';

export type { CartSummary };

export interface CartAddParams {
  restaurantId: string;
  itemId: string;
  qty: number;
  addressId: string;
}

export async function addToCart(
  client: ReturnType<typeof createHttpClient>,
  params: CartAddParams
): Promise<CartSummary> {
  const raw = await client.post(endpoints.cartAdd, {
    json: {
      restaurantId: params.restaurantId,
      itemId: params.itemId,
      qty: params.qty,
      addressId: params.addressId,
    },
  }).json();
  const parsed = CartResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Cart add failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  if (!parsed.data) {
    throw new Error('Cart add returned no data');
  }
  return parsed.data;
}

export async function getCart(
  client: ReturnType<typeof createHttpClient>,
  restaurantId: string
): Promise<CartSummary> {
  const raw = await client.get(endpoints.cartGet, {
    searchParams: { restaurantId },
  }).json();
  const parsed = CartResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Cart fetch failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  return parsed.data ?? { items: [], subtotal: 0, deliveryFee: 0, total: 0 };
}

export async function removeFromCart(
  client: ReturnType<typeof createHttpClient>,
  restaurantId: string,
  itemId: string
): Promise<CartSummary> {
  const raw = await client.post(endpoints.cartRemove, {
    json: { restaurantId, itemId },
  }).json();
  const parsed = CartResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Cart remove failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  if (!parsed.data) {
    throw new Error('Cart remove returned no data');
  }
  return parsed.data;
}

export async function clearCart(
  client: ReturnType<typeof createHttpClient>,
  restaurantId: string
): Promise<CartSummary> {
  const raw = await client.post(endpoints.cartClear, {
    json: { restaurantId },
  }).json();
  const parsed = CartResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Cart clear failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  return parsed.data ?? { items: [], subtotal: 0, deliveryFee: 0, total: 0 };
}

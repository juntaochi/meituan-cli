import { endpoints } from '../client/endpoints.js';
import { OrderResponseSchema, OrderStatusResponseSchema, OrderHistoryResponseSchema } from '../client/types.js';
import type { OrderResult, OrderStatus, OrderHistoryItem } from '../client/types.js';
import type { createHttpClient } from '../client/http.js';
import { addToCart, clearCart } from './cart.js';

export type { OrderResult, OrderStatus, OrderHistoryItem };

export interface OrderPlaceParams {
  restaurantId: string;
  addressId: string;
  // Optional checkout token field for future CSRF-equivalent token support (Pitfall 1)
  checkoutToken?: string;
}

export async function placeOrder(
  client: ReturnType<typeof createHttpClient>,
  params: OrderPlaceParams
): Promise<OrderResult> {
  const body: Record<string, string> = {
    restaurantId: params.restaurantId,
    addressId: params.addressId,
  };
  if (params.checkoutToken) {
    body.checkoutToken = params.checkoutToken;
  }
  const raw = await client.post(endpoints.orderPlace, { json: body }).json();
  const parsed = OrderResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Order placement failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  if (!parsed.data) {
    throw new Error('Order placement returned no data');
  }
  return parsed.data;
}

export async function getOrderStatus(
  client: ReturnType<typeof createHttpClient>,
  orderId: string
): Promise<OrderStatus> {
  const raw = await client.get(endpoints.orderStatus, {
    searchParams: { orderId },
  }).json();
  const parsed = OrderStatusResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Order status fetch failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  return parsed.data ?? { orderId, status: 'unknown' };
}

export async function getOrderHistory(
  client: ReturnType<typeof createHttpClient>,
  orderId: string
): Promise<OrderHistoryItem> {
  const raw = await client.get(endpoints.orderHistory, {
    searchParams: { orderId },
  }).json();
  const parsed = OrderHistoryResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Order history fetch failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  if (!parsed.data) {
    throw new Error('Order history returned no data');
  }
  return parsed.data;
}

export interface ReorderResult {
  added: Array<{ itemId: string; name: string; qty: number }>;
  unavailable: string[];
}

export async function reorderFromHistory(
  client: ReturnType<typeof createHttpClient>,
  orderId: string,
  restaurantId: string,
  addressId: string
): Promise<ReorderResult> {
  const history = await getOrderHistory(client, orderId);
  // Clear existing cart before repopulating
  await clearCart(client, restaurantId);

  const added: Array<{ itemId: string; name: string; qty: number }> = [];
  const unavailable: string[] = [];

  for (const item of history.items) {
    try {
      await addToCart(client, {
        restaurantId,
        itemId: item.itemId,
        qty: item.qty,
        addressId,
      });
      added.push({ itemId: item.itemId, name: item.name, qty: item.qty });
    } catch {
      unavailable.push(item.name);
    }
  }

  return { added, unavailable };
}

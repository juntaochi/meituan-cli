import { endpoints } from '../client/endpoints.js';
import { OrderResponseSchema, OrderStatusResponseSchema, OrderHistoryResponseSchema } from '../client/types.js';
import type { OrderResult, OrderStatus, OrderHistoryItem } from '../client/types.js';
import type { ApiClient } from '../client/api-client.js';
import { config } from '../config/config.js';
import { addToCart, clearCart } from './cart.js';

export type { OrderResult, OrderStatus, OrderHistoryItem };

export interface OrderPlaceParams {
  restaurantId: string;
  addressId: string;
  // Optional checkout token field for future CSRF-equivalent token support (Pitfall 1)
  checkoutToken?: string;
}

export async function placeOrder(
  client: ApiClient,
  params: OrderPlaceParams
): Promise<OrderResult> {
  const body: Record<string, string> = {
    restaurantId: params.restaurantId,
    addressId: params.addressId,
  };
  if (params.checkoutToken) {
    body.checkoutToken = params.checkoutToken;
  }
  const raw = await client.post(endpoints.orderPlace, {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }).json();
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
  client: ApiClient,
  orderId: string
): Promise<OrderStatus> {
  const uuid = config.get('deviceId');
  const body = new URLSearchParams({
    optimus_code: '10',
    optimus_risk_level: '71',
    wmUuidDeregistration: '0',
    wmUserIdDeregistration: '0',
    openh5_uuid: uuid,
    uuid,
  });
  const raw = await client.post(endpoints.orderStatus, {
    body: body.toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  }).json();
  const parsed = OrderStatusResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Order status fetch failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  return parsed.data ?? { orderId, status: 'unknown' };
}

export async function getOrderHistory(
  client: ApiClient,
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
  client: ApiClient,
  orderId: string,
  restaurantId: string,
  _addressId: string
): Promise<ReorderResult> {
  const history = await getOrderHistory(client, orderId);
  // Clear existing cart before repopulating
  await clearCart(client, restaurantId);

  const added: Array<{ itemId: string; name: string; qty: number }> = [];
  const unavailable: string[] = [];

  for (const item of history.items) {
    try {
      await addToCart(client, {
        poiIdStr: restaurantId,
        spuId: Number(item.itemId),
        skuId: Number(item.itemId), // best-effort: use itemId as skuId for reorder
        name: item.name,
        price: item.unitPrice,
        count: item.qty,
      });
      added.push({ itemId: item.itemId, name: item.name, qty: item.qty });
    } catch {
      unavailable.push(item.name);
    }
  }

  return { added, unavailable };
}

import { endpoints } from '../client/endpoints.js';
import { OrderResponseSchema, OrderStatusResponseSchema } from '../client/types.js';
import type { OrderResult, OrderStatus } from '../client/types.js';
import type { createHttpClient } from '../client/http.js';

export type { OrderResult, OrderStatus };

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

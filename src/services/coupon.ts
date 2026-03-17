import { endpoints } from '../client/endpoints.js';
import { CouponResponseSchema } from '../client/types.js';
import type { CouponResult } from '../client/types.js';
import type { ApiClient } from '../client/api-client.js';

export type { CouponResult };

export interface CouponApplyParams {
  couponCode: string;
  restaurantId: string;
}

export async function applyCoupon(
  client: ApiClient,
  params: CouponApplyParams
): Promise<CouponResult> {
  const raw = await client.post(endpoints.couponApply, {
    body: JSON.stringify({
      couponCode: params.couponCode,
      restaurantId: params.restaurantId,
    }),
    headers: { 'content-type': 'application/json' },
  }).json();
  const parsed = CouponResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Coupon application failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  if (!parsed.data) {
    throw new Error('Coupon application returned no data');
  }
  return parsed.data;
}

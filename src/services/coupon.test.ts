import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

const testClient = got.extend({ prefixUrl: MEITUAN_BASE_URL });

const COUPON_RESULT = {
  couponCode: 'SAVE10',
  description: '满30减10',
  discount: 10,
  adjustedTotal: 31,
  minOrderAmount: 30,
  expiresAt: '2026-04-01T00:00:00Z',
};

describe('applyCoupon', () => {
  beforeEach(() => { nock.cleanAll(); });
  afterEach(() => { nock.cleanAll(); });

  it('sends POST with couponCode and restaurantId and returns CouponResult', async () => {
    const { applyCoupon } = await import('./coupon.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/coupon/apply', {
        couponCode: 'SAVE10',
        restaurantId: '123',
      })
      .reply(200, { code: 0, data: COUPON_RESULT });

    const result = await applyCoupon(testClient, {
      couponCode: 'SAVE10',
      restaurantId: '123',
    });

    expect(result.couponCode).toBe('SAVE10');
    expect(result.discount).toBe(10);
    expect(result.adjustedTotal).toBe(31);
    expect(nock.isDone()).toBe(true);
  });

  it('throws on non-zero API code with error message', async () => {
    const { applyCoupon } = await import('./coupon.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/coupon/apply', {
        couponCode: 'EXPIRED',
        restaurantId: '123',
      })
      .reply(200, { code: 4001, msg: '优惠券已过期' });

    await expect(
      applyCoupon(testClient, { couponCode: 'EXPIRED', restaurantId: '123' })
    ).rejects.toThrow('优惠券已过期');
  });

  it('throws when data is absent from success response', async () => {
    const { applyCoupon } = await import('./coupon.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/coupon/apply', {
        couponCode: 'SAVE10',
        restaurantId: '123',
      })
      .reply(200, { code: 0 });

    await expect(
      applyCoupon(testClient, { couponCode: 'SAVE10', restaurantId: '123' })
    ).rejects.toThrow('Coupon application returned no data');
  });
});

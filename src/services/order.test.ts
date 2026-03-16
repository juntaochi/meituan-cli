// NEVER call real order endpoints in tests -- orders charge real money
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

const testClient = got.extend({ prefixUrl: MEITUAN_BASE_URL });

const ORDER_RESULT = {
  orderId: 'ORD-001',
  estimatedDeliveryTime: 35,
  paymentMethod: '微信支付',
};

const ORDER_STATUS = {
  orderId: 'ORD-001',
  status: 'preparing',
  statusLabel: '商家正在备餐',
  estimatedDeliveryTime: 25,
  updatedAt: '2026-03-17T12:00:00Z',
};

describe('placeOrder', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('sends POST with restaurantId and addressId and returns OrderResult', async () => {
    const { placeOrder } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/order/create', {
        restaurantId: '123',
        addressId: 'addr-1',
      })
      .reply(200, { code: 0, data: ORDER_RESULT });

    const result = await placeOrder(testClient, {
      restaurantId: '123',
      addressId: 'addr-1',
    });

    expect(result.orderId).toBe('ORD-001');
    expect(result.estimatedDeliveryTime).toBe(35);
    expect(nock.isDone()).toBe(true);
  });

  it('throws on non-zero API code with error message', async () => {
    const { placeOrder } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/order/create', {
        restaurantId: '123',
        addressId: 'addr-1',
      })
      .reply(200, { code: 5001, msg: '下单失败' });

    await expect(
      placeOrder(testClient, { restaurantId: '123', addressId: 'addr-1' })
    ).rejects.toThrow('下单失败');
  });

  it('throws when data is absent from success response', async () => {
    const { placeOrder } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/order/create', {
        restaurantId: '123',
        addressId: 'addr-1',
      })
      .reply(200, { code: 0 });

    await expect(
      placeOrder(testClient, { restaurantId: '123', addressId: 'addr-1' })
    ).rejects.toThrow('Order placement returned no data');
  });
});

describe('getOrderStatus', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('sends GET with orderId and returns OrderStatus', async () => {
    const { getOrderStatus } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/status')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 0, data: ORDER_STATUS });

    const result = await getOrderStatus(testClient, 'ORD-001');

    expect(result.status).toBe('preparing');
    expect(result.estimatedDeliveryTime).toBe(25);
    expect(nock.isDone()).toBe(true);
  });

  it('returns fallback unknown status when data missing', async () => {
    const { getOrderStatus } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/status')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 0 });

    const result = await getOrderStatus(testClient, 'ORD-001');

    expect(result.orderId).toBe('ORD-001');
    expect(result.status).toBe('unknown');
  });

  it('throws on non-zero API code', async () => {
    const { getOrderStatus } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/status')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 5002, msg: '查询失败' });

    await expect(
      getOrderStatus(testClient, 'ORD-001')
    ).rejects.toThrow('查询失败');
  });
});

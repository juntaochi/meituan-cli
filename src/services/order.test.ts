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

const ORDER_HISTORY = {
  orderId: 'ORD-001',
  restaurantId: '123',
  restaurantName: '火锅店A',
  items: [
    { itemId: '1001', name: '宫保鸡丁盖饭', qty: 2, unitPrice: 18 },
    { itemId: '1002', name: '鱼香肉丝盖饭', qty: 1, unitPrice: 16 },
  ],
  total: 52,
  createdAt: '2026-03-16T10:00:00Z',
};

const EMPTY_CART = { items: [], subtotal: 0, deliveryFee: 0, total: 0 };
const CART_WITH_ITEM = {
  items: [{ itemId: '1001', name: '宫保鸡丁盖饭', qty: 2, unitPrice: 18 }],
  subtotal: 36,
  deliveryFee: 5,
  total: 41,
};

describe('getOrderHistory', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('sends GET with orderId and returns OrderHistoryItem with items array', async () => {
    const { getOrderHistory } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/detail')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 0, data: ORDER_HISTORY });

    const result = await getOrderHistory(testClient, 'ORD-001');

    expect(result.orderId).toBe('ORD-001');
    expect(result.restaurantId).toBe('123');
    expect(result.items).toHaveLength(2);
    expect(result.items[0]!.name).toBe('宫保鸡丁盖饭');
    expect(nock.isDone()).toBe(true);
  });

  it('throws on non-zero API code with error message', async () => {
    const { getOrderHistory } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/detail')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 4001, msg: '订单不存在' });

    await expect(
      getOrderHistory(testClient, 'ORD-001')
    ).rejects.toThrow('订单不存在');
  });

  it('throws when data is missing from success response', async () => {
    const { getOrderHistory } = await import('./order.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/detail')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 0 });

    await expect(
      getOrderHistory(testClient, 'ORD-001')
    ).rejects.toThrow('Order history returned no data');
  });
});

describe('reorderFromHistory', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('clears cart, adds each item, returns all in added array', async () => {
    const { reorderFromHistory } = await import('./order.js');

    // getOrderHistory GET
    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/detail')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 0, data: ORDER_HISTORY });

    // clearCart POST
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/clear', { restaurantId: '123' })
      .reply(200, { code: 0, data: EMPTY_CART });

    // addToCart for item 1001
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/add', { restaurantId: '123', itemId: '1001', qty: 2, addressId: 'addr-1' })
      .reply(200, { code: 0, data: CART_WITH_ITEM });

    // addToCart for item 1002
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/add', { restaurantId: '123', itemId: '1002', qty: 1, addressId: 'addr-1' })
      .reply(200, { code: 0, data: CART_WITH_ITEM });

    const result = await reorderFromHistory(testClient, 'ORD-001', '123', 'addr-1');

    expect(result.added).toHaveLength(2);
    expect(result.unavailable).toHaveLength(0);
    expect(result.added[0]!.itemId).toBe('1001');
    expect(result.added[1]!.itemId).toBe('1002');
    expect(nock.isDone()).toBe(true);
  });

  it('handles partial failure — failed items go to unavailable, others still added', async () => {
    const { reorderFromHistory } = await import('./order.js');

    // getOrderHistory GET
    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/detail')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 0, data: ORDER_HISTORY });

    // clearCart POST
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/clear', { restaurantId: '123' })
      .reply(200, { code: 0, data: EMPTY_CART });

    // addToCart for item 1001 - succeeds
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/add', { restaurantId: '123', itemId: '1001', qty: 2, addressId: 'addr-1' })
      .reply(200, { code: 0, data: CART_WITH_ITEM });

    // addToCart for item 1002 - fails (item unavailable)
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/add', { restaurantId: '123', itemId: '1002', qty: 1, addressId: 'addr-1' })
      .reply(200, { code: 5010, msg: '商品已下架' });

    const result = await reorderFromHistory(testClient, 'ORD-001', '123', 'addr-1');

    expect(result.added).toHaveLength(1);
    expect(result.added[0]!.itemId).toBe('1001');
    expect(result.unavailable).toHaveLength(1);
    expect(result.unavailable[0]).toBe('鱼香肉丝盖饭');
    expect(nock.isDone()).toBe(true);
  });

  it('returns empty added array and all items in unavailable when all fail', async () => {
    const { reorderFromHistory } = await import('./order.js');

    // getOrderHistory GET
    nock(MEITUAN_BASE_URL)
      .get('/waimai/order/detail')
      .query({ orderId: 'ORD-001' })
      .reply(200, { code: 0, data: ORDER_HISTORY });

    // clearCart POST
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/clear', { restaurantId: '123' })
      .reply(200, { code: 0, data: EMPTY_CART });

    // addToCart for item 1001 - fails
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/add', { restaurantId: '123', itemId: '1001', qty: 2, addressId: 'addr-1' })
      .reply(200, { code: 5010, msg: '商品已下架' });

    // addToCart for item 1002 - fails
    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/add', { restaurantId: '123', itemId: '1002', qty: 1, addressId: 'addr-1' })
      .reply(200, { code: 5010, msg: '商品已下架' });

    const result = await reorderFromHistory(testClient, 'ORD-001', '123', 'addr-1');

    expect(result.added).toHaveLength(0);
    expect(result.unavailable).toHaveLength(2);
    expect(result.unavailable).toContain('宫保鸡丁盖饭');
    expect(result.unavailable).toContain('鱼香肉丝盖饭');
    expect(nock.isDone()).toBe(true);
  });
});

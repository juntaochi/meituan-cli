// NEVER call real cart endpoints in tests -- cart mutations touch real money
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

const testClient = got.extend({ prefixUrl: MEITUAN_BASE_URL });

const RESTAURANT_ID = '123';
const ADDRESS_ID = 'addr-1';
const TEST_ITEM = { itemId: '1001', name: '宫保鸡丁盖饭', qty: 2, unitPrice: 18 };
const CART_SUMMARY = { items: [TEST_ITEM], subtotal: 36, deliveryFee: 5, total: 41 };
const EMPTY_CART = { items: [], subtotal: 0, deliveryFee: 0, total: 0 };

describe('addToCart', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('sends POST with restaurantId, itemId, qty, addressId and returns CartSummary', async () => {
    const { addToCart } = await import('./cart.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/add', {
        restaurantId: RESTAURANT_ID,
        itemId: '1001',
        qty: 2,
        addressId: ADDRESS_ID,
      })
      .reply(200, { code: 0, data: CART_SUMMARY });

    const result = await addToCart(testClient, {
      restaurantId: RESTAURANT_ID,
      itemId: '1001',
      qty: 2,
      addressId: ADDRESS_ID,
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.itemId).toBe('1001');
    expect(result.items[0]?.name).toBe('宫保鸡丁盖饭');
    expect(result.subtotal).toBe(36);
    expect(result.deliveryFee).toBe(5);
    expect(result.total).toBe(41);
    expect(nock.isDone()).toBe(true);
  });

  it('throws on non-zero API code with error message', async () => {
    const { addToCart } = await import('./cart.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/add', {
        restaurantId: RESTAURANT_ID,
        itemId: '1001',
        qty: 2,
        addressId: ADDRESS_ID,
      })
      .reply(200, { code: 5001, msg: '加购失败，请重试' });

    await expect(
      addToCart(testClient, {
        restaurantId: RESTAURANT_ID,
        itemId: '1001',
        qty: 2,
        addressId: ADDRESS_ID,
      })
    ).rejects.toThrow('加购失败，请重试');
  });
});

describe('getCart', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('sends GET to /waimai/cart/detail?restaurantId and returns CartSummary with items/subtotal/deliveryFee/total', async () => {
    const { getCart } = await import('./cart.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/cart/detail')
      .query({ restaurantId: RESTAURANT_ID })
      .reply(200, { code: 0, data: CART_SUMMARY });

    const result = await getCart(testClient, RESTAURANT_ID);

    expect(result.items).toHaveLength(1);
    expect(result.subtotal).toBe(36);
    expect(result.deliveryFee).toBe(5);
    expect(result.total).toBe(41);
    expect(nock.isDone()).toBe(true);
  });

  it('returns empty cart (items:[], subtotal:0, deliveryFee:0, total:0) when data missing', async () => {
    const { getCart } = await import('./cart.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/cart/detail')
      .query({ restaurantId: RESTAURANT_ID })
      .reply(200, { code: 0 });

    const result = await getCart(testClient, RESTAURANT_ID);

    expect(result.items).toEqual([]);
    expect(result.subtotal).toBe(0);
    expect(result.deliveryFee).toBe(0);
    expect(result.total).toBe(0);
  });
});

describe('removeFromCart', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('sends POST to /waimai/cart/remove with {restaurantId, itemId} and returns updated CartSummary', async () => {
    const { removeFromCart } = await import('./cart.js');

    const updatedCart = { items: [], subtotal: 0, deliveryFee: 5, total: 5 };

    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/remove', { restaurantId: RESTAURANT_ID, itemId: '1001' })
      .reply(200, { code: 0, data: updatedCart });

    const result = await removeFromCart(testClient, RESTAURANT_ID, '1001');

    expect(result.items).toHaveLength(0);
    expect(result.subtotal).toBe(0);
    expect(nock.isDone()).toBe(true);
  });
});

describe('clearCart', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('sends POST to /waimai/cart/clear with {restaurantId} and returns empty CartSummary', async () => {
    const { clearCart } = await import('./cart.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/clear', { restaurantId: RESTAURANT_ID })
      .reply(200, { code: 0, data: EMPTY_CART });

    const result = await clearCart(testClient, RESTAURANT_ID);

    expect(result.items).toEqual([]);
    expect(result.subtotal).toBe(0);
    expect(result.deliveryFee).toBe(0);
    expect(result.total).toBe(0);
    expect(nock.isDone()).toBe(true);
  });

  it('throws on non-zero API code', async () => {
    const { clearCart } = await import('./cart.js');

    nock(MEITUAN_BASE_URL)
      .post('/waimai/cart/clear', { restaurantId: RESTAURANT_ID })
      .reply(200, { code: 5002, msg: '清空购物车失败' });

    await expect(clearCart(testClient, RESTAURANT_ID)).rejects.toThrow('清空购物车失败');
  });
});

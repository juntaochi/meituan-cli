// NEVER call real cart endpoints in tests -- cart mutations touch real money
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

// Mock config module to provide deviceId and active address coords
vi.mock('../config/config.js', () => {
  const store: Record<string, unknown> = {
    deviceId: 'test-device-id',
    activeAddressId: 'test-addr',
    activeAddressLabel: 'Test',
    activeAddressLat: 22.719432,
    activeAddressLng: 113.827272,
    activeAddressCityId: 0,
  };
  return {
    config: {
      get: vi.fn(function (key: string) {
        return store[key];
      }),
      set: vi.fn(function (key: string, val: unknown) {
        store[key] = val;
      }),
    },
  };
});

const testClient = got.extend({ prefixUrl: MEITUAN_BASE_URL });

const POI_ID_STR = 'XdQDZJJ1ULqs';

describe('addToCart', () => {
  beforeEach(async () => {
    nock.cleanAll();
    // Reset cart state between tests
    const { _resetCartState } = await import('./cart.js');
    _resetCartState();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('sends POST to calculateprice with form-encoded body containing data JSON and returns CartSummary', async () => {
    const { addToCart } = await import('./cart.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/v6\/shoppingcart\/wm\/calculateprice/, (body: Record<string, string>) => {
        // nock parses URL-encoded body into an object — check "data" key and location params exist
        return 'data' in body && 'wm_latitude' in body;
      })
      .reply(200, {
        code: 0,
        data: {
          total_price: 28,
          cart_info: [{
            product_list: [
              { spu_id: 22596075214, sku_id: 41385892185, name: '清远鸡半斤', origin_price: 28, count: 1, spec: '(约250克)', tag: '1310161787' },
            ],
          }],
        },
      });

    const result = await addToCart(testClient, {
      poiIdStr: POI_ID_STR,
      spuId: 22596075214,
      skuId: 41385892185,
      name: '清远鸡半斤',
      price: 28,
      count: 1,
      spec: '(约250克)',
      tag: '1310161787',
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.itemId).toBe('22596075214');
    expect(result.items[0]?.name).toBe('清远鸡半斤');
    expect(result.items[0]?.qty).toBe(1);
    expect(result.items[0]?.unitPrice).toBe(28);
    expect(result.total).toBe(28);
    expect(nock.isDone()).toBe(true);
  });

  it('increases count when adding same item again', async () => {
    const { addToCart } = await import('./cart.js');

    // First add
    nock(MEITUAN_BASE_URL)
      .post(/openh5\/v6\/shoppingcart\/wm\/calculateprice/)
      .reply(200, {
        code: 0,
        data: {
          total_price: 28,
          cart_info: [{ product_list: [{ spu_id: 100, sku_id: 200, name: 'Item', origin_price: 28, count: 1 }] }],
        },
      });

    await addToCart(testClient, {
      poiIdStr: POI_ID_STR,
      spuId: 100,
      skuId: 200,
      name: 'Item',
      price: 28,
      count: 1,
    });

    // Second add (same item)
    nock(MEITUAN_BASE_URL)
      .post(/openh5\/v6\/shoppingcart\/wm\/calculateprice/)
      .reply(200, {
        code: 0,
        data: {
          total_price: 56,
          cart_info: [{ product_list: [{ spu_id: 100, sku_id: 200, name: 'Item', origin_price: 28, count: 2 }] }],
        },
      });

    const result = await addToCart(testClient, {
      poiIdStr: POI_ID_STR,
      spuId: 100,
      skuId: 200,
      name: 'Item',
      price: 28,
      count: 1,
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.qty).toBe(2);
    expect(result.total).toBe(56);
  });

  it('throws on non-zero API code with error message', async () => {
    const { addToCart } = await import('./cart.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/v6\/shoppingcart\/wm\/calculateprice/)
      .reply(200, { code: 5001, msg: '计算价格失败' });

    await expect(
      addToCart(testClient, {
        poiIdStr: POI_ID_STR,
        spuId: 100,
        skuId: 200,
        name: 'Item',
        price: 28,
        count: 1,
      })
    ).rejects.toThrow('计算价格失败');
  });
});

describe('getCart', () => {
  beforeEach(async () => {
    nock.cleanAll();
    const { _resetCartState } = await import('./cart.js');
    _resetCartState();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns empty cart when no items have been added', async () => {
    const { getCart } = await import('./cart.js');

    const result = await getCart(testClient, POI_ID_STR);

    expect(result.items).toEqual([]);
    expect(result.subtotal).toBe(0);
    expect(result.deliveryFee).toBe(0);
    expect(result.total).toBe(0);
  });

  it('returns cart with items after addToCart', async () => {
    const { addToCart, getCart } = await import('./cart.js');

    // Add an item first
    nock(MEITUAN_BASE_URL)
      .post(/openh5\/v6\/shoppingcart\/wm\/calculateprice/)
      .reply(200, {
        code: 0,
        data: {
          total_price: 28,
          cart_info: [{ product_list: [{ spu_id: 100, sku_id: 200, name: 'Item', origin_price: 28, count: 1 }] }],
        },
      });

    await addToCart(testClient, {
      poiIdStr: POI_ID_STR,
      spuId: 100,
      skuId: 200,
      name: 'Item',
      price: 28,
      count: 1,
    });

    // Now get cart
    nock(MEITUAN_BASE_URL)
      .post(/openh5\/v6\/shoppingcart\/wm\/calculateprice/)
      .reply(200, {
        code: 0,
        data: {
          total_price: 28,
          cart_info: [{ product_list: [{ spu_id: 100, sku_id: 200, name: 'Item', origin_price: 28, count: 1 }] }],
        },
      });

    const result = await getCart(testClient, POI_ID_STR);

    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(28);
  });
});

describe('removeFromCart', () => {
  beforeEach(async () => {
    nock.cleanAll();
    const { _resetCartState } = await import('./cart.js');
    _resetCartState();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('removes item by spu_id and returns empty cart when last item removed', async () => {
    const { addToCart, removeFromCart } = await import('./cart.js');

    // Add an item first
    nock(MEITUAN_BASE_URL)
      .post(/openh5\/v6\/shoppingcart\/wm\/calculateprice/)
      .reply(200, {
        code: 0,
        data: {
          total_price: 28,
          cart_info: [{ product_list: [{ spu_id: 100, sku_id: 200, name: 'Item', origin_price: 28, count: 1 }] }],
        },
      });

    await addToCart(testClient, {
      poiIdStr: POI_ID_STR,
      spuId: 100,
      skuId: 200,
      name: 'Item',
      price: 28,
      count: 1,
    });

    // Remove it (no API call needed when cart becomes empty)
    const result = await removeFromCart(testClient, POI_ID_STR, '100');

    expect(result.items).toEqual([]);
    expect(result.subtotal).toBe(0);
    expect(result.total).toBe(0);
  });
});

describe('clearCart', () => {
  beforeEach(async () => {
    nock.cleanAll();
    const { _resetCartState } = await import('./cart.js');
    _resetCartState();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('clears all items and returns empty CartSummary', async () => {
    const { clearCart } = await import('./cart.js');

    const result = await clearCart(testClient, POI_ID_STR);

    expect(result.items).toEqual([]);
    expect(result.subtotal).toBe(0);
    expect(result.deliveryFee).toBe(0);
    expect(result.total).toBe(0);
  });
});

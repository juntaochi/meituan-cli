import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

// Mock config module to provide deviceId
vi.mock('../config/config.js', () => {
  const store: Record<string, unknown> = {
    deviceId: 'test-device-id',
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

// Create a lightweight got client for tests — nock intercepts before network
const testClient = got.extend({ prefixUrl: MEITUAN_BASE_URL });

describe('searchRestaurants', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns restaurant list from API with parsed string_data modules', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    const shopData = {
      poi_id_str: 'XdQDZJJ1ULqs',
      name: '清远鸡膳食鸡煲',
      wm_poi_score: 4.4,
      distance: '2.4km',
      delivery_time_tip: '38分钟',
      shipping_fee_tip: '免配送费',
      month_sales_tip: '月售200+',
    };

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/search\/globalpage/)
      .reply(200, {
        code: 0,
        data: {
          module_list: [
            { string_data: JSON.stringify(shopData) },
          ],
        },
      });

    const results = await searchRestaurants(testClient, {
      keyword: '清远鸡',
      lat: 23.1,
      lng: 113.3,
    });

    expect(results).toHaveLength(1);
    const first = results[0];
    expect(first?.id).toBe('XdQDZJJ1ULqs');
    expect(first?.name).toBe('清远鸡膳食鸡煲');
    expect(first?.rating).toBe(4.4);
    expect(first?.distance).toBe('2.4km');
    expect(first?.deliveryTime).toBe('38分钟');
    expect(first?.shippingFee).toBe('免配送费');
    expect(first?.monthSales).toBe('月售200+');
  });

  it('sends POST with form-encoded body', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/search\/globalpage/, (body: Record<string, string>) => {
        // nock parses URL-encoded body into an object
        return 'keyword' in body && 'wm_latitude' in body;
      })
      .reply(200, { code: 0, data: { module_list: [] } });

    await searchRestaurants(testClient, {
      keyword: '火锅',
      lat: 39.9,
      lng: 116.4,
    });

    expect(nock.isDone()).toBe(true);
  });

  it('handles code as string "0"', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/search\/globalpage/)
      .reply(200, { code: '0', data: { module_list: [] } });

    const results = await searchRestaurants(testClient, {
      keyword: '火锅',
      lat: 39.9,
      lng: 116.4,
    });

    expect(results).toEqual([]);
  });

  it('skips modules with invalid string_data', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/search\/globalpage/)
      .reply(200, {
        code: 0,
        data: {
          module_list: [
            { string_data: 'not valid json' },
            { string_data: JSON.stringify({ poi_id_str: 'abc', name: '好店' }) },
          ],
        },
      });

    const results = await searchRestaurants(testClient, {
      keyword: '好店',
      lat: 39.9,
      lng: 116.4,
    });

    expect(results).toHaveLength(1);
    expect(results[0]?.name).toBe('好店');
  });

  it('skips modules without name field', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/search\/globalpage/)
      .reply(200, {
        code: 0,
        data: {
          module_list: [
            { string_data: JSON.stringify({ poi_id_str: 'abc' }) }, // no name
            { string_data: JSON.stringify({ poi_id_str: 'def', name: '有名店' }) },
          ],
        },
      });

    const results = await searchRestaurants(testClient, {
      keyword: '有名',
      lat: 39.9,
      lng: 116.4,
    });

    expect(results).toHaveLength(1);
    expect(results[0]?.name).toBe('有名店');
  });

  it('throws on non-zero code', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/search\/globalpage/)
      .reply(200, { code: 2001, msg: '系统繁忙' });

    await expect(
      searchRestaurants(testClient, { keyword: '火锅', lat: 39.9, lng: 116.4 })
    ).rejects.toThrow('系统繁忙');
  });

  it('returns empty array when data is missing', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/search\/globalpage/)
      .reply(200, { code: 0 });

    const results = await searchRestaurants(testClient, {
      keyword: '火锅',
      lat: 39.9,
      lng: 116.4,
    });

    expect(results).toEqual([]);
  });

  it('returns empty array when module_list is missing', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .post(/openh5\/search\/globalpage/)
      .reply(200, { code: 0, data: {} });

    const results = await searchRestaurants(testClient, {
      keyword: '火锅',
      lat: 39.9,
      lng: 116.4,
    });

    expect(results).toEqual([]);
  });
});

describe('getRestaurantDetail', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns restaurant detail by ID', async () => {
    const { getRestaurantDetail } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get(/openh5\/search\/globalpage/)
      .query(true)
      .reply(200, {
        code: 0,
        data: {
          id: 'abc123',
          name: '海底捞',
          rating: 4.8,
          distance: '1.2km',
        },
      });

    const result = await getRestaurantDetail(testClient, 'abc123');
    expect(result.id).toBe('abc123');
    expect(result.name).toBe('海底捞');
    expect(result.rating).toBe(4.8);
  });

  it('throws on non-zero code', async () => {
    const { getRestaurantDetail } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get(/openh5\/search\/globalpage/)
      .query(true)
      .reply(200, { code: 3001, msg: '店铺不存在' });

    await expect(getRestaurantDetail(testClient, '999')).rejects.toThrow('店铺不存在');
  });

  it('throws when data is missing (restaurant not found)', async () => {
    const { getRestaurantDetail } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get(/openh5\/search\/globalpage/)
      .query(true)
      .reply(200, { code: 0 });

    await expect(getRestaurantDetail(testClient, '404')).rejects.toThrow('404');
  });
});

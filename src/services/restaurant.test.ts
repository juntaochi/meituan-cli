import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

// Create a lightweight got client for tests — nock intercepts before network
const testClient = got.extend({ prefixUrl: MEITUAN_BASE_URL });

describe('searchRestaurants', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns restaurant list from API', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/search/shoplist')
      .query({ keyword: '火锅', latitude: '39.9', longitude: '116.4', cityId: '1', page: '1', limit: '20' })
      .reply(200, {
        code: 0,
        data: {
          shopList: [
            { id: '100', name: '海底捞', rating: 4.8, deliveryFee: 5, minOrderAmount: 20, deliveryTime: 35 },
          ],
        },
      });

    const results = await searchRestaurants(testClient, {
      keyword: '火锅',
      lat: 39.9,
      lng: 116.4,
      cityId: 1,
    });

    expect(results).toHaveLength(1);
    const first = results[0];
    expect(first?.id).toBe('100');
    expect(first?.name).toBe('海底捞');
    expect(first?.rating).toBe(4.8);
    expect(first?.deliveryFee).toBe(5);
    expect(first?.minOrderAmount).toBe(20);
    expect(first?.deliveryTime).toBe(35);
  });

  it('passes sort param when provided', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/search/shoplist')
      .query({
        keyword: '火锅',
        latitude: '39.9',
        longitude: '116.4',
        cityId: '1',
        page: '1',
        limit: '20',
        sort: 'rating',
      })
      .reply(200, { code: 0, data: { shopList: [] } });

    await searchRestaurants(testClient, {
      keyword: '火锅',
      lat: 39.9,
      lng: 116.4,
      cityId: 1,
      sort: 'rating',
    });

    expect(nock.isDone()).toBe(true);
  });

  it('passes filter params when provided', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/search/shoplist')
      .query({
        keyword: '火锅',
        latitude: '39.9',
        longitude: '116.4',
        cityId: '1',
        page: '1',
        limit: '20',
        min_rating: '4.5',
        max_delivery_fee: '10',
      })
      .reply(200, { code: 0, data: { shopList: [] } });

    await searchRestaurants(testClient, {
      keyword: '火锅',
      lat: 39.9,
      lng: 116.4,
      cityId: 1,
      minRating: 4.5,
      maxDeliveryFee: 10,
    });

    expect(nock.isDone()).toBe(true);
  });

  it('uses default page=1 and limit=20', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/search/shoplist')
      .query({ keyword: '寿司', latitude: '31.2', longitude: '121.5', cityId: '2', page: '1', limit: '20' })
      .reply(200, { code: 0, data: { shopList: [] } });

    await searchRestaurants(testClient, {
      keyword: '寿司',
      lat: 31.2,
      lng: 121.5,
      cityId: 2,
    });

    expect(nock.isDone()).toBe(true);
  });

  it('throws on non-zero code', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/search/shoplist')
      .query({ keyword: '火锅', latitude: '39.9', longitude: '116.4', cityId: '1', page: '1', limit: '20' })
      .reply(200, { code: 2001, msg: '系统繁忙' });

    await expect(
      searchRestaurants(testClient, { keyword: '火锅', lat: 39.9, lng: 116.4, cityId: 1 })
    ).rejects.toThrow('系统繁忙');
  });

  it('returns empty array when data is missing', async () => {
    const { searchRestaurants } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/search/shoplist')
      .query({ keyword: '火锅', latitude: '39.9', longitude: '116.4', cityId: '1', page: '1', limit: '20' })
      .reply(200, { code: 0 });

    const results = await searchRestaurants(testClient, {
      keyword: '火锅',
      lat: 39.9,
      lng: 116.4,
      cityId: 1,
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
      .get('/waimai/shop/detail')
      .query({ id: '100' })
      .reply(200, {
        code: 0,
        data: {
          id: '100',
          name: '海底捞',
          rating: 4.8,
          deliveryFee: 5,
          minOrderAmount: 20,
          deliveryTime: 35,
          distance: 1200,
        },
      });

    const result = await getRestaurantDetail(testClient, '100');
    expect(result.id).toBe('100');
    expect(result.name).toBe('海底捞');
    expect(result.rating).toBe(4.8);
    expect(result.deliveryFee).toBe(5);
    expect(result.minOrderAmount).toBe(20);
    expect(result.deliveryTime).toBe(35);
    expect(result.distance).toBe(1200);
  });

  it('throws on non-zero code', async () => {
    const { getRestaurantDetail } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/shop/detail')
      .query({ id: '999' })
      .reply(200, { code: 3001, msg: '店铺不存在' });

    await expect(getRestaurantDetail(testClient, '999')).rejects.toThrow('店铺不存在');
  });

  it('throws when data is missing (restaurant not found)', async () => {
    const { getRestaurantDetail } = await import('./restaurant.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/shop/detail')
      .query({ id: '404' })
      .reply(200, { code: 0 });

    await expect(getRestaurantDetail(testClient, '404')).rejects.toThrow('404');
  });
});

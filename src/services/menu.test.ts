import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

// Mock config module to provide deviceId and address coords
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

// Create a lightweight got client for tests — nock intercepts before network
const testClient = got.extend({ prefixUrl: MEITUAN_BASE_URL });

// Categorized menu response matching real API shape
const CATEGORIZED_RESPONSE = {
  code: 0,
  data: {
    food_spu_tags: [
      {
        tag: '1310161787',
        name: '招牌菜',
        spus: [
          {
            id: 22596075214,
            name: '清远鸡半斤',
            min_price: 28,
            unit: '约250克',
            description: '半斤',
            picture: 'http://example.com/pic.jpg',
            month_saled: 3,
            skus: [{ id: 41385892185, spec: '(约250克)', price: 28, origin_price: 28, stock: 0 }],
          },
        ],
      },
      {
        tag: '1309998770',
        name: '配菜',
        spus: [
          {
            id: 22619514445,
            name: '手打牛肉丸3个',
            min_price: 3,
            unit: '约30克',
            skus: [{ id: 41428677459, spec: '(约30克)', price: 3, origin_price: 3, stock: 10 }],
          },
        ],
      },
    ],
  },
};

describe('getMenuItems', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns flat menu items from categorized API', async () => {
    const { getMenuItems } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .post(/openapi\/v1\/poi\/food$/)
      .reply(200, CATEGORIZED_RESPONSE);

    const result = await getMenuItems(testClient, 'XdQDZJJ1ULqs');

    expect(result).toHaveLength(2);
    // First item from 招牌菜 category
    expect(result[0]?.id).toBe('22596075214');
    expect(result[0]?.name).toBe('清远鸡半斤');
    expect(result[0]?.min_price).toBe(28);
    expect(result[0]?.unit).toBe('约250克');
    expect(result[0]?.tag).toBe('1310161787');
    expect(result[0]?.skus).toHaveLength(1);
    expect(result[0]?.skus?.[0]?.id).toBe('41385892185');
    expect(result[0]?.skus?.[0]?.price).toBe(28);
    // Second item from 配菜 category
    expect(result[1]?.id).toBe('22619514445');
    expect(result[1]?.name).toBe('手打牛肉丸3个');
    expect(result[1]?.tag).toBe('1309998770');
  });

  it('sends POST to openapi/v1/poi/food with poi_id_str and wm_poi_id', async () => {
    const { getMenuItems } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .post(/openapi\/v1\/poi\/food$/, (body: Record<string, string>) => {
        return body.poi_id_str === 'XdQDZJJ1ULqs' && body.wm_poi_id === '-100';
      })
      .reply(200, { code: 0, data: { food_spu_tags: [] } });

    await getMenuItems(testClient, 'XdQDZJJ1ULqs');

    expect(nock.isDone()).toBe(true);
  });

  it('handles code as string "0"', async () => {
    const { getMenuItems } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .post(/openapi\/v1\/poi\/food$/)
      .reply(200, { code: '0', data: { food_spu_tags: [] } });

    const result = await getMenuItems(testClient, 'abc');

    expect(result).toEqual([]);
  });

  it('throws on non-zero code with error message', async () => {
    const { getMenuItems } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .post(/openapi\/v1\/poi\/food$/)
      .reply(200, { code: 5001, msg: '店铺菜单获取失败' });

    await expect(getMenuItems(testClient, '123')).rejects.toThrow('店铺菜单获取失败');
  });

  it('returns empty array when code is 0 but food_spu_tags is missing', async () => {
    const { getMenuItems } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .post(/openapi\/v1\/poi\/food$/)
      .reply(200, { code: 0, data: {} });

    const result = await getMenuItems(testClient, '123');

    expect(result).toEqual([]);
  });
});

describe('getRestaurantMenu', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns categories with real names from food_spu_tags', async () => {
    const { getRestaurantMenu } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .post(/openapi\/v1\/poi\/food$/)
      .reply(200, CATEGORIZED_RESPONSE);

    const result = await getRestaurantMenu(testClient, 'abc');

    expect(result).toHaveLength(2);
    // Category names come from tag.name (real API names, not raw tag IDs)
    expect(result[0]?.name).toBe('招牌菜');
    expect(result[0]?.items).toHaveLength(1);
    expect(result[0]?.items[0]?.name).toBe('清远鸡半斤');
    expect(result[1]?.name).toBe('配菜');
    expect(result[1]?.items).toHaveLength(1);
    expect(result[1]?.items[0]?.name).toBe('手打牛肉丸3个');
  });

  it('returns empty array when no food_spu_tags', async () => {
    const { getRestaurantMenu } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .post(/openapi\/v1\/poi\/food$/)
      .reply(200, { code: 0, data: { food_spu_tags: [] } });

    const result = await getRestaurantMenu(testClient, '123');

    expect(result).toEqual([]);
  });
});

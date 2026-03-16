import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

// Create a lightweight got client for tests — nock intercepts before network
const testClient = got.extend({ prefixUrl: MEITUAN_BASE_URL });

describe('getRestaurantMenu', () => {
  beforeEach(() => {
    nock.cleanAll();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns menu categories with items from API', async () => {
    const { getRestaurantMenu } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/shop/foods')
      .query({ restaurantId: '123' })
      .reply(200, {
        code: 0,
        data: {
          categories: [
            {
              name: '主食',
              items: [
                { id: 1001, name: '宫保鸡丁盖饭', price: 18, description: '经典川味' },
                { id: 1002, name: '番茄炒蛋盖饭', price: 15 },
              ],
            },
            {
              name: '饮料',
              items: [
                { id: 2001, name: '可口可乐', price: 5 },
              ],
            },
          ],
        },
      });

    const result = await getRestaurantMenu(testClient, '123');

    expect(result).toHaveLength(2);
    expect(result[0]?.name).toBe('主食');
    expect(result[0]?.items).toHaveLength(2);
    expect(result[1]?.name).toBe('饮料');
    expect(nock.isDone()).toBe(true);
  });

  it('coerces numeric IDs to strings and preserves item fields', async () => {
    const { getRestaurantMenu } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/shop/foods')
      .query({ restaurantId: '123' })
      .reply(200, {
        code: 0,
        data: {
          categories: [
            {
              name: '主食',
              items: [
                { id: 1001, name: '宫保鸡丁盖饭', price: 18, description: '经典川味' },
              ],
            },
          ],
        },
      });

    const result = await getRestaurantMenu(testClient, '123');

    const item = result[0]?.items[0];
    expect(item?.id).toBe('1001');
    expect(item?.name).toBe('宫保鸡丁盖饭');
    expect(item?.price).toBe(18);
    expect(item?.description).toBe('经典川味');
  });

  it('throws error with message from response when API returns non-zero code', async () => {
    const { getRestaurantMenu } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/shop/foods')
      .query({ restaurantId: '123' })
      .reply(200, { code: 5001, msg: '店铺菜单获取失败' });

    await expect(getRestaurantMenu(testClient, '123')).rejects.toThrow('店铺菜单获取失败');
  });

  it('returns empty array when code is 0 but data is missing', async () => {
    const { getRestaurantMenu } = await import('./menu.js');

    nock(MEITUAN_BASE_URL)
      .get('/waimai/shop/foods')
      .query({ restaurantId: '123' })
      .reply(200, { code: 0 });

    const result = await getRestaurantMenu(testClient, '123');

    expect(result).toEqual([]);
  });
});

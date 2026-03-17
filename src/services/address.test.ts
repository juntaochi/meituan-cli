import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import nock from 'nock';
import got from 'got';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

// Mock config module to avoid touching real user config
vi.mock('../config/config.js', () => {
  const store: Record<string, unknown> = {
    activeAddressId: '',
    activeAddressLabel: '',
    activeAddressLat: 0,
    activeAddressLng: 0,
    activeAddressCityId: 0,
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

describe('fetchAddresses', () => {
  beforeEach(() => {
    nock.cleanAll();
    vi.clearAllMocks();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns address list from API', async () => {
    const { fetchAddresses } = await import('./address.js');

    nock(MEITUAN_BASE_URL)
      .post('/openh5/address/list')
      .reply(200, {
        code: 0,
        data: {
          list: [
            { addressId: 1, poi: '测试地址', address: '详细地址', lat: 39900000, lng: 116400000 },
          ],
        },
      });

    const addresses = await fetchAddresses(testClient);
    expect(addresses).toHaveLength(1);
    const first = addresses[0];
    expect(first?.id).toBe('1');
    expect(first?.address).toBe('详细地址');
    expect(first?.latitude).toBe(39.9);
    expect(first?.longitude).toBe(116.4);
  });

  it('throws on non-zero code', async () => {
    const { fetchAddresses } = await import('./address.js');

    nock(MEITUAN_BASE_URL)
      .post('/openh5/address/list')
      .reply(200, { code: 1001, msg: '请先登录' });

    await expect(fetchAddresses(testClient)).rejects.toThrow('请先登录');
  });

  it('returns empty array when data is missing', async () => {
    const { fetchAddresses } = await import('./address.js');

    nock(MEITUAN_BASE_URL)
      .post('/openh5/address/list')
      .reply(200, { code: 0 });

    const addresses = await fetchAddresses(testClient);
    expect(addresses).toEqual([]);
  });
});

describe('setActiveAddress', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('persists all fields to config', async () => {
    const { setActiveAddress } = await import('./address.js');
    const { config } = await import('../config/config.js');

    const address = {
      id: '42',
      label: 'Home',
      address: '北京市朝阳区',
      latitude: 39.9,
      longitude: 116.4,
      cityId: 1,
      name: undefined,
      phone: undefined,
      isDefault: undefined,
    } as const;

    setActiveAddress(address);

    expect(config.set).toHaveBeenCalledWith('activeAddressId', '42');
    expect(config.set).toHaveBeenCalledWith('activeAddressLabel', 'Home');
    expect(config.set).toHaveBeenCalledWith('activeAddressLat', 39.9);
    expect(config.set).toHaveBeenCalledWith('activeAddressLng', 116.4);
    expect(config.set).toHaveBeenCalledWith('activeAddressCityId', 1);
  });
});

describe('getActiveAddress', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns address object when activeAddressId is set', async () => {
    const { getActiveAddress } = await import('./address.js');
    const { config } = await import('../config/config.js');

    // Configure mock to return specific values
    vi.mocked(config.get).mockImplementation(function (key: string) {
      const values: Record<string, unknown> = {
        activeAddressId: '42',
        activeAddressLabel: 'Home',
        activeAddressLat: 39.9,
        activeAddressLng: 116.4,
        activeAddressCityId: 1,
      };
      return values[key];
    });

    const result = getActiveAddress();
    expect(result).not.toBeNull();
    expect(result?.id).toBe('42');
    expect(result?.label).toBe('Home');
    expect(result?.lat).toBe(39.9);
    expect(result?.lng).toBe(116.4);
    expect(result?.cityId).toBe(1);
  });

  it('returns null when activeAddressId is empty string', async () => {
    const { getActiveAddress } = await import('./address.js');
    const { config } = await import('../config/config.js');

    vi.mocked(config.get).mockImplementation(function (key: string) {
      if (key === 'activeAddressId') return '';
      return undefined;
    });

    const result = getActiveAddress();
    expect(result).toBeNull();
  });
});

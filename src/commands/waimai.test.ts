import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Command } from '@commander-js/extra-typings';

// ─── Mocks ────────────────────────────────────────────────────────────────────

// Mock address service
vi.mock('../services/address.js', () => ({
  fetchAddresses: vi.fn(),
  setActiveAddress: vi.fn(),
  getActiveAddress: vi.fn(),
}));

// Mock restaurant service
vi.mock('../services/restaurant.js', () => ({
  searchRestaurants: vi.fn(),
  getRestaurantDetail: vi.fn(),
}));

// Mock menu service
vi.mock('../services/menu.js', () => ({
  getRestaurantMenu: vi.fn(),
}));

// Mock cart service
vi.mock('../services/cart.js', () => ({
  addToCart: vi.fn(),
  getCart: vi.fn(),
  removeFromCart: vi.fn(),
  clearCart: vi.fn(),
}));

// Mock order service
vi.mock('../services/order.js', () => ({
  placeOrder: vi.fn(),
  getOrderStatus: vi.fn(),
  reorderFromHistory: vi.fn(),
  getOrderHistory: vi.fn(),
}));

// Mock coupon service
vi.mock('../services/coupon.js', () => ({
  applyCoupon: vi.fn(),
}));

// Mock requireAuth
vi.mock('../auth/session.js', () => ({
  requireAuth: vi.fn(),
}));

// Mock http client creation
vi.mock('../client/http.js', () => ({
  createHttpClient: vi.fn(() => ({})),
}));

// Mock StubSigner
vi.mock('../signing/stub.js', () => ({
  StubSigner: vi.fn().mockImplementation(function () {
    return { sign: vi.fn().mockResolvedValue('') };
  }),
}));

// Mock conf to avoid writing config files during tests
vi.mock('conf', () => ({
  default: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
    const data: Record<string, unknown> = {};
    this.get = vi.fn((key: string) => {
      if (key === 'deviceId') return 'test-device-id';
      if (key === 'dfpid') return 'test-dfpid';
      if (key === 'rateLimitMinMs') return 50;
      if (key === 'rateLimitMaxMs') return 300;
      return data[key];
    });
    this.set = vi.fn((key: string, val: unknown) => { data[key] = val; });
  }),
}));

// ─── Helper ───────────────────────────────────────────────────────────────────

/**
 * Build a fresh full command tree for each test to avoid commander state leaking.
 */
async function buildProgram(): Promise<Command> {
  const { buildWaimaiCommand } = await import('./waimai.js');
  const prog = new Command('mt')
    .exitOverride()
    .option('--json', 'JSON mode');
  prog.addCommand(buildWaimaiCommand());
  return prog;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('waimai address commands', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  const sampleAddresses = [
    { id: '1', label: '家', address: '北京市朝阳区某某路1号', latitude: 39.9, longitude: 116.4, cityId: 1 },
    { id: '2', label: '公司Office', address: '北京市海淀区中关村大街1号', latitude: 39.8, longitude: 116.3, cityId: 1 },
  ];

  beforeEach(() => {
    process.exitCode = 0;
    capturedStdout = '';
    capturedStderr = '';
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('address list renders table with addresses', async () => {
    const { fetchAddresses, getActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(fetchAddresses).mockResolvedValue(sampleAddresses);
    vi.mocked(getActiveAddress).mockReturnValue({ id: '1', label: '家', lat: 39.9, lng: 116.4, cityId: 1 });

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'address', 'list']);

    // Should render a table containing address text
    expect(capturedStdout).toContain('北京市朝阳区某某路1号');
    // Should contain active marker '>' for first address
    expect(capturedStdout).toContain('>');
  });

  it('address list --json outputs JSON envelope', async () => {
    const { fetchAddresses, getActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(fetchAddresses).mockResolvedValue(sampleAddresses);
    vi.mocked(getActiveAddress).mockReturnValue(null);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'address', 'list']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(Array.isArray(parsed.data)).toBe(true);
    expect(parsed.data).toHaveLength(2);
  });

  it('address set matches by label substring', async () => {
    const { fetchAddresses, setActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(fetchAddresses).mockResolvedValue([
      { id: '1', label: '家', address: '北京市朝阳区某某路1号', latitude: 39.9, longitude: 116.4, cityId: 1 },
    ]);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'address', 'set', '家']);

    expect(setActiveAddress).toHaveBeenCalledWith(
      expect.objectContaining({ id: '1', label: '家' })
    );
  });

  it('address set is case-insensitive', async () => {
    const { fetchAddresses, setActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(fetchAddresses).mockResolvedValue([
      { id: '2', label: '公司Office', address: '北京市海淀区中关村大街1号', latitude: 39.8, longitude: 116.3, cityId: 1 },
    ]);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'address', 'set', 'office']);

    expect(setActiveAddress).toHaveBeenCalledWith(
      expect.objectContaining({ id: '2', label: '公司Office' })
    );
  });

  it('address set matches by exact id', async () => {
    const { fetchAddresses, setActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(fetchAddresses).mockResolvedValue([
      { id: '42', label: '工作地点', address: '上海市浦东新区某街道', latitude: 31.2, longitude: 121.5, cityId: 2 },
    ]);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'address', 'set', '42']);

    expect(setActiveAddress).toHaveBeenCalledWith(
      expect.objectContaining({ id: '42' })
    );
  });

  it('address set emits error when no match found', async () => {
    const { fetchAddresses } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(fetchAddresses).mockResolvedValue([
      { id: '1', label: '家', address: '北京市朝阳区某某路1号', latitude: 39.9, longitude: 116.4, cityId: 1 },
    ]);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'address', 'set', 'nonexistent']);

    // Should output an error about no match
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('nonexistent');
    expect(process.exitCode).toBe(1);
  });

  it('address set --json outputs JSON envelope on success', async () => {
    const { fetchAddresses, setActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(fetchAddresses).mockResolvedValue([
      { id: '1', label: '家', address: '北京市朝阳区某某路1号', latitude: 39.9, longitude: 116.4, cityId: 1 },
    ]);
    vi.mocked(setActiveAddress).mockReturnValue(undefined);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'address', 'set', '家']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data).toBeDefined();
    expect(parsed.data.set).toBe(true);
  });
});

// ─── Compare command tests ────────────────────────────────────────────────────

describe('waimai compare command', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  const restaurant1 = { id: '1', name: '火锅店A', rating: 4.8, deliveryFee: 3, minOrderAmount: 30, deliveryTime: 25, distance: 500 };
  const restaurant2 = { id: '2', name: '烧烤店B', rating: 4.2, deliveryFee: 6, minOrderAmount: 20, deliveryTime: 35, distance: 900 };

  beforeEach(() => {
    process.exitCode = 0;
    capturedStdout = '';
    capturedStderr = '';
    vi.clearAllMocks();
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('compare renders side-by-side table', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getRestaurantDetail } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getRestaurantDetail)
      .mockResolvedValueOnce(restaurant1)
      .mockResolvedValueOnce(restaurant2);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'compare', '1', '2']);

    expect(capturedStdout).toContain('火锅店A');
    expect(capturedStdout).toContain('烧烤店B');
  });

  it('compare --json outputs JSON envelope with array of 2', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getRestaurantDetail } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getRestaurantDetail)
      .mockResolvedValueOnce(restaurant1)
      .mockResolvedValueOnce(restaurant2);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'compare', '1', '2']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(Array.isArray(parsed.data)).toBe(true);
    expect(parsed.data).toHaveLength(2);
  });

  it('compare handles partial failure with [not found] marker', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getRestaurantDetail } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getRestaurantDetail)
      .mockResolvedValueOnce(restaurant1)
      .mockRejectedValueOnce(new Error('Not found'));

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'compare', '1', '2']);

    expect(capturedStdout).toContain('火锅店A');
    expect(capturedStdout).toContain('[not found');
  });

  it('compare errors with fewer than 2 IDs', async () => {
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'compare', '1']);

    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('at least 2');
    expect(process.exitCode).toBe(1);
  });

  it('compare errors with more than 5 IDs', async () => {
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'compare', '1', '2', '3', '4', '5', '6']);

    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('at most 5');
    expect(process.exitCode).toBe(1);
  });
});

// ─── Search and Detail command tests ──────────────────────────────────────────

describe('waimai search and detail commands', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  const activeAddress = { id: 'addr-1', label: '家', lat: 39.9, lng: 116.4, cityId: 1 };

  const sampleRestaurants = [
    { id: '100', name: '火锅店A', rating: 4.8, deliveryFee: 3, minOrderAmount: 30, deliveryTime: 25, distance: 500 },
    { id: '200', name: '火锅店B', rating: 4.5, deliveryFee: 5, minOrderAmount: 20, deliveryTime: 30, distance: 800 },
  ];

  beforeEach(() => {
    process.exitCode = 0;
    capturedStdout = '';
    capturedStderr = '';
    vi.clearAllMocks();
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('search errors when no active address set', async () => {
    const { getActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(null);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'search', '火锅']);

    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('No active address');
    expect(process.exitCode).toBe(1);
  });

  it('search renders restaurant table', async () => {
    const { getActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    const { searchRestaurants } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(searchRestaurants).mockResolvedValue(sampleRestaurants);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'search', '火锅']);

    expect(capturedStdout).toContain('火锅店A');
    expect(capturedStdout).toContain('火锅店B');
    expect(capturedStdout).toContain('Name');
    expect(capturedStdout).toContain('Rating');
  });

  it('search passes filter options to searchRestaurants', async () => {
    const { getActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    const { searchRestaurants } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(searchRestaurants).mockResolvedValue(sampleRestaurants);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'search', '火锅', '--sort', 'rating', '--min-rating', '4.5']);

    expect(searchRestaurants).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ sort: 'rating', minRating: 4.5 })
    );
  });

  it('search --json outputs JSON envelope', async () => {
    const { getActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    const { searchRestaurants } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(searchRestaurants).mockResolvedValue(sampleRestaurants);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'search', '火锅']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(Array.isArray(parsed.data)).toBe(true);
  });

  it('search --all fetches pages sequentially until empty result', async () => {
    const { getActiveAddress } = await import('../services/address.js');
    const { requireAuth } = await import('../auth/session.js');
    const { searchRestaurants } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(searchRestaurants)
      .mockResolvedValueOnce(sampleRestaurants)   // page 1: 2 items
      .mockResolvedValueOnce([]);                  // page 2: empty

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'search', '火锅', '--all']);

    expect(searchRestaurants).toHaveBeenCalledTimes(2);
    expect(searchRestaurants).toHaveBeenNthCalledWith(1, expect.anything(), expect.objectContaining({ page: 1 }));
    expect(searchRestaurants).toHaveBeenNthCalledWith(2, expect.anything(), expect.objectContaining({ page: 2 }));
  });

  it('detail renders restaurant info', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getRestaurantDetail } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getRestaurantDetail).mockResolvedValue(sampleRestaurants[0]!);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'detail', '100']);

    expect(capturedStdout).toContain('火锅店A');
    expect(capturedStdout).toContain('4.8');
  });

  it('detail --json outputs JSON envelope', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getRestaurantDetail } = await import('../services/restaurant.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getRestaurantDetail).mockResolvedValue(sampleRestaurants[0]!);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'detail', '100']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data).toBeDefined();
  });
});

// ─── Menu command tests ────────────────────────────────────────────────────────

describe('menu command', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  const sampleCategories = [
    {
      name: '主食',
      items: [
        { id: '1001', name: '宫保鸡丁盖饭', price: 18, description: '经典川味' },
        { id: '1002', name: '鱼香肉丝盖饭', price: 16 },
      ],
    },
  ];

  beforeEach(() => {
    process.exitCode = 0;
    capturedStdout = '';
    capturedStderr = '';
    vi.clearAllMocks();
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('menu command renders category headers with item IDs (human mode)', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getRestaurantMenu } = await import('../services/menu.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getRestaurantMenu).mockResolvedValue(sampleCategories);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'menu', 'rest-123']);

    // Should render category header
    expect(capturedStdout).toContain('主食');
    // Should render item IDs
    expect(capturedStdout).toContain('[1001]');
    expect(capturedStdout).toContain('[1002]');
    // Should render item names and prices
    expect(capturedStdout).toContain('宫保鸡丁盖饭');
    expect(capturedStdout).toContain('18.00');
  });

  it('menu command --json returns {categories: [...]} envelope', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getRestaurantMenu } = await import('../services/menu.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getRestaurantMenu).mockResolvedValue(sampleCategories);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'menu', 'rest-123']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data).toBeDefined();
    expect(parsed.data.categories).toBeDefined();
    expect(Array.isArray(parsed.data.categories)).toBe(true);
    expect(parsed.data.categories).toHaveLength(1);
    expect(parsed.data.categories[0].name).toBe('主食');
  });
});

// ─── Cart command tests ────────────────────────────────────────────────────────

describe('cart commands', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  const sampleCartSummary = {
    items: [{ itemId: '1001', name: '宫保鸡丁盖饭', qty: 2, unitPrice: 18 }],
    subtotal: 36,
    deliveryFee: 5,
    total: 41,
  };

  const emptyCartSummary = {
    items: [],
    subtotal: 0,
    deliveryFee: 0,
    total: 0,
  };

  const activeAddress = { id: 'addr-1', label: 'Home', lat: 39.9, lng: 116.4, cityId: 1 };

  beforeEach(() => {
    process.exitCode = 0;
    capturedStdout = '';
    capturedStderr = '';
    vi.clearAllMocks();
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('cart add shows updated cart summary', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { addToCart } = await import('../services/cart.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(addToCart).mockResolvedValue(sampleCartSummary);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'cart', 'add', '1001', '--restaurant', 'rest-123']);

    expect(capturedStdout).toContain('宫保鸡丁盖饭');
    expect(capturedStdout).toContain('36.00');
    expect(addToCart).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ itemId: '1001', restaurantId: 'rest-123', qty: 1, addressId: 'addr-1' })
    );
  });

  it('cart add without active address shows error', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(null);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'cart', 'add', '1001', '--restaurant', 'rest-123']);

    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('No active address');
    expect(process.exitCode).toBe(1);
  });

  it('cart view renders table with items and totals', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getCart } = await import('../services/cart.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getCart).mockResolvedValue(sampleCartSummary);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'cart', 'view', '--restaurant', 'rest-123']);

    expect(capturedStdout).toContain('宫保鸡丁盖饭');
    expect(capturedStdout).toContain('Item');
    expect(capturedStdout).toContain('Qty');
    expect(capturedStdout).toContain('36.00');
    expect(capturedStdout).toContain('5.00');
    expect(capturedStdout).toContain('41.00');
  });

  it('cart view --restaurant --json returns cart envelope', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getCart } = await import('../services/cart.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getCart).mockResolvedValue(sampleCartSummary);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'cart', 'view', '--restaurant', 'rest-123']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data).toBeDefined();
    expect(parsed.data.subtotal).toBe(36);
    expect(parsed.data.total).toBe(41);
    expect(Array.isArray(parsed.data.items)).toBe(true);
  });

  it('cart remove shows updated cart', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { removeFromCart } = await import('../services/cart.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(removeFromCart).mockResolvedValue(emptyCartSummary);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'cart', 'remove', '1001', '--restaurant', 'rest-123']);

    // Empty cart after remove should show "Cart is empty."
    expect(capturedStdout).toContain('Cart is empty.');
    expect(removeFromCart).toHaveBeenCalledWith(expect.anything(), 'rest-123', '1001');
  });

  it('cart clear confirms empty cart', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { clearCart } = await import('../services/cart.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(clearCart).mockResolvedValue(emptyCartSummary);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'cart', 'clear', '--restaurant', 'rest-123']);

    // Should confirm cart cleared on stderr
    expect(capturedStderr).toContain('Cart cleared.');
    expect(clearCart).toHaveBeenCalledWith(expect.anything(), 'rest-123');
  });
});

// ─── Order command tests ────────────────────────────────────────────────────────

describe('order commands', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  const sampleCartSummary = {
    items: [{ itemId: '1001', name: '宫保鸡丁盖饭', qty: 2, unitPrice: 18 }],
    subtotal: 36, deliveryFee: 5, total: 41,
  };
  const emptyCartSummary = { items: [], subtotal: 0, deliveryFee: 0, total: 0 };
  const activeAddress = { id: 'addr-1', label: '家', lat: 39.9, lng: 116.4, cityId: 1 };
  const orderResult = { orderId: 'ORD-001', estimatedDeliveryTime: 35, paymentMethod: '微信支付' };
  const orderStatus = { orderId: 'ORD-001', status: 'preparing', statusLabel: '商家正在备餐', estimatedDeliveryTime: 25, updatedAt: '2026-03-17T12:00:00Z' };

  beforeEach(() => {
    process.exitCode = 0;
    capturedStdout = '';
    capturedStderr = '';
    vi.clearAllMocks();
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('order place without --confirm shows DRY RUN and does NOT call placeOrder', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { getCart } = await import('../services/cart.js');
    const { placeOrder } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(getCart).mockResolvedValue(sampleCartSummary);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'order', 'place', '--restaurant', 'rest-123']);

    expect(placeOrder).not.toHaveBeenCalled();
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('DRY RUN');
    expect(process.exitCode === 0 || process.exitCode == null).toBe(true);
  });

  it('order place --dry-run shows DRY RUN and does NOT call placeOrder', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { getCart } = await import('../services/cart.js');
    const { placeOrder } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(getCart).mockResolvedValue(sampleCartSummary);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'order', 'place', '--restaurant', 'rest-123', '--dry-run']);

    expect(placeOrder).not.toHaveBeenCalled();
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('DRY RUN');
  });

  it('order place --confirm calls placeOrder and shows result', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { getCart } = await import('../services/cart.js');
    const { placeOrder } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(getCart).mockResolvedValue(sampleCartSummary);
    vi.mocked(placeOrder).mockResolvedValue(orderResult);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'order', 'place', '--restaurant', 'rest-123', '--confirm']);

    expect(placeOrder).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ restaurantId: 'rest-123', addressId: 'addr-1' })
    );
    expect(capturedStdout).toContain('ORD-001');
  });

  it('order place --confirm --json outputs JSON envelope with orderId', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { getCart } = await import('../services/cart.js');
    const { placeOrder } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(getCart).mockResolvedValue(sampleCartSummary);
    vi.mocked(placeOrder).mockResolvedValue(orderResult);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'order', 'place', '--restaurant', 'rest-123', '--confirm']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data.orderId).toBe('ORD-001');
  });

  it('order place --confirm with empty cart shows error and does NOT call placeOrder', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { getCart } = await import('../services/cart.js');
    const { placeOrder } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(getCart).mockResolvedValue(emptyCartSummary);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'order', 'place', '--restaurant', 'rest-123', '--confirm']);

    expect(placeOrder).not.toHaveBeenCalled();
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('Cart is empty');
    expect(process.exitCode).toBe(1);
  });

  it('order place without active address shows error and does NOT call placeOrder', async () => {
    const { getActiveAddress } = await import('../services/address.js');
    const { placeOrder } = await import('../services/order.js');
    vi.mocked(getActiveAddress).mockReturnValue(null);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'order', 'place', '--restaurant', 'rest-123']);

    expect(placeOrder).not.toHaveBeenCalled();
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('No active address');
    expect(process.exitCode).toBe(1);
  });

  it('order place --confirm prints WARNING to stderr', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { getCart } = await import('../services/cart.js');
    const { placeOrder } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(getCart).mockResolvedValue(sampleCartSummary);
    vi.mocked(placeOrder).mockResolvedValue(orderResult);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'order', 'place', '--restaurant', 'rest-123', '--confirm']);

    expect(capturedStderr).toContain('WARNING');
  });

  it('order status renders status and ETA', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getOrderStatus } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getOrderStatus).mockResolvedValue(orderStatus);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'order', 'status', 'ORD-001']);

    expect(capturedStdout).toContain('商家正在备餐');
    expect(capturedStdout).toContain('25');
  });

  it('order status --json outputs full status object', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getOrderStatus } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getOrderStatus).mockResolvedValue(orderStatus);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'order', 'status', 'ORD-001']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data.status).toBe('preparing');
  });
});

// ─── Reorder command tests ────────────────────────────────────────────────────

describe('waimai reorder command', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  const activeAddress = { id: 'addr-1', label: '家', lat: 39.9, lng: 116.4, cityId: 1 };

  beforeEach(() => {
    process.exitCode = 0;
    capturedStdout = '';
    capturedStderr = '';
    vi.clearAllMocks();
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('reorder shows added items table', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { reorderFromHistory } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(reorderFromHistory).mockResolvedValue({
      added: [{ itemId: '1001', name: '宫保鸡丁盖饭', qty: 2 }],
      unavailable: [],
    });

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'reorder', 'ORD-001', '--restaurant', 'rest-123']);

    expect(capturedStdout).toContain('宫保鸡丁盖饭');
    expect(capturedStderr).toContain('added to cart');
  });

  it('reorder shows warning for unavailable items', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { reorderFromHistory } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(reorderFromHistory).mockResolvedValue({
      added: [{ itemId: '1001', name: '宫保鸡丁盖饭', qty: 2 }],
      unavailable: ['鱼香肉丝盖饭'],
    });

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'reorder', 'ORD-001', '--restaurant', 'rest-123']);

    expect(capturedStderr).toContain('unavailable');
    expect(capturedStderr).toContain('鱼香肉丝盖饭');
  });

  it('reorder --json outputs JSON envelope with added and unavailable', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { reorderFromHistory } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(reorderFromHistory).mockResolvedValue({
      added: [{ itemId: '1001', name: '宫保鸡丁盖饭', qty: 2 }],
      unavailable: [],
    });

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'reorder', 'ORD-001', '--restaurant', 'rest-123']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(Array.isArray(parsed.data.added)).toBe(true);
    expect(Array.isArray(parsed.data.unavailable)).toBe(true);
  });

  it('reorder without active address shows error', async () => {
    const { getActiveAddress } = await import('../services/address.js');
    vi.mocked(getActiveAddress).mockReturnValue(null);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'reorder', 'ORD-001', '--restaurant', 'rest-123']);

    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('No active address');
    expect(process.exitCode).toBe(1);
  });

  it('reorder with all items unavailable shows "No items could be added"', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { getActiveAddress } = await import('../services/address.js');
    const { reorderFromHistory } = await import('../services/order.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(getActiveAddress).mockReturnValue(activeAddress);
    vi.mocked(reorderFromHistory).mockResolvedValue({
      added: [],
      unavailable: ['item1', 'item2'],
    });

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'reorder', 'ORD-001', '--restaurant', 'rest-123']);

    expect(capturedStderr).toContain('No items could be added');
  });
});

// ─── Coupon command tests ─────────────────────────────────────────────────────

describe('waimai coupon commands', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  const couponResult = {
    couponCode: 'SAVE10',
    description: '满30减10',
    discount: 10,
    adjustedTotal: 31,
    minOrderAmount: 30,
    expiresAt: '2026-04-01T00:00:00Z',
  };

  beforeEach(() => {
    process.exitCode = 0;
    capturedStdout = '';
    capturedStderr = '';
    vi.clearAllMocks();
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('coupon apply shows discount and adjusted total', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { applyCoupon } = await import('../services/coupon.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(applyCoupon).mockResolvedValue(couponResult);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'coupon', 'apply', 'SAVE10', '--restaurant', 'rest-123']);

    expect(capturedStdout).toContain('SAVE10');
    expect(capturedStdout).toContain('10.00');
    expect(capturedStdout).toContain('31.00');
    expect(capturedStderr).toContain('applied successfully');
  });

  it('coupon apply --json outputs JSON envelope', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { applyCoupon } = await import('../services/coupon.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(applyCoupon).mockResolvedValue(couponResult);

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'coupon', 'apply', 'SAVE10', '--restaurant', 'rest-123']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data.couponCode).toBe('SAVE10');
    expect(parsed.data.discount).toBe(10);
    expect(parsed.data.adjustedTotal).toBe(31);
  });

  it('coupon apply with invalid coupon shows error', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { applyCoupon } = await import('../services/coupon.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(applyCoupon).mockRejectedValue(new Error('优惠券已过期'));

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'waimai', 'coupon', 'apply', 'EXPIRED', '--restaurant', 'rest-123']);

    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('优惠券已过期');
    expect(process.exitCode).toBe(1);
  });

  it('coupon apply --json with invalid coupon outputs error envelope', async () => {
    const { requireAuth } = await import('../auth/session.js');
    const { applyCoupon } = await import('../services/coupon.js');
    vi.mocked(requireAuth).mockResolvedValue({ token: 'tok', cookieString: 'token=tok', userAgent: 'ua' });
    vi.mocked(applyCoupon).mockRejectedValue(new Error('优惠券已过期'));

    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', '--json', 'waimai', 'coupon', 'apply', 'EXPIRED', '--restaurant', 'rest-123']);

    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('优惠券已过期');
  });
});

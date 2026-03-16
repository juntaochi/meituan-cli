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

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// --- Mocks ---

const mockStorageState = vi.fn().mockResolvedValue({});
const mockAddCookies = vi.fn().mockResolvedValue(undefined);
const mockNewPage = vi.fn().mockResolvedValue({
  goto: vi.fn().mockResolvedValue(undefined),
  evaluate: vi.fn().mockResolvedValue({ code: 0, data: {} }),
});
const mockNewContext = vi.fn().mockResolvedValue({
  addCookies: mockAddCookies,
  newPage: mockNewPage,
  storageState: mockStorageState,
});
const mockLaunch = vi.fn().mockResolvedValue({
  newContext: mockNewContext,
  close: vi.fn().mockResolvedValue(undefined),
});
const mockUse = vi.fn();

vi.mock('playwright-extra', () => ({
  chromium: {
    use: mockUse,
    launch: mockLaunch,
  },
}));

const mockStealthPlugin = vi.fn().mockReturnValue({ name: 'stealth' });
vi.mock('puppeteer-extra-plugin-stealth', () => ({
  default: mockStealthPlugin,
}));

let mockExistsSync = vi.fn().mockReturnValue(false);
const mockMkdirSync = vi.fn();
const mockUnlinkSync = vi.fn();

vi.mock('node:fs', () => ({
  existsSync: (...args: unknown[]) => mockExistsSync(...args),
  mkdirSync: (...args: unknown[]) => mockMkdirSync(...args),
  unlinkSync: (...args: unknown[]) => mockUnlinkSync(...args),
}));

vi.mock('node:os', () => ({
  homedir: vi.fn().mockReturnValue('/mock-home'),
}));

const mockSession = {
  token: 'test-token',
  cookieString: 'token=abc; userId=123',
  userAgent: 'Mozilla/5.0 Test',
};

describe('browser-http', () => {
  let stderrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockExistsSync = vi.fn().mockReturnValue(false);
    stderrSpy = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
  });

  afterEach(() => {
    stderrSpy.mockRestore();
  });

  it('stealth plugin is registered via chromium.use() before chromium.launch()', async () => {
    // Reset module cache to re-trigger top-level stealth registration
    vi.resetModules();

    // Re-apply mocks after resetModules
    vi.doMock('playwright-extra', () => ({
      chromium: {
        use: mockUse,
        launch: mockLaunch,
      },
    }));
    vi.doMock('puppeteer-extra-plugin-stealth', () => ({
      default: mockStealthPlugin,
    }));
    vi.doMock('node:fs', () => ({
      existsSync: (...args: unknown[]) => mockExistsSync(...args),
      mkdirSync: (...args: unknown[]) => mockMkdirSync(...args),
      unlinkSync: (...args: unknown[]) => mockUnlinkSync(...args),
    }));
    vi.doMock('node:os', () => ({
      homedir: vi.fn().mockReturnValue('/mock-home'),
    }));

    const mod = await import('./browser-http.js');

    // Force an ensurePage call via createBrowserClient to ensure module executed
    const client = mod.createBrowserClient(mockSession);
    await client.post('test').json();

    // Stealth plugin should be instantiated and registered
    expect(mockStealthPlugin).toHaveBeenCalled();
    expect(mockUse).toHaveBeenCalledWith({ name: 'stealth' });

    // chromium.use() must be called before chromium.launch()
    const useOrder = mockUse.mock.invocationCallOrder[0]!;
    const launchOrder = mockLaunch.mock.invocationCallOrder[0]!;
    expect(useOrder).toBeLessThan(launchOrder);
  });

  it('when stealth plugin import fails, chromium.launch() still proceeds and warning is on stderr', async () => {
    vi.resetModules();

    vi.doMock('playwright-extra', () => ({
      chromium: {
        use: mockUse,
        launch: mockLaunch,
      },
    }));
    // Make stealth import fail
    vi.doMock('puppeteer-extra-plugin-stealth', () => {
      throw new Error('Module not found');
    });
    vi.doMock('node:fs', () => ({
      existsSync: (...args: unknown[]) => mockExistsSync(...args),
      mkdirSync: (...args: unknown[]) => mockMkdirSync(...args),
      unlinkSync: (...args: unknown[]) => mockUnlinkSync(...args),
    }));
    vi.doMock('node:os', () => ({
      homedir: vi.fn().mockReturnValue('/mock-home'),
    }));

    const mod = await import('./browser-http.js');
    const client = mod.createBrowserClient(mockSession);
    await client.post('test').json();

    // Browser should still launch
    expect(mockLaunch).toHaveBeenCalled();

    // Warning should be written to stderr
    const stderrCalls = stderrSpy.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(stderrCalls.some((msg: string) => msg.includes('stealth'))).toBe(true);
  });

  it('when storage-state.json exists, browser.newContext() is called with storageState option', async () => {
    vi.resetModules();

    const localExistsSync = vi.fn().mockReturnValue(true);

    vi.doMock('playwright-extra', () => ({
      chromium: {
        use: mockUse,
        launch: mockLaunch,
      },
    }));
    vi.doMock('puppeteer-extra-plugin-stealth', () => ({
      default: mockStealthPlugin,
    }));
    vi.doMock('node:fs', () => ({
      existsSync: localExistsSync,
      mkdirSync: mockMkdirSync,
      unlinkSync: mockUnlinkSync,
    }));
    vi.doMock('node:os', () => ({
      homedir: vi.fn().mockReturnValue('/mock-home'),
    }));

    const mod = await import('./browser-http.js');
    const client = mod.createBrowserClient(mockSession);
    await client.post('test').json();

    // newContext should be called with storageState pointing to the file
    const contextCall = mockNewContext.mock.calls[0]![0] as Record<string, unknown>;
    expect(contextCall).toHaveProperty('storageState');
    expect(String(contextCall.storageState)).toContain('storage-state.json');
  });

  it('when storage-state.json does NOT exist, browser.newContext() is called WITHOUT storageState option', async () => {
    vi.resetModules();

    const localExistsSync = vi.fn().mockReturnValue(false);

    vi.doMock('playwright-extra', () => ({
      chromium: {
        use: mockUse,
        launch: mockLaunch,
      },
    }));
    vi.doMock('puppeteer-extra-plugin-stealth', () => ({
      default: mockStealthPlugin,
    }));
    vi.doMock('node:fs', () => ({
      existsSync: localExistsSync,
      mkdirSync: mockMkdirSync,
      unlinkSync: mockUnlinkSync,
    }));
    vi.doMock('node:os', () => ({
      homedir: vi.fn().mockReturnValue('/mock-home'),
    }));

    const mod = await import('./browser-http.js');
    const client = mod.createBrowserClient(mockSession);
    await client.post('test').json();

    const contextCall = mockNewContext.mock.calls[0]![0] as Record<string, unknown>;
    expect(contextCall).not.toHaveProperty('storageState');
  });

  it('after page.goto() completes, context.storageState({ path }) is called to save state', async () => {
    vi.resetModules();

    vi.doMock('playwright-extra', () => ({
      chromium: {
        use: mockUse,
        launch: mockLaunch,
      },
    }));
    vi.doMock('puppeteer-extra-plugin-stealth', () => ({
      default: mockStealthPlugin,
    }));
    vi.doMock('node:fs', () => ({
      existsSync: (...args: unknown[]) => mockExistsSync(...args),
      mkdirSync: (...args: unknown[]) => mockMkdirSync(...args),
      unlinkSync: (...args: unknown[]) => mockUnlinkSync(...args),
    }));
    vi.doMock('node:os', () => ({
      homedir: vi.fn().mockReturnValue('/mock-home'),
    }));

    const mod = await import('./browser-http.js');
    const client = mod.createBrowserClient(mockSession);
    await client.post('test').json();

    // mkdirSync should be called to ensure directory exists
    expect(mockMkdirSync).toHaveBeenCalledWith(
      expect.stringContaining('browser-state'),
      { recursive: true },
    );

    // context.storageState should be called with path
    expect(mockStorageState).toHaveBeenCalledWith({
      path: expect.stringContaining('storage-state.json'),
    });
  });

  it('IP awareness warning is written to stderr on first ensurePage() call', async () => {
    vi.resetModules();

    vi.doMock('playwright-extra', () => ({
      chromium: {
        use: mockUse,
        launch: mockLaunch,
      },
    }));
    vi.doMock('puppeteer-extra-plugin-stealth', () => ({
      default: mockStealthPlugin,
    }));
    vi.doMock('node:fs', () => ({
      existsSync: (...args: unknown[]) => mockExistsSync(...args),
      mkdirSync: (...args: unknown[]) => mockMkdirSync(...args),
      unlinkSync: (...args: unknown[]) => mockUnlinkSync(...args),
    }));
    vi.doMock('node:os', () => ({
      homedir: vi.fn().mockReturnValue('/mock-home'),
    }));

    const mod = await import('./browser-http.js');
    const client = mod.createBrowserClient(mockSession);
    await client.post('test').json();

    const stderrCalls = stderrSpy.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(stderrCalls.some((msg: string) => msg.toLowerCase().includes('residential') || msg.toLowerCase().includes('ip'))).toBe(true);
  });

  it('second ensurePage() call reuses cached page (no duplicate warning, no duplicate launch)', async () => {
    vi.resetModules();

    vi.doMock('playwright-extra', () => ({
      chromium: {
        use: mockUse,
        launch: mockLaunch,
      },
    }));
    vi.doMock('puppeteer-extra-plugin-stealth', () => ({
      default: mockStealthPlugin,
    }));
    vi.doMock('node:fs', () => ({
      existsSync: (...args: unknown[]) => mockExistsSync(...args),
      mkdirSync: (...args: unknown[]) => mockMkdirSync(...args),
      unlinkSync: (...args: unknown[]) => mockUnlinkSync(...args),
    }));
    vi.doMock('node:os', () => ({
      homedir: vi.fn().mockReturnValue('/mock-home'),
    }));

    const mod = await import('./browser-http.js');
    const client = mod.createBrowserClient(mockSession);

    // First call
    await client.post('test1').json();
    const launchCountAfterFirst = mockLaunch.mock.calls.length;
    const stderrCountAfterFirst = stderrSpy.mock.calls.length;

    // Second call
    await client.post('test2').json();

    // Should NOT have launched again
    expect(mockLaunch.mock.calls.length).toBe(launchCountAfterFirst);
    // Should NOT have printed more warnings
    expect(stderrSpy.mock.calls.length).toBe(stderrCountAfterFirst);
  });
});

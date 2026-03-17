import { describe, it, expect, vi, beforeEach } from 'vitest';

// --- Mocks ---

// In-memory store for keyring (same pattern as credential.test.ts)
let store: Record<string, string> = {};

// Mock @napi-rs/keyring with an in-memory store
// Uses a regular function (not arrow) so it can be used as a constructor with `new`
vi.mock('@napi-rs/keyring', () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Entry: vi.fn().mockImplementation(function (this: any, service: string, account: string) {
    const key = `${service}:${account}`;
    this.setPassword = vi.fn((pw: string) => {
      store[key] = pw;
    });
    this.getPassword = vi.fn(() => {
      const val = store[key];
      if (val === undefined) throw new Error('not found');
      return val;
    });
    this.deletePassword = vi.fn(() => {
      delete store[key];
    });
  }),
}));

// Mock node:fs for storageState invalidation
const mockExistsSync = vi.fn();
const mockUnlinkSync = vi.fn();
vi.mock('node:fs', () => ({
  existsSync: (...args: unknown[]) => mockExistsSync(...args),
  unlinkSync: (...args: unknown[]) => mockUnlinkSync(...args),
}));

// Mock the STORAGE_STATE_FILE export from browser-http
vi.mock('../client/browser-http.js', () => ({
  STORAGE_STATE_FILE: '/mock-home/.config/meituan-cli/browser-state/storage-state.json',
}));

describe('storageState invalidation on login', () => {
  beforeEach(() => {
    store = {};
    vi.clearAllMocks();
  });

  it('loginWithToken() deletes storage-state.json if it exists', async () => {
    mockExistsSync.mockReturnValue(true);

    const { loginWithToken } = await import('./login.js');
    loginWithToken('new-token');

    expect(mockExistsSync).toHaveBeenCalledWith(
      '/mock-home/.config/meituan-cli/browser-state/storage-state.json',
    );
    expect(mockUnlinkSync).toHaveBeenCalledWith(
      '/mock-home/.config/meituan-cli/browser-state/storage-state.json',
    );
  });

  it('loginWithCookie() deletes storage-state.json if it exists', async () => {
    mockExistsSync.mockReturnValue(true);

    const { loginWithCookie } = await import('./login.js');
    loginWithCookie('token=abc; userId=123');

    expect(mockExistsSync).toHaveBeenCalledWith(
      '/mock-home/.config/meituan-cli/browser-state/storage-state.json',
    );
    expect(mockUnlinkSync).toHaveBeenCalledWith(
      '/mock-home/.config/meituan-cli/browser-state/storage-state.json',
    );
  });

  it('loginWithToken() does not throw if storage-state.json does not exist', async () => {
    mockExistsSync.mockReturnValue(false);

    const { loginWithToken } = await import('./login.js');

    expect(() => loginWithToken('new-token')).not.toThrow();
    expect(mockUnlinkSync).not.toHaveBeenCalled();
  });

  it('logout() deletes storage-state.json if it exists', async () => {
    mockExistsSync.mockReturnValue(true);

    const { logout } = await import('./login.js');
    logout();

    expect(mockExistsSync).toHaveBeenCalledWith(
      '/mock-home/.config/meituan-cli/browser-state/storage-state.json',
    );
    expect(mockUnlinkSync).toHaveBeenCalledWith(
      '/mock-home/.config/meituan-cli/browser-state/storage-state.json',
    );
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';

// In-memory store shared across all mock Entry instances within a test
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

describe('credential', () => {
  beforeEach(() => {
    // Reset in-memory store before each test
    store = {};
  });

  it('saveToken() then loadToken() returns the stored token', async () => {
    const { saveToken, loadToken } = await import('./credential.js');
    saveToken('my-token');
    expect(loadToken()).toBe('my-token');
  });

  it('loadToken() returns null when keyring entry does not exist', async () => {
    const { loadToken } = await import('./credential.js');
    // Store is empty — getPassword will throw, loadToken returns null
    expect(loadToken()).toBeNull();
  });

  it('deleteToken() removes the stored token', async () => {
    const { saveToken, loadToken, deleteToken } = await import('./credential.js');
    saveToken('to-be-deleted');
    deleteToken();
    expect(loadToken()).toBeNull();
  });

  it('deleteToken() does not throw when no token exists', async () => {
    const { deleteToken } = await import('./credential.js');
    expect(() => deleteToken()).not.toThrow();
  });
});

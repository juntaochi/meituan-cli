import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import nock from 'nock';

// Mock config module to avoid real conf file I/O
vi.mock('../config/config.js', () => ({
  config: {
    get: vi.fn((key: string) => {
      if (key === 'rateLimitMinMs') return 50;
      if (key === 'rateLimitMaxMs') return 100; // narrowed for speed in tests
      return undefined;
    }),
  },
}));

const mockSession = {
  token: 'test-token-abc123',
  cookieString: 'token=test-token-abc123',
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
};

const mockSigner = {
  sign: vi.fn(async () => ''),
};

describe('createHttpClient', () => {
  beforeEach(() => {
    nock.cleanAll();
    vi.clearAllMocks();
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('returns a got instance with .get and .post methods', async () => {
    const { createHttpClient } = await import('./http.js');
    const client = createHttpClient(mockSession, mockSigner);
    expect(typeof client.get).toBe('function');
    expect(typeof client.post).toBe('function');
  });

  it('beforeRequest hook injects cookie header from session.cookieString', async () => {
    const { createHttpClient } = await import('./http.js');
    const client = createHttpClient(mockSession, mockSigner);

    const scope = nock('https://h5.waimai.meituan.com')
      .get('/api/test')
      .reply(function () {
        const cookieHeader = this.req.headers['cookie'];
        if (cookieHeader === mockSession.cookieString) {
          return [200, { code: 0, data: 'ok' }];
        }
        return [400, { code: -1, data: null, msg: `cookie mismatch: ${cookieHeader}` }];
      });

    const response = await client.get('api/test').json<{ code: number; data: unknown }>();
    expect(response.code).toBe(0);
    expect(scope.isDone()).toBe(true);
  });

  it('beforeRequest hook injects user-agent header from session.userAgent', async () => {
    const { createHttpClient } = await import('./http.js');
    const client = createHttpClient(mockSession, mockSigner);

    const scope = nock('https://h5.waimai.meituan.com')
      .get('/api/test-ua')
      .reply(function () {
        const ua = this.req.headers['user-agent'];
        if (ua === mockSession.userAgent) {
          return [200, { code: 0, data: 'ua-ok' }];
        }
        return [400, { code: -1, data: null, msg: `ua mismatch: ${ua}` }];
      });

    const response = await client.get('api/test-ua').json<{ code: number }>();
    expect(response.code).toBe(0);
    expect(scope.isDone()).toBe(true);
  });

  it('beforeRequest hook delays by at least rateLimitMinMs (50ms)', async () => {
    const { createHttpClient } = await import('./http.js');
    const client = createHttpClient(mockSession, mockSigner);

    nock('https://h5.waimai.meituan.com')
      .get('/api/timing')
      .reply(200, { code: 0, data: null });

    const start = Date.now();
    await client.get('api/timing').json();
    const elapsed = Date.now() - start;

    expect(elapsed).toBeGreaterThanOrEqual(50);
  }, 5000);

  it('afterResponse hook returns response unchanged when code is 0 (success)', async () => {
    const { createHttpClient } = await import('./http.js');
    const client = createHttpClient(mockSession, mockSigner);

    nock('https://h5.waimai.meituan.com')
      .get('/api/success')
      .reply(200, { code: 0, data: { result: 'all good' } });

    const response = await client.get('api/success').json<{ code: number; data: { result: string } }>();
    expect(response.code).toBe(0);
    expect(response.data.result).toBe('all good');
  });

  it('afterResponse hook throws AuthError when response body contains session-expired code 1', async () => {
    const { createHttpClient } = await import('./http.js');
    const { AuthError } = await import('../types/index.js');
    const client = createHttpClient(mockSession, mockSigner);

    nock('https://h5.waimai.meituan.com')
      .get('/api/expired')
      .times(3) // allow for retries
      .reply(200, { code: 1, msg: 'session expired', data: null });

    // got wraps errors thrown in afterResponse hooks in RequestError with cause = AuthError
    await expect(
      client.get('api/expired').json()
    ).rejects.toSatisfy((err: unknown) => {
      if (err instanceof AuthError) return true;
      if (err instanceof Error && err.cause instanceof AuthError) return true;
      return false;
    });
  }, 10000);

  it('afterResponse hook throws AuthError for SESSION_EXPIRED_CODES including 401', async () => {
    const { createHttpClient } = await import('./http.js');
    const { AuthError } = await import('../types/index.js');
    const client = createHttpClient(mockSession, mockSigner);

    // Disable retries for speed — error code 401 triggers expiry
    nock('https://h5.waimai.meituan.com')
      .get('/api/auth-fail')
      .times(3)
      .reply(200, { code: 401, msg: 'unauthorized', data: null });

    // got wraps errors thrown in afterResponse hooks in RequestError with cause = AuthError
    await expect(
      client.get('api/auth-fail').json()
    ).rejects.toSatisfy((err: unknown) => {
      if (err instanceof AuthError) return true;
      if (err instanceof Error && err.cause instanceof AuthError) return true;
      return false;
    });
  }, 10000);

  it('MEITUAN_BASE_URL equals https://h5.waimai.meituan.com', async () => {
    const { MEITUAN_BASE_URL } = await import('./endpoints.js');
    expect(MEITUAN_BASE_URL).toBe('https://h5.waimai.meituan.com');
  });

  it('SESSION_EXPIRED_CODES contains 1, 401, and 10001', async () => {
    const { SESSION_EXPIRED_CODES } = await import('./types.js');
    expect(SESSION_EXPIRED_CODES).toContain(1);
    expect(SESSION_EXPIRED_CODES).toContain(401);
    expect(SESSION_EXPIRED_CODES).toContain(10001);
  });
});

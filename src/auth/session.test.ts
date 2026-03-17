import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./credential.js', () => ({
  loadToken: vi.fn(),
  loadCookie: vi.fn(),
}));

describe('requireAuth', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('throws AuthError when no token and no cookie', async () => {
    const credModule = await import('./credential.js');
    vi.mocked(credModule.loadToken).mockReturnValue(null);
    vi.mocked(credModule.loadCookie).mockReturnValue(null);

    const { requireAuth } = await import('./session.js');
    const { AuthError } = await import('../types/index.js');

    await expect(requireAuth()).rejects.toThrow(AuthError);
    await expect(requireAuth()).rejects.toThrow('mt auth login');
  });

  it('returns a Session object with matching token when token is stored', async () => {
    const credModule = await import('./credential.js');
    vi.mocked(credModule.loadToken).mockReturnValue('test-token-123');

    const { requireAuth } = await import('./session.js');
    const session = await requireAuth();
    expect(session.token).toBe('test-token-123');
  });

  it('returns a Session with userAgent containing "Mozilla"', async () => {
    const credModule = await import('./credential.js');
    vi.mocked(credModule.loadToken).mockReturnValue('any-token');

    const { requireAuth } = await import('./session.js');
    const session = await requireAuth();
    expect(session.userAgent).toContain('Mozilla');
  });

  it('returns a Session with a cookieString containing the token', async () => {
    const credModule = await import('./credential.js');
    vi.mocked(credModule.loadToken).mockReturnValue('cookie-token');
    vi.mocked(credModule.loadCookie).mockReturnValue(null);

    const { requireAuth } = await import('./session.js');
    const session = await requireAuth();
    expect(session.cookieString).toContain('cookie-token');
  });

  it('prefers full cookie string over token=xxx when cookie is stored', async () => {
    const credModule = await import('./credential.js');
    vi.mocked(credModule.loadToken).mockReturnValue('my-token');
    vi.mocked(credModule.loadCookie).mockReturnValue('token=my-token; userId=12345; uuid=test-uuid');

    const { requireAuth } = await import('./session.js');
    const session = await requireAuth();
    expect(session.cookieString).toBe('token=my-token; userId=12345; uuid=test-uuid');
  });

  it('falls back to token=xxx when no cookie is stored', async () => {
    const credModule = await import('./credential.js');
    vi.mocked(credModule.loadToken).mockReturnValue('fallback-token');
    vi.mocked(credModule.loadCookie).mockReturnValue(null);

    const { requireAuth } = await import('./session.js');
    const session = await requireAuth();
    expect(session.cookieString).toBe('token=fallback-token');
  });

  it('authenticates with cookie only when no token stored', async () => {
    const credModule = await import('./credential.js');
    vi.mocked(credModule.loadToken).mockReturnValue(null);
    vi.mocked(credModule.loadCookie).mockReturnValue('token=abc; userId=123');

    const { requireAuth } = await import('./session.js');
    const session = await requireAuth();
    expect(session.token).toBe('abc');
    expect(session.cookieString).toBe('token=abc; userId=123');
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('./credential.js', () => ({
  loadToken: vi.fn(),
}));

describe('requireAuth', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('throws AuthError with "mt auth login" message when no token', async () => {
    const credModule = await import('./credential.js');
    vi.mocked(credModule.loadToken).mockReturnValue(null);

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

    const { requireAuth } = await import('./session.js');
    const session = await requireAuth();
    expect(session.cookieString).toContain('cookie-token');
  });
});

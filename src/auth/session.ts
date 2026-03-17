import { loadToken, loadCookie } from './credential.js';
import { AuthError } from '../types/index.js';
import type { Session } from '../types/index.js';

const DEFAULT_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

export async function requireAuth(): Promise<Session> {
  const token = loadToken();
  if (!token) {
    throw new AuthError('Not logged in. Run: mt auth login');
  }
  const cookieOverride = loadCookie();
  return buildSession(token, cookieOverride);
}

function buildSession(token: string, cookieOverride?: string | null): Session {
  return {
    token,
    cookieString: cookieOverride ?? `token=${token}`,
    userAgent: DEFAULT_USER_AGENT,
  };
}

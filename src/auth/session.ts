import { loadToken, loadCookie } from './credential.js';
import { AuthError } from '../types/index.js';
import type { Session } from '../types/index.js';

const DEFAULT_USER_AGENT = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

export async function requireAuth(): Promise<Session> {
  const token = loadToken();
  const cookie = loadCookie();
  if (!token && !cookie) {
    throw new AuthError('Not logged in. Run: mt auth login');
  }
  // Extract token from cookie string if no standalone token stored
  const effectiveToken = token ?? extractTokenFromCookie(cookie!);
  return buildSession(effectiveToken, cookie);
}

function extractTokenFromCookie(cookie: string): string {
  const match = cookie.match(/(?:^|;\s*)token=([^;]+)/);
  return match?.[1] ?? 'cookie-auth';
}

function sanitizeCookie(cookie: string): string {
  // Strip whitespace/newlines that may have been introduced when pasting long cookie strings
  const collapsed = cookie.replace(/[\r\n]+\s*/g, '');
  // Filter out cookie pairs with characters that Node.js http rejects in headers
  return collapsed
    .split(/;\s*/)
    .filter((pair) => /^[\x20-\x7E]+$/.test(pair))
    .join('; ');
}

function buildSession(token: string, cookieOverride?: string | null): Session {
  return {
    token,
    cookieString: cookieOverride ? sanitizeCookie(cookieOverride) : `token=${token}`,
    userAgent: DEFAULT_USER_AGENT,
  };
}

import { saveToken, loadToken, deleteToken, saveCookie, loadCookie, deleteCookie } from './credential.js';
import { existsSync, unlinkSync } from 'node:fs';
import { STORAGE_STATE_FILE } from '../client/browser-http.js';

/**
 * Invalidate cached browser storageState so a stale session from
 * a previous login doesn't persist after credential changes.
 */
function invalidateBrowserState(): void {
  try {
    if (existsSync(STORAGE_STATE_FILE)) {
      unlinkSync(STORAGE_STATE_FILE);
    }
  } catch { /* best-effort cleanup */ }
}

export function loginWithToken(token: string): { success: boolean; message: string } {
  saveToken(token);
  invalidateBrowserState();
  return { success: true, message: 'Token saved. Run: mt auth whoami to verify.' };
}

export function loginWithCookie(cookie: string): { success: boolean; message: string } {
  saveCookie(cookie);
  invalidateBrowserState();
  return { success: true, message: 'Cookie saved. Run: mt auth whoami to verify.' };
}

export function logout(): { success: boolean; message: string } {
  deleteToken();
  deleteCookie();
  invalidateBrowserState();
  return { success: true, message: 'Logged out. Token removed from keychain.' };
}

export function whoami(): {
  loggedIn: boolean;
  authMode?: 'token' | 'cookie';
  tokenPreview?: string;
  cookiePreview?: string;
} {
  const token = loadToken();
  const cookie = loadCookie();

  if (!token && !cookie) {
    return { loggedIn: false };
  }

  const result: {
    loggedIn: boolean;
    authMode?: 'token' | 'cookie';
    tokenPreview?: string;
    cookiePreview?: string;
  } = { loggedIn: true };

  if (cookie) {
    result.authMode = 'cookie';
    result.cookiePreview = cookie.length > 20 ? `${cookie.slice(0, 20)}...` : '***';
    if (token) {
      const tokenPreview = token.length > 12
        ? `${token.slice(0, 8)}...${token.slice(-4)}`
        : '***';
      result.tokenPreview = tokenPreview;
    }
  } else if (token) {
    result.authMode = 'token';
    const preview = token.length > 12
      ? `${token.slice(0, 8)}...${token.slice(-4)}`
      : '***';
    result.tokenPreview = preview;
  }

  return result;
}

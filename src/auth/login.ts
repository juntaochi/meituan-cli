import { saveToken, loadToken, deleteToken, saveCookie, loadCookie, deleteCookie } from './credential.js';

export function loginWithToken(token: string): { success: boolean; message: string } {
  saveToken(token);
  return { success: true, message: 'Token saved. Run: mt auth whoami to verify.' };
}

export function loginWithCookie(cookie: string): { success: boolean; message: string } {
  saveCookie(cookie);
  return { success: true, message: 'Cookie saved. Run: mt auth whoami to verify.' };
}

export function logout(): { success: boolean; message: string } {
  deleteToken();
  deleteCookie();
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

import { Entry } from '@napi-rs/keyring';

const SERVICE = 'mt-cli';
const ACCOUNT = 'meituan-session';
const COOKIE_ACCOUNT = 'meituan-cookie';

export function saveToken(token: string): void {
  new Entry(SERVICE, ACCOUNT).setPassword(token);
}

export function loadToken(): string | null {
  try {
    return new Entry(SERVICE, ACCOUNT).getPassword();
  } catch {
    return null;
  }
}

export function deleteToken(): void {
  try {
    new Entry(SERVICE, ACCOUNT).deletePassword();
  } catch { /* already deleted */ }
}

export function saveCookie(cookie: string): void {
  new Entry(SERVICE, COOKIE_ACCOUNT).setPassword(cookie);
}

export function loadCookie(): string | null {
  try {
    return new Entry(SERVICE, COOKIE_ACCOUNT).getPassword();
  } catch {
    return null;
  }
}

export function deleteCookie(): void {
  try {
    new Entry(SERVICE, COOKIE_ACCOUNT).deletePassword();
  } catch { /* already deleted */ }
}

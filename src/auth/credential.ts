import { Entry } from '@napi-rs/keyring';

const SERVICE = 'mt-cli';
const ACCOUNT = 'meituan-session';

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

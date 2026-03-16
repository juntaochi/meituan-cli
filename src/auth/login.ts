import { saveToken, loadToken, deleteToken } from './credential.js';

export function loginWithToken(token: string): { success: boolean; message: string } {
  saveToken(token);
  return { success: true, message: 'Token saved. Run: mt auth whoami to verify.' };
}

export function logout(): { success: boolean; message: string } {
  deleteToken();
  return { success: true, message: 'Logged out. Token removed from keychain.' };
}

export function whoami(): { loggedIn: boolean; tokenPreview?: string } {
  const token = loadToken();
  if (!token) {
    return { loggedIn: false };
  }
  // Show first 8 and last 4 chars for identification without exposing full token
  const preview = token.length > 12
    ? `${token.slice(0, 8)}...${token.slice(-4)}`
    : '***';
  return { loggedIn: true, tokenPreview: preview };
}

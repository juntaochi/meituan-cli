/**
 * Browser-based HTTP client for Meituan API endpoints that require mtgsig.
 * Uses Playwright page.evaluate(fetch(...)) so H5guard.js transparently signs requests.
 *
 * Enhanced with:
 * - Stealth plugin (playwright-extra) to evade bot detection
 * - storageState persistence for faster warm starts
 * - IP awareness warning for datacenter/VPS users
 *
 * Usage: same interface as the got-based client — services call client.post(endpoint, {body}).json()
 */
import { chromium } from 'playwright-extra';
import type { Browser, BrowserContext, Page } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { commonQueryParams, MEITUAN_BASE_URL } from './endpoints.js';
import type { Session } from '../types/index.js';
import { AuthError } from '../types/index.js';
import { SESSION_EXPIRED_CODES } from './types.js';
import type { ApiClient } from './api-client.js';

const BROWSER_STATE_DIR = join(homedir(), '.config', 'meituan-cli', 'browser-state');
export const STORAGE_STATE_FILE = join(BROWSER_STATE_DIR, 'storage-state.json');

// Register stealth plugin at module level with graceful fallback
let _stealthRegistered = false;
async function registerStealth(): Promise<void> {
  if (_stealthRegistered) return;
  _stealthRegistered = true;
  try {
    const StealthPlugin = (await import('puppeteer-extra-plugin-stealth')).default;
    chromium.use(StealthPlugin());
  } catch {
    process.stderr.write('Warning: stealth plugin not available, continuing without it\n');
  }
}

let browser: Browser | null = null;
let context: BrowserContext | null = null;
let page: Page | null = null;
let initialized = false;

async function ensurePage(session: Session): Promise<Page> {
  if (page && initialized) return page;

  // Register stealth before launch
  await registerStealth();

  process.stderr.write('Starting browser proxy (first request may be slow)...\n');

  // IP awareness warning (once per session)
  process.stderr.write(
    'Tip: For best results with Meituan, run from a residential IP (not VPS/datacenter).\n',
  );

  browser = await chromium.launch({ headless: true });

  // Build context options -- restore storageState if available
  const contextOpts: Record<string, unknown> = { userAgent: session.userAgent };
  if (existsSync(STORAGE_STATE_FILE)) {
    contextOpts.storageState = STORAGE_STATE_FILE;
  }
  context = await browser.newContext(contextOpts);

  // Always set fresh cookies from session (overrides any stale ones from storageState)
  const cookiePairs = session.cookieString.replace(/[\r\n]+\s*/g, '').split(/;\s*/);
  const cookies = cookiePairs
    .filter((p) => /^[\x20-\x7E]+$/.test(p) && p.includes('='))
    .map((p) => {
      const i = p.indexOf('=');
      return { name: p.substring(0, i), value: p.substring(i + 1), domain: '.meituan.com', path: '/' };
    });
  await context.addCookies(cookies);

  page = await context.newPage();
  await page.goto('https://h5.waimai.meituan.com/', { waitUntil: 'networkidle', timeout: 30000 });

  // Save state for next run (localStorage from H5guard, etc.)
  mkdirSync(BROWSER_STATE_DIR, { recursive: true });
  await context.storageState({ path: STORAGE_STATE_FILE });

  initialized = true;
  process.stderr.write('Browser proxy ready.\n');
  return page;
}

export function createBrowserClient(session: Session): ApiClient {
  function post(endpoint: string, opts?: { body?: string; headers?: Record<string, string> }) {
    return {
      async json<T = unknown>(): Promise<T> {
        const p = await ensurePage(session);
        const url = new URL(endpoint, MEITUAN_BASE_URL + '/');
        const common = commonQueryParams();
        for (const [k, v] of Object.entries(common)) url.searchParams.set(k, v);

        const result = await p.evaluate(
          async ({ fetchUrl, fetchBody }) => {
            const guard = (globalThis as any).H5guard;

            // Append _token from H5guard (required "通用参数")
            let body = fetchBody || '';
            if (guard && guard.getfp && !body.includes('_token=')) {
              try {
                const token = guard.getfp();
                if (token) body += (body ? '&' : '') + '_token=' + encodeURIComponent(token);
              } catch (_) { /* ignore */ }
            }

            // Sign the request with H5guard
            const reqObj = { url: fetchUrl, type: 'POST', data: body };
            const signed = guard ? await guard.sign(reqObj) : reqObj;
            const mtgsig = signed?.headers?.mtgsig || '';

            const hdrs: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
            if (mtgsig) hdrs['mtgsig'] = mtgsig;

            const res = await fetch(fetchUrl, {
              method: 'POST',
              credentials: 'include',
              headers: hdrs,
              body,
            });
            return res.json();
          },
          { fetchUrl: url.toString(), fetchBody: opts?.body || null },
        );

        // Check session expiry
        if (result && typeof result === 'object' && 'code' in result) {
          const code = Number((result as { code: unknown }).code);
          if ((SESSION_EXPIRED_CODES as readonly number[]).includes(code)) {
            throw new AuthError(`Session expired (code: ${code}). Run: mt auth login`);
          }
        }
        return result as T;
      },
    };
  }

  // Also provide get for backward compat
  function get(endpoint: string, opts?: { searchParams?: Record<string, string | number> }) {
    const url = new URL(endpoint, MEITUAN_BASE_URL + '/');
    if (opts?.searchParams) {
      for (const [k, v] of Object.entries(opts.searchParams)) url.searchParams.set(k, String(v));
    }
    return post(url.pathname.slice(1) + url.search);
  }

  return { post, get };
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
    context = null;
    page = null;
    initialized = false;
  }
}

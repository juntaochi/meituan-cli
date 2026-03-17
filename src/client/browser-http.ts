/**
 * Browser-based HTTP client for Meituan API endpoints that require mtgsig.
 * Uses Playwright page.evaluate(fetch(...)) so H5guard.js transparently signs requests.
 *
 * Usage: same interface as the got-based client — services call client.post(endpoint, {body}).json()
 */
import { chromium, type Browser, type Page } from 'playwright';
import { commonQueryParams, MEITUAN_BASE_URL } from './endpoints.js';
import type { Session } from '../types/index.js';
import { AuthError } from '../types/index.js';
import { SESSION_EXPIRED_CODES } from './types.js';
import type { ApiClient } from './api-client.js';

let browser: Browser | null = null;
let page: Page | null = null;
let initialized = false;

async function ensurePage(session: Session): Promise<Page> {
  if (page && initialized) return page;

  process.stderr.write('Starting browser proxy (first request may be slow)...\n');
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ userAgent: session.userAgent });

  // Parse and set cookies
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
    page = null;
    initialized = false;
  }
}

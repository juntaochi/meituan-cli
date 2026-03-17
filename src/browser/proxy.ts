/**
 * Playwright-based HTTP proxy for Meituan API calls.
 * Starts a headless browser, loads H5guard.js by navigating to meituan,
 * then routes all API calls through page.evaluate(fetch(...)) so that
 * H5guard.js transparently signs every request with mtgsig.
 */
import { chromium, type Browser, type Page } from 'playwright';
import type { Session } from '../types/index.js';

let browser: Browser | null = null;
let page: Page | null = null;
let initialized = false;

export async function ensureBrowser(session: Session): Promise<Page> {
  if (page && initialized) return page;

  process.stderr.write('Starting browser proxy (first request may be slow)...\n');

  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: session.userAgent,
  });

  // Set cookies from session
  const cookiePairs = session.cookieString.replace(/[\r\n]+\s*/g, '').split(/;\s*/);
  const cookies = cookiePairs
    .filter((pair) => /^[\x20-\x7E]+$/.test(pair) && pair.includes('='))
    .map((pair) => {
      const eqIdx = pair.indexOf('=');
      return {
        name: pair.substring(0, eqIdx),
        value: pair.substring(eqIdx + 1),
        domain: '.meituan.com',
        path: '/',
      };
    });
  await context.addCookies(cookies);

  page = await context.newPage();

  // Navigate to meituan H5 to load H5guard.js
  await page.goto('https://h5.waimai.meituan.com/', { waitUntil: 'networkidle', timeout: 30000 });
  initialized = true;

  process.stderr.write('Browser proxy ready.\n');
  return page;
}

export interface BrowserFetchOptions {
  method?: 'GET' | 'POST';
  body?: string;
  headers?: Record<string, string>;
}

/**
 * Make an API request through the browser context.
 * H5guard.js will automatically intercept and add mtgsig.
 */
export async function browserFetch(
  session: Session,
  url: string,
  options: BrowserFetchOptions = {},
): Promise<unknown> {
  const p = await ensureBrowser(session);

  const result = await p.evaluate(
    async ({ url, method, body, headers }) => {
      const res = await fetch(url, {
        method: method || 'POST',
        credentials: 'include',
        headers: headers || { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body || undefined,
      });
      return res.json();
    },
    {
      url,
      method: options.method || 'POST',
      body: options.body || null,
      headers: options.headers || { 'Content-Type': 'application/x-www-form-urlencoded' },
    },
  );

  return result;
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
    page = null;
    initialized = false;
  }
}

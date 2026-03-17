/**
 * Browser-based Signer using Playwright + H5guard.js.
 *
 * Starts a headless browser once, loads Meituan H5 page to get H5guard.js,
 * then calls H5guard.sign() for each request to generate mtgsig.
 * The browser stays alive for the CLI session lifetime.
 */
import { chromium, type Browser, type Page } from 'playwright';
import type { Signer } from './signer.js';
import type { Session } from '../types/index.js';
import { MEITUAN_BASE_URL } from '../client/endpoints.js';

let browser: Browser | null = null;
let page: Page | null = null;
let ready = false;

async function ensureReady(session: Session): Promise<Page> {
  if (page && ready) return page;

  process.stderr.write('Initializing H5guard signer (first request may be slow)...\n');

  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ userAgent: session.userAgent });

  // Set cookies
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
  ready = true;

  process.stderr.write('H5guard signer ready.\n');
  return page;
}

export class BrowserSigner implements Signer {
  private session: Session;

  constructor(session: Session) {
    this.session = session;
  }

  async sign(urlPath: string, params: Record<string, string>): Promise<string> {
    const p = await ensureReady(this.session);

    // Build full URL like H5guard expects
    const url = new URL(urlPath, MEITUAN_BASE_URL + '/');
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }

    const mtgsig = await p.evaluate(async (reqUrl: string) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const guard = (globalThis as any).H5guard;
      const result = await guard.sign({ url: reqUrl, type: 'POST', data: '' });
      return result?.headers?.mtgsig || '';
    }, url.toString());

    return mtgsig;
  }

  async close(): Promise<void> {
    if (browser) {
      await browser.close();
      browser = null;
      page = null;
      ready = false;
    }
  }
}

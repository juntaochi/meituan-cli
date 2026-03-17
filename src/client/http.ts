import got, { type BeforeRequestHook, type AfterResponseHook } from 'got';
import { CookieJar } from 'tough-cookie';
import { HttpCookieAgent, HttpsCookieAgent } from 'http-cookie-agent/http';
import type { Session } from '../types/index.js';
import { AuthError } from '../types/index.js';
import type { Signer } from '../signing/signer.js';
import { config } from '../config/config.js';
import { MEITUAN_BASE_URL, commonQueryParams } from './endpoints.js';
import { SESSION_EXPIRED_CODES } from './types.js';

function randomDelay(): Promise<void> {
  const min = config.get('rateLimitMinMs');
  const max = config.get('rateLimitMaxMs');
  const ms = min + Math.random() * (max - min);
  return new Promise((res) => setTimeout(res, ms));
}

export function createHttpClient(session: Session, signer: Signer) {
  const jar = new CookieJar();

  const injectSessionHeaders: BeforeRequestHook = async (options) => {
    await randomDelay(); // AUTH-04: rate limiting with jitter
    options.headers['cookie'] = session.cookieString;
    options.headers['user-agent'] = session.userAgent;

    // Append common Meituan query params to every request
    if (options.url?.searchParams) {
      const common = commonQueryParams();
      for (const [k, v] of Object.entries(common)) {
        if (!options.url.searchParams.has(k)) {
          options.url.searchParams.set(k, v);
        }
      }
    }

    // AUTH-02: mtgsig signing (stub returns '' in Phase 1)
    const urlPath = options.url?.pathname ?? '';
    const params: Record<string, string> = {};
    if (options.url?.searchParams) {
      for (const [k, v] of options.url.searchParams) {
        params[k] = v;
      }
    }
    const sig = await signer.sign(urlPath, params);
    if (sig) {
      // mtgsig is a query parameter, not a header
      options.url?.searchParams.set('mtgsig', sig);
    }
  };

  const detectSessionExpiry: AfterResponseHook = (response) => {
    // Try to parse response body for Meituan error codes
    try {
      const body = typeof response.body === 'string' ? JSON.parse(response.body) : response.body;
      if (body && typeof body === 'object' && 'code' in body) {
        const code = Number((body as { code: number | string }).code);
        if ((SESSION_EXPIRED_CODES as readonly number[]).includes(code)) {
          throw new AuthError(`Session expired (code: ${code}). Run: mt auth login`);
        }
      }
    } catch (err) {
      if (err instanceof AuthError) throw err;
      // Non-JSON response or parse error — not a session expiry
    }
    return response;
  };

  return got.extend({
    prefixUrl: MEITUAN_BASE_URL,
    agent: {
      http: new HttpCookieAgent({ cookies: { jar } }),
      https: new HttpsCookieAgent({ cookies: { jar } }),
    },
    hooks: {
      beforeRequest: [injectSessionHeaders],
      afterResponse: [detectSessionExpiry],
    },
    timeout: { request: 15_000 },
    retry: { limit: 2, methods: ['GET', 'POST'] },
  });
}

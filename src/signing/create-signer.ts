/**
 * Factory to create the best available signer.
 * Always returns StubSigner since mtgsig signing alone is insufficient —
 * Meituan also checks TLS fingerprint and request headers, so we use
 * the browser proxy approach (page.evaluate(fetch)) for endpoints that need signing.
 * The StubSigner is kept for endpoints that don't need mtgsig (like address list).
 */
import type { Signer } from './signer.js';
import type { Session } from '../types/index.js';
import { StubSigner } from './stub.js';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function createSigner(_session: Session): Promise<Signer> {
  return new StubSigner();
}

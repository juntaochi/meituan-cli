/**
 * Signing interface for Meituan mtgsig.
 * Phase 1: StubSigner (returns empty string).
 * Post-research-spike: RealSigner implements actual H5guard.js signing.
 */
export interface Signer {
  sign(urlPath: string, params: Record<string, string>): Promise<string>;
}

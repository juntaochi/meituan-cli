import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { StubSigner } from './stub.js';

describe('StubSigner', () => {
  let stderrSpy: ReturnType<typeof vi.spyOn>;
  let stdoutSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sign() resolves to an empty string', async () => {
    const signer = new StubSigner();
    const result = await signer.sign('/api/test', { key: 'val' });
    expect(result).toBe('');
  });

  it('sign() writes a warning containing "stub" to stderr', async () => {
    const signer = new StubSigner();
    await signer.sign('/api/test', { key: 'val' });

    const stderrCalls = stderrSpy.mock.calls.map(([msg]: [unknown]) => String(msg));
    const stderrOutput = stderrCalls.join('');
    expect(stderrOutput.toLowerCase()).toContain('stub');
  });

  it('sign() does NOT write to stdout', async () => {
    const signer = new StubSigner();
    await signer.sign('/api/test', { key: 'val' });
    expect(stdoutSpy).not.toHaveBeenCalled();
  });

  it('StubSigner implements Signer interface (type-checked at compile time)', () => {
    // TypeScript compilation itself validates interface compliance.
    // This test just verifies the instance is created and has the sign method.
    const signer = new StubSigner();
    expect(typeof signer.sign).toBe('function');
  });
});

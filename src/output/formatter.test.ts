import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { format, formatError } from './formatter.js';

describe('format', () => {
  let stdoutSpy: ReturnType<typeof vi.spyOn>;
  let stderrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    process.exitCode = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('json mode: writes valid JSON envelope to stdout', () => {
    format({ name: 'test' }, { json: true });
    expect(stdoutSpy).toHaveBeenCalledOnce();
    const written = stdoutSpy.mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(written);
    expect(parsed).toEqual({ ok: true, schema_version: '1', data: { name: 'test' } });
  });

  it('json mode: output is parseable JSON followed by newline', () => {
    format({ name: 'test' }, { json: true });
    const written = stdoutSpy.mock.calls[0]?.[0] as string;
    expect(written.endsWith('\n')).toBe(true);
    expect(() => JSON.parse(written)).not.toThrow();
  });

  it('human mode: writes human-readable text to stdout (not JSON)', () => {
    format({ name: 'test' }, { json: false });
    expect(stdoutSpy).toHaveBeenCalled();
    const written = stdoutSpy.mock.calls[0]?.[0] as string;
    // Should not be a JSON envelope with ok/schema_version
    let parsed: unknown;
    try {
      parsed = JSON.parse(written);
    } catch {
      parsed = null;
    }
    // In human mode, should not output the envelope structure
    if (parsed !== null && typeof parsed === 'object') {
      expect((parsed as Record<string, unknown>)['ok']).toBeUndefined();
    }
  });

  it('human mode: does NOT write to stderr', () => {
    format({ name: 'test' }, { json: false });
    expect(stderrSpy).not.toHaveBeenCalled();
  });
});

describe('formatError', () => {
  let stdoutSpy: ReturnType<typeof vi.spyOn>;
  let stderrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stdoutSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    stderrSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    process.exitCode = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('json mode: writes error envelope to stdout', () => {
    formatError('fail', { json: true });
    expect(stdoutSpy).toHaveBeenCalledOnce();
    const written = stdoutSpy.mock.calls[0]?.[0] as string;
    const parsed = JSON.parse(written);
    expect(parsed).toEqual({ ok: false, schema_version: '1', error: 'fail' });
  });

  it('json mode: does NOT write to stderr', () => {
    formatError('fail', { json: true });
    expect(stderrSpy).not.toHaveBeenCalled();
  });

  it('human mode: writes "Error: fail" to stderr (not stdout)', () => {
    formatError('fail', { json: false });
    expect(stderrSpy).toHaveBeenCalled();
    const written = stderrSpy.mock.calls[0]?.[0] as string;
    expect(written).toContain('Error: fail');
    expect(stdoutSpy).not.toHaveBeenCalled();
  });

  it('sets process.exitCode = 1 (json mode)', () => {
    formatError('fail', { json: true });
    expect(process.exitCode).toBe(1);
  });

  it('sets process.exitCode = 1 (human mode)', () => {
    formatError('fail', { json: false });
    expect(process.exitCode).toBe(1);
  });
});

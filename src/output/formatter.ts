import type { JsonEnvelope, FormatOptions } from './types.js';

const SCHEMA_VERSION = '1';

export function format<T>(data: T, opts: FormatOptions): void {
  if (opts.json) {
    const envelope: JsonEnvelope<T> = { ok: true, schema_version: SCHEMA_VERSION, data };
    process.stdout.write(JSON.stringify(envelope) + '\n');
  } else {
    renderHuman(data);
  }
}

export function formatError(message: string, opts: FormatOptions): void {
  if (opts.json) {
    const envelope: JsonEnvelope<never> = { ok: false, schema_version: SCHEMA_VERSION, error: message };
    process.stdout.write(JSON.stringify(envelope) + '\n');
  } else {
    process.stderr.write(`Error: ${message}\n`);
  }
  process.exitCode = 1;
}

function renderHuman<T>(data: T): void {
  if (data === null || data === undefined) {
    return;
  }
  if (typeof data === 'object') {
    process.stdout.write(JSON.stringify(data, null, 2) + '\n');
  } else {
    process.stdout.write(String(data) + '\n');
  }
}

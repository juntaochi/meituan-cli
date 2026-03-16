import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rm } from 'node:fs/promises';

// Use a unique temp dir per test run to isolate config state
const TEST_CONFIG_DIR = join(tmpdir(), `mt-cli-test-${Date.now()}`);

// Mock conf to use the test directory so we don't pollute the real user config
vi.mock('conf', async (importOriginal) => {
  const ConfModule = await importOriginal<typeof import('conf')>();
  // Return a modified version that forces cwd to test directory
  return {
    default: class TestConf extends ConfModule.default {
      constructor(options: Record<string, unknown>) {
        super({ ...options, cwd: TEST_CONFIG_DIR });
      }
    },
  };
});

describe('config', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(async () => {
    vi.resetModules();
    // Clean up test config directory
    await rm(TEST_CONFIG_DIR, { recursive: true, force: true });
  });

  it('config.get("deviceId") returns empty string by default', async () => {
    const { config } = await import('./config.js');
    expect(config.get('deviceId')).toBe('');
  });

  it('config.set("deviceId", ...) then config.get("deviceId") returns the set value', async () => {
    const { config } = await import('./config.js');
    config.set('deviceId', 'abc-123');
    expect(config.get('deviceId')).toBe('abc-123');
  });

  it('defaults include rateLimitMinMs=50 and rateLimitMaxMs=300', async () => {
    const { config } = await import('./config.js');
    expect(config.get('rateLimitMinMs')).toBe(50);
    expect(config.get('rateLimitMaxMs')).toBe(300);
  });

  it('has activeAddress defaults', async () => {
    const { config } = await import('./config.js');
    expect(config.get('activeAddressId')).toBe('');
    expect(config.get('activeAddressLat')).toBe(0);
  });
});

describe('ensureDeviceIdentity', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(async () => {
    vi.resetModules();
    await rm(TEST_CONFIG_DIR, { recursive: true, force: true });
  });

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  it('generates a UUID-shaped deviceId on first call', async () => {
    const { ensureDeviceIdentity } = await import('./config.js');
    const { deviceId } = ensureDeviceIdentity();
    expect(deviceId).toMatch(UUID_REGEX);
  });

  it('generates a UUID-shaped dfpid on first call', async () => {
    const { ensureDeviceIdentity } = await import('./config.js');
    const { dfpid } = ensureDeviceIdentity();
    expect(dfpid).toMatch(UUID_REGEX);
  });

  it('does NOT overwrite an existing deviceId on subsequent calls', async () => {
    const { ensureDeviceIdentity, config } = await import('./config.js');
    // Pre-set a deviceId
    config.set('deviceId', 'existing-device-id');
    const { deviceId } = ensureDeviceIdentity();
    expect(deviceId).toBe('existing-device-id');
  });

  it('ensureDeviceIdentity() is idempotent: calling twice returns same values', async () => {
    const { ensureDeviceIdentity } = await import('./config.js');
    const first = ensureDeviceIdentity();
    const second = ensureDeviceIdentity();
    expect(first.deviceId).toBe(second.deviceId);
    expect(first.dfpid).toBe(second.dfpid);
  });
});

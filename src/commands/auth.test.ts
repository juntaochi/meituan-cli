import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Command } from '@commander-js/extra-typings';

// ─── Mocks ────────────────────────────────────────────────────────────────────

// In-memory keyring store — shared across mock Entry instances per test
let store: Record<string, string> = {};

vi.mock('@napi-rs/keyring', () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Entry: vi.fn().mockImplementation(function (this: any, service: string, account: string) {
    const key = `${service}:${account}`;
    this.setPassword = vi.fn((pw: string) => { store[key] = pw; });
    this.getPassword = vi.fn(() => {
      const val = store[key];
      if (val === undefined) throw new Error('not found');
      return val;
    });
    this.deletePassword = vi.fn(() => { delete store[key]; });
  }),
}));

// Mock conf to avoid writing config files during tests
vi.mock('conf', () => ({
  default: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
    const data: Record<string, unknown> = {};
    this.get = vi.fn((key: string) => {
      if (key === 'deviceId') return 'test-device-id';
      if (key === 'dfpid') return 'test-dfpid';
      if (key === 'rateLimitMinMs') return 50;
      if (key === 'rateLimitMaxMs') return 300;
      return data[key];
    });
    this.set = vi.fn((key: string, val: unknown) => { data[key] = val; });
  }),
}));

// ─── Helper ───────────────────────────────────────────────────────────────────

/**
 * Build a fresh full command tree for each test to avoid commander state leaking.
 * Returns the root program (which has the auth subcommand attached).
 */
async function buildProgram(): Promise<Command> {
  const { buildAuthCommand } = await import('./auth.js');
  const program = new Command('mt')
    .exitOverride() // prevent process.exit() from stopping tests
    .option('--json', 'Output JSON envelope (applies to all commands)');
  program.addCommand(buildAuthCommand());
  return program;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('auth commands', () => {
  let capturedStdout: string;
  let capturedStderr: string;

  beforeEach(() => {
    // Reset keyring state
    store = {};
    // Reset exitCode
    process.exitCode = 0;
    // Capture stdout and stderr
    capturedStdout = '';
    capturedStderr = '';
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      capturedStdout += String(chunk);
      return true;
    });
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: unknown) => {
      capturedStderr += String(chunk);
      return true;
    });
    // Reset module registry so each test gets fresh module instances
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = 0;
  });

  it('auth login --token <value> stores token and outputs success message', async () => {
    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'auth', 'login', '--token', 'abc123']);
    expect(capturedStdout).toContain('Token saved');
  });

  it('auth login --token <value> --json outputs JSON envelope with ok:true', async () => {
    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'auth', 'login', '--token', 'abc123', '--json']);
    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.schema_version).toBe('1');
  });

  it('auth whoami after login shows loggedIn:true and tokenPreview', async () => {
    // First login
    const loginProgram = await buildProgram();
    await loginProgram.parseAsync(['node', 'mt', 'auth', 'login', '--token', 'mytoken12345678']);
    capturedStdout = '';

    // Then whoami
    const whoamiProgram = await buildProgram();
    await whoamiProgram.parseAsync(['node', 'mt', 'auth', 'whoami']);
    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.loggedIn).toBe(true);
    expect(parsed.tokenPreview).toBeDefined();
  });

  it('auth whoami --json outputs JSON envelope with loggedIn in data', async () => {
    // First login
    const loginProgram = await buildProgram();
    await loginProgram.parseAsync(['node', 'mt', 'auth', 'login', '--token', 'mytoken12345678']);
    capturedStdout = '';

    // Then whoami with --json
    const whoamiProgram = await buildProgram();
    await whoamiProgram.parseAsync(['node', 'mt', 'auth', 'whoami', '--json']);
    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.data).toBeDefined();
    expect(parsed.data.loggedIn).toBe(true);
  });

  it('auth whoami without login sets exitCode=1 and outputs error', async () => {
    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'auth', 'whoami']);
    expect(process.exitCode).toBe(1);
    // Either stderr (human) or stdout (json error) should contain "Not logged in"
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('Not logged in');
  });

  it('auth logout removes token and outputs success message', async () => {
    // First login
    const loginProgram = await buildProgram();
    await loginProgram.parseAsync(['node', 'mt', 'auth', 'login', '--token', 'tokentodelete']);
    capturedStdout = '';

    // Then logout
    const logoutProgram = await buildProgram();
    await logoutProgram.parseAsync(['node', 'mt', 'auth', 'logout']);
    expect(capturedStdout).toContain('Logged out');
  });

  it('auth login --cookie stores cookie and outputs "Cookie saved"', async () => {
    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'auth', 'login', '--cookie', 'token=abc; userId=123; uuid=test']);
    expect(capturedStdout).toContain('Cookie saved');
  });

  it('auth login --cookie --json outputs JSON envelope with ok:true', async () => {
    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'auth', 'login', '--cookie', 'token=abc; userId=123', '--json']);
    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.schema_version).toBe('1');
  });

  it('auth login with no options outputs error', async () => {
    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'auth', 'login']);
    expect(process.exitCode).toBe(1);
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('--token');
    expect(allOutput).toContain('--cookie');
  });

  it('auth login --token and --cookie together outputs mutual exclusivity error', async () => {
    const program = await buildProgram();
    await program.parseAsync(['node', 'mt', 'auth', 'login', '--token', 'abc', '--cookie', 'x=y']);
    expect(process.exitCode).toBe(1);
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('Cannot use both');
  });

  it('auth whoami after login --cookie shows authMode "cookie"', async () => {
    // Login with cookie
    const loginProgram = await buildProgram();
    await loginProgram.parseAsync(['node', 'mt', 'auth', 'login', '--cookie', 'token=abc; userId=123; uuid=test-uuid']);
    capturedStdout = '';

    // whoami
    const whoamiProgram = await buildProgram();
    await whoamiProgram.parseAsync(['node', 'mt', 'auth', 'whoami']);
    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.loggedIn).toBe(true);
    expect(parsed.authMode).toBe('cookie');
    expect(parsed.cookiePreview).toBeDefined();
  });

  it('auth logout after login --cookie clears cookie (whoami shows not logged in)', async () => {
    // Login with cookie only (no token)
    const loginProgram = await buildProgram();
    await loginProgram.parseAsync(['node', 'mt', 'auth', 'login', '--cookie', 'token=abc; userId=123']);
    capturedStdout = '';

    // Logout
    const logoutProgram = await buildProgram();
    await logoutProgram.parseAsync(['node', 'mt', 'auth', 'logout']);
    capturedStdout = '';

    // Whoami should show not logged in
    const whoamiProgram = await buildProgram();
    await whoamiProgram.parseAsync(['node', 'mt', 'auth', 'whoami']);
    expect(process.exitCode).toBe(1);
    const allOutput = capturedStdout + capturedStderr;
    expect(allOutput).toContain('Not logged in');
  });

  it('mt --json auth whoami (global --json) outputs JSON envelope', async () => {
    // First login
    const loginProgram = await buildProgram();
    await loginProgram.parseAsync(['node', 'mt', 'auth', 'login', '--token', 'global-json-token-xyz']);
    capturedStdout = '';

    // Then whoami with global --json flag (before subcommand)
    const whoamiProgram = await buildProgram();
    await whoamiProgram.parseAsync(['node', 'mt', '--json', 'auth', 'whoami']);
    const parsed = JSON.parse(capturedStdout.trim());
    expect(parsed.ok).toBe(true);
    expect(parsed.schema_version).toBe('1');
  });

  it('mt with no args outputs help text containing "mt"', async () => {
    const program = await buildProgram();
    // Help output is written to stdout by commander
    let helpOutput = '';
    const origStdoutWrite = process.stdout.write.bind(process.stdout);
    vi.spyOn(process.stdout, 'write').mockImplementation((chunk: unknown) => {
      helpOutput += String(chunk);
      return true;
    });

    try {
      await program.parseAsync(['node', 'mt']);
    } catch {
      // commander may throw on help with exitOverride
    }

    // Help may go to stdout or stderrSpy captured it — check both
    const allOutput = capturedStdout + capturedStderr + helpOutput;
    expect(allOutput.toLowerCase()).toContain('mt');
    void origStdoutWrite; // suppress unused warning
  });
});

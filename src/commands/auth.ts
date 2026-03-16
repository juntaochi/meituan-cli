import { Command } from '@commander-js/extra-typings';
import { loginWithToken, logout, whoami } from '../auth/login.js';
import { format, formatError } from '../output/formatter.js';
import { ensureDeviceIdentity } from '../config/config.js';

interface GlobalOpts {
  json?: boolean;
}

export function buildAuthCommand(): Command {
  const auth = new Command('auth').description('Authentication commands');

  auth
    .command('login')
    .description('Store a Meituan session token (paste from mitmproxy/Charles)')
    .requiredOption('--token <token>', 'Session token captured from Meituan traffic')
    .action(async (opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        // Ensure device identity exists before first auth
        ensureDeviceIdentity();
        const result = loginWithToken(opts.token);
        format(result, { json: globalOpts.json });
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });

  auth
    .command('whoami')
    .description('Verify active session and print account info')
    .action(async (_opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const info = whoami();
        if (!info.loggedIn) {
          formatError('Not logged in. Run: mt auth login --token <token>', { json: globalOpts.json });
          return;
        }
        format(info, { json: globalOpts.json });
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });

  auth
    .command('logout')
    .description('Remove stored session token')
    .action(async (_opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const result = logout();
        format(result, { json: globalOpts.json });
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });

  return auth;
}

import { Command } from '@commander-js/extra-typings';
import { loginWithToken, loginWithCookie, logout, whoami } from '../auth/login.js';
import { format, formatError } from '../output/formatter.js';
import { ensureDeviceIdentity } from '../config/config.js';

interface GlobalOpts {
  json?: boolean;
}

export function buildAuthCommand(): Command {
  const auth = new Command('auth').description('Authentication commands');

  auth
    .command('login')
    .description('Store Meituan auth credentials (token or full cookie string)')
    .option('--token <token>', 'Session token captured from Meituan traffic')
    .option('--cookie <cookie>', 'Full cookie string captured from browser/mitmproxy')
    .action(async (opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        if (opts.token && opts.cookie) {
          formatError('Cannot use both --token and --cookie. Choose one.', { json: globalOpts.json });
          return;
        }
        if (!opts.token && !opts.cookie) {
          formatError('Provide --token or --cookie. See: mt auth login --help', { json: globalOpts.json });
          return;
        }
        // Ensure device identity exists before first auth
        ensureDeviceIdentity();
        if (opts.cookie) {
          const result = loginWithCookie(opts.cookie);
          format(result, { json: globalOpts.json });
        } else {
          const result = loginWithToken(opts.token as string);
          format(result, { json: globalOpts.json });
        }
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

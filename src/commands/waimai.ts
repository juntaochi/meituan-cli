import { Command } from '@commander-js/extra-typings';
import { requireAuth } from '../auth/session.js';
import { createHttpClient } from '../client/http.js';
import { StubSigner } from '../signing/stub.js';
import { fetchAddresses, setActiveAddress, getActiveAddress } from '../services/address.js';
import { format, formatError } from '../output/formatter.js';
import { renderTable } from '../output/table.js';

interface GlobalOpts {
  json?: boolean;
}

export function buildWaimaiCommand(): Command {
  const waimai = new Command('waimai').description('Food delivery commands');
  waimai.addCommand(buildAddressCommand());
  return waimai;
}

function buildAddressCommand(): Command {
  const address = new Command('address').description('Manage delivery addresses');

  address
    .command('list')
    .description('Show saved Meituan delivery addresses')
    .action(async (_opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createHttpClient(session, new StubSigner());
        const addresses = await fetchAddresses(client);
        if (globalOpts.json) {
          format(addresses, { json: true });
        } else {
          const active = getActiveAddress();
          const headers = ['', 'Label', 'Address'];
          const rows = addresses.map(a => [
            a.id === active?.id ? '>' : ' ',
            a.label ?? a.id,
            a.address,
          ]);
          process.stdout.write(renderTable(headers, rows) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });

  address
    .command('set')
    .argument('<label>', 'Address label to match (substring, case-insensitive) or exact ID')
    .description('Set active delivery address by label (e.g., "home", "office", "家")')
    .action(async (label, _opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createHttpClient(session, new StubSigner());
        const addresses = await fetchAddresses(client);
        const lowerLabel = label.toLowerCase();
        const match = addresses.find(a =>
          a.label?.toLowerCase().includes(lowerLabel) ||
          a.id === label
        );
        if (!match) {
          formatError(
            `No address matching "${label}". Run: mt waimai address list`,
            { json: globalOpts.json }
          );
          return;
        }
        setActiveAddress(match);
        format(
          { set: true, label: match.label ?? label, address: match.address, id: match.id },
          { json: globalOpts.json }
        );
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });

  return address;
}

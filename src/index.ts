#!/usr/bin/env node
import { Command } from '@commander-js/extra-typings';
import { buildAuthCommand } from './commands/auth.js';
import { buildWaimaiCommand } from './commands/waimai.js';

const program = new Command('mt')
  .version('0.1.0')
  .description('Meituan CLI — food delivery from the command line')
  .option('--json', 'Output JSON envelope (applies to all commands)');

program.addCommand(buildAuthCommand());
program.addCommand(buildWaimaiCommand());

program.parseAsync().catch((err: unknown) => {
  process.stderr.write(`Fatal: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});

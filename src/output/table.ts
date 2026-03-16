import chalk from 'chalk';

export function renderTable(headers: string[], rows: string[][]): string {
  const colWidths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map(r => (r[i] ?? '').length))
  );
  const sep = colWidths.map(w => '-'.repeat(w + 2)).join('+');
  const formatRow = (row: string[]) =>
    row.map((cell, i) => ` ${(cell ?? '').padEnd(colWidths[i]!)} `).join('|');

  return [formatRow(headers.map(h => chalk.bold(h))), sep, ...rows.map(formatRow)].join('\n');
}

export function renderKeyValue(data: Record<string, unknown>): string {
  const entries = Object.entries(data);
  const maxKeyLen = Math.max(...entries.map(([k]) => k.length));
  return entries.map(([k, v]) => `${chalk.bold(k.padEnd(maxKeyLen))}  ${String(v)}`).join('\n');
}

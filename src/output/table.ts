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

export interface RenderMenuItem {
  id: string;
  name: string;
  price: number;
  description?: string;
}

export interface RenderMenuCategory {
  name: string;
  items: RenderMenuItem[];
}

export function renderMenu(categories: RenderMenuCategory[]): string {
  if (categories.length === 0) {
    return 'No menu categories found.';
  }
  return categories.map(cat => {
    const header = chalk.bold(cat.name);
    const items = cat.items.map(item => {
      const id = chalk.dim(`[${item.id}]`);
      const price = `\u00a5${item.price.toFixed(2)}`;
      const desc = item.description ?? '-';
      return `  ${id} ${item.name.padEnd(20)} ${price.padStart(8)}  ${desc}`;
    }).join('\n');
    return `${header}\n${items}`;
  }).join('\n\n');
}

export interface RenderCartItem {
  name: string;
  qty: number;
  unitPrice: number;
}

export interface RenderCartData {
  items: RenderCartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}

export function renderCartSummary(cart: RenderCartData): string {
  if (cart.items.length === 0) {
    return 'Cart is empty.';
  }
  const headers = ['Item', 'Qty', 'Unit Price', 'Subtotal'];
  const rows = cart.items.map(item => [
    item.name,
    String(item.qty),
    `\u00a5${item.unitPrice.toFixed(2)}`,
    `\u00a5${(item.qty * item.unitPrice).toFixed(2)}`,
  ]);
  const table = renderTable(headers, rows);
  const totals = renderKeyValue({
    Subtotal: `\u00a5${cart.subtotal.toFixed(2)}`,
    'Delivery Fee': `\u00a5${cart.deliveryFee.toFixed(2)}`,
    Total: `\u00a5${cart.total.toFixed(2)}`,
  });
  return `${table}\n\n${totals}`;
}

export interface RenderOrderPreviewData {
  items: RenderCartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  address: string;
  paymentMethod: string;
}

export function renderOrderPreview(data: RenderOrderPreviewData): string {
  const cartSection = renderCartSummary({
    items: data.items,
    subtotal: data.subtotal,
    deliveryFee: data.deliveryFee,
    total: data.total,
  });
  const orderDetails = renderKeyValue({
    'Delivery Address': data.address,
    'Payment Method': data.paymentMethod,
  });
  return `${cartSection}\n\n${orderDetails}`;
}

import { Command } from '@commander-js/extra-typings';
import { requireAuth } from '../auth/session.js';
import { createBrowserClient } from '../client/browser-http.js';
import { fetchAddresses, setActiveAddress, getActiveAddress } from '../services/address.js';
import { searchRestaurants, getRestaurantDetail } from '../services/restaurant.js';
import type { SearchParams, Restaurant } from '../services/restaurant.js';
import { getRestaurantMenu } from '../services/menu.js';
import { addToCart, getCart, removeFromCart, clearCart } from '../services/cart.js';
import { placeOrder, getOrderStatus, reorderFromHistory } from '../services/order.js';
import { applyCoupon } from '../services/coupon.js';
import { format, formatError } from '../output/formatter.js';
import { renderTable, renderKeyValue, renderMenu, renderCartSummary, renderOrderPreview } from '../output/table.js';

interface GlobalOpts {
  json?: boolean;
}

export function buildWaimaiCommand(): Command {
  const waimai = new Command('waimai').description('Food delivery commands');
  waimai.addCommand(buildAddressCommand());
  waimai.addCommand(buildSearchCommand());
  waimai.addCommand(buildDetailCommand());
  waimai.addCommand(buildCompareCommand());
  waimai.addCommand(buildMenuCommand());
  waimai.addCommand(buildCartCommand());
  waimai.addCommand(buildOrderCommand());
  waimai.addCommand(buildReorderCommand());
  waimai.addCommand(buildCouponCommand());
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
        const client = createBrowserClient(session);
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
        const client = createBrowserClient(session);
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildSearchCommand(): Command<any, any, any> {
  return new Command('search')
    .argument('<keyword>', 'Search keyword (e.g., "火锅", "pizza")')
    .description('Search nearby restaurants by keyword')
    .option('--sort <order>', 'Sort type: 0=default')
    .option('--page <n>', 'Page index (default: 0)', parseInt)
    .option('--limit <n>', 'Results per page (default: 20)', parseInt)
    .option('--all', 'Fetch all pages sequentially (slow, respects rate limiting)')
    .action(async (keyword, opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const activeAddr = getActiveAddress();
        if (!activeAddr) {
          formatError('No active address set. Run: mt waimai address list, then: mt waimai address set <label>', { json: globalOpts.json });
          return;
        }
        const session = await requireAuth();
        const client = createBrowserClient(session);

        const baseParams: SearchParams = {
          keyword,
          lat: activeAddr.lat,
          lng: activeAddr.lng,
          page: opts.page,
          limit: opts.limit,
          sort: opts.sort != null ? parseInt(opts.sort, 10) : undefined,
        };

        let allResults: Restaurant[] = [];
        if (opts.all) {
          let page = 0;
          const limit = opts.limit ?? 20;
          while (true) {
            const results = await searchRestaurants(client, { ...baseParams, page, limit });
            if (results.length === 0) break;
            allResults.push(...results);
            page++;
          }
        } else {
          allResults = await searchRestaurants(client, baseParams);
        }

        if (globalOpts.json) {
          format(allResults, { json: true });
        } else {
          if (allResults.length === 0) {
            process.stderr.write('No restaurants found.\n');
            return;
          }
          const headers = ['Name', 'Rating', 'Distance', 'Delivery', 'Sales'];
          const rows = allResults.map(r => [
            r.name,
            r.rating?.toFixed(1) ?? '-',
            r.distance != null ? String(r.distance) : '-',
            r.shippingFee ?? '-',
            r.monthSales ?? '-',
          ]);
          process.stdout.write(renderTable(headers, rows) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildDetailCommand(): Command<any, any, any> {
  return new Command('detail')
    .argument('<id>', 'Restaurant ID')
    .description('View restaurant details')
    .action(async (id, _opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createBrowserClient(session);
        const restaurant = await getRestaurantDetail(client, id);

        if (globalOpts.json) {
          format(restaurant, { json: true });
        } else {
          const display: Record<string, unknown> = {
            Name: restaurant.name,
            ID: restaurant.id,
            Rating: restaurant.rating?.toFixed(1) ?? '-',
            'Delivery Fee': restaurant.deliveryFee != null ? `¥${restaurant.deliveryFee}` : '-',
            'Min Order': restaurant.minOrderAmount != null ? `¥${restaurant.minOrderAmount}` : '-',
            'ETA (min)': restaurant.deliveryTime?.toString() ?? '-',
            'Distance (m)': restaurant.distance?.toString() ?? '-',
          };
          process.stdout.write(renderKeyValue(display) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildCompareCommand(): Command<any, any, any> {
  return new Command('compare')
    .argument('<ids...>', 'Restaurant IDs to compare (2-5)')
    .description('Compare restaurants side-by-side')
    .action(async (ids: string[], _opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        if (ids.length < 2) {
          formatError('Compare requires at least 2 restaurant IDs.', { json: globalOpts.json });
          return;
        }
        if (ids.length > 5) {
          formatError('Compare supports at most 5 restaurants. Received: ' + ids.length, { json: globalOpts.json });
          return;
        }

        const session = await requireAuth();
        const client = createBrowserClient(session);

        const results = await Promise.allSettled(
          ids.map(id => getRestaurantDetail(client, id))
        );

        if (globalOpts.json) {
          const data = results.map(r =>
            r.status === 'fulfilled' ? r.value : null
          );
          format(data, { json: true });
        } else {
          // Side-by-side table: first column is metric, subsequent columns are restaurants
          const headers = ['', ...results.map((r, i) =>
            r.status === 'fulfilled' ? r.value.name : `[not found: ${ids[i]}]`
          )];
          const metrics = ['Rating', 'Delivery Fee', 'Min Order', 'ETA (min)', 'Distance (m)'];
          const rows = metrics.map(metric => {
            const cells = results.map(r => {
              if (r.status !== 'fulfilled') return '-';
              const rest = r.value;
              switch (metric) {
                case 'Rating': return rest.rating?.toFixed(1) ?? '-';
                case 'Delivery Fee': return rest.deliveryFee != null ? `¥${rest.deliveryFee}` : '-';
                case 'Min Order': return rest.minOrderAmount != null ? `¥${rest.minOrderAmount}` : '-';
                case 'ETA (min)': return rest.deliveryTime?.toString() ?? '-';
                case 'Distance (m)': return rest.distance?.toString() ?? '-';
                default: return '-';
              }
            });
            return [metric, ...cells];
          });
          process.stdout.write(renderTable(headers, rows) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildMenuCommand(): Command<any, any, any> {
  return new Command('menu')
    .argument('<restaurant-id>', 'Restaurant ID to browse menu')
    .description('Browse restaurant menu (items grouped by category)')
    .action(async (restaurantId, _opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createBrowserClient(session);
        const categories = await getRestaurantMenu(client, restaurantId);

        if (globalOpts.json) {
          // For JSON output, return flat items from all groups
          const allItems = categories.flatMap(c => c.items);
          format({ items: allItems }, { json: true });
        } else {
          if (categories.length === 0) {
            process.stderr.write('No menu items found -- check endpoint configuration.\n');
            return;
          }
          // Map to the renderMenu format (id, name, price, description)
          const displayCategories = categories.map(cat => ({
            name: cat.name,
            items: cat.items.map(item => ({
              id: item.id,
              name: item.name,
              price: item.min_price,
              description: item.description ?? item.unit ?? '-',
            })),
          }));
          process.stdout.write(renderMenu(displayCategories) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

function buildCartCommand(): Command {
  const cart = new Command('cart').description('Manage food delivery cart');
  cart.addCommand(buildCartAddCommand());
  cart.addCommand(buildCartViewCommand());
  cart.addCommand(buildCartRemoveCommand());
  cart.addCommand(buildCartClearCommand());
  return cart;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildCartAddCommand(): Command<any, any, any> {
  return new Command('add')
    .argument('<spu-id>', 'Menu item SPU ID (from mt waimai menu)')
    .requiredOption('--restaurant <id>', 'Restaurant poi_id_str')
    .requiredOption('--sku <id>', 'SKU ID for the item')
    .requiredOption('--name <name>', 'Item name')
    .requiredOption('--price <n>', 'Item unit price', parseFloat)
    .option('--qty <n>', 'Quantity (default: 1)', parseInt)
    .option('--spec <spec>', 'Item spec string')
    .option('--tag <tag>', 'Item tag')
    .description('Add item to cart')
    .action(async (spuId, opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createBrowserClient(session);
        const cartResult = await addToCart(client, {
          poiIdStr: opts.restaurant,
          spuId: parseInt(spuId, 10),
          skuId: parseInt(opts.sku, 10),
          name: opts.name,
          price: opts.price,
          count: opts.qty ?? 1,
          spec: opts.spec,
          tag: opts.tag,
        });

        if (globalOpts.json) {
          format(cartResult, { json: true });
        } else {
          process.stdout.write(renderCartSummary(cartResult) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildCartViewCommand(): Command<any, any, any> {
  return new Command('view')
    .requiredOption('--restaurant <id>', 'Restaurant ID')
    .description('View current cart contents')
    .action(async (opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createBrowserClient(session);
        const cartResult = await getCart(client, opts.restaurant);

        if (globalOpts.json) {
          format(cartResult, { json: true });
        } else {
          process.stdout.write(renderCartSummary(cartResult) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildCartRemoveCommand(): Command<any, any, any> {
  return new Command('remove')
    .argument('<item-id>', 'Menu item ID to remove')
    .requiredOption('--restaurant <id>', 'Restaurant ID')
    .description('Remove item from cart')
    .action(async (itemId, opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createBrowserClient(session);
        const cartResult = await removeFromCart(client, opts.restaurant, itemId);

        if (globalOpts.json) {
          format(cartResult, { json: true });
        } else {
          process.stdout.write(renderCartSummary(cartResult) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildCartClearCommand(): Command<any, any, any> {
  return new Command('clear')
    .requiredOption('--restaurant <id>', 'Restaurant ID')
    .description('Clear entire cart')
    .action(async (opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createBrowserClient(session);
        const cartResult = await clearCart(client, opts.restaurant);

        if (globalOpts.json) {
          format(cartResult, { json: true });
        } else {
          if (cartResult.items.length === 0) {
            process.stderr.write('Cart cleared.\n');
          } else {
            process.stdout.write(renderCartSummary(cartResult) + '\n');
          }
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

function buildOrderCommand(): Command {
  const order = new Command('order').description('Place and track food delivery orders');
  order.addCommand(buildOrderPlaceCommand());
  order.addCommand(buildOrderStatusCommand());
  return order;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildOrderPlaceCommand(): Command<any, any, any> {
  return new Command('place')
    .description('Place a food delivery order (requires --confirm for real order)')
    .requiredOption('--restaurant <id>', 'Restaurant ID')
    .option('--confirm', 'Actually place the order (charges your account)')
    .option('--dry-run', 'Preview order without submitting (default behavior)')
    .action(async (opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        // Guard 1: active address
        const activeAddr = getActiveAddress();
        if (!activeAddr) {
          formatError('No active address set. Run: mt waimai address list, then: mt waimai address set <label>', { json: globalOpts.json });
          return;
        }

        const session = await requireAuth();
        const client = createBrowserClient(session);

        // Guard 2: non-empty cart
        const cart = await getCart(client, opts.restaurant);
        if (cart.items.length === 0) {
          formatError('Cart is empty. Add items before placing an order.', { json: globalOpts.json });
          return;
        }

        // CONFIRM GATE: if --confirm is absent, show dry-run (exit code 0, not an error)
        if (!opts.confirm) {
          // DRY RUN — assemble preview, no API call to order endpoint
          if (globalOpts.json) {
            format({
              dryRun: true,
              items: cart.items,
              subtotal: cart.subtotal,
              deliveryFee: cart.deliveryFee,
              total: cart.total,
              address: activeAddr.label,
              addressId: activeAddr.id,
              restaurantId: opts.restaurant,
            }, { json: true });
          } else {
            process.stderr.write('[DRY RUN] The following order would be placed:\n\n');
            process.stdout.write(renderOrderPreview({
              items: cart.items,
              subtotal: cart.subtotal,
              deliveryFee: cart.deliveryFee,
              total: cart.total,
              address: activeAddr.label,
              paymentMethod: '(default)',
            }) + '\n');
            process.stderr.write('\nTo place this order for real, add --confirm\n');
          }
          return;
        }

        // REAL ORDER — warn, then call service
        process.stderr.write('WARNING: Placing a real order. This will charge your Meituan account.\n');
        const result = await placeOrder(client, {
          restaurantId: opts.restaurant,
          addressId: activeAddr.id,
        });

        if (globalOpts.json) {
          format(result, { json: true });
        } else {
          const display: Record<string, unknown> = {
            'Order ID': result.orderId,
          };
          if (result.estimatedDeliveryTime != null) {
            display['ETA (min)'] = result.estimatedDeliveryTime;
          }
          if (result.paymentMethod) {
            display['Payment'] = result.paymentMethod;
          }
          process.stderr.write('Order placed successfully!\n');
          process.stdout.write(renderKeyValue(display) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildOrderStatusCommand(): Command<any, any, any> {
  return new Command('status')
    .argument('<order-id>', 'Order ID to check')
    .description('Check order delivery status')
    .action(async (orderId, _opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createBrowserClient(session);
        const status = await getOrderStatus(client, orderId);

        if (globalOpts.json) {
          format(status, { json: true });
        } else {
          const display: Record<string, unknown> = {
            'Order ID': status.orderId,
            'Status': status.statusLabel ?? status.status,
          };
          if (status.estimatedDeliveryTime != null) {
            display['ETA (min)'] = status.estimatedDeliveryTime;
          }
          if (status.updatedAt) {
            display['Updated'] = status.updatedAt;
          }
          process.stdout.write(renderKeyValue(display) + '\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

function buildCouponCommand(): Command {
  const coupon = new Command('coupon').description('Manage coupons and promotions');
  coupon.addCommand(buildCouponApplyCommand());
  return coupon;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildCouponApplyCommand(): Command<any, any, any> {
  return new Command('apply')
    .argument('<code>', 'Coupon or promotion code')
    .requiredOption('--restaurant <id>', 'Restaurant ID')
    .description('Apply a coupon or promotion code to current cart')
    .action(async (code, opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        const session = await requireAuth();
        const client = createBrowserClient(session);
        const result = await applyCoupon(client, {
          couponCode: code,
          restaurantId: opts.restaurant,
        });

        if (globalOpts.json) {
          format(result, { json: true });
        } else {
          const display: Record<string, unknown> = {
            'Coupon': result.couponCode,
          };
          if (result.description) {
            display['Description'] = result.description;
          }
          display['Discount'] = `- ¥${result.discount.toFixed(2)}`;
          display['Adjusted Total'] = `¥${result.adjustedTotal.toFixed(2)}`;
          if (result.minOrderAmount != null) {
            display['Min Order'] = `¥${result.minOrderAmount.toFixed(2)}`;
          }
          if (result.expiresAt) {
            display['Expires'] = result.expiresAt;
          }
          process.stdout.write(renderKeyValue(display) + '\n');
          process.stderr.write('Coupon applied successfully.\n');
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildReorderCommand(): Command<any, any, any> {
  return new Command('reorder')
    .argument('<order-id>', 'Previous order ID to reorder from')
    .requiredOption('--restaurant <id>', 'Restaurant ID')
    .description('Reorder from a previous order (clears cart, adds items from history)')
    .action(async (orderId, opts, cmd) => {
      const globalOpts = cmd.optsWithGlobals() as GlobalOpts;
      try {
        // Guard: active address
        const activeAddr = getActiveAddress();
        if (!activeAddr) {
          formatError('No active address set. Run: mt waimai address list, then: mt waimai address set <label>', { json: globalOpts.json });
          return;
        }

        const session = await requireAuth();
        const client = createBrowserClient(session);
        const result = await reorderFromHistory(client, orderId, opts.restaurant, activeAddr.id);

        if (globalOpts.json) {
          format(result, { json: true });
        } else {
          if (result.unavailable.length > 0) {
            process.stderr.write(`Warning: ${result.unavailable.length} item(s) unavailable: ${result.unavailable.join(', ')}\n`);
          }
          if (result.added.length === 0) {
            process.stderr.write('No items could be added from the previous order.\n');
          } else {
            const headers = ['Item', 'Qty'];
            const rows = result.added.map(item => [item.name, String(item.qty)]);
            process.stdout.write(renderTable(headers, rows) + '\n');
            process.stderr.write(`${result.added.length} item(s) added to cart from order ${orderId}\n`);
          }
        }
      } catch (err) {
        formatError(err instanceof Error ? err.message : String(err), { json: globalOpts.json });
      }
    });
}

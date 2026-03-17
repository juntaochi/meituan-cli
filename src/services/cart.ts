import { endpoints } from '../client/endpoints.js';
import { CalculatePriceResponseSchema } from '../client/types.js';
import type { CartSummary, CartProduct } from '../client/types.js';
import { config } from '../config/config.js';
import { getActiveAddress } from './address.js';
import type { ApiClient } from '../client/api-client.js';

export type { CartSummary };

/**
 * In-memory cart state. The real Meituan calculateprice API is stateless —
 * you send the FULL product_list and it returns calculated totals.
 * We maintain the product list locally and recalculate on every mutation.
 */
let currentProductList: CartProduct[] = [];
let currentPoiIdStr = '';

export interface CartAddParams {
  poiIdStr: string;
  spuId: number;
  skuId: number;
  name: string;
  price: number;
  count: number;
  spec?: string;
  tag?: string;
}

/**
 * Build the form-encoded body with the data JSON param
 * that the calculateprice API expects.
 */
function buildCalculateBody(
  poiIdStr: string,
  productList: CartProduct[],
  shippingFee = 0,
  minPrice = 0,
): string {
  const uuid = config.get('deviceId');
  const addr = getActiveAddress();
  const lat = addr ? String(Math.round(addr.lat * 1e6)) : '0';
  const lng = addr ? String(Math.round(addr.lng * 1e6)) : '0';

  const data = {
    wm_poi_id: -100,
    poi_id_str: poiIdStr,
    shipping_fee: shippingFee,
    min_price: minPrice,
    product_list: productList.map(p => ({
      spu_id: p.spu_id,
      sku_id: p.sku_id,
      name: p.name,
      origin_price: p.origin_price,
      count: p.count,
      spec: p.spec ?? '',
      tag: p.tag ?? '',
      cart_id: p.cart_id ?? 0,
      box_price: p.box_price ?? 0,
      box_num: p.box_num ?? 1,
      modify_type: p.modify_type ?? 1,
      modify_count: p.modify_count ?? p.count,
      attrs: p.attrs ?? [],
      goods_coupon_view_id: '',
      spu_coupon_view_ids: [],
      sku_coupon_view_ids: [],
    })),
    extra_info: '',
    has_required_tag: false,
    poi_sp_type: 0,
    shopping_cart_poi_param: { orderType: { businessBrandId: '0' } },
    link_identifier_info: '',
    support_multi_item_coupon: 0,
    activity_callback_Info: '',
  };
  const params = new URLSearchParams({
    data: JSON.stringify(data),
    optimus_code: '10',
    optimus_risk_level: '71',
    wm_latitude: lat,
    wm_longitude: lng,
    wm_actual_latitude: lat,
    wm_actual_longitude: lng,
    uuid,
    openh5_uuid: uuid,
  });
  return params.toString();
}

/**
 * Call the calculateprice endpoint and return a normalized CartSummary
 * for backward compatibility with the CLI display layer.
 */
async function calculatePrice(
  client: ApiClient,
  poiIdStr: string,
  productList: CartProduct[],
): Promise<CartSummary> {
  const body = buildCalculateBody(poiIdStr, productList);
  const raw = await client.post(endpoints.cartCalculate, {
    body,
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  }).json();

  const parsed = CalculatePriceResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Cart calculate failed: ${parsed.msg ?? String(parsed.code)}`);
  }

  const totalPrice = parsed.data?.total_price ?? 0;
  const apiProducts = parsed.data?.cart_info?.[0]?.product_list ?? [];

  // Map API products back to CartItem display format
  const items = apiProducts.map(p => ({
    itemId: String(p.spu_id),
    name: p.name,
    qty: p.count,
    unitPrice: p.origin_price,
  }));

  const subtotal = items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0);

  return {
    items,
    subtotal,
    deliveryFee: totalPrice - subtotal > 0 ? totalPrice - subtotal : 0,
    total: totalPrice,
  };
}

/**
 * Add an item to the local cart and recalculate via the API.
 */
export async function addToCart(
  client: ApiClient,
  params: CartAddParams
): Promise<CartSummary> {
  // If switching restaurant, clear local cart
  if (currentPoiIdStr && currentPoiIdStr !== params.poiIdStr) {
    currentProductList = [];
  }
  currentPoiIdStr = params.poiIdStr;

  // Check if this spu+sku already exists — if so, increase count
  const existing = currentProductList.find(
    p => p.spu_id === params.spuId && p.sku_id === params.skuId
  );
  if (existing) {
    existing.count += params.count;
    existing.modify_type = 1;
    existing.modify_count = params.count;
  } else {
    currentProductList.push({
      spu_id: params.spuId,
      sku_id: params.skuId,
      name: params.name,
      origin_price: params.price,
      count: params.count,
      spec: params.spec,
      tag: params.tag,
      cart_id: 0,
      box_price: 0,
      box_num: 1,
      modify_type: 1,
      modify_count: params.count,
      attrs: [],
    });
  }

  return calculatePrice(client, params.poiIdStr, currentProductList);
}

/**
 * Get the current cart by sending the current product list to calculateprice.
 * If the cart is empty, returns an empty CartSummary without calling the API.
 */
export async function getCart(
  client: ApiClient,
  poiIdStr: string
): Promise<CartSummary> {
  if (currentProductList.length === 0 || (currentPoiIdStr && currentPoiIdStr !== poiIdStr)) {
    return { items: [], subtotal: 0, deliveryFee: 0, total: 0 };
  }
  return calculatePrice(client, poiIdStr, currentProductList);
}

/**
 * Remove an item from the local cart by spu_id and recalculate.
 */
export async function removeFromCart(
  client: ApiClient,
  poiIdStr: string,
  spuId: string
): Promise<CartSummary> {
  currentProductList = currentProductList.filter(
    p => String(p.spu_id) !== spuId
  );
  if (currentProductList.length === 0) {
    return { items: [], subtotal: 0, deliveryFee: 0, total: 0 };
  }
  return calculatePrice(client, poiIdStr, currentProductList);
}

/**
 * Clear the entire local cart.
 */
export async function clearCart(
  _client: ApiClient,
  _poiIdStr: string
): Promise<CartSummary> {
  currentProductList = [];
  currentPoiIdStr = '';
  return { items: [], subtotal: 0, deliveryFee: 0, total: 0 };
}

/** Reset cart state — used in tests */
export function _resetCartState(): void {
  currentProductList = [];
  currentPoiIdStr = '';
}

import { endpoints } from '../client/endpoints.js';
import { CategorizedMenuResponseSchema } from '../client/types.js';
import type { MenuItem, MenuSpu, MenuSku } from '../client/types.js';
import { config } from '../config/config.js';
import { getActiveAddress } from './address.js';
import type { ApiClient } from '../client/api-client.js';

export type { MenuItem };

export interface MenuSkuItem {
  id: string;
  spec: string | undefined;
  price: number;
  stock: number | undefined;
}

export interface MenuSpuItem {
  id: string;
  name: string;
  min_price: number;
  unit: string | undefined;
  description: string | undefined;
  picture: string | undefined;
  month_saled: number | undefined;
  tag: string;
  skus: MenuSkuItem[] | undefined;
}

/**
 * Fetch restaurant menu via POST openapi/v1/poi/food (categorized menu).
 * Returns a flat array of all menu items from all categories.
 * @param poiIdStr - The poi_id_str from search results (e.g., "XdQDZJJ1ULqs-GczCSKX_wI")
 */
export async function getMenuItems(
  client: ApiClient,
  poiIdStr: string
): Promise<MenuSpuItem[]> {
  const uuid = config.get('deviceId');
  const addr = getActiveAddress();
  const lat = addr ? String(Math.round(addr.lat * 1e6)) : '0';
  const lng = addr ? String(Math.round(addr.lng * 1e6)) : '0';

  const body = new URLSearchParams({
    optimus_code: '10',
    optimus_risk_level: '71',
    geoType: '2',
    wm_poi_id: '-100',
    poi_id_str: poiIdStr,
    product_spu_id: '-1',
    platform: '3',
    partner: '4',
    riskLevel: '71',
    optimusCode: '10',
    wm_ctype: 'openapi',
    wm_appversion: '4.0.0',
    wm_order_channel: 'default',
    wm_uuid: uuid,
    uuid,
    openh5_uuid: uuid,
    wm_latitude: lat,
    wm_longitude: lng,
    wm_actual_latitude: lat,
    wm_actual_longitude: lng,
  });

  const raw = await client.post(endpoints.menuCategories, {
    body: body.toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  }).json();

  const parsed = CategorizedMenuResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Menu fetch failed: ${parsed.msg ?? String(parsed.code)}`);
  }

  const tags = parsed.data?.food_spu_tags ?? [];
  // Flatten all spus from all tags into a single array
  const items: MenuSpuItem[] = [];
  for (const tag of tags) {
    for (const spu of tag.spus) {
      items.push(spuToItem(spu, tag.tag));
    }
  }
  return items;
}

function spuToItem(spu: MenuSpu, tag: string): MenuSpuItem {
  return {
    id: String(spu.id),
    name: spu.name,
    min_price: spu.min_price,
    unit: spu.unit,
    description: spu.description,
    picture: spu.picture,
    month_saled: spu.month_saled,
    tag,
    skus: spu.skus?.map((sku: MenuSku) => ({
      id: String(sku.id),
      spec: sku.spec,
      price: sku.price,
      stock: sku.stock,
    })),
  };
}

/**
 * Fetch restaurant menu grouped by category.
 * Returns array of { name, items } where name is the category name from the API
 * (e.g., '招牌菜', '配菜') rather than raw tag IDs.
 */
export async function getRestaurantMenu(
  client: ApiClient,
  poiIdStr: string
): Promise<Array<{ name: string; items: MenuSpuItem[] }>> {
  const uuid = config.get('deviceId');
  const addr = getActiveAddress();
  const lat = addr ? String(Math.round(addr.lat * 1e6)) : '0';
  const lng = addr ? String(Math.round(addr.lng * 1e6)) : '0';

  const body = new URLSearchParams({
    optimus_code: '10',
    optimus_risk_level: '71',
    geoType: '2',
    wm_poi_id: '-100',
    poi_id_str: poiIdStr,
    product_spu_id: '-1',
    platform: '3',
    partner: '4',
    riskLevel: '71',
    optimusCode: '10',
    wm_ctype: 'openapi',
    wm_appversion: '4.0.0',
    wm_order_channel: 'default',
    wm_uuid: uuid,
    uuid,
    openh5_uuid: uuid,
    wm_latitude: lat,
    wm_longitude: lng,
    wm_actual_latitude: lat,
    wm_actual_longitude: lng,
  });

  const raw = await client.post(endpoints.menuCategories, {
    body: body.toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  }).json();

  const parsed = CategorizedMenuResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Menu fetch failed: ${parsed.msg ?? String(parsed.code)}`);
  }

  const tags = parsed.data?.food_spu_tags ?? [];
  if (tags.length === 0) return [];

  return tags.map(tag => ({
    name: tag.name,
    items: tag.spus.map((spu: MenuSpu) => spuToItem(spu, tag.tag)),
  }));
}

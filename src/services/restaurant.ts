import { endpoints } from '../client/endpoints.js';
import { RestaurantListResponseSchema, RestaurantDetailResponseSchema } from '../client/types.js';
import type { Restaurant } from '../client/types.js';
import { config } from '../config/config.js';
import type { ApiClient } from '../client/api-client.js';

export type { Restaurant };

export interface SearchParams {
  keyword: string;
  lat: number;
  lng: number;
  page?: number;       // default 0 (API uses page_index starting at 0)
  limit?: number;      // default 20
  sort?: number;       // 0 = default
}

/**
 * Search restaurants via POST openh5/search/globalpage.
 * Real API uses form-encoded POST body with wm_latitude/wm_longitude as integers (lat * 1e6).
 */
export async function searchRestaurants(
  client: ApiClient,
  params: SearchParams
): Promise<Restaurant[]> {
  const uuid = config.get('deviceId');
  const lat = String(Math.round(params.lat * 1e6));
  const lng = String(Math.round(params.lng * 1e6));
  const body = new URLSearchParams({
    optimus_code: '10',
    optimus_risk_level: '71',
    keyword: params.keyword,
    page_index: String(params.page ?? 0),
    page_size: String(params.limit ?? 20),
    sort_type: String(params.sort ?? 0),
    wm_order_channel: 'default',
    req_time: String(Date.now()),
    search_global_id: String(Math.floor(Math.random() * 1e8)),
    wm_latitude: lat,
    wm_longitude: lng,
    search_latitude: lat,
    search_longitude: lng,
    wm_actual_latitude: lat,
    wm_actual_longitude: lng,
    wm_ctype: 'openapi',
    wm_dtype: 'openapi',
    wm_channel: '8',
    show_mode: '100',
    query_type: '0',
    app_model: '0',
    entrance_id: '0',
    wm_appversion: '4.0.0',
    wm_dversion: '4.0.0',
    personalized: '1',
    search_cursor: '0',
    search_page_type: '0',
    category_type: '0',
    wmUuidDeregistration: '0',
    wmUserIdDeregistration: '0',
    openh5_uuid: uuid,
    uuid,
  });

  const raw = await client.post(endpoints.restaurantSearch, {
    body: body.toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  }).json();

  const parsed = RestaurantListResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Restaurant search failed: ${parsed.msg ?? String(parsed.code)}`);
  }

  const modules = parsed.data?.module_list ?? [];
  const restaurants: Restaurant[] = [];

  for (const mod of modules) {
    if (!mod.string_data) continue;
    try {
      const shopData = JSON.parse(mod.string_data);
      // Only process modules that look like shop entries (have a name)
      if (!shopData.name) continue;
      restaurants.push({
        id: shopData.poi_id_str ?? String(shopData.poi_id ?? ''),
        name: shopData.name,
        rating: shopData.wm_poi_score ?? undefined,
        distance: shopData.distance ?? undefined,
        deliveryTime: shopData.delivery_time_tip ?? undefined,
        shippingFee: shopData.shipping_fee_tip ?? undefined,
        monthSales: shopData.month_sales_tip ?? undefined,
      });
    } catch {
      // Skip modules with invalid string_data
    }
  }

  return restaurants;
}

export async function getRestaurantDetail(
  client: ApiClient,
  id: string
): Promise<Restaurant> {
  const raw = await client.get(endpoints.restaurantDetail, {
    searchParams: { id },
  }).json();
  const parsed = RestaurantDetailResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Restaurant detail failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  if (!parsed.data) {
    throw new Error(`Restaurant not found: ${id}`);
  }
  return parsed.data;
}

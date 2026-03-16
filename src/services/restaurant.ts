import { endpoints } from '../client/endpoints.js';
import { RestaurantListResponseSchema, RestaurantDetailResponseSchema } from '../client/types.js';
import type { Restaurant } from '../client/types.js';
import type { createHttpClient } from '../client/http.js';

export type { Restaurant };

export interface SearchParams {
  keyword: string;
  lat: number;
  lng: number;
  cityId: number;
  page?: number;       // default 1
  limit?: number;      // default 20
  sort?: 'rating' | 'price' | 'delivery_time';
  minRating?: number;
  maxDeliveryFee?: number;
}

export async function searchRestaurants(
  client: ReturnType<typeof createHttpClient>,
  params: SearchParams
): Promise<Restaurant[]> {
  const searchParams: Record<string, string | number> = {
    keyword: params.keyword,
    latitude: params.lat,
    longitude: params.lng,
    cityId: params.cityId,
    page: params.page ?? 1,
    limit: params.limit ?? 20,
  };
  if (params.sort) searchParams['sort'] = params.sort;
  if (params.minRating != null) searchParams['min_rating'] = params.minRating;
  if (params.maxDeliveryFee != null) searchParams['max_delivery_fee'] = params.maxDeliveryFee;

  const raw = await client.get(endpoints.restaurantSearch, { searchParams }).json();
  const parsed = RestaurantListResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Restaurant search failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  return parsed.data?.shopList ?? [];
}

export async function getRestaurantDetail(
  client: ReturnType<typeof createHttpClient>,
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

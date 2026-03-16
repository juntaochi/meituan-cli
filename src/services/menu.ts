import { endpoints } from '../client/endpoints.js';
import { MenuResponseSchema } from '../client/types.js';
import type { MenuCategory } from '../client/types.js';
import type { createHttpClient } from '../client/http.js';

export type { MenuCategory };

export async function getRestaurantMenu(
  client: ReturnType<typeof createHttpClient>,
  restaurantId: string
): Promise<MenuCategory[]> {
  const raw = await client.get(endpoints.menuDetail, {
    searchParams: { restaurantId },
  }).json();
  const parsed = MenuResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Menu fetch failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  return parsed.data?.categories ?? [];
}

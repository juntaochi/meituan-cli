import { endpoints } from '../client/endpoints.js';
import { AddressListResponseSchema } from '../client/types.js';
import type { MeituanAddress } from '../client/types.js';
import { config } from '../config/config.js';
import type { createHttpClient } from '../client/http.js';

export type { MeituanAddress };

export async function fetchAddresses(
  client: ReturnType<typeof createHttpClient>
): Promise<MeituanAddress[]> {
  const raw = await client.get(endpoints.addressList).json();
  const parsed = AddressListResponseSchema.parse(raw);
  if (parsed.code !== 0) {
    throw new Error(`Address fetch failed: ${parsed.msg ?? String(parsed.code)}`);
  }
  return parsed.data?.list ?? [];
}

export function setActiveAddress(address: MeituanAddress): void {
  config.set('activeAddressId', address.id);
  config.set('activeAddressLabel', address.label ?? '');
  config.set('activeAddressLat', address.latitude);
  config.set('activeAddressLng', address.longitude);
  config.set('activeAddressCityId', address.cityId ?? 0);
}

export interface ActiveAddress {
  id: string;
  label: string;
  lat: number;
  lng: number;
  cityId: number;
}

export function getActiveAddress(): ActiveAddress | null {
  const id = config.get('activeAddressId');
  if (!id) return null;
  return {
    id,
    label: config.get('activeAddressLabel'),
    lat: config.get('activeAddressLat'),
    lng: config.get('activeAddressLng'),
    cityId: config.get('activeAddressCityId'),
  };
}

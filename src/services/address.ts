import { endpoints } from '../client/endpoints.js';
import { AddressListResponseSchema } from '../client/types.js';
import type { MeituanAddress } from '../client/types.js';
import { config } from '../config/config.js';
import type { ApiClient } from '../client/api-client.js';

export type { MeituanAddress };

export async function fetchAddresses(
  client: ApiClient
): Promise<MeituanAddress[]> {
  const uuid = config.get('deviceId');
  const body = new URLSearchParams({
    optimus_code: '10',
    optimus_risk_level: '71',
    wmUuidDeregistration: '0',
    wmUserIdDeregistration: '0',
    openh5_uuid: uuid,
    uuid: uuid,
  });
  const raw = await client.post(endpoints.addressList, {
    body: body.toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
  }).json();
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

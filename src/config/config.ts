import Conf from 'conf';
import { randomUUID } from 'node:crypto';

export interface ConfigSchema {
  deviceId: string;
  dfpid: string;
  defaultAddressId: string;
  activeAddressId: string;
  activeAddressLabel: string;
  activeAddressLat: number;
  activeAddressLng: number;
  activeAddressCityId: number;
  rateLimitMinMs: number;
  rateLimitMaxMs: number;
}

export const config = new Conf<ConfigSchema>({
  projectName: 'mt-cli',
  defaults: {
    deviceId: '',
    dfpid: '',
    defaultAddressId: '',
    activeAddressId: '',
    activeAddressLabel: '',
    activeAddressLat: 0,
    activeAddressLng: 0,
    activeAddressCityId: 0,
    rateLimitMinMs: 50,
    rateLimitMaxMs: 300,
  },
});

/**
 * Ensures deviceId and dfpid exist in config.
 * Generates them on first run; never overwrites existing values.
 * This is critical for AUTH-03: stable device fingerprint across runs.
 */
export function ensureDeviceIdentity(): { deviceId: string; dfpid: string } {
  let deviceId = config.get('deviceId');
  if (!deviceId) {
    deviceId = randomUUID();
    config.set('deviceId', deviceId);
  }

  let dfpid = config.get('dfpid');
  if (!dfpid) {
    dfpid = randomUUID();
    config.set('dfpid', dfpid);
  }

  return { deviceId, dfpid };
}

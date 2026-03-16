import { z } from 'zod';

/**
 * Generic Meituan API response wrapper.
 * Most H5 API endpoints return { code: number, data: T, msg: string }.
 * code=0 means success. Non-zero codes are errors.
 */
export const MeituanResponseSchema = z.object({
  code: z.number(),
  data: z.unknown(),
  msg: z.string().optional(),
});

export type MeituanResponse = z.infer<typeof MeituanResponseSchema>;

/** Known session-expiry error codes from Meituan H5 API */
export const SESSION_EXPIRED_CODES = [1, 401, 10001] as const;

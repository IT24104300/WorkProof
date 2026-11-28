import { z } from 'zod';

export const uuid = z.string().uuid();

export const currencyCode = z
  .string()
  .regex(/^[A-Z]{3}$/, 'Must be a 3-letter ISO 4217 currency code');

/** Money travels as a decimal string, never a JS number. */
export const moneyAmount = z.string().regex(/^-?\d+(\.\d{1,4})?$/, 'Must be a decimal amount');

export const pageQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type PageQuery = z.infer<typeof pageQuery>;

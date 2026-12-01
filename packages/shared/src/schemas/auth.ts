import { z } from 'zod';

/**
 * F1 request shapes. The web forms and the API validate with the same schemas.
 * Messages are keys the web app translates (auth.errors.*); the API returns them
 * as `issue` in VALIDATION_ERROR details.
 */

export const emailSchema = z.string().trim().toLowerCase().email('email_invalid').max(254);
/** Length only; the API also rejects common and breached passwords. */
export const passwordSchema = z.string().min(12, 'password_too_short').max(128);

export const APP_LANGUAGES = ['en', 'ta'] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

/** Business categories offered at sign-up (spec §6.1); drive default templates in F6. */
export const BUSINESS_CATEGORIES = [
  'cleaning',
  'maintenance',
  'construction',
  'facilities',
  'landscaping',
  'pest_control',
  'other',
] as const;

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function isValidCurrencyCode(code: string): boolean {
  if (!/^[A-Z]{3}$/.test(code)) return false;
  try {
    new Intl.NumberFormat('en', { style: 'currency', currency: code });
    return true;
  } catch {
    return false;
  }
}

export const timeZoneSchema = z.string().min(1).max(64).refine(isValidTimeZone, 'timezone_invalid');
export const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(isValidCurrencyCode, 'currency_invalid');
export const countrySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, 'country_invalid');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'required').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  companyName: z.string().trim().min(2, 'too_short').max(120),
  name: z.string().trim().min(1, 'required').max(120),
  email: emailSchema,
  password: passwordSchema,
  countryCode: countrySchema,
  timezone: timeZoneSchema,
  baseCurrency: currencySchema,
  language: z.enum(APP_LANGUAGES),
  businessCategory: z.enum(BUSINESS_CATEGORIES),
  /** Must be true: Terms of Service and Privacy Policy accepted (spec §6.1). */
  acceptTerms: z.literal(true, 'terms_required'),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const tokenSchema = z.string().min(20).max(200);

export const resetPasswordSchema = z.object({ token: tokenSchema, password: passwordSchema });

export const verifyEmailSchema = z.object({ token: tokenSchema });

export const mfaCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'code_invalid'),
});

export const switchTenantSchema = z.object({ tenantId: z.string().uuid() });

export const invitationLookupSchema = z.object({ token: tokenSchema });

export const acceptInvitationSchema = z.object({
  token: tokenSchema,
  /** New users only. */
  name: z.string().trim().min(1, 'required').max(120).optional(),
  password: z.string().min(1, 'required').max(128),
  acceptTerms: z.literal(true, 'terms_required'),
});
export type AcceptInvitationInput = z.infer<typeof acceptInvitationSchema>;

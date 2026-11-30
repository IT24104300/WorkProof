import { isValidCurrency, type MoneyInput, toDecimal } from './money';

/**
 * Display formatting (spec §10 localization). Every function takes the locale,
 * currency and time zone explicitly: nothing here assumes LKR, USD, a date order
 * or a single country. Values are stored in UTC and as decimal strings; they are
 * only converted for display, using the tenant's or user's settings.
 */

/** Minor units for a currency (LKR 2, JPY 0, KWD 3), from the platform's ISO 4217 data. */
export function currencyDecimals(currency: string): number {
  assertCurrency(currency);
  return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    .maximumFractionDigits!;
}

/**
 * Format an amount with its own currency, e.g. ("1234.5", "LKR", "en-LK").
 * The amount is passed to Intl as a decimal string, so large values never pass
 * through a JS float.
 */
export function formatMoney(amount: MoneyInput, currency: string, locale: string): string {
  const decimals = currencyDecimals(currency);
  const value = toDecimal(amount).toFixed(decimals);
  const nf = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  // Intl accepts decimal strings exactly (ES2023); the type definitions lag behind.
  return nf.format(value as unknown as number);
}

export interface DateFormatOptions {
  locale: string;
  /** IANA zone, e.g. the tenant's "Asia/Colombo". Required: never guess the zone. */
  timeZone: string;
}

/** Date and time in the given zone, e.g. for activity timelines and schedules. */
export function formatDateTime(value: Date | string, { locale, timeZone }: DateFormatOptions) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(toDate(value));
}

/** Calendar date only, in the given zone (a UTC instant can be a different day locally). */
export function formatDate(value: Date | string, { locale, timeZone }: DateFormatOptions) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).format(toDate(value));
}

function toDate(value: Date | string): Date {
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) throw new RangeError(`Invalid date: ${String(value)}`);
  return d;
}

function assertCurrency(currency: string) {
  if (!isValidCurrency(currency)) {
    throw new RangeError(`Currency must be an ISO 4217 code like "LKR", got "${currency}".`);
  }
}

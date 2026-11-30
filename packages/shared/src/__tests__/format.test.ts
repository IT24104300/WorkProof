import { describe, expect, it } from 'vitest';
import { currencyDecimals, formatDate, formatDateTime, formatMoney } from '../format';

/** Intl may use non-breaking spaces; compare with plain spaces. */
const NBSP = new RegExp(`[${String.fromCharCode(0x00a0, 0x202f)}]`, 'g');
const plain = (s: string) => s.replace(NBSP, ' ');

describe('currencyDecimals', () => {
  it('uses each currency’s own minor units', () => {
    expect(currencyDecimals('LKR')).toBe(2);
    expect(currencyDecimals('JPY')).toBe(0);
    expect(currencyDecimals('KWD')).toBe(3);
  });

  it('rejects codes that are not ISO 4217', () => {
    expect(() => currencyDecimals('Rs')).toThrow(RangeError);
  });
});

describe('formatMoney', () => {
  it('shows the currency code and its decimals', () => {
    expect(plain(formatMoney('1234.5', 'LKR', 'en'))).toBe('LKR 1,234.50');
    expect(plain(formatMoney('1234.5', 'JPY', 'en'))).toBe('JPY 1,235');
  });

  it('keeps precision for large amounts (no float rounding)', () => {
    expect(plain(formatMoney('12345678901234567.89', 'USD', 'en'))).toBe(
      'USD 12,345,678,901,234,567.89',
    );
  });

  it('follows the locale’s separators', () => {
    expect(plain(formatMoney('1234.5', 'EUR', 'de'))).toBe('1.234,50 EUR');
  });
});

describe('formatDateTime / formatDate', () => {
  const instant = '2026-11-30T20:30:00Z';

  it('renders UTC instants in the given time zone', () => {
    expect(plain(formatDateTime(instant, { locale: 'en-GB', timeZone: 'Asia/Colombo' }))).toBe(
      '1 Dec 2026, 02:00',
    );
  });

  it('can land on a different calendar day than UTC', () => {
    expect(formatDate(instant, { locale: 'en-GB', timeZone: 'Asia/Colombo' })).toBe('1 Dec 2026');
    expect(formatDate(instant, { locale: 'en-GB', timeZone: 'UTC' })).toBe('30 Nov 2026');
  });

  it('follows the locale’s date order', () => {
    expect(formatDate(instant, { locale: 'en-US', timeZone: 'UTC' })).toBe('Nov 30, 2026');
  });

  it('rejects invalid dates', () => {
    expect(() => formatDate('not a date', { locale: 'en', timeZone: 'UTC' })).toThrow(RangeError);
  });
});

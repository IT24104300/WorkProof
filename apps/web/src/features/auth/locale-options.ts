/**
 * Country, time zone and currency choices from the browser's own ISO data, so
 * the app never hard-codes one market (spec §10: never assume LKR, USD, date order).
 */

const NOT_COUNTRIES = new Set(['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ']);

export function countryOptions(locale: string) {
  const names = new Intl.DisplayNames([locale, 'en'], { type: 'region' });
  const out: { code: string; name: string }[] = [];
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      if (NOT_COUNTRIES.has(code)) continue;
      const name = names.of(code);
      if (name && name !== code) out.push({ code, name });
    }
  }
  return out.sort((x, y) => x.name.localeCompare(y.name, locale));
}

export function timeZoneOptions(): string[] {
  return typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('timeZone')
    : ['UTC'];
}

export function currencyOptions(locale: string) {
  const names = new Intl.DisplayNames([locale, 'en'], { type: 'currency' });
  const codes =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('currency') : ['USD'];
  return codes.map((code) => ({ code, name: names.of(code) ?? code }));
}

/** A sensible first suggestion for the currency of a few launch markets; the user can change it. */
const CURRENCY_BY_COUNTRY: Record<string, string> = {
  LK: 'LKR',
  IN: 'INR',
  MV: 'MVR',
  AE: 'AED',
  QA: 'QAR',
  SA: 'SAR',
  SG: 'SGD',
  MY: 'MYR',
  GB: 'GBP',
  AU: 'AUD',
  NZ: 'NZD',
  CA: 'CAD',
  US: 'USD',
};

export function suggestedCurrency(country: string): string {
  return CURRENCY_BY_COUNTRY[country] ?? '';
}

/** The visitor's own settings, as first suggestions. */
export function browserDefaults() {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const region = (() => {
    try {
      return new Intl.Locale(navigator.language).maximize().region ?? '';
    } catch {
      return '';
    }
  })();
  return { timeZone, country: region };
}

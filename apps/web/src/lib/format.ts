/**
 * Display formatting for the web app (spec §10). Pass the tenant's (or user's)
 * time zone and the record's own currency: never hard-code LKR, USD or a date order.
 *
 *   formatMoney(invoice.total, invoice.currency, locale)
 *   formatDateTime(job.scheduledStart, { locale, timeZone: tenant.timezone })
 *
 * `locale` is the UI language from next-intl (useLocale / getLocale).
 */
export {
  currencyDecimals,
  formatDate,
  formatDateTime,
  formatMoney,
  type DateFormatOptions,
} from '@workproof/shared';

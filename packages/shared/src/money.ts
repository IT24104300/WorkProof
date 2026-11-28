import Decimal from 'decimal.js';

/**
 * Money helpers. Never use JS `number` for money (spec §12).
 * Amounts travel as strings over the API and as Prisma.Decimal in the database.
 */
export type MoneyInput = Decimal.Value;

export interface Money {
  amount: string;
  /** ISO 4217 code, e.g. "LKR". */
  currency: string;
}

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export function toDecimal(value: MoneyInput): Decimal {
  return new D(value);
}

/** Round to the currency's minor unit (2 decimals by default). */
export function roundMoney(value: MoneyInput, decimals = 2): string {
  return new D(value).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toFixed(decimals);
}

export function sumMoney(values: readonly MoneyInput[], decimals = 2): string {
  return roundMoney(
    values.reduce<Decimal>((acc, v) => acc.plus(v), new D(0)),
    decimals,
  );
}

/** quantity x unitPrice, plus tax at `taxRatePercent`. Rounded per line. */
export function lineTotal(
  quantity: MoneyInput,
  unitPrice: MoneyInput,
  taxRatePercent: MoneyInput = 0,
  decimals = 2,
): { subtotal: string; tax: string; total: string } {
  const subtotal = roundMoney(new D(quantity).times(unitPrice), decimals);
  const tax = roundMoney(new D(subtotal).times(taxRatePercent).dividedBy(100), decimals);
  return { subtotal, tax, total: roundMoney(new D(subtotal).plus(tax), decimals) };
}

export function isValidCurrency(code: string): boolean {
  return /^[A-Z]{3}$/.test(code);
}

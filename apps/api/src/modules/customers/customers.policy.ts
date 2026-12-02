import type { Customer } from '@prisma/client';
import { AppError } from '../../common/errors/app-error';

/** Rules for changing customers (spec §6.3). */

/** Personal-data fields: the audit log records that they changed, not their values. */
export const PERSONAL_FIELDS = new Set(['email', 'phone', 'billingAddress', 'name']);

/** An anonymised customer keeps its history but can no longer be edited. */
export function assertNotAnonymized(c: Pick<Customer, 'anonymizedAt'>) {
  if (c.anonymizedAt) {
    throw new AppError(
      'CONFLICT',
      'This customer was anonymised. Their history is kept, but the record cannot be changed.',
    );
  }
}

/**
 * Whether the law requires keeping this customer's records unchanged (spec §6.3
 * "subject to legal retention"). Invoices and payments (F12) will block
 * anonymisation while their retention period runs; nothing blocks it yet.
 * The retention periods themselves are an open decision (ADR 0002).
 */
export async function assertNoRetentionHold(_customerId: string) {
  return;
}

/**
 * Spreadsheet-safe CSV cell: quotes, and neutralises values starting with
 * = + - @ that spreadsheet apps would run as formulas (CSV injection).
 */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

import { test } from '@playwright/test';

/**
 * Quote to cash: quote, invoice, payment, balance (AC-09, AC-10, AC-13, AC-14).
 * Built in Phase 4 (F12-F13). Each step below becomes a real test when its feature lands.
 */
test.describe('invoice and payment', () => {
  test.fixme('finance turns an accepted quote into an invoice', async () => {});
  test.fixme('partial and full payments update the balance due', async () => {});
  test.fixme('a repeated payment webhook is applied only once', async () => {});
});

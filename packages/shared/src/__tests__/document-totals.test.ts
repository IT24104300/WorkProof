import { describe, expect, it } from 'vitest';
import { balanceDue, documentLine, documentTotals } from '../money';

/** AC-09: totals, tax and partial payment balances with decimal arithmetic. */
describe('quote and invoice totals', () => {
  it('applies the discount before tax and rounds each part to the cent', () => {
    expect(
      documentLine({ quantity: '3', unitPrice: '1250.50', discountPercent: '10', taxRate: '18' }),
    ).toEqual({
      subtotal: '3751.50',
      discount: '375.15',
      tax: '607.74',
      total: '3984.09',
    });
  });

  it('never drifts like floating point: 0.1 + 0.2 is exactly 0.30', () => {
    const lines = [
      documentLine({ quantity: '1', unitPrice: '0.1' }),
      documentLine({ quantity: '1', unitPrice: '0.2' }),
    ];
    expect(documentTotals(lines).total).toBe('0.30');
  });

  it('keeps total = subtotal - discount + tax for many awkward lines', () => {
    const lines = Array.from({ length: 50 }, (_, i) =>
      documentLine({
        quantity: `${(i % 7) + 0.333}`,
        unitPrice: `${(i * 13.37).toFixed(2)}`,
        discountPercent: `${i % 15}`,
        taxRate: i % 2 ? '8.25' : '18',
      }),
    );
    const t = documentTotals(lines);
    const check = Number(t.subtotal) * 100 - Number(t.discount) * 100 + Number(t.tax) * 100;
    expect(Math.round(check)).toBe(Math.round(Number(t.total) * 100));
  });

  it('handles currencies with no or three minor units', () => {
    expect(documentLine({ quantity: '2', unitPrice: '333.5', taxRate: '10' }, 0).total).toBe('734');
    expect(documentLine({ quantity: '1', unitPrice: '1.2345', taxRate: '5' }, 3).total).toBe(
      '1.297',
    );
  });

  it('works out the balance after partial payments', () => {
    expect(balanceDue('3984.12', '1000.00')).toBe('2984.12');
    expect(balanceDue('3984.12', '3984.12')).toBe('0.00');
  });
});

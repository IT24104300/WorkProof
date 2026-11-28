import { describe, expect, it } from 'vitest';
import { lineTotal, roundMoney, sumMoney } from '../money';

describe('money', () => {
  it('avoids floating point error', () => {
    expect(sumMoney(['0.1', '0.2'])).toBe('0.30');
  });

  it('rounds half up', () => {
    expect(roundMoney('2.345')).toBe('2.35');
    expect(roundMoney('2.344')).toBe('2.34');
  });

  it('computes line totals with tax', () => {
    expect(lineTotal('3', '19.99', '18')).toEqual({
      subtotal: '59.97',
      tax: '10.79',
      total: '70.76',
    });
  });
});

import { describe, expect, it } from 'vitest';
import { currencyFormatter, formatCurrency, usd, wholeDollars } from './currency';

describe('currency formatting', () => {
  it('keeps optional cents separate from whole-dollar estimates', () => {
    expect(usd.format(1250)).toBe('$1,250');
    expect(usd.format(1250.75)).toBe('$1,250.75');
    expect(wholeDollars.format(1250.75)).toBe('$1,251');
    expect(formatCurrency(1250.75)).toBe('$1,251');
  });

  it('rounds estimates in the selected currency', () => {
    expect(formatCurrency(-42.6, 'EUR')).toBe('-€43');
  });

  it('uses currency-specific precision unless explicitly overridden', () => {
    expect(currencyFormatter('JPY').format(42.75)).toBe('¥43');
    expect(currencyFormatter('JPY', 2).format(42.75)).toBe('¥42.75');
  });

  it('reuses formatters only for matching currency and precision', () => {
    const rate = currencyFormatter('EUR', 2);
    expect(currencyFormatter('EUR', 2)).toBe(rate);
    expect(currencyFormatter('EUR', 0)).not.toBe(rate);
    expect(currencyFormatter('USD', 2)).not.toBe(rate);
  });
});

import { describe, expect, it } from 'vitest';
import { formatPrice, formatTotal } from './format';

describe('formatPrice', () => {
  it('formats whole rupee amounts without decimals', () => {
    expect(formatPrice(1500)).toBe('₹1,500');
  });
  it('keeps two decimals when there are paise', () => {
    expect(formatPrice(499.5)).toBe('₹499.50');
  });
  it('uses Indian digit grouping', () => {
    expect(formatPrice(1250000)).toBe('₹12,50,000');
  });
  it('shows free events as Free', () => {
    expect(formatPrice(0)).toBe('Free');
  });
});

describe('formatTotal', () => {
  it('multiplies safely in paise to avoid float drift', () => {
    expect(formatTotal(19.99, 3)).toBe('₹59.97');
  });
  it('shows ₹0 for free events', () => {
    expect(formatTotal(0, 4)).toBe('₹0');
  });
});

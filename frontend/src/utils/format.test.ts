import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { formatCompact, formatDate, formatMoney, presetRange } from './format';

describe('formatMoney', () => {
  it('formats INR with Indian digit grouping', () => {
    expect(formatMoney(1234567.5, 'INR')).toMatch(/₹\s?12,34,567\.50/);
  });
  it('formats USD', () => { expect(formatMoney(1234.5, 'USD')).toBe('$1,234.50'); });
  it('returns an em dash for missing values', () => {
    expect(formatMoney(null)).toBe('—'); expect(formatMoney(undefined)).toBe('—'); expect(formatMoney(NaN)).toBe('—');
  });
  it('falls back to INR for an invalid currency code', () => { expect(formatMoney(10, 'XXXX1')).toMatch(/₹/); });
  it('compacts large numbers', () => { expect(formatCompact(150000, 'INR')).toMatch(/1\.5L|1\.5\s?Lakh/i); });
});

describe('formatDate', () => {
  it.each([['dd/MM/yyyy', '21/12/2026'], ['MM/dd/yyyy', '12/21/2026'], ['yyyy-MM-dd', '2026-12-21']] as const)('honours %s', (fmt, out) => {
    expect(formatDate('2026-12-21', fmt)).toBe(out);
  });
  it('handles null', () => { expect(formatDate(null)).toBe('—'); });
});

describe('presetRange', () => {
  it('this month spans first to last day (inclusive)', () => {
    const r = presetRange('THIS_MONTH');
    expect(r.from).toBe(dayjs().startOf('month').format('YYYY-MM-DD'));
    expect(r.to).toBe(dayjs().endOf('month').format('YYYY-MM-DD'));
  });
  it('last month ends before this month starts', () => {
    const r = presetRange('LAST_MONTH');
    expect(dayjs(r.to).add(1, 'day').format('YYYY-MM-DD')).toBe(dayjs().startOf('month').format('YYYY-MM-DD'));
  });
});

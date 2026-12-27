import dayjs from 'dayjs';
import type { DateFormat } from '../api/types';

export const DATE_FORMATS: DateFormat[] = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'];
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD', 'JPY'];

export interface Prefs { currency: string; dateFormat: DateFormat }
export const DEFAULT_PREFS: Prefs = { currency: 'INR', dateFormat: 'dd/MM/yyyy' };

const localeFor = (currency: string) => (currency === 'INR' ? 'en-IN' : 'en-US');
const cache = new Map<string, Intl.NumberFormat>();

export function formatMoney(value: number | null | undefined, currency = 'INR'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const key = currency;
  let f = cache.get(key);
  if (!f) {
    try { f = new Intl.NumberFormat(localeFor(currency), { style: 'currency', currency, maximumFractionDigits: 2, minimumFractionDigits: 2 }); }
    catch { f = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }); }
    cache.set(key, f);
  }
  return f.format(value);
}

/** Compact axis labels, e.g. ₹1.2L / ₹45K. */
export function formatCompact(value: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat(localeFor(currency), { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(value);
  } catch { return String(value); }
}

const DAYJS_TOKENS: Record<DateFormat, string> = { 'dd/MM/yyyy': 'DD/MM/YYYY', 'MM/dd/yyyy': 'MM/DD/YYYY', 'yyyy-MM-dd': 'YYYY-MM-DD' };

export function formatDate(iso: string | null | undefined, fmt: DateFormat = 'dd/MM/yyyy'): string {
  if (!iso) return '—';
  const d = dayjs(iso);
  return d.isValid() ? d.format(DAYJS_TOKENS[fmt]) : iso;
}

export const ISO = 'YYYY-MM-DD';
export const today = () => dayjs().format(ISO);
export const monthLabel = (ym: string) => dayjs(`${ym}-01`).format('MMM YYYY');
export const pct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${Math.round(n)}%`);

export type PeriodPreset = 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_YEAR' | 'CUSTOM';
export function presetRange(p: Exclude<PeriodPreset, 'CUSTOM'>): { from: string; to: string } {
  const now = dayjs();
  switch (p) {
    case 'THIS_MONTH': return { from: now.startOf('month').format(ISO), to: now.endOf('month').format(ISO) };
    case 'LAST_MONTH': { const l = now.subtract(1, 'month'); return { from: l.startOf('month').format(ISO), to: l.endOf('month').format(ISO) }; }
    case 'THIS_YEAR': return { from: now.startOf('year').format(ISO), to: now.endOf('year').format(ISO) };
  }
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors the server rule: 8–72 chars with at least one letter and one digit. */
export function validatePassword(pw: string): string | null {
  if (pw.length < 8) return 'Use at least 8 characters';
  if (pw.length > 72) return 'Use at most 72 characters';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Include at least one letter and one number';
  return null;
}

/** Positive amount with at most two decimals (BR-03, DECIMAL(12,2)). */
export function validateAmount(raw: string): string | null {
  if (raw.trim() === '') return 'Amount is required';
  if (!/^\d+(\.\d{1,2})?$/.test(raw.trim())) return 'Enter a valid amount with up to 2 decimals';
  const n = Number(raw);
  if (!(n > 0)) return 'Amount must be greater than 0';
  if (n >= 10_000_000_000) return 'Amount is too large';
  return null;
}

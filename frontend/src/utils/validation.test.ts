import { describe, expect, it } from 'vitest';
import { validateAmount, validatePassword } from './validation';

describe('validateAmount', () => {
  it.each(['', '0', '0.00', '-5', 'abc', '1.234', '1e3'])('rejects %j', (v) => { expect(validateAmount(v)).not.toBeNull(); });
  it.each(['1', '0.01', '1200.50', '99999999.99'])('accepts %j', (v) => { expect(validateAmount(v)).toBeNull(); });
});
describe('validatePassword', () => {
  it('requires length, a letter and a digit', () => {
    expect(validatePassword('short1')).not.toBeNull();
    expect(validatePassword('allletters')).not.toBeNull();
    expect(validatePassword('12345678')).not.toBeNull();
    expect(validatePassword('abcdefg1')).toBeNull();
    expect(validatePassword('a1'.repeat(40))).not.toBeNull();
  });
});

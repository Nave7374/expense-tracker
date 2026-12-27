import { AxiosError, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { toAppError } from './errors';

const withResponse = (status: number, data: unknown, headers: Record<string, string> = {}) =>
  new AxiosError('x', 'ERR', undefined, undefined, { status, data, headers, statusText: '', config: {} as never } as AxiosResponse);

describe('toAppError', () => {
  it('maps field errors, code and requestId from the API body', () => {
    const e = toAppError(withResponse(400, { code: 'VALIDATION_ERROR', message: 'bad', requestId: 'r-1', fieldErrors: [{ field: 'amount', message: 'must be greater than 0' }, { field: 'amount', message: 'dup' }] }));
    expect(e).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', message: 'bad', requestId: 'r-1', isNetwork: false });
    expect(e.fieldErrors).toEqual({ amount: 'must be greater than 0' });
  });
  it('uses a safe generic message for 5xx without a body', () => {
    const e = toAppError(withResponse(500, ''));
    expect(e.message).toMatch(/try again/i); expect(e.code).toBe('HTTP_500');
  });
  it('falls back to the x-request-id header', () => {
    expect(toAppError(withResponse(500, {}, { 'x-request-id': 'hdr-9' })).requestId).toBe('hdr-9');
  });
  it('flags network errors', () => {
    const e = toAppError(new AxiosError('Network Error'));
    expect(e.isNetwork).toBe(true); expect(e.code).toBe('NETWORK_ERROR');
  });
  it('handles non-axios errors', () => {
    expect(toAppError(new Error('boom')).message).toBe('boom');
    expect(toAppError('weird').code).toBe('UNKNOWN');
  });
});

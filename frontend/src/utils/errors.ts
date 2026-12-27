import axios from 'axios';
import type { ApiErrorBody, FieldError } from '../api/types';

export interface AppError {
  status: number | null;
  code: string;
  message: string;
  requestId?: string;
  fieldErrors: Record<string, string>;
  isNetwork: boolean;
}

/** Maps any thrown value (usually an AxiosError) to a safe, UI-friendly shape. */
export function toAppError(e: unknown): AppError {
  if (axios.isAxiosError(e)) {
    if (!e.response) {
      return { status: null, code: 'NETWORK_ERROR', message: 'Cannot reach the server. Check your connection and try again.', fieldErrors: {}, isNetwork: true };
    }
    const body = (e.response.data ?? {}) as ApiErrorBody;
    const fieldErrors: Record<string, string> = {};
    (body.fieldErrors ?? []).forEach((f: FieldError) => { if (!(f.field in fieldErrors)) fieldErrors[f.field] = f.message; });
    const status = e.response.status;
    const fallback = status >= 500 ? 'Something went wrong on our side. Please try again.' : 'The request could not be completed.';
    return {
      status, code: body.code ?? `HTTP_${status}`, message: body.message || fallback,
      requestId: body.requestId ?? (e.response.headers?.['x-request-id'] as string | undefined), fieldErrors, isNetwork: false,
    };
  }
  return { status: null, code: 'UNKNOWN', message: e instanceof Error ? e.message : 'Unexpected error', fieldErrors: {}, isNetwork: false };
}

import { categoriesApi, paymentMethodsApi } from '../api/modules';
import { useLoad } from './useLoad';

/** Loads categories and payment methods (including inactive, so history/filters still resolve names). */
export function useLookups() {
  const c = useLoad(() => categoriesApi.list({ includeInactive: true }), []);
  const p = useLoad(() => paymentMethodsApi.list({ includeInactive: true }), []);
  return {
    categories: c.data ?? [], paymentMethods: p.data ?? [], loading: c.loading || p.loading, error: c.error ?? p.error,
    reload: () => { c.reload(); p.reload(); },
  };
}

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Alert, Snackbar } from '@mui/material';

type Severity = 'success' | 'error' | 'info';
const ToastCtx = createContext<(msg: string, s?: Severity) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ msg: string; s: Severity; key: number } | null>(null);
  const show = useCallback((msg: string, s: Severity = 'success') => setState({ msg, s, key: Date.now() }), []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <Snackbar key={state?.key} open={!!state} autoHideDuration={4000} onClose={(_, r) => r !== 'clickaway' && setState(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ mb: { xs: 8, md: 0 } }}>
        {state ? <Alert severity={state.s} variant="filled" onClose={() => setState(null)} sx={{ width: '100%' }}>{state.msg}</Alert> : undefined}
      </Snackbar>
    </ToastCtx.Provider>
  );
}

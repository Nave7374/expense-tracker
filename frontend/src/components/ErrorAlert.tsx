import { Alert, AlertTitle, Button } from '@mui/material';
import { toAppError } from '../utils/errors';

/** Generic error banner: safe message plus the correlation id support can look up (SRS §11.1). */
export default function ErrorAlert({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null;
  const e = toAppError(error);
  return (
    <Alert severity="error" sx={{ mb: 2 }} role="alert" action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Retry</Button> : undefined}>
      <AlertTitle>{e.isNetwork ? 'Connection problem' : 'Something went wrong'}</AlertTitle>
      {e.message}
      {e.requestId && <span className="num" style={{ display: 'block', opacity: 0.8, fontSize: 12, marginTop: 4 }}>Reference: {e.requestId}</span>}
    </Alert>
  );
}

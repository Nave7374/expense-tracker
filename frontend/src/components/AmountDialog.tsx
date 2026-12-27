import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, Stack, TextField } from '@mui/material';
import { toAppError } from '../utils/errors';
import { validateAmount } from '../utils/validation';

interface Props {
  open: boolean; title: string; amountLabel?: string; initialAmount?: number | null; extra?: ReactNode; extraValid?: () => string | null;
  submitLabel?: string; onSubmit: (amount: number) => Promise<void>; onClose: () => void;
}

/** Reusable dialog for "one amount (+ optional extra fields)" forms: budgets, contributions. */
export default function AmountDialog({ open, title, amountLabel = 'Amount', initialAmount, extra, extraValid, submitLabel = 'Save', onSubmit, onClose }: Props) {
  const [v, setV] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setV(initialAmount ? String(initialAmount) : ''); setErr(null); setFormErr(null); } }, [open, initialAmount]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const a = validateAmount(v); const x = extraValid?.() ?? null;
    setErr(a); setFormErr(x);
    if (a || x) return;
    setBusy(true);
    try { await onSubmit(Number(v)); onClose(); }
    catch (ex) { const ae = toAppError(ex); if (ae.fieldErrors.amount) setErr(ae.fieldErrors.amount); else setFormErr(ae.message); }
    finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" slotProps={{ paper: { component: "form", onSubmit: submit, noValidate: true } as object }}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {formErr && <Alert severity="error" role="alert">{formErr}</Alert>}
          {extra}
          <TextField autoFocus label={amountLabel} value={v} onChange={(e) => setV(e.target.value)} error={!!err} helperText={err}
            slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> } }} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={busy}>{submitLabel}</Button>
      </DialogActions>
    </Dialog>
  );
}

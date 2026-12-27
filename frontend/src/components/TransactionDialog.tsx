import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Alert,
} from '@mui/material';
import type { CategoryDto, PaymentMethodDto, TransactionDto, TransactionRequest, TxnType } from '../api/types';
import { toAppError } from '../utils/errors';
import { today } from '../utils/format';
import { validateAmount } from '../utils/validation';

export interface TxnForm { type: TxnType; amount: string; categoryId: number | ''; paymentMethodId: number | ''; txnDate: string; description: string; notes: string }

export function validateTransactionForm(f: TxnForm): Record<string, string> {
  const e: Record<string, string> = {};
  const a = validateAmount(f.amount); if (a) e.amount = a;
  if (f.categoryId === '') e.categoryId = 'Choose a category';
  if (f.paymentMethodId === '') e.paymentMethodId = 'Choose a payment method';
  if (!f.txnDate || !/^\d{4}-\d{2}-\d{2}$/.test(f.txnDate)) e.txnDate = 'Choose a date';
  if (f.description.length > 255) e.description = 'Use at most 255 characters';
  if (f.notes.length > 1000) e.notes = 'Use at most 1000 characters';
  return e;
}

interface Props {
  open: boolean; initial?: TransactionDto | null; categories: CategoryDto[]; paymentMethods: PaymentMethodDto[];
  onSubmit: (b: TransactionRequest) => Promise<void>; onClose: () => void;
}

const blank = (): TxnForm => ({ type: 'EXPENSE', amount: '', categoryId: '', paymentMethodId: '', txnDate: today(), description: '', notes: '' });

export default function TransactionDialog({ open, initial, categories, paymentMethods, onSubmit, onClose }: Props) {
  const [f, setF] = useState<TxnForm>(blank());
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrs({}); setFormError(null);
    setF(initial ? {
      type: initial.type, amount: String(initial.amount), categoryId: initial.categoryId, paymentMethodId: initial.paymentMethodId,
      txnDate: initial.txnDate, description: initial.description ?? '', notes: initial.notes ?? '',
    } : blank());
  }, [open, initial]);

  // Category options follow the selected type (BR-05); keep the current one visible when editing even if now inactive.
  const catOptions = useMemo(
    () => categories.filter((c) => c.type === f.type && (c.active || c.id === initial?.categoryId)),
    [categories, f.type, initial],
  );
  const pmOptions = useMemo(() => paymentMethods.filter((p) => p.active || p.id === initial?.paymentMethodId), [paymentMethods, initial]);

  function setType(t: TxnType) {
    const keep = categories.find((c) => c.id === f.categoryId)?.type === t;
    setF({ ...f, type: t, categoryId: keep ? f.categoryId : '' });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v = validateTransactionForm(f);
    setErrs(v); setFormError(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await onSubmit({
        type: f.type, amount: Number(f.amount), categoryId: f.categoryId as number, paymentMethodId: f.paymentMethodId as number,
        txnDate: f.txnDate, description: f.description.trim() || undefined, notes: f.notes.trim() || undefined,
      });
      onClose();
    } catch (x) {
      const a = toAppError(x);
      setErrs(a.fieldErrors);
      if (!Object.keys(a.fieldErrors).length) setFormError(a.message);
    } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" slotProps={{ paper: { component: "form", onSubmit: submit, noValidate: true } as object }} aria-labelledby="txn-title">
      <DialogTitle id="txn-title">{initial ? 'Edit transaction' : 'New transaction'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {formError && <Alert severity="error" role="alert">{formError}</Alert>}
          <ToggleButtonGroup exclusive fullWidth value={f.type} onChange={(_, v) => v && setType(v)} aria-label="Transaction type" color="primary" size="small">
            <ToggleButton value="EXPENSE">Expense</ToggleButton>
            <ToggleButton value="INCOME">Income</ToggleButton>
          </ToggleButtonGroup>
          <TextField label="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} error={!!errs.amount} helperText={errs.amount}
            slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> } }} autoFocus />
          <TextField select label="Category" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: Number(e.target.value) })} error={!!errs.categoryId} helperText={errs.categoryId}>
            {catOptions.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}{c.active ? '' : ' (inactive)'}</MenuItem>)}
          </TextField>
          <TextField select label="Payment method" value={f.paymentMethodId} onChange={(e) => setF({ ...f, paymentMethodId: Number(e.target.value) })} error={!!errs.paymentMethodId} helperText={errs.paymentMethodId}>
            {pmOptions.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}{p.active ? '' : ' (inactive)'}</MenuItem>)}
          </TextField>
          <TextField label="Date" type="date" value={f.txnDate} onChange={(e) => setF({ ...f, txnDate: e.target.value })} error={!!errs.txnDate} helperText={errs.txnDate} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} error={!!errs.description} helperText={errs.description} />
          <TextField label="Notes" multiline minRows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} error={!!errs.notes} helperText={errs.notes} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
      </DialogActions>
    </Dialog>
  );
}

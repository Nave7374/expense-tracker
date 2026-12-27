import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import type { CategoryDto, Frequency, PaymentMethodDto, Recurring, RecurringRequest, TxnType } from '../api/types';
import { toAppError } from '../utils/errors';
import { today } from '../utils/format';
import { validateAmount } from '../utils/validation';

interface Props { open: boolean; initial: Recurring | null; categories: CategoryDto[]; paymentMethods: PaymentMethodDto[]; onSubmit: (b: RecurringRequest) => Promise<void>; onClose: () => void }

export default function RecurringDialog({ open, initial, categories, paymentMethods, onSubmit, onClose }: Props) {
  const blank = () => ({ type: 'EXPENSE' as TxnType, amount: '', categoryId: '' as number | '', paymentMethodId: '' as number | '', description: '', frequency: 'MONTHLY' as Frequency, startDate: today(), endDate: '' });
  const [f, setF] = useState(blank());
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrs({}); setFormErr(null);
    setF(initial ? { type: initial.type, amount: String(initial.amount), categoryId: initial.categoryId, paymentMethodId: initial.paymentMethodId, description: initial.description ?? '', frequency: initial.frequency, startDate: initial.startDate, endDate: initial.endDate ?? '' } : blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  const cats = useMemo(() => categories.filter((c) => c.type === f.type && (c.active || c.id === initial?.categoryId)), [categories, f.type, initial]);
  const pms = useMemo(() => paymentMethods.filter((p) => p.active || p.id === initial?.paymentMethodId), [paymentMethods, initial]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v: Record<string, string> = {};
    const a = validateAmount(f.amount); if (a) v.amount = a;
    if (f.categoryId === '') v.categoryId = 'Choose a category';
    if (f.paymentMethodId === '') v.paymentMethodId = 'Choose a payment method';
    if (!f.startDate) v.startDate = 'Choose a start date';
    if (f.endDate && f.startDate && f.endDate < f.startDate) v.endDate = 'End date must be on/after the start date';
    setErrs(v); setFormErr(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await onSubmit({ type: f.type, amount: Number(f.amount), categoryId: f.categoryId as number, paymentMethodId: f.paymentMethodId as number,
        description: f.description.trim() || undefined, frequency: f.frequency, startDate: f.startDate, endDate: f.endDate || null });
      onClose();
    } catch (x) { const ae = toAppError(x); setErrs(ae.fieldErrors); if (!Object.keys(ae.fieldErrors).length) setFormErr(ae.message); }
    finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" slotProps={{ paper: { component: "form", onSubmit: submit, noValidate: true } as object }}>
      <DialogTitle>{initial ? 'Edit recurring transaction' : 'New recurring transaction'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {formErr && <Alert severity="error" role="alert">{formErr}</Alert>}
          <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={f.type} aria-label="Type" onChange={(_, v) => v && setF({ ...f, type: v, categoryId: '' })}>
            <ToggleButton value="EXPENSE">Expense</ToggleButton><ToggleButton value="INCOME">Income</ToggleButton>
          </ToggleButtonGroup>
          <TextField label="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} error={!!errs.amount} helperText={errs.amount}
            slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> } }} autoFocus />
          <TextField select label="Category" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: Number(e.target.value) })} error={!!errs.categoryId} helperText={errs.categoryId}>
            {cats.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField select label="Payment method" value={f.paymentMethodId} onChange={(e) => setF({ ...f, paymentMethodId: Number(e.target.value) })} error={!!errs.paymentMethodId} helperText={errs.paymentMethodId}>
            {pms.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
          </TextField>
          <TextField label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} error={!!errs.description} helperText={errs.description} />
          <TextField select label="Frequency" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as Frequency })}>
            <MenuItem value="DAILY">Daily</MenuItem><MenuItem value="WEEKLY">Weekly</MenuItem><MenuItem value="MONTHLY">Monthly</MenuItem><MenuItem value="YEARLY">Yearly</MenuItem>
          </TextField>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Start date" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} error={!!errs.startDate} helperText={errs.startDate} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField label="End date (optional)" type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} error={!!errs.endDate} helperText={errs.endDate} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" variant="contained" disabled={busy}>Save</Button></DialogActions>
    </Dialog>
  );
}

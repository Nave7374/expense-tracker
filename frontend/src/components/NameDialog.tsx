import { useEffect, useState, type FormEvent } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { toAppError } from '../utils/errors';

interface Props { open: boolean; title: string; label: string; initial?: string; onSubmit: (name: string) => Promise<void>; onClose: () => void }

export default function NameDialog({ open, title, label, initial = '', onSubmit, onClose }: Props) {
  const [name, setName] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setName(initial); setErr(null); } }, [open, initial]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) { setErr(`${label} is required`); return; }
    if (n.length > 60) { setErr('Use at most 60 characters'); return; }
    setBusy(true); setErr(null);
    try { await onSubmit(n); onClose(); }
    catch (x) { const a = toAppError(x); setErr(a.fieldErrors.name ?? (a.code === 'CONFLICT' ? 'That name already exists' : a.message)); }
    finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" slotProps={{ paper: { component: "form", onSubmit: submit, noValidate: true } as object }}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent sx={{ pt: '8px !important' }}>
        <TextField autoFocus label={label} value={name} onChange={(e) => setName(e.target.value)} error={!!err} helperText={err} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={busy}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

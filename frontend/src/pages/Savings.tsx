import { useEffect, useState, type FormEvent } from 'react';
import {
  Alert, Box, Button, Card, CardActions, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, LinearProgress,
  List, ListItem, ListItemText, Skeleton, Stack, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import HistoryIcon from '@mui/icons-material/History';
import { savingsApi } from '../api/modules';
import type { Contribution, GoalStatus, SavingsGoal } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import AmountDialog from '../components/AmountDialog';
import EmptyState from '../components/EmptyState';
import ErrorAlert from '../components/ErrorAlert';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useLoad } from '../components/useLoad';
import { toAppError } from '../utils/errors';
import { formatDate, formatMoney, today } from '../utils/format';
import { validateAmount } from '../utils/validation';

const STATUS_COLOR: Record<GoalStatus, 'success' | 'default' | 'warning' | 'primary'> = { ACTIVE: 'primary', PAUSED: 'warning', CANCELLED: 'default', COMPLETED: 'success' };

function GoalDialog({ goal, open, onClose, onSaved }: { goal: SavingsGoal | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: '', target: '', date: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  useEffect(() => { if (open) { setF({ name: goal?.name ?? '', target: goal ? String(goal.targetAmount) : '', date: goal?.targetDate ?? '' }); setErrs({}); setFormErr(null); } }, [open, goal]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!f.name.trim()) v.name = 'Name is required';
    const a = validateAmount(f.target); if (a) v.targetAmount = a;
    if (!f.date) v.targetDate = 'Choose a target date';
    setErrs(v); setFormErr(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const body = { name: f.name.trim(), targetAmount: Number(f.target), targetDate: f.date };
      if (goal) await savingsApi.update(goal.id, body); else await savingsApi.create(body);
      onSaved(); onClose();
    } catch (x) { const a2 = toAppError(x); setErrs(a2.fieldErrors); if (!Object.keys(a2.fieldErrors).length) setFormErr(a2.message); }
    finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" slotProps={{ paper: { component: "form", onSubmit: submit, noValidate: true } as object }}>
      <DialogTitle>{goal ? 'Edit goal' : 'New savings goal'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {formErr && <Alert severity="error" role="alert">{formErr}</Alert>}
          <TextField autoFocus label="Goal name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={!!errs.name} helperText={errs.name} />
          <TextField label="Target amount" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} error={!!errs.targetAmount} helperText={errs.targetAmount}
            slotProps={{ htmlInput: { inputMode: 'decimal' }, input: { startAdornment: <InputAdornment position="start">₹</InputAdornment> } }} />
          <TextField label="Target date" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} error={!!errs.targetDate} helperText={errs.targetDate} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" variant="contained" disabled={busy}>Save</Button></DialogActions>
    </Dialog>
  );
}

function History({ goal, onClose, onChanged }: { goal: SavingsGoal | null; onClose: () => void; onChanged: () => void }) {
  const { prefs } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useLoad<Contribution[]>(() => (goal ? savingsApi.contributions(goal.id) : Promise.resolve([])), [goal?.id]);
  async function del(c: Contribution) {
    try { await savingsApi.removeContribution(goal!.id, c.id); toast('Contribution removed'); reload(); onChanged(); } catch (e) { toast(toAppError(e).message, 'error'); }
  }
  return (
    <Dialog open={!!goal} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Contributions · {goal?.name}</DialogTitle>
      <DialogContent>
        <ErrorAlert error={error} onRetry={reload} />
        {loading && !data ? <Skeleton variant="rounded" height={100} /> : data && data.length === 0 ? <EmptyState title="No contributions yet" /> : (
          <List>
            {data?.map((c) => (
              <ListItem key={c.id} divider secondaryAction={<IconButton edge="end" aria-label={`Delete contribution of ${formatMoney(c.amount, prefs.currency)}`} onClick={() => del(c)}><DeleteIcon /></IconButton>}>
                <ListItemText primary={<span className="num">{formatMoney(c.amount, prefs.currency)}</span>} secondary={`${formatDate(c.contributionDate, prefs.dateFormat)}${c.notes ? ` · ${c.notes}` : ''}`} />
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

export default function Savings() {
  const { prefs } = useAuth();
  const toast = useToast();
  const [filter, setFilter] = useState<'ALL' | GoalStatus>('ALL');
  const { data, loading, error, reload } = useLoad(() => savingsApi.list(filter === 'ALL' ? undefined : filter), [filter]);
  const [goalDlg, setGoalDlg] = useState<{ goal: SavingsGoal | null } | null>(null);
  const [contrib, setContrib] = useState<SavingsGoal | null>(null);
  const [cDate, setCDate] = useState(today());
  const [cNotes, setCNotes] = useState('');
  const [hist, setHist] = useState<SavingsGoal | null>(null);

  async function setStatus(g: SavingsGoal, s: GoalStatus, msg: string) {
    try { await savingsApi.setStatus(g.id, s); toast(msg); reload(); } catch (e) { toast(toAppError(e).message, 'error'); }
  }

  return (
    <>
      <PageHeader title="Savings goals" subtitle="Set a target, contribute over time, and watch it fill up."
        actions={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setGoalDlg({ goal: null })}>New goal</Button>} />
      <ToggleButtonGroup exclusive size="small" value={filter} onChange={(_, v) => v && setFilter(v)} aria-label="Filter goals by status" sx={{ mb: 2, flexWrap: 'wrap' }}>
        {(['ALL', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'] as const).map((s) => <ToggleButton key={s} value={s}>{s === 'ALL' ? 'All' : s[0] + s.slice(1).toLowerCase()}</ToggleButton>)}
      </ToggleButtonGroup>
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton variant="rounded" height={180} /> : data && data.length === 0 ? (
        <Card><EmptyState title="No goals here" hint="Create a goal like “Emergency fund” or “Vacation”." /></Card>
      ) : (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' } }}>
          {data?.map((g) => (
            <Card key={g.id} sx={{ display: 'flex', flexDirection: 'column' }}>
              <CardContent sx={{ flex: 1 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                  <Typography variant="h6">{g.name}</Typography>
                  <Chip size="small" label={g.status[0] + g.status.slice(1).toLowerCase()} color={STATUS_COLOR[g.status]} />
                </Stack>
                <Typography className="num" variant="h5" sx={{ mt: 1.5, fontFamily: 'Inter', fontWeight: 700 }}>{formatMoney(g.savedAmount, prefs.currency)}</Typography>
                <Typography variant="body2" color="text.secondary" className="num">of {formatMoney(g.targetAmount, prefs.currency)} · by {formatDate(g.targetDate, prefs.dateFormat)}</Typography>
                <LinearProgress variant="determinate" value={Math.min(100, g.progressPercent)} color={g.status === 'COMPLETED' ? 'success' : 'primary'} sx={{ mt: 2 }} aria-label={`${g.name} ${Math.round(g.progressPercent)} percent saved`} />
                <Typography variant="caption" color="text.secondary" className="num">{Math.round(g.progressPercent)}% · {formatMoney(Math.max(0, g.remainingAmount), prefs.currency)} to go</Typography>
              </CardContent>
              <CardActions sx={{ flexWrap: 'wrap', px: 2, pb: 2, gap: 0.5 }}>
                {g.status === 'ACTIVE' && <Button size="small" variant="contained" onClick={() => { setCDate(today()); setCNotes(''); setContrib(g); }}>Contribute</Button>}
                {g.status === 'ACTIVE' && <Button size="small" onClick={() => setStatus(g, 'PAUSED', 'Goal paused')}>Pause</Button>}
                {g.status === 'ACTIVE' && <Button size="small" color="success" onClick={() => setStatus(g, 'COMPLETED', 'Goal completed 🎉')}>Complete</Button>}
                {(g.status === 'ACTIVE' || g.status === 'PAUSED') && <Button size="small" color="error" onClick={() => setStatus(g, 'CANCELLED', 'Goal cancelled')}>Cancel</Button>}
                {g.status !== 'ACTIVE' && g.status !== 'COMPLETED' && <Button size="small" variant="outlined" onClick={() => setStatus(g, 'ACTIVE', 'Goal reactivated')}>{g.status === 'PAUSED' ? 'Resume' : 'Reactivate'}</Button>}
                {g.status === 'COMPLETED' && <Button size="small" onClick={() => setStatus(g, 'ACTIVE', 'Goal reopened')}>Reopen</Button>}
                <Box sx={{ flex: 1 }} />
                <Tooltip title="Contribution history"><IconButton size="small" aria-label={`History for ${g.name}`} onClick={() => setHist(g)}><HistoryIcon fontSize="small" /></IconButton></Tooltip>
                <Tooltip title="Edit"><IconButton size="small" aria-label={`Edit ${g.name}`} onClick={() => setGoalDlg({ goal: g })}><EditIcon fontSize="small" /></IconButton></Tooltip>
              </CardActions>
            </Card>
          ))}
        </Box>
      )}

      <GoalDialog open={!!goalDlg} goal={goalDlg?.goal ?? null} onClose={() => setGoalDlg(null)} onSaved={() => { toast('Goal saved'); reload(); }} />
      <AmountDialog open={!!contrib} title={`Contribute to ${contrib?.name ?? ''}`} amountLabel="Contribution" submitLabel="Add" onClose={() => setContrib(null)}
        extra={<>
          <TextField label="Date" type="date" value={cDate} onChange={(e) => setCDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Notes (optional)" value={cNotes} onChange={(e) => setCNotes(e.target.value)} />
        </>}
        extraValid={() => (cDate ? null : 'Choose a date')}
        onSubmit={async (amount) => { await savingsApi.contribute(contrib!.id, { amount, contributionDate: cDate, notes: cNotes.trim() || undefined }); toast('Contribution added'); reload(); }} />
      <History goal={hist} onClose={() => setHist(null)} onChanged={reload} />
    </>
  );
}

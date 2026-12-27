import { useState } from 'react';
import { Box, Button, Card, Chip, IconButton, Skeleton, Stack, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import PauseIcon from '@mui/icons-material/PauseCircleOutline';
import PlayIcon from '@mui/icons-material/PlayCircleOutline';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { recurringApi } from '../api/modules';
import type { Recurring, RecurringRequest } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import AmountText from '../components/AmountText';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorAlert from '../components/ErrorAlert';
import PageHeader from '../components/PageHeader';
import RecurringDialog from '../components/RecurringDialog';
import { useToast } from '../components/Toast';
import { useLoad } from '../components/useLoad';
import { useLookups } from '../components/useLookups';
import { toAppError } from '../utils/errors';
import { formatDate } from '../utils/format';

const FREQ: Record<string, string> = { DAILY: 'Daily', WEEKLY: 'Weekly', MONTHLY: 'Monthly', YEARLY: 'Yearly' };

export default function RecurringPage() {
  const { prefs } = useAuth();
  const toast = useToast();
  const lookups = useLookups();
  const { data, loading, error, reload } = useLoad(() => recurringApi.list(), []);
  const [dlg, setDlg] = useState<{ edit: Recurring | null } | null>(null);
  const [del, setDel] = useState<Recurring | null>(null);
  const [running, setRunning] = useState(false);

  async function save(b: RecurringRequest) {
    if (dlg?.edit) await recurringApi.update(dlg.edit.id, b); else await recurringApi.create(b);
    toast('Recurring transaction saved'); reload();
  }
  async function toggle(r: Recurring) {
    try { await (r.active ? recurringApi.pause(r.id) : recurringApi.resume(r.id)); toast(r.active ? 'Paused' : 'Resumed'); reload(); } catch (e) { toast(toAppError(e).message, 'error'); }
  }
  async function runDue() {
    setRunning(true);
    try { const r = await recurringApi.runDue(); toast(r.generated ? `${r.generated} transaction${r.generated > 1 ? 's' : ''} generated` : 'Nothing due right now', 'info'); reload(); }
    catch (e) { toast(toAppError(e).message, 'error'); } finally { setRunning(false); }
  }
  async function confirmDelete() {
    if (!del) return;
    try { await recurringApi.remove(del.id); toast('Schedule deleted'); setDel(null); reload(); } catch (e) { toast(toAppError(e).message, 'error'); }
  }

  const rowActions = (r: Recurring) => (
    <Stack direction="row" justifyContent="flex-end">
      <Tooltip title={r.active ? 'Pause' : 'Resume'}><IconButton size="small" aria-label={`${r.active ? 'Pause' : 'Resume'} ${r.description ?? r.categoryName}`} onClick={() => toggle(r)}>{r.active ? <PauseIcon fontSize="small" /> : <PlayIcon fontSize="small" />}</IconButton></Tooltip>
      <Tooltip title="Edit"><IconButton size="small" aria-label={`Edit ${r.description ?? r.categoryName}`} onClick={() => setDlg({ edit: r })}><EditIcon fontSize="small" /></IconButton></Tooltip>
      <Tooltip title="Delete"><IconButton size="small" aria-label={`Delete ${r.description ?? r.categoryName}`} onClick={() => setDel(r)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
    </Stack>
  );

  return (
    <>
      <PageHeader title="Recurring" subtitle="Rent, salary, subscriptions — generated automatically, never twice."
        actions={<>
          <Button variant="outlined" startIcon={<PlayArrowIcon />} onClick={runDue} disabled={running}>{running ? 'Running…' : 'Run due now'}</Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDlg({ edit: null })}>New schedule</Button>
        </>} />
      <ErrorAlert error={error ?? lookups.error} onRetry={reload} />
      <Card>
        {loading && !data ? <Skeleton variant="rounded" height={200} sx={{ m: 2 }} /> : data && data.length === 0 ? (
          <EmptyState title="No recurring schedules" hint="Add one for transactions that repeat." />
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table aria-label="Recurring transactions">
              <TableHead><TableRow>
                <TableCell>Description</TableCell><TableCell>Category</TableCell><TableCell>Frequency</TableCell><TableCell>Next run</TableCell>
                <TableCell align="right">Amount</TableCell><TableCell>Status</TableCell><TableCell align="right"><span style={{ position: 'absolute', left: -9999 }}>Actions</span></TableCell>
              </TableRow></TableHead>
              <TableBody>
                {data?.map((r) => (
                  <TableRow key={r.id} hover>
                    <TableCell><Typography noWrap sx={{ maxWidth: 240 }}>{r.description || '—'}</Typography>
                      <Typography variant="caption" color="text.secondary" className="num">From {formatDate(r.startDate, prefs.dateFormat)}{r.endDate ? ` to ${formatDate(r.endDate, prefs.dateFormat)}` : ''}</Typography></TableCell>
                    <TableCell>{r.categoryName}<Typography variant="caption" color="text.secondary" component="div">{r.paymentMethodName}</Typography></TableCell>
                    <TableCell>{FREQ[r.frequency]}</TableCell>
                    <TableCell className="num">{formatDate(r.nextRunDate, prefs.dateFormat)}</TableCell>
                    <TableCell align="right"><AmountText value={r.amount} type={r.type} /></TableCell>
                    <TableCell><Chip size="small" label={r.active ? (r.nextRunDate ? 'Active' : 'Finished') : 'Paused'} color={r.active && r.nextRunDate ? 'success' : 'default'} /></TableCell>
                    <TableCell align="right">{rowActions(r)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>
      <RecurringDialog open={!!dlg} initial={dlg?.edit ?? null} categories={lookups.categories} paymentMethods={lookups.paymentMethods} onSubmit={save} onClose={() => setDlg(null)} />
      <ConfirmDialog open={!!del} title="Delete schedule?" message="Transactions already generated are kept. Future ones will stop." onConfirm={confirmDelete} onClose={() => setDel(null)} />
    </>
  );
}

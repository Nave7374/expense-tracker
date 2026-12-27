import { useState } from 'react';
import {
  Box, Button, Card, Chip, IconButton, MenuItem, Skeleton, Stack, Table, TableBody, TableCell, TableHead, TablePagination, TableRow,
  TableSortLabel, TextField, Tooltip, Typography, useMediaQuery, useTheme, InputAdornment,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import SearchIcon from '@mui/icons-material/Search';
import RepeatIcon from '@mui/icons-material/Repeat';
import { transactionsApi } from '../api/modules';
import type { TransactionDto, TransactionQuery, TransactionRequest } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import AmountText from '../components/AmountText';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorAlert from '../components/ErrorAlert';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import TransactionDialog from '../components/TransactionDialog';
import { useLoad } from '../components/useLoad';
import { useLookups } from '../components/useLookups';
import { toAppError } from '../utils/errors';
import { formatDate } from '../utils/format';

type SortField = 'txnDate' | 'amount' | 'createdAt';

export default function Transactions() {
  const { prefs } = useAuth();
  const toast = useToast();
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const lookups = useLookups();
  const [filters, setFilters] = useState({ from: '', to: '', type: '', categoryId: '', paymentMethodId: '', q: '' });
  const [qInput, setQInput] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [sort, setSort] = useState<{ field: SortField; dir: 'asc' | 'desc' }>({ field: 'txnDate', dir: 'desc' });
  const [dlg, setDlg] = useState<{ edit: TransactionDto | null } | null>(null);
  const [del, setDel] = useState<TransactionDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const query: TransactionQuery = {
    from: filters.from, to: filters.to, type: filters.type as TransactionQuery['type'],
    categoryId: filters.categoryId === '' ? '' : Number(filters.categoryId),
    paymentMethodId: filters.paymentMethodId === '' ? '' : Number(filters.paymentMethodId),
    q: filters.q, page, size, sort: `${sort.field},${sort.dir}`,
  };
  const { data, loading, error, reload } = useLoad(() => transactionsApi.list(query), [JSON.stringify(query)]);

  const setF = (k: keyof typeof filters, v: string) => { setFilters((s) => ({ ...s, [k]: v })); setPage(0); };
  const toggleSort = (field: SortField) => { setSort((s) => (s.field === field ? { field, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: 'desc' })); setPage(0); };
  const hasFilters = Object.values(filters).some(Boolean);

  async function save(b: TransactionRequest) {
    if (dlg?.edit) await transactionsApi.update(dlg.edit.id, b); else await transactionsApi.create(b);
    toast(dlg?.edit ? 'Transaction updated' : 'Transaction added'); reload();
  }
  async function confirmDelete() {
    if (!del) return;
    setDeleting(true);
    try { await transactionsApi.remove(del.id); toast('Transaction deleted'); setDel(null); reload(); }
    catch (e) { toast(toAppError(e).message, 'error'); }
    finally { setDeleting(false); }
  }

  const actions = (t: TransactionDto) => (
    <Stack direction="row" justifyContent="flex-end">
      <Tooltip title="Edit"><IconButton size="small" aria-label={`Edit transaction ${t.description ?? t.categoryName}`} onClick={() => setDlg({ edit: t })}><EditIcon fontSize="small" /></IconButton></Tooltip>
      <Tooltip title="Delete"><IconButton size="small" aria-label={`Delete transaction ${t.description ?? t.categoryName}`} onClick={() => setDel(t)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
    </Stack>
  );

  return (
    <>
      <PageHeader title="Transactions" subtitle="Everything you earned and spent, searchable."
        actions={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setDlg({ edit: null })}>Add transaction</Button>} />

      <Card sx={{ p: 2, mb: 2 }} component="section" aria-label="Filters">
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(6, 1fr)' } }}>
          <TextField label="From" type="date" value={filters.from} onChange={(e) => setF('from', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="To" type="date" value={filters.to} onChange={(e) => setF('to', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField select label="Type" value={filters.type} onChange={(e) => setF('type', e.target.value)}>
            <MenuItem value="">All</MenuItem><MenuItem value="INCOME">Income</MenuItem><MenuItem value="EXPENSE">Expense</MenuItem>
          </TextField>
          <TextField select label="Category" value={filters.categoryId} onChange={(e) => setF('categoryId', e.target.value)}>
            <MenuItem value="">All</MenuItem>
            {lookups.categories.filter((c) => !filters.type || c.type === filters.type).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField select label="Payment method" value={filters.paymentMethodId} onChange={(e) => setF('paymentMethodId', e.target.value)}>
            <MenuItem value="">All</MenuItem>
            {lookups.paymentMethods.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
          </TextField>
          <TextField label="Search" value={qInput} onChange={(e) => setQInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') setF('q', qInput.trim()); }} onBlur={() => qInput.trim() !== filters.q && setF('q', qInput.trim())}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} />
        </Box>
        {hasFilters && <Button size="small" sx={{ mt: 1 }} onClick={() => { setFilters({ from: '', to: '', type: '', categoryId: '', paymentMethodId: '', q: '' }); setQInput(''); setPage(0); }}>Clear filters</Button>}
      </Card>

      <ErrorAlert error={error ?? lookups.error} onRetry={reload} />
      <Card>
        {loading && !data ? <Skeleton variant="rounded" height={280} sx={{ m: 2 }} /> :
          data && data.content.length === 0 ? (
            <EmptyState title={hasFilters ? 'No matching transactions' : 'No transactions yet'} hint={hasFilters ? 'Try widening your filters.' : 'Record your first income or expense.'}
              action={!hasFilters && <Button variant="contained" onClick={() => setDlg({ edit: null })}>Add transaction</Button>} />
          ) : mobile ? (
            <Stack divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
              {data?.content.map((t) => (
                <Box key={t.id} sx={{ p: 2, display: 'flex', gap: 1, alignItems: 'center' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography fontWeight={600} noWrap>{t.description || t.categoryName}</Typography>
                    <Typography variant="caption" color="text.secondary" component="div" noWrap>{t.categoryName} · {t.paymentMethodName} · {formatDate(t.txnDate, prefs.dateFormat)}</Typography>
                  </Box>
                  <AmountText value={t.amount} type={t.type} />
                  {actions(t)}
                </Box>
              ))}
            </Stack>
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="medium" aria-label="Transactions">
                <TableHead>
                  <TableRow>
                    <TableCell sortDirection={sort.field === 'txnDate' ? sort.dir : false}>
                      <TableSortLabel active={sort.field === 'txnDate'} direction={sort.dir} onClick={() => toggleSort('txnDate')}>Date</TableSortLabel>
                    </TableCell>
                    <TableCell>Description</TableCell><TableCell>Category</TableCell><TableCell>Method</TableCell>
                    <TableCell align="right" sortDirection={sort.field === 'amount' ? sort.dir : false}>
                      <TableSortLabel active={sort.field === 'amount'} direction={sort.dir} onClick={() => toggleSort('amount')}>Amount</TableSortLabel>
                    </TableCell>
                    <TableCell align="right"><span style={{ position: 'absolute', left: -9999 }}>Actions</span></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data?.content.map((t) => (
                    <TableRow key={t.id} hover>
                      <TableCell className="num" sx={{ whiteSpace: 'nowrap' }}>{formatDate(t.txnDate, prefs.dateFormat)}</TableCell>
                      <TableCell sx={{ maxWidth: 320 }}>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Typography noWrap>{t.description || '—'}</Typography>
                          {t.recurringId && <Tooltip title="Generated from a recurring schedule"><RepeatIcon fontSize="inherit" aria-label="Recurring" color="action" /></Tooltip>}
                        </Stack>
                      </TableCell>
                      <TableCell><Chip size="small" label={t.categoryName} variant="outlined" /></TableCell>
                      <TableCell>{t.paymentMethodName}</TableCell>
                      <TableCell align="right"><AmountText value={t.amount} type={t.type} /></TableCell>
                      <TableCell align="right">{actions(t)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        {data && data.totalElements > 0 && (
          <TablePagination component="div" count={data.totalElements} page={page} rowsPerPage={size} rowsPerPageOptions={[10, 20, 50, 100]}
            onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} />
        )}
      </Card>

      <TransactionDialog open={!!dlg} initial={dlg?.edit} categories={lookups.categories} paymentMethods={lookups.paymentMethods} onSubmit={save} onClose={() => setDlg(null)} />
      <ConfirmDialog open={!!del} title="Delete transaction?" message={del ? `This permanently removes “${del.description || del.categoryName}”.` : ''} busy={deleting} onConfirm={confirmDelete} onClose={() => setDel(null)} />
    </>
  );
}

import { useState } from 'react';
import { Box, Button, Card, CardContent, IconButton, MenuItem, Skeleton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import dayjs from 'dayjs';
import { budgetsApi, categoriesApi } from '../api/modules';
import type { CategoryBudget } from '../api/types';
import AmountDialog from '../components/AmountDialog';
import BudgetBar from '../components/BudgetBar';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import ErrorAlert from '../components/ErrorAlert';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useLoad } from '../components/useLoad';
import { toAppError } from '../utils/errors';

export default function Budgets() {
  const toast = useToast();
  const [ym, setYm] = useState(dayjs().format('YYYY-MM'));
  const year = Number(ym.slice(0, 4)); const month = Number(ym.slice(5, 7));
  const valid = /^\d{4}-\d{2}$/.test(ym);

  const overall = useLoad(() => budgetsApi.overall(year, month), [year, month]);
  const cats = useLoad(() => budgetsApi.categories(year, month), [year, month]);
  const expCats = useLoad(() => categoriesApi.list({ type: 'EXPENSE' }), []);

  const [overallDlg, setOverallDlg] = useState(false);
  const [catDlg, setCatDlg] = useState<{ edit?: CategoryBudget } | null>(null);
  const [catId, setCatId] = useState<number | ''>('');
  const [delOverall, setDelOverall] = useState(false);
  const [delCat, setDelCat] = useState<CategoryBudget | null>(null);
  const reloadAll = () => { overall.reload(); cats.reload(); };

  const available = (expCats.data ?? []).filter((c) => !(cats.data ?? []).some((b) => b.categoryId === c.id));
  const o = overall.data;

  async function remove(fn: () => Promise<void>, close: () => void) {
    try { await fn(); toast('Budget removed'); close(); reloadAll(); } catch (e) { toast(toAppError(e).message, 'error'); }
  }

  return (
    <>
      <PageHeader title="Budgets" subtitle="Plan monthly spending and watch usage in real time."
        actions={<TextField label="Month" type="month" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} sx={{ minWidth: 170 }} slotProps={{ inputLabel: { shrink: true } }} />} />
      {!valid ? null : (
        <>
          <ErrorAlert error={overall.error ?? cats.error} onRetry={reloadAll} />
          <Card sx={{ mb: 3 }}><CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6">Overall monthly budget</Typography>
              <Stack direction="row" spacing={0.5}>
                <Button size="small" variant={o?.amount != null ? 'outlined' : 'contained'} onClick={() => setOverallDlg(true)}>{o?.amount != null ? 'Edit' : 'Set budget'}</Button>
                {o?.budgetId != null && <Tooltip title="Remove"><IconButton aria-label="Remove overall budget" size="small" onClick={() => setDelOverall(true)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
              </Stack>
            </Stack>
            {overall.loading && !o ? <Skeleton variant="rounded" height={50} /> : o && o.amount !== null ? (
              <BudgetBar spent={o.spent} amount={o.amount} percentUsed={o.percentUsed ?? 0} />
            ) : <Typography color="text.secondary">No overall budget for {dayjs(`${ym}-01`).format('MMMM YYYY')}.</Typography>}
          </CardContent></Card>

          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
            <Typography variant="h6">Category budgets</Typography>
            <Button startIcon={<AddIcon />} variant="outlined" disabled={available.length === 0} onClick={() => { setCatId(''); setCatDlg({}); }}>Add category budget</Button>
          </Stack>
          {cats.loading && !cats.data ? <Skeleton variant="rounded" height={140} /> : cats.data && cats.data.length === 0 ? (
            <Card><EmptyState title="No category budgets" hint="Cap spending on categories like Food or Transport." /></Card>
          ) : (
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
              {cats.data?.map((b) => (
                <Card key={b.id} sx={{ borderColor: b.spent > b.amount ? 'error.main' : undefined }}><CardContent>
                  <Stack direction="row" alignItems="flex-start" spacing={1}>
                    <Box sx={{ flex: 1 }}><BudgetBar label={b.categoryName} spent={b.spent} amount={b.amount} percentUsed={b.percentUsed} /></Box>
                    <Stack direction="row">
                      <IconButton size="small" aria-label={`Edit ${b.categoryName} budget`} onClick={() => setCatDlg({ edit: b })}><EditIcon fontSize="small" /></IconButton>
                      <IconButton size="small" aria-label={`Remove ${b.categoryName} budget`} onClick={() => setDelCat(b)}><DeleteIcon fontSize="small" /></IconButton>
                    </Stack>
                  </Stack>
                </CardContent></Card>
              ))}
            </Box>
          )}

          <AmountDialog open={overallDlg} title="Overall budget" amountLabel="Monthly budget" initialAmount={o?.amount} onClose={() => setOverallDlg(false)}
            onSubmit={async (amount) => { await budgetsApi.setOverall({ year, month, amount }); toast('Budget saved'); reloadAll(); }} />
          <AmountDialog open={!!catDlg} title={catDlg?.edit ? `Edit ${catDlg.edit.categoryName} budget` : 'New category budget'} amountLabel="Monthly limit"
            initialAmount={catDlg?.edit?.amount} onClose={() => setCatDlg(null)}
            extra={catDlg?.edit ? undefined : (
              <TextField select label="Expense category" value={catId} onChange={(e) => setCatId(Number(e.target.value))}>
                {available.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>)}
            extraValid={() => (catDlg?.edit || catId !== '' ? null : 'Choose a category')}
            onSubmit={async (amount) => {
              const categoryId = catDlg?.edit ? catDlg.edit.categoryId : (catId as number);
              await budgetsApi.setCategory({ categoryId, year, month, amount }); toast('Category budget saved'); reloadAll();
            }} />
          <ConfirmDialog open={delOverall} title="Remove overall budget?" message="Your spending history is not affected." confirmLabel="Remove" onClose={() => setDelOverall(false)}
            onConfirm={() => o?.budgetId != null && remove(() => budgetsApi.removeOverall(o.budgetId!), () => setDelOverall(false))} />
          <ConfirmDialog open={!!delCat} title="Remove category budget?" message={delCat ? `Remove the ${delCat.categoryName} limit for this month?` : ''} confirmLabel="Remove" onClose={() => setDelCat(null)}
            onConfirm={() => delCat && remove(() => budgetsApi.removeCategory(delCat.id), () => setDelCat(null))} />
        </>
      )}
    </>
  );
}

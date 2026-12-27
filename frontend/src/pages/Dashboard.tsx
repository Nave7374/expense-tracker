import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Card, CardContent, MenuItem, Skeleton, Stack, TextField, Typography } from '@mui/material';
import dayjs from 'dayjs';
import { budgetsApi, dashboardApi } from '../api/modules';
import { useAuth } from '../auth/AuthContext';
import AmountText from '../components/AmountText';
import BudgetBar from '../components/BudgetBar';
import CategoryBreakdown from '../components/CategoryBreakdown';
import EmptyState from '../components/EmptyState';
import ErrorAlert from '../components/ErrorAlert';
import PageHeader from '../components/PageHeader';
import { useLoad } from '../components/useLoad';
import { formatDate, formatMoney, presetRange, type PeriodPreset } from '../utils/format';

function Kpi({ label, children, accent }: { label: string; children: React.ReactNode; accent?: string }) {
  return (
    <Card sx={{ borderTop: 4, borderTopColor: accent ?? 'primary.main' }}>
      <CardContent>
        <Typography variant="overline" color="text.secondary">{label}</Typography>
        <Typography variant="h4" component="div" className="num" sx={{ fontFamily: 'Inter', fontWeight: 700, mt: 0.5 }}>{children}</Typography>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { prefs, user } = useAuth();
  const [preset, setPreset] = useState<PeriodPreset>('THIS_MONTH');
  const [custom, setCustom] = useState(presetRange('THIS_MONTH'));
  const range = preset === 'CUSTOM' ? custom : presetRange(preset);
  const validRange = !!range.from && !!range.to && range.from <= range.to;

  const summary = useLoad(() => (validRange ? dashboardApi.summary(range.from, range.to) : Promise.resolve(null)), [range.from, range.to, validRange]);
  const now = dayjs();
  const budget = useLoad(() => budgetsApi.overall(now.year(), now.month() + 1), []);
  const s = summary.data;

  return (
    <>
      <PageHeader title={`Hello, ${user?.name?.split(' ')[0] ?? ''}`} subtitle={`${formatDate(range.from, prefs.dateFormat)} – ${formatDate(range.to, prefs.dateFormat)}`}
        actions={
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
            <TextField select label="Period" value={preset} onChange={(e) => setPreset(e.target.value as PeriodPreset)} sx={{ minWidth: 170 }}>
              <MenuItem value="THIS_MONTH">This month</MenuItem><MenuItem value="LAST_MONTH">Last month</MenuItem>
              <MenuItem value="THIS_YEAR">This year</MenuItem><MenuItem value="CUSTOM">Custom range</MenuItem>
            </TextField>
            {preset === 'CUSTOM' && (
              <>
                <TextField label="From" type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
                <TextField label="To" type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} slotProps={{ inputLabel: { shrink: true } }}
                  error={!validRange} helperText={!validRange ? 'Must be on/after From' : undefined} />
              </>
            )}
          </Stack>
        } />
      <ErrorAlert error={summary.error} onRetry={summary.reload} />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, mb: 2 }}>
        {summary.loading && !s ? [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={104} />) : (
          <>
            <Kpi label="Income" accent="success.main"><AmountText value={s?.totalIncome ?? 0} type="INCOME" size="inherit" /></Kpi>
            <Kpi label="Expenses" accent="error.main"><AmountText value={s?.totalExpense ?? 0} type="EXPENSE" size="inherit" /></Kpi>
            <Kpi label="Net movement" accent="secondary.main">
              <Box component="span" aria-label={`Net ${formatMoney(s?.net ?? 0, prefs.currency)}`} sx={{ color: (s?.net ?? 0) < 0 ? 'error.main' : 'success.main' }}>
                {(s?.net ?? 0) < 0 ? '−' : '+'}{formatMoney(Math.abs(s?.net ?? 0), prefs.currency)}
              </Box>
            </Kpi>
          </>
        )}
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '1.2fr 1fr' } }}>
        <Card><CardContent>
          <Typography variant="h6" gutterBottom>Where your money went</Typography>
          {summary.loading && !s ? <Skeleton variant="rounded" height={200} /> : <CategoryBreakdown data={s?.expenseByCategory ?? []} emptyText="No expenses in this period." />}
        </CardContent></Card>

        <Stack spacing={2}>
          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Budget · {now.format('MMMM')}</Typography>
            {budget.loading && !budget.data ? <Skeleton variant="rounded" height={60} /> :
              budget.data && budget.data.amount !== null ? (
                <BudgetBar spent={budget.data.spent} amount={budget.data.amount} percentUsed={budget.data.percentUsed ?? 0} />
              ) : (
                <Stack spacing={1} alignItems="flex-start">
                  <Typography color="text.secondary">No overall budget set for this month.</Typography>
                  <Button component={RouterLink} to="/budgets" size="small" variant="outlined">Set a budget</Button>
                </Stack>
              )}
          </CardContent></Card>

          <Card><CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">Recent activity</Typography>
              <Button component={RouterLink} to="/transactions" size="small">View all</Button>
            </Stack>
            {summary.loading && !s ? <Skeleton variant="rounded" height={140} /> :
              s && s.recentTransactions.length === 0 ? <EmptyState title="Nothing here yet" hint="Transactions in this period will appear here." action={<Button component={RouterLink} to="/transactions" variant="contained">Add transaction</Button>} /> : (
                <Stack divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
                  {s?.recentTransactions.map((t) => (
                    <Box key={t.id} sx={{ display: 'flex', gap: 1, py: 1.25, alignItems: 'center' }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography fontWeight={600} noWrap>{t.description || t.categoryName}</Typography>
                        <Typography variant="caption" color="text.secondary" className="num">{t.categoryName} · {formatDate(t.txnDate, prefs.dateFormat)}</Typography>
                      </Box>
                      <AmountText value={t.amount} type={t.type} />
                    </Box>
                  ))}
                </Stack>
              )}
          </CardContent></Card>
        </Stack>
      </Box>
    </>
  );
}

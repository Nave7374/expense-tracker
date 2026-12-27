import { useState } from 'react';
import { Box, Button, Card, CardContent, MenuItem, Skeleton, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/FileDownloadOutlined';
import dayjs from 'dayjs';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { reportsApi } from '../api/modules';
import { useAuth } from '../auth/AuthContext';
import CategoryBreakdown from '../components/CategoryBreakdown';
import EmptyState from '../components/EmptyState';
import ErrorAlert from '../components/ErrorAlert';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useLoad } from '../components/useLoad';
import { tokens, useColorMode } from '../theme';
import { toAppError } from '../utils/errors';
import { formatCompact, formatDate, formatMoney, monthLabel, presetRange } from '../utils/format';

type Mode = 'PERIOD' | 'YEARLY';

export default function Reports() {
  const { prefs } = useAuth();
  const { mode: colorMode } = useColorMode();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('PERIOD');
  const [range, setRange] = useState(presetRange('THIS_YEAR'));
  const [year, setYear] = useState(dayjs().year());
  const [basis, setBasis] = useState<'CALENDAR' | 'FINANCIAL'>('CALENDAR');
  const [exporting, setExporting] = useState(false);
  const validRange = !!range.from && !!range.to && range.from <= range.to;
  const validYear = year >= 2000 && year <= 2100;

  const { data, loading, error, reload } = useLoad(
    () => (mode === 'PERIOD' ? (validRange ? reportsApi.period(range.from, range.to) : Promise.resolve(null)) : validYear ? reportsApi.yearly(year, basis) : Promise.resolve(null)),
    [mode, range.from, range.to, year, basis, validRange, validYear],
  );
  const c = tokens[colorMode];

  async function exportCsv(kind: 'transactions' | 'summary') {
    if (!data) return;
    setExporting(true);
    try { await reportsApi.download(kind, { from: data.from, to: data.to }, `${kind}-${data.from}_to_${data.to}.csv`); toast('Export downloaded'); }
    catch (e) { toast(toAppError(e).message, 'error'); } finally { setExporting(false); }
  }

  const trend = data?.monthlyTrend.map((t) => ({ ...t, label: monthLabel(t.month) })) ?? [];

  return (
    <>
      <PageHeader title="Reports" subtitle={data ? `${formatDate(data.from, prefs.dateFormat)} – ${formatDate(data.to, prefs.dateFormat)}` : 'Understand your trends'}
        actions={<>
          <Button variant="outlined" startIcon={<DownloadIcon />} disabled={!data || exporting} onClick={() => exportCsv('summary')}>Summary CSV</Button>
          <Button variant="outlined" startIcon={<DownloadIcon />} disabled={!data || exporting} onClick={() => exportCsv('transactions')}>Transactions CSV</Button>
        </>} />
      <Card sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
          <ToggleButtonGroup exclusive size="small" color="primary" value={mode} onChange={(_, v) => v && setMode(v)} aria-label="Report type">
            <ToggleButton value="PERIOD">Date range</ToggleButton><ToggleButton value="YEARLY">Yearly</ToggleButton>
          </ToggleButtonGroup>
          {mode === 'PERIOD' ? (
            <>
              <TextField label="From" type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ maxWidth: { md: 190 } }} />
              <TextField label="To" type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} error={!validRange} helperText={!validRange ? 'Must be on/after From' : undefined} sx={{ maxWidth: { md: 190 } }} />
            </>
          ) : (
            <>
              <TextField label="Year" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} error={!validYear} sx={{ maxWidth: { md: 140 } }} />
              <TextField select label="Year basis" value={basis} onChange={(e) => setBasis(e.target.value as 'CALENDAR' | 'FINANCIAL')} sx={{ maxWidth: { md: 260 } }}
                helperText={basis === 'FINANCIAL' ? `Apr ${year} – Mar ${year + 1}` : `Jan – Dec ${year}`}>
                <MenuItem value="CALENDAR">Calendar year</MenuItem><MenuItem value="FINANCIAL">Financial year (Apr–Mar)</MenuItem>
              </TextField>
            </>
          )}
        </Stack>
      </Card>

      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton variant="rounded" height={360} /> : !data ? null : (
        <Stack spacing={2}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
            {[['Income', data.totalIncome, c.income], ['Expenses', data.totalExpense, c.expense], ['Net', data.net, data.net < 0 ? c.expense : c.income]].map(([l, v, col]) => (
              <Card key={l as string}><CardContent>
                <Typography variant="overline" color="text.secondary">{l as string}</Typography>
                <Typography className="num" variant="h5" sx={{ fontFamily: 'Inter', fontWeight: 700, color: col as string }}>
                  {l === 'Net' && (v as number) < 0 ? '−' : ''}{formatMoney(Math.abs(v as number), prefs.currency)}
                </Typography>
              </CardContent></Card>
            ))}
          </Box>

          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Income vs expense</Typography>
            {trend.length === 0 ? <EmptyState title="No activity in this period" /> : (
              <>
                <Box sx={{ height: 300 }} role="img" aria-label="Bar chart of monthly income versus expense. Values are in the table below.">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.4} />
                      <XAxis dataKey="label" tickLine={false} fontSize={12} />
                      <YAxis tickFormatter={(v) => formatCompact(v, prefs.currency)} width={64} tickLine={false} axisLine={false} fontSize={12} />
                      <Tooltip formatter={(v: number) => formatMoney(v, prefs.currency)} />
                      <Legend />
                      <Bar dataKey="income" name="Income" fill={c.income} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expense" name="Expense" fill={c.expense} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Box>
                <Box sx={{ overflowX: 'auto', mt: 2 }}>
                  <Table size="small" aria-label="Monthly income, expense and net">
                    <TableHead><TableRow><TableCell>Month</TableCell><TableCell align="right">Income</TableCell><TableCell align="right">Expense</TableCell><TableCell align="right">Net</TableCell></TableRow></TableHead>
                    <TableBody>
                      {trend.map((t) => (
                        <TableRow key={t.month}>
                          <TableCell>{t.label}</TableCell>
                          <TableCell align="right" className="num">{formatMoney(t.income, prefs.currency)}</TableCell>
                          <TableCell align="right" className="num">{formatMoney(t.expense, prefs.currency)}</TableCell>
                          <TableCell align="right" className="num" sx={{ color: t.net < 0 ? 'error.main' : 'success.main', fontWeight: 600 }}>{t.net < 0 ? '−' : '+'}{formatMoney(Math.abs(t.net), prefs.currency)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Box>
              </>
            )}
          </CardContent></Card>

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
            <Card><CardContent><Typography variant="h6" gutterBottom>Expenses by category</Typography><CategoryBreakdown data={data.expenseByCategory} emptyText="No expenses in this period." /></CardContent></Card>
            <Card><CardContent><Typography variant="h6" gutterBottom>Income by category</Typography><CategoryBreakdown data={data.incomeByCategory} emptyText="No income in this period." /></CardContent></Card>
          </Box>

          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Budget vs actual</Typography>
            {data.budgetVsActual.length === 0 ? <Typography color="text.secondary">No budgets set in this period.</Typography> : (
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" aria-label="Budget versus actual spending by month">
                  <TableHead><TableRow><TableCell>Month</TableCell><TableCell align="right">Budget</TableCell><TableCell align="right">Spent</TableCell><TableCell align="right">Difference</TableCell></TableRow></TableHead>
                  <TableBody>
                    {data.budgetVsActual.map((b) => {
                      const diff = b.budget === null ? null : b.budget - b.spent;
                      return (
                        <TableRow key={b.month}>
                          <TableCell>{monthLabel(b.month)}</TableCell>
                          <TableCell align="right" className="num">{b.budget === null ? 'No budget' : formatMoney(b.budget, prefs.currency)}</TableCell>
                          <TableCell align="right" className="num">{formatMoney(b.spent, prefs.currency)}</TableCell>
                          <TableCell align="right" className="num" sx={{ fontWeight: 600, color: diff === null ? 'text.secondary' : diff < 0 ? 'error.main' : 'success.main' }}>
                            {diff === null ? '—' : diff < 0 ? `Over by ${formatMoney(-diff, prefs.currency)}` : `Under by ${formatMoney(diff, prefs.currency)}`}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Box>
            )}
          </CardContent></Card>
        </Stack>
      )}
    </>
  );
}

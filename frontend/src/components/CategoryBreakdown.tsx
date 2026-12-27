import { Box, Stack, Typography } from '@mui/material';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { CategoryAmount } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { chartColors } from '../theme';
import { formatMoney } from '../utils/format';

/** Donut plus an accessible text legend (values are also available without hovering). */
export default function CategoryBreakdown({ data, emptyText = 'No data for this period.' }: { data: CategoryAmount[]; emptyText?: string }) {
  const { prefs } = useAuth();
  if (!data.length) return <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>{emptyText}</Typography>;
  const color = (i: number) => chartColors[i % chartColors.length];
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '200px 1fr' }, alignItems: 'center' }}>
      <Box sx={{ height: 200 }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="amount" nameKey="categoryName" innerRadius={55} outerRadius={90} paddingAngle={2} stroke="none">
              {data.map((_, i) => <Cell key={i} fill={color(i)} />)}
            </Pie>
            <Tooltip formatter={(v: number) => formatMoney(v, prefs.currency)} />
          </PieChart>
        </ResponsiveContainer>
      </Box>
      <Stack component="ul" spacing={0.75} sx={{ listStyle: 'none', m: 0, p: 0 }} aria-label="Category breakdown">
        {data.map((c, i) => (
          <Box component="li" key={c.categoryId} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: color(i), flexShrink: 0 }} />
            <Typography variant="body2" sx={{ flex: 1 }} noWrap>{c.categoryName}</Typography>
            <Typography variant="body2" className="num" color="text.secondary">{Math.round(c.percent)}%</Typography>
            <Typography variant="body2" className="num" fontWeight={600} sx={{ minWidth: 90, textAlign: 'right' }}>{formatMoney(c.amount, prefs.currency)}</Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

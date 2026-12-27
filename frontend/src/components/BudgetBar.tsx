import { Box, LinearProgress, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { formatMoney } from '../utils/format';

interface Props { label?: string; spent: number; amount: number; percentUsed: number }

export default function BudgetBar({ label, spent, amount, percentUsed }: Props) {
  const { prefs } = useAuth();
  const over = spent > amount;
  const color = over ? 'error' : percentUsed >= 80 ? 'warning' : 'primary';
  const remaining = amount - spent;
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
        {label && <Typography fontWeight={600}>{label}</Typography>}
        <Typography className="num" variant="body2" color={over ? 'error.main' : 'text.secondary'} sx={{ ml: 'auto' }}>
          {formatMoney(spent, prefs.currency)} / {formatMoney(amount, prefs.currency)}
        </Typography>
      </Box>
      <LinearProgress variant="determinate" color={color} value={Math.min(100, percentUsed)} aria-label={`${label ?? 'Budget'} ${Math.round(percentUsed)} percent used`} />
      <Typography variant="caption" className="num" color={over ? 'error.main' : 'text.secondary'} sx={{ fontWeight: over ? 700 : 400 }}>
        {over ? `Over budget by ${formatMoney(-remaining, prefs.currency)}` : `${formatMoney(remaining, prefs.currency)} left · ${Math.round(percentUsed)}% used`}
      </Typography>
    </Box>
  );
}

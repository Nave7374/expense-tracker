import { Box } from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/SouthWest';
import ArrowUpwardIcon from '@mui/icons-material/NorthEast';
import { useAuth } from '../auth/AuthContext';
import { formatMoney } from '../utils/format';
import type { TxnType } from '../api/types';

interface Props { value: number; type?: TxnType; signed?: boolean; bold?: boolean; size?: string | number }

/** Colour is never the only cue: income/expense also carry an arrow icon and +/− sign. */
export default function AmountText({ value, type, signed = true, bold = true, size }: Props) {
  const { prefs } = useAuth();
  const color = type === 'INCOME' ? 'success.main' : type === 'EXPENSE' ? 'error.main' : 'text.primary';
  const sign = !signed ? '' : type === 'INCOME' ? '+' : type === 'EXPENSE' ? '−' : value < 0 ? '−' : '';
  const shown = formatMoney(type ? Math.abs(value) : Math.abs(value), prefs.currency);
  const label = `${type === 'INCOME' ? 'Income' : type === 'EXPENSE' ? 'Expense' : ''} ${shown}`.trim();
  return (
    <Box component="span" className="num" aria-label={label}
      sx={{ color, fontWeight: bold ? 700 : 500, fontSize: size, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 0.4 }}>
      {type === 'INCOME' && <ArrowDownwardIcon aria-hidden fontSize="inherit" />}
      {type === 'EXPENSE' && <ArrowUpwardIcon aria-hidden fontSize="inherit" />}
      <span aria-hidden>{sign}{shown}</span>
    </Box>
  );
}

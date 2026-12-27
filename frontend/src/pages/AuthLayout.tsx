import { Box, Card, Typography } from '@mui/material';
import type { ReactNode } from 'react';

export default function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.1fr 1fr' }, bgcolor: 'background.default' }}>
      <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'space-between', p: 6, color: '#ecfdf9',
        background: 'radial-gradient(1200px 600px at 10% 0%, #14b8a6 0%, transparent 55%), linear-gradient(160deg, #064e48 0%, #0b2f2c 100%)' }}>
        <Typography variant="h5" sx={{ fontFamily: '"Fraunces", serif' }}>Ledgerly</Typography>
        <Box>
          <Typography variant="h2" sx={{ fontSize: 48, lineHeight: 1.1, maxWidth: 480 }}>Know where every rupee goes.</Typography>
          <Typography sx={{ mt: 2, maxWidth: 440, opacity: 0.85 }}>Track income and expenses, set budgets, build savings goals and see the full picture in one private place.</Typography>
        </Box>
        <Typography variant="caption" sx={{ opacity: 0.7 }}>Your records are private to your account.</Typography>
      </Box>
      <Box sx={{ display: 'grid', placeItems: 'center', p: 2 }}>
        <Card sx={{ width: '100%', maxWidth: 440, p: { xs: 3, sm: 4 } }}>
          <Typography variant="h4" component="h1">{title}</Typography>
          <Typography color="text.secondary" sx={{ mb: 3, mt: 0.5 }}>{subtitle}</Typography>
          {children}
        </Card>
      </Box>
    </Box>
  );
}

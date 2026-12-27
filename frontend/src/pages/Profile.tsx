import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { userApi } from '../api/auth';
import type { DateFormat } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { toAppError } from '../utils/errors';
import { CURRENCIES, DATE_FORMATS, formatDate, formatMoney } from '../utils/format';
import { validatePassword } from '../utils/validation';

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [p, setP] = useState({ name: '', currency: 'INR', dateFormat: 'dd/MM/yyyy' as DateFormat });
  const [pErr, setPErr] = useState<Record<string, string>>({});
  const [pMsg, setPMsg] = useState<string | null>(null);
  const [pBusy, setPBusy] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [wErr, setWErr] = useState<Record<string, string>>({});
  const [wMsg, setWMsg] = useState<string | null>(null);
  const [wBusy, setWBusy] = useState(false);

  useEffect(() => { if (user) setP({ name: user.name, currency: user.currency, dateFormat: user.dateFormat }); }, [user]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!p.name.trim()) { setPErr({ name: 'Name is required' }); return; }
    setPErr({}); setPMsg(null); setPBusy(true);
    try { setUser(await userApi.update({ ...p, name: p.name.trim() })); toast('Profile updated'); }
    catch (x) { const a = toAppError(x); setPErr(a.fieldErrors); if (!Object.keys(a.fieldErrors).length) setPMsg(a.message); }
    finally { setPBusy(false); }
  }
  async function changePw(e: FormEvent) {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!pw.current) v.currentPassword = 'Enter your current password';
    const pe = validatePassword(pw.next); if (pe) v.newPassword = pe;
    if (pw.next !== pw.confirm) v.confirm = 'Passwords do not match';
    setWErr(v); setWMsg(null);
    if (Object.keys(v).length) return;
    setWBusy(true);
    try { await userApi.changePassword({ currentPassword: pw.current, newPassword: pw.next }); setPw({ current: '', next: '', confirm: '' }); toast('Password changed'); }
    catch (x) {
      const a = toAppError(x); setWErr(a.fieldErrors);
      if (!Object.keys(a.fieldErrors).length) setWMsg(a.code === 'INVALID_CREDENTIALS' ? 'Current password is incorrect.' : a.message);
    } finally { setWBusy(false); }
  }
  async function signOut() { await logout(); nav('/login', { replace: true }); }

  return (
    <>
      <PageHeader title="Profile" subtitle={user?.email} />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, alignItems: 'start' }}>
        <Card><CardContent component="form" onSubmit={saveProfile} noValidate>
          <Typography variant="h6" gutterBottom>Details & preferences</Typography>
          <Stack spacing={2}>
            {pMsg && <Alert severity="error" role="alert">{pMsg}</Alert>}
            <TextField label="Name" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} error={!!pErr.name} helperText={pErr.name} />
            <TextField label="Email" value={user?.email ?? ''} disabled helperText="Email cannot be changed" />
            <TextField select label="Currency" value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value })} error={!!pErr.currency} helperText={pErr.currency ?? `Preview: ${formatMoney(123456.5, p.currency)}`}>
              {CURRENCIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
            <TextField select label="Date format" value={p.dateFormat} onChange={(e) => setP({ ...p, dateFormat: e.target.value as DateFormat })} error={!!pErr.dateFormat} helperText={pErr.dateFormat ?? `Preview: ${formatDate('2026-12-21', p.dateFormat)}`}>
              {DATE_FORMATS.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
            </TextField>
            <Button type="submit" variant="contained" disabled={pBusy} sx={{ alignSelf: 'flex-start' }}>Save changes</Button>
          </Stack>
        </CardContent></Card>

        <Stack spacing={2}>
          <Card><CardContent component="form" onSubmit={changePw} noValidate>
            <Typography variant="h6" gutterBottom>Change password</Typography>
            <Stack spacing={2}>
              {wMsg && <Alert severity="error" role="alert">{wMsg}</Alert>}
              <TextField label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} error={!!wErr.currentPassword} helperText={wErr.currentPassword} />
              <TextField label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} error={!!wErr.newPassword} helperText={wErr.newPassword ?? '8+ characters with a letter and a number'} />
              <TextField label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} error={!!wErr.confirm} helperText={wErr.confirm} />
              <Button type="submit" variant="contained" disabled={wBusy} sx={{ alignSelf: 'flex-start' }}>Update password</Button>
            </Stack>
          </CardContent></Card>
          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Session</Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>Sign out of this device.</Typography>
            <Button variant="outlined" color="error" onClick={signOut}>Sign out</Button>
          </CardContent></Card>
        </Stack>
      </Box>
    </>
  );
}

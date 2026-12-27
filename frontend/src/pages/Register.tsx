import { useState, type FormEvent } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Button, Link, Stack, TextField } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { toAppError } from '../utils/errors';
import { EMAIL_RE, validatePassword } from '../utils/validation';
import AuthLayout from './AuthLayout';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!f.name.trim()) v.name = 'Name is required';
    if (!EMAIL_RE.test(f.email)) v.email = 'Enter a valid email address';
    const pe = validatePassword(f.password); if (pe) v.password = pe;
    if (f.confirm !== f.password) v.confirm = 'Passwords do not match';
    setErrs(v); setFormError(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try { await register(f.name.trim(), f.email.trim(), f.password); nav('/', { replace: true }); }
    catch (err) {
      const a = toAppError(err);
      setErrs(a.fieldErrors);
      setFormError(a.code === 'EMAIL_ALREADY_REGISTERED' ? 'An account with this email already exists.' : a.message);
    } finally { setBusy(false); }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start tracking in under a minute">
      <form onSubmit={submit} noValidate>
        <Stack spacing={2}>
          {formError && <Alert severity="error" role="alert">{formError}</Alert>}
          <TextField label="Full name" autoComplete="name" value={f.name} onChange={set('name')} error={!!errs.name} helperText={errs.name} autoFocus />
          <TextField label="Email" type="email" autoComplete="email" value={f.email} onChange={set('email')} error={!!errs.email} helperText={errs.email} />
          <TextField label="Password" type="password" autoComplete="new-password" value={f.password} onChange={set('password')} error={!!errs.password} helperText={errs.password ?? '8+ characters with a letter and a number'} />
          <TextField label="Confirm password" type="password" autoComplete="new-password" value={f.confirm} onChange={set('confirm')} error={!!errs.confirm} helperText={errs.confirm} />
          <Button type="submit" variant="contained" size="large" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</Button>
          <Link component={RouterLink} to="/login" underline="hover" textAlign="center">Already registered? Sign in</Link>
        </Stack>
      </form>
    </AuthLayout>
  );
}

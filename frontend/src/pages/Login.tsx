import { useState, type FormEvent } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Link, Stack, TextField } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { toAppError } from '../utils/errors';
import { EMAIL_RE } from '../utils/validation';
import AuthLayout from './AuthLayout';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!EMAIL_RE.test(email)) v.email = 'Enter a valid email address';
    if (!password) v.password = 'Password is required';
    setErrs(v); setFormError(null);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      await login(email.trim(), password);
      nav((loc.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (err) {
      const a = toAppError(err);
      setFormError(a.code === 'INVALID_CREDENTIALS' ? 'Incorrect email or password.' : a.message);
      setErrs(a.fieldErrors);
    } finally { setBusy(false); }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your account">
      <form onSubmit={submit} noValidate>
        <Stack spacing={2}>
          {formError && <Alert severity="error" role="alert">{formError}</Alert>}
          <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={!!errs.email} helperText={errs.email} autoFocus />
          <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={!!errs.password} helperText={errs.password} />
          <Button type="submit" variant="contained" size="large" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          <Link component={RouterLink} to="/register" underline="hover" textAlign="center">New here? Create an account</Link>
        </Stack>
      </form>
    </AuthLayout>
  );
}

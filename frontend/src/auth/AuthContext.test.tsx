import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './AuthContext';

let impl: () => Promise<unknown> = () => Promise.reject(new Error('unset'));
vi.mock('../api/auth', () => ({ authApi: { refresh: () => impl(), login: vi.fn(), register: vi.fn(), logout: vi.fn() } }));

function Probe() {
  const { status, user, prefs } = useAuth();
  return <div>{status}|{user?.name ?? 'none'}|{prefs.currency}</div>;
}

describe('AuthProvider', () => {
  
  it('restores the session silently from the refresh cookie', async () => {
    impl = () => Promise.resolve({ accessToken: 't', user: { id: 1, name: 'Asha', email: 'a@b.c', currency: 'USD', dateFormat: 'yyyy-MM-dd' } });
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(screen.getByText(/^loading/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('authenticated|Asha|USD')).toBeInTheDocument());
  });

  it('becomes anonymous when the refresh fails', async () => {
    impl = () => Promise.reject(new Error('401'));
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('anonymous|none|INR')).toBeInTheDocument());
  });
});

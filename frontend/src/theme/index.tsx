import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { CssBaseline, ThemeProvider, createTheme, useMediaQuery, type PaletteMode } from '@mui/material';

type Pref = 'system' | 'light' | 'dark';
interface ModeCtx { pref: Pref; mode: PaletteMode; cycle: () => void }
const ModeContext = createContext<ModeCtx>({ pref: 'system', mode: 'light', cycle: () => undefined });
export const useColorMode = () => useContext(ModeContext);

const KEY = 'pfm.colorMode';
const read = (): Pref => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; } };

export const tokens = {
  light: { income: '#0f7a4d', expense: '#b42318', warn: '#b54708' },
  dark: { income: '#4ade80', expense: '#fb7185', warn: '#fbbf24' },
};
export const chartColors = ['#0f766e', '#d97706', '#4f46e5', '#be185d', '#0284c7', '#65a30d', '#9333ea', '#dc2626', '#64748b'];

export function buildTheme(mode: PaletteMode) {
  const dark = mode === 'dark';
  return createTheme({
    cssVariables: false,
    palette: {
      mode,
      primary: { main: dark ? '#2dd4bf' : '#0f766e', contrastText: dark ? '#042f2e' : '#ffffff' },
      secondary: { main: dark ? '#fbbf24' : '#b45309' },
      success: { main: tokens[mode].income },
      error: { main: tokens[mode].expense },
      warning: { main: tokens[mode].warn },
      background: dark ? { default: '#0b1514', paper: '#111f1e' } : { default: '#f4f6f3', paper: '#ffffff' },
      text: dark ? { primary: '#e7f0ee', secondary: '#9db4b0' } : { primary: '#10211f', secondary: '#4b605d' },
      divider: dark ? 'rgba(255,255,255,0.10)' : 'rgba(16,33,31,0.12)',
    },
    shape: { borderRadius: 14 },
    typography: {
      fontFamily: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      h1: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700 },
      h2: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700 },
      h3: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700 },
      h4: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700, letterSpacing: '-0.01em' },
      h5: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600 },
      h6: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiCssBaseline: { styleOverrides: { body: { fontVariantNumeric: 'tabular-nums' }, '.num': { fontVariantNumeric: 'tabular-nums', fontFeatureSettings: '"tnum"' } } },
      MuiCard: { defaultProps: { variant: 'outlined' }, styleOverrides: { root: { borderRadius: 18 } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 12, minHeight: 40 } } },
      MuiTextField: { defaultProps: { size: 'small', fullWidth: true } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 20 } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
      MuiLinearProgress: { styleOverrides: { root: { height: 10, borderRadius: 6 } } },
      MuiTableCell: { styleOverrides: { head: { fontWeight: 700, color: dark ? '#9db4b0' : '#4b605d', fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em' } } },
    },
  });
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const [pref, setPref] = useState<Pref>(read);
  const mode: PaletteMode = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref;
  const theme = useMemo(() => buildTheme(mode), [mode]);
  const cycle = () => {
    const next: Pref = pref === 'system' ? 'light' : pref === 'light' ? 'dark' : 'system';
    setPref(next);
    try { localStorage.setItem(KEY, next); } catch { /* storage unavailable – preference is per-session only */ }
  };
  return (
    <ModeContext.Provider value={{ pref, mode, cycle }}>
      <ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider>
    </ModeContext.Provider>
  );
}

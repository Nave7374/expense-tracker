import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar, Avatar, BottomNavigation, BottomNavigationAction, Box, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon,
  ListItemText, Paper, Toolbar, Tooltip, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined';
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined';
import PieIcon from '@mui/icons-material/DonutSmallOutlined';
import SavingsIcon from '@mui/icons-material/SavingsOutlined';
import RepeatIcon from '@mui/icons-material/EventRepeatOutlined';
import BarIcon from '@mui/icons-material/InsightsOutlined';
import CategoryIcon from '@mui/icons-material/CategoryOutlined';
import CardIcon from '@mui/icons-material/CreditCardOutlined';
import PersonIcon from '@mui/icons-material/PersonOutline';
import MenuIcon from '@mui/icons-material/Menu';
import LightIcon from '@mui/icons-material/LightModeOutlined';
import DarkIcon from '@mui/icons-material/DarkModeOutlined';
import AutoIcon from '@mui/icons-material/BrightnessAutoOutlined';
import { useAuth } from '../auth/AuthContext';
import { useColorMode } from '../theme';

const NAV = [
  { to: '/', label: 'Dashboard', icon: <DashboardIcon /> },
  { to: '/transactions', label: 'Transactions', icon: <ReceiptIcon /> },
  { to: '/budgets', label: 'Budgets', icon: <PieIcon /> },
  { to: '/savings', label: 'Savings goals', icon: <SavingsIcon /> },
  { to: '/recurring', label: 'Recurring', icon: <RepeatIcon /> },
  { to: '/reports', label: 'Reports', icon: <BarIcon /> },
  { to: '/categories', label: 'Categories', icon: <CategoryIcon /> },
  { to: '/payment-methods', label: 'Payment methods', icon: <CardIcon /> },
  { to: '/profile', label: 'Profile', icon: <PersonIcon /> },
];
const BOTTOM = ['/', '/transactions', '/budgets', '/reports'];
const WIDTH = 256;

function Brand() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2, px: 2.5, py: 2.5 }}>
      <Box aria-hidden sx={{ width: 34, height: 34, borderRadius: 2, bgcolor: 'primary.main', color: 'primary.contrastText', display: 'grid', placeItems: 'center', fontFamily: '"Fraunces", serif', fontWeight: 700, fontSize: 20 }}>L</Box>
      <Typography variant="h6" sx={{ fontFamily: '"Fraunces", serif', fontWeight: 700 }}>Ledgerly</Typography>
    </Box>
  );
}

export default function AppShell() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { pref, cycle } = useColorMode();
  const loc = useLocation();
  const nav = useNavigate();

  const list = (
    <Box component="nav" aria-label="Main navigation" sx={{ width: WIDTH, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Brand />
      <List sx={{ px: 1.5, flex: 1 }}>
        {NAV.map((n) => (
          <ListItemButton key={n.to} component={NavLink} to={n.to} end={n.to === '/'} onClick={() => setOpen(false)}
            sx={{ borderRadius: 3, mb: 0.5, '&.active': { bgcolor: 'primary.main', color: 'primary.contrastText', '& .MuiListItemIcon-root': { color: 'inherit' } } }}>
            <ListItemIcon sx={{ minWidth: 40 }}>{n.icon}</ListItemIcon>
            <ListItemText primary={n.label} primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }} />
          </ListItemButton>
        ))}
      </List>
      <Divider />
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Avatar sx={{ bgcolor: 'secondary.main', width: 36, height: 36 }}>{user?.name?.[0]?.toUpperCase() ?? '?'}</Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" fontWeight={600} noWrap>{user?.name}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">{user?.email}</Typography>
        </Box>
      </Box>
    </Box>
  );

  const modeLabel = pref === 'system' ? 'Theme: follow system' : pref === 'light' ? 'Theme: light' : 'Theme: dark';
  const modeIcon = pref === 'system' ? <AutoIcon /> : pref === 'light' ? <LightIcon /> : <DarkIcon />;
  const bottomValue = BOTTOM.includes(loc.pathname) ? loc.pathname : false;

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box component="a" href="#main" sx={{ position: 'absolute', left: -999, '&:focus': { left: 8, top: 8, zIndex: 2000, bgcolor: 'background.paper', p: 1, borderRadius: 1 } }}>Skip to content</Box>
      {desktop ? (
        <Drawer variant="permanent" sx={{ width: WIDTH, flexShrink: 0, '& .MuiDrawer-paper': { width: WIDTH, boxSizing: 'border-box', borderRight: 1, borderColor: 'divider' } }}>{list}</Drawer>
      ) : (
        <Drawer open={open} onClose={() => setOpen(false)} ModalProps={{ keepMounted: true }}>{list}</Drawer>
      )}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar position="sticky" color="inherit" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.default' }}>
          <Toolbar>
            {!desktop && <IconButton edge="start" aria-label="Open menu" onClick={() => setOpen(true)} sx={{ mr: 1 }}><MenuIcon /></IconButton>}
            {!desktop && <Typography variant="h6" sx={{ fontFamily: '"Fraunces", serif', fontWeight: 700, flex: 1 }}>Ledgerly</Typography>}
            {desktop && <Box sx={{ flex: 1 }} />}
            <Tooltip title={modeLabel}><IconButton aria-label={modeLabel} onClick={cycle}>{modeIcon}</IconButton></Tooltip>
          </Toolbar>
        </AppBar>
        <Box component="main" id="main" tabIndex={-1} sx={{ flex: 1, p: { xs: 2, md: 4 }, pb: { xs: 11, md: 4 }, maxWidth: 1280, width: '100%', mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>
      {!desktop && (
        <Paper elevation={3} sx={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 1100, borderTop: 1, borderColor: 'divider' }}>
          <BottomNavigation showLabels value={bottomValue} onChange={(_, v) => nav(v)}>
            <BottomNavigationAction value="/" label="Home" icon={<DashboardIcon />} />
            <BottomNavigationAction value="/transactions" label="Activity" icon={<ReceiptIcon />} />
            <BottomNavigationAction value="/budgets" label="Budgets" icon={<PieIcon />} />
            <BottomNavigationAction value="/reports" label="Reports" icon={<BarIcon />} />
          </BottomNavigation>
        </Paper>
      )}
    </Box>
  );
}

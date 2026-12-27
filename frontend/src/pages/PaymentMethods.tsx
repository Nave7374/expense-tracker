import { useState } from 'react';
import { Button, Card, Chip, FormControlLabel, IconButton, List, ListItem, ListItemText, Skeleton, Switch, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import ArchiveIcon from '@mui/icons-material/ArchiveOutlined';
import UnarchiveIcon from '@mui/icons-material/UnarchiveOutlined';
import { paymentMethodsApi } from '../api/modules';
import type { PaymentMethodDto } from '../api/types';
import EmptyState from '../components/EmptyState';
import ErrorAlert from '../components/ErrorAlert';
import NameDialog from '../components/NameDialog';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useLoad } from '../components/useLoad';
import { toAppError } from '../utils/errors';

export default function PaymentMethods() {
  const toast = useToast();
  const [showInactive, setShowInactive] = useState(false);
  const { data, loading, error, reload } = useLoad(() => paymentMethodsApi.list({ includeInactive: showInactive }), [showInactive]);
  const [dlg, setDlg] = useState<{ edit?: PaymentMethodDto } | null>(null);

  async function toggle(p: PaymentMethodDto) {
    try { await paymentMethodsApi.setActive(p.id, !p.active); toast(p.active ? `“${p.name}” deactivated` : `“${p.name}” reactivated`); reload(); }
    catch (e) { toast(toAppError(e).message, 'error'); }
  }

  return (
    <>
      <PageHeader title="Payment methods" subtitle="How you pay or get paid: cash, UPI, cards, bank transfer…"
        actions={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setDlg({})}>Add method</Button>} />
      <Card>
        <FormControlLabel sx={{ px: 2, pt: 1 }} control={<Switch checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />} label="Show inactive" />
        <ErrorAlert error={error} onRetry={reload} />
        {loading && !data ? <Skeleton variant="rounded" height={160} sx={{ m: 2 }} /> :
          data && data.length === 0 ? <EmptyState title="No payment methods" hint="Add one to record transactions." /> : (
            <List>
              {data?.map((p) => (
                <ListItem key={p.id} divider secondaryAction={
                  <>
                    <Tooltip title="Rename"><IconButton aria-label={`Rename ${p.name}`} onClick={() => setDlg({ edit: p })}><EditIcon /></IconButton></Tooltip>
                    <Tooltip title={p.active ? 'Deactivate' : 'Reactivate'}>
                      <IconButton aria-label={`${p.active ? 'Deactivate' : 'Reactivate'} ${p.name}`} onClick={() => toggle(p)}>{p.active ? <ArchiveIcon /> : <UnarchiveIcon />}</IconButton>
                    </Tooltip>
                  </>}>
                  <ListItemText primary={p.name} sx={{ opacity: p.active ? 1 : 0.6 }} />
                  {!p.active && <Chip size="small" label="Inactive" sx={{ mr: 10 }} />}
                </ListItem>
              ))}
            </List>
          )}
      </Card>
      <NameDialog open={!!dlg} title={dlg?.edit ? 'Rename payment method' : 'New payment method'} label="Name" initial={dlg?.edit?.name} onClose={() => setDlg(null)}
        onSubmit={async (name) => {
          if (dlg?.edit) await paymentMethodsApi.rename(dlg.edit.id, name); else await paymentMethodsApi.create(name);
          toast('Payment method saved'); reload();
        }} />
    </>
  );
}

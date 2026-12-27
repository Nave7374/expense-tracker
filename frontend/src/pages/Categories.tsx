import { useState } from 'react';
import { Button, Card, FormControlLabel, IconButton, List, ListItem, ListItemText, Chip, Skeleton, Switch, Tab, Tabs, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/EditOutlined';
import ArchiveIcon from '@mui/icons-material/ArchiveOutlined';
import UnarchiveIcon from '@mui/icons-material/UnarchiveOutlined';
import { categoriesApi } from '../api/modules';
import type { CategoryDto, TxnType } from '../api/types';
import EmptyState from '../components/EmptyState';
import ErrorAlert from '../components/ErrorAlert';
import NameDialog from '../components/NameDialog';
import PageHeader from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { useLoad } from '../components/useLoad';
import { toAppError } from '../utils/errors';

export default function Categories() {
  const toast = useToast();
  const [type, setType] = useState<TxnType>('EXPENSE');
  const [showInactive, setShowInactive] = useState(false);
  const { data, loading, error, reload } = useLoad(() => categoriesApi.list({ type, includeInactive: showInactive }), [type, showInactive]);
  const [dlg, setDlg] = useState<{ edit?: CategoryDto } | null>(null);

  async function toggle(c: CategoryDto) {
    try { await categoriesApi.setActive(c.id, !c.active); toast(c.active ? `“${c.name}” deactivated` : `“${c.name}” reactivated`); reload(); }
    catch (e) { toast(toAppError(e).message, 'error'); }
  }

  return (
    <>
      <PageHeader title="Categories" subtitle="Organise income and expenses. Deactivating keeps your history intact."
        actions={<Button variant="contained" startIcon={<AddIcon />} onClick={() => setDlg({})}>Add category</Button>} />
      <Card>
        <Tabs value={type} onChange={(_, v) => setType(v)} aria-label="Category type" sx={{ px: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Tab value="EXPENSE" label="Expense" /><Tab value="INCOME" label="Income" />
        </Tabs>
        <FormControlLabel sx={{ px: 2, pt: 1 }} control={<Switch checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />} label="Show inactive" />
        <ErrorAlert error={error} onRetry={reload} />
        {loading && !data ? <Skeleton variant="rounded" height={160} sx={{ m: 2 }} /> :
          data && data.length === 0 ? <EmptyState title="No categories" hint="Add your first category to start organising." /> : (
            <List>
              {data?.map((c) => (
                <ListItem key={c.id} divider secondaryAction={
                  <>
                    <Tooltip title="Rename"><IconButton aria-label={`Rename ${c.name}`} onClick={() => setDlg({ edit: c })}><EditIcon /></IconButton></Tooltip>
                    <Tooltip title={c.active ? 'Deactivate' : 'Reactivate'}>
                      <IconButton aria-label={`${c.active ? 'Deactivate' : 'Reactivate'} ${c.name}`} onClick={() => toggle(c)}>{c.active ? <ArchiveIcon /> : <UnarchiveIcon />}</IconButton>
                    </Tooltip>
                  </>}>
                  <ListItemText primary={c.name} sx={{ opacity: c.active ? 1 : 0.6 }} />
                  {!c.active && <Chip size="small" label="Inactive" sx={{ mr: 10 }} />}
                </ListItem>
              ))}
            </List>
          )}
      </Card>
      <NameDialog open={!!dlg} title={dlg?.edit ? 'Rename category' : `New ${type.toLowerCase()} category`} label="Category name" initial={dlg?.edit?.name}
        onClose={() => setDlg(null)}
        onSubmit={async (name) => {
          if (dlg?.edit) await categoriesApi.rename(dlg.edit.id, name); else await categoriesApi.create({ name, type });
          toast('Category saved'); reload();
        }} />
    </>
  );
}

import { useState } from 'react';
import { FileText, Plus } from 'lucide-react';
import { SyncInline } from '../../components/crm/CommerceSyncBanner';
import { useCrmActions } from '../../components/crm/CrmActions';
import { CrmTabPage } from '../../components/crm/CrmSubpage';
import { CrmTable, FilterBar, usePaged } from '../../components/crm/CrmUi';
import { docColumns, useDocRows } from '../../components/crm/DocView';
import { Button, EmptyState, IconButton, useIsMobile } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import type { Quotation } from '../../lib/crm/types';
import { isOpenQuote } from '../../lib/crm/view';

const FILTERS = {
  open: { label: 'Open', match: isOpenQuote },
  accepted: { label: 'Accepted', match: (q: Quotation) => q.status === 'accepted' },
  cancelled: { label: 'Declined', match: (q: Quotation) => q.status === 'cancelled' },
  all: { label: 'All', match: () => true },
};
type Filter = keyof typeof FILTERS;

export function CrmQuotationsPage() {
  const { state } = useCrm();
  const { openQuotation } = useCrmActions();
  const mobile = useIsMobile();
  const [filter, setFilter] = useState<Filter>('open');
  const quotes = state.quotations.filter((q) => q.documentType === 'quotation');
  const filtered = quotes.filter(FILTERS[filter].match);
  const { visible, more } = usePaged(filtered);
  const { rows, mobileRows } = useDocRows(visible);
  const options = (Object.keys(FILTERS) as Filter[]).map((id) => ({ id, label: `${FILTERS[id].label} ${quotes.filter(FILTERS[id].match).length}` }));
  const bar = <FilterBar label="Quotation status" value={filter} onChange={setFilter} options={options} />;

  const empty = filtered.length ? undefined : quotes.length === 0 || filter === 'open'
    ? <EmptyState icon={<FileText />} title={quotes.length ? 'No open quotations' : 'No quotations yet'}
        description="Create a quotation to send a price to a customer."
        action={<Button variant="secondary" onClick={() => openQuotation()}>New quotation</Button>} />
    : <EmptyState icon={<FileText />} title={`No ${FILTERS[filter].label.toLowerCase()} quotations`}
        description={filter === 'accepted' ? 'Quotations you convert to invoices show here.' : 'Quotations marked as declined show here.'} />;

  return (
    <CrmTabPage title="Quotations" mobileActions={<IconButton variant="ghost" aria-label="New quotation" onClick={() => openQuotation()}><Plus aria-hidden /></IconButton>}>
      <CrmTable label="Quotations" columns={docColumns('Quotation')} rows={rows} mobileRows={mobileRows} empty={empty}
        toolbar={mobile ? bar : <>{bar}<SyncInline /></>} />
      {more}
      {mobile && <SyncInline />}
    </CrmTabPage>
  );
}

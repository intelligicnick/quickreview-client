import { Package } from 'lucide-react';
import { CommerceSyncBanner } from '../../components/crm/CommerceSyncBanner';
import { CrmMoreSubpage } from '../../components/crm/CrmSubpage';
import { CrmList, CrmSection, usePaged } from '../../components/crm/CrmUi';
import { EmptyState, ListRow } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { formatInr } from '../../lib/crm/format';
import { catalogLabel } from '../../lib/crm/terminology';
import type { CatalogItem } from '../../lib/crm/types';

function ItemList({ title, items }: { title: string; items: CatalogItem[] }) {
  const { visible, more } = usePaged(items);
  if (!items.length) return null;
  return (
    <CrmSection title={title}>
      <CrmList>
        {visible.map((i) => (
          <ListRow key={i.id} title={i.name} subtitle={i.commerceCategory || i.description}
            trailing={<span className="font-semibold tabular-nums">{formatInr(i.price)}</span>} />
        ))}
      </CrmList>
      {more}
    </CrmSection>
  );
}

export function CrmProductsPage() {
  const { state, commerceSyncing } = useCrm();
  return (
    <CrmMoreSubpage title={catalogLabel(state.profile?.businessType)} description="Edit names and prices in QuickPick, then sync them here.">
      <div className="flex flex-col gap-4 md:max-w-2xl md:gap-6">
        <CommerceSyncBanner />
        {!state.catalog.length && !commerceSyncing && (
          <EmptyState icon={<Package />} title="No items yet" description="Set up your QuickPick catalogue and sync it to use those items in quotations." />
        )}
        <ItemList title="From QuickPick" items={state.catalog.filter((c) => c.commerceItemId)} />
        <ItemList title="Other items" items={state.catalog.filter((c) => !c.commerceItemId)} />
      </div>
    </CrmMoreSubpage>
  );
}

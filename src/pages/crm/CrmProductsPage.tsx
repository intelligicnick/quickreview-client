import { Link } from 'react-router-dom';
import { CommerceSyncBanner } from '../../components/crm/CommerceSyncBanner';
import { EmptyState } from '../../components/crm/EmptyState';
import { CrmSectionHeading, CrmSubpage } from '../../components/crm/CrmSubpage';
import { formatInr } from '../../lib/crm/format';
import { crmPath } from '../../lib/crm/paths';
import { useCrm } from '../../lib/crm/context';

export function CrmProductsPage() {
  const { state } = useCrm();
  const synced = state.catalog.filter((c) => c.commerceItemId);
  const local = state.catalog.filter((c) => !c.commerceItemId);

  return (
    <CrmSubpage
      backTo={crmPath('more')}
      backLabel="More"
      title="Catalog for CRM"
      description="Items come from Quick Commerce. Edit prices and names there, then sync here for quotations and invoices."
    >
      <CommerceSyncBanner />

      {synced.length === 0 && local.length === 0 ? (
        <EmptyState
          title="No catalog items"
          description="Set up Quick Commerce and tap Sync now to use your menu/products in quotes."
          action={
            <Link to="/app/quickcommerce" className="btn-gradient w-full">
              Open Quick Commerce
            </Link>
          }
        />
      ) : (
        <>
          {synced.length > 0 ? (
            <section className="space-y-2">
              <CrmSectionHeading>From Quick Commerce</CrmSectionHeading>
              <ul className="space-y-2">
                {synced.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl border border-line bg-white px-4 py-3"
                  >
                    <div>
                      <p className="font-semibold">{item.name}</p>
                      <p className="text-xs text-muted">{item.commerceCategory}</p>
                    </div>
                    <p className="font-display font-bold">{formatInr(item.price)}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {local.length > 0 ? (
            <section className="space-y-2">
              <CrmSectionHeading>Local only (legacy)</CrmSectionHeading>
              <ul className="space-y-2">
                {local.map((item) => (
                  <li key={item.id} className="rounded-2xl border border-dashed border-line bg-white px-4 py-3 text-sm text-muted">
                    {item.name} — {formatInr(item.price)}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </CrmSubpage>
  );
}
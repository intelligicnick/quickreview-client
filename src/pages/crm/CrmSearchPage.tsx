import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CrmSubpage } from '../../components/crm/CrmSubpage';
import { crmPath } from '../../lib/crm/paths';
import { formatInr, formatRelativeDay } from '../../lib/crm/format';
import { searchCrm } from '../../lib/crm/search';
import { useCrm } from '../../lib/crm/context';

export function CrmSearchPage() {
  const { state } = useCrm();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState(() => searchParams.get('q')?.trim() ?? '');
  const hits = useMemo(() => searchCrm(state, q), [state, q]);

  useEffect(() => {
    const fromUrl = searchParams.get('q')?.trim() ?? '';
    if (fromUrl) setQ(fromUrl);
  }, [searchParams]);

  return (
    <CrmSubpage backTo={crmPath()} backLabel="CRM" title="Search">
      <input
        autoFocus
        className="field w-full"
        placeholder="Name, phone, company, sale…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <ul className="space-y-2">
        {hits.map((hit, i) => {
          if (hit.type === 'customer') {
            const fu = state.followUps.find((f) => f.customerId === hit.customer.id && !f.completedAt);
            return (
              <li key={`c-${hit.customer.id}-${i}`}>
                <Link
                  to={crmPath(`customers/${hit.customer.id}`)}
                  className="block rounded-2xl border border-line bg-white p-4 hover:bg-paper"
                >
                  <p className="font-semibold">{hit.customer.name}</p>
                  <p className="text-sm text-muted">{hit.subtitle}</p>
                  {fu ? <p className="mt-1 text-xs text-muted">Follow-up {formatRelativeDay(fu.dueAt)}</p> : null}
                </Link>
              </li>
            );
          }
          if (hit.type === 'sale') {
            return (
              <li key={`s-${hit.saleId}-${i}`}>
                <Link
                  to={crmPath(`customers/${hit.customer.id}`)}
                  className="block rounded-2xl border border-line bg-white p-4 hover:bg-paper"
                >
                  <p className="font-semibold">{hit.customer.name}</p>
                  <p className="text-sm text-muted">
                    {hit.title} · {formatInr(hit.amount)}
                  </p>
                </Link>
              </li>
            );
          }
          return (
            <li key={`q-${hit.quotationId}-${i}`}>
              <Link
                to={crmPath('quotations')}
                className="block rounded-2xl border border-line bg-white p-4 hover:bg-paper"
              >
                <p className="font-semibold">{hit.customer.name}</p>
                <p className="text-sm text-muted">Quotation · {formatInr(hit.amount)}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </CrmSubpage>
  );
}
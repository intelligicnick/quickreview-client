import { useEffect, useMemo, useState } from 'react';
import { FileText, ReceiptText, Search, SearchX, ShoppingCart } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { CrmSubpage } from '../../components/crm/CrmSubpage';
import { CrmList, IconTile } from '../../components/crm/CrmUi';
import { EmptyState, Field, ListRow, Panel } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { formatInr, formatRelativeDay } from '../../lib/crm/format';
import { crmPath, customerPath, docPath } from '../../lib/crm/paths';
import { searchCrm } from '../../lib/crm/search';
import { joinParts, openFollowUps } from '../../lib/crm/view';
import { initialsFromName } from '../../lib/initials';

const amount = (n: number) => <span className="font-semibold tabular-nums">{formatInr(n)}</span>;

export function CrmSearchPage() {
  const { state } = useCrm();
  const [params] = useSearchParams();
  const fromUrl = params.get('q')?.trim() ?? '';
  const [q, setQ] = useState(fromUrl);
  useEffect(() => setQ(fromUrl), [fromUrl]);

  const hits = useMemo(() => {
    const found = searchCrm(state, q);
    const needle = q.trim().toLowerCase();
    if (!needle) return found;
    // Also match document numbers such as QT-0001.
    const seen = new Set(found.flatMap((h) => (h.type === 'quotation' ? [h.quotationId] : [])));
    const byNumber = state.quotations.flatMap((d) => {
      const customer = state.customers.find((c) => c.id === d.customerId);
      return customer && !seen.has(d.id) && d.number?.toLowerCase().includes(needle)
        ? [{ type: 'quotation' as const, customer, amount: d.total, quotationId: d.id }] : [];
    });
    return [...byNumber.slice(0, 10), ...found];
  }, [state, q]);
  const followUps = openFollowUps(state);

  return (
    <CrmSubpage title="Search CRM" backTo={crmPath()} backLabel="CRM">
      <div className="flex flex-col gap-4 md:max-w-2xl">
        <Field label="Search CRM" hideLabel autoFocus type="search" prefix={<Search />} placeholder="Name, phone, company or sale"
          value={q} onChange={(e) => setQ(e.target.value)} />
        {!q.trim() ? (
          <p className="text-muted">Find customers, quotations, invoices and sales.</p>
        ) : !hits.length ? (
          <div role="status">
            <EmptyState icon={<SearchX />} title="No matches" description="Try a customer name, phone number or sale amount." />
          </div>
        ) : (
          <Panel flush>
            <CrmList label="Search results">
              {hits.map((hit) => {
                const c = hit.customer;
                if (hit.type === 'customer') {
                  const fu = followUps.find((f) => f.customerId === c.id);
                  return <ListRow key={`c-${c.id}`} to={customerPath(c.id)} leading={initialsFromName(c.name)} title={c.name}
                    subtitle={joinParts([hit.subtitle, fu && `Follow-up ${formatRelativeDay(fu.dueAt)}`])} />;
                }
                if (hit.type === 'sale') {
                  return <ListRow key={`s-${hit.saleId}`} to={customerPath(c.id)} leading={<IconTile><ShoppingCart /></IconTile>}
                    title={hit.title} subtitle={`Sale · ${c.name}`} trailing={amount(hit.amount)} />;
                }
                const doc = state.quotations.find((d) => d.id === hit.quotationId);
                if (!doc) return null;
                const invoice = doc.documentType === 'invoice';
                return <ListRow key={`d-${doc.id}`} to={docPath(doc)} leading={<IconTile>{invoice ? <ReceiptText /> : <FileText />}</IconTile>}
                  title={doc.number} subtitle={`${invoice ? 'Invoice' : 'Quotation'} · ${c.name}`} trailing={amount(hit.amount)} />;
              })}
            </CrmList>
          </Panel>
        )}
      </div>
    </CrmSubpage>
  );
}

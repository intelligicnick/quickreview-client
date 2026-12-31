import { useMemo, useState } from 'react';
import { Check, ChevronRight, Plus, Search, SearchX, SlidersHorizontal, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCrmActions } from '../../components/crm/CrmActions';
import { CrmTabPage } from '../../components/crm/CrmSubpage';
import { ContactIcons, CrmList, CrmTable, CustomerCell, iconLinkClass, StagePill, usePaged } from '../../components/crm/CrmUi';
import { Button, Dialog, EmptyState, Field, IconButton, ListRow, Segmented, useIsMobile } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { formatInr, formatNearDate, pendingAmount } from '../../lib/crm/format';
import { customerPath } from '../../lib/crm/paths';
import { DEAL_STAGE_LABELS, DEAL_STAGES } from '../../lib/crm/terminology';
import type { DealStage, FollowUp } from '../../lib/crm/types';
import { joinParts, openFollowUps } from '../../lib/crm/view';
import { formatIndianPhone } from '../../lib/format-phone';
import { initialsFromName } from '../../lib/initials';

type Filter = 'all' | DealStage;

export function CrmCustomersPage() {
  const { state } = useCrm();
  const { openCustomer } = useCrmActions();
  const mobile = useIsMobile();
  const [q, setQ] = useState('');
  const [stage, setStage] = useState<Filter>('all');
  const [filtering, setFiltering] = useState(false);

  const { next, due, counts } = useMemo(() => {
    const next = new Map<string, FollowUp>();
    for (const f of openFollowUps(state)) if (!next.has(f.customerId)) next.set(f.customerId, f);
    const due = new Map<string, number>();
    for (const s of state.sales) due.set(s.customerId, (due.get(s.customerId) ?? 0) + pendingAmount(s));
    const counts: Partial<Record<DealStage, number>> = {};
    for (const c of state.customers) counts[c.status] = (counts[c.status] ?? 0) + 1;
    return { next, due, counts };
  }, [state]);

  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '');
  const filtered = state.customers.filter((c) => (stage === 'all' || c.status === stage) && (
    [c.name, c.company, c.mobile].join(' ').toLowerCase().includes(needle)
    || (digits.length >= 3 && /^[\d\s+-]+$/.test(needle) && formatIndianPhone(c.mobile).replace(/\D/g, '').includes(digits))
  ));
  const { visible, more } = usePaged(filtered);

  const options: { id: Filter; label: string }[] = [
    { id: 'all', label: `All ${state.customers.length}` },
    ...DEAL_STAGES.map((id) => ({ id, label: `${DEAL_STAGE_LABELS[id]} ${counts[id] ?? 0}` })),
  ];
  const search = (
    <Field label="Search customers" hideLabel type="search" prefix={<Search />} placeholder={mobile ? "Search customers" : "Search name, company or phone"}
      className="flex-[1_1_240px]" inputClassName="md:min-h-9!" value={q} onChange={(e) => setQ(e.target.value)} />
  );

  const empty = state.customers.length === 0
    ? <EmptyState icon={<Users />} title="No customers yet" description="Add your first customer to start sending quotations."
        action={<Button variant="secondary" onClick={openCustomer}>Add customer</Button>} />
    : filtered.length === 0
      ? <EmptyState icon={<SearchX />} title="No customers match" description="Try another name or choose a different stage."
          action={<Button variant="secondary" onClick={() => { setQ(''); setStage('all'); }}>Clear filters</Button>} />
      : undefined;

  return (
    <CrmTabPage title="Customers" mobileActions={<IconButton variant="ghost" aria-label="Add customer" onClick={openCustomer}><Plus aria-hidden /></IconButton>}>
      <CrmTable label="Customers" empty={empty}
        toolbar={!state.customers.length ? undefined : mobile ? (
          <div className="flex gap-2">
            {search}
            <Button variant="secondary" onClick={() => setFiltering(true)}>
              <SlidersHorizontal aria-hidden />{stage === 'all' ? 'Stage' : DEAL_STAGE_LABELS[stage]}
            </Button>
          </div>
        ) : <>{search}<Segmented aria-label="Customer stage" value={stage} onChange={setStage} options={options} /></>}
        columns={[{ label: 'Customer', width: '22%' }, { label: 'Phone', width: '18%' }, { label: 'Stage', width: '13%' },
          { label: 'Next follow-up', width: '17%' }, { label: 'Due', width: '12%', right: true }, { label: 'Actions', width: '18%', right: true }]}
        rows={visible.map((c) => {
          const f = next.get(c.id);
          const owed = due.get(c.id) ?? 0;
          return (
            <tr key={c.id}>
              <td><CustomerCell customer={c} /></td>
              <td className="whitespace-nowrap">{formatIndianPhone(c.mobile)}</td>
              <td><StagePill stage={c.status} /></td>
              <td>{f ? formatNearDate(f.dueAt) : '—'}</td>
              <td className="text-right">{owed > 0 ? formatInr(owed) : '—'}</td>
              <td>
                <div className="flex items-center justify-end gap-1.5">
                  <ContactIcons customer={c} message={`Hi ${c.name}`} bordered />
                  <Link to={customerPath(c.id)} aria-label={`Open ${c.name}`} title="Open" className={iconLinkClass}><ChevronRight size={16} aria-hidden /></Link>
                </div>
              </td>
            </tr>
          );
        })}
        mobileRows={visible.map((c) => {
          const owed = due.get(c.id) ?? 0;
          return (
            <ListRow key={c.id} to={customerPath(c.id)} leading={initialsFromName(c.name)} title={c.name}
              subtitle={joinParts([c.company || formatIndianPhone(c.mobile), owed > 0 && `${formatInr(owed)} due`])}
              trailing={<StagePill stage={c.status} />} />
          );
        })}
      />
      {more}
      <Dialog open={filtering} onClose={() => setFiltering(false)} title="Filter by stage">
        <CrmList>
          {options.map((o) => (
            <li key={o.id}>
              <button type="button" aria-pressed={o.id === stage} onClick={() => { setStage(o.id); setFiltering(false); }}
                className="flex min-h-12 w-full items-center justify-between text-left font-medium aria-pressed:text-brand-dark">
                {o.label}{o.id === stage && <Check size={18} aria-hidden />}
              </button>
            </li>
          ))}
        </CrmList>
      </Dialog>
    </CrmTabPage>
  );
}

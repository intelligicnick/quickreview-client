import { CrmMoreSubpage } from '../../components/crm/CrmSubpage';
import { Panel } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { BUSINESS_TYPE_LABELS, GOAL_LABELS } from '../../lib/crm/terminology';
import { formatIndianPhone } from '../../lib/format-phone';

export function CrmBusinessProfilePage() {
  const p = useCrm().state.profile;
  const rows = p ? [
    ['Business', p.businessName],
    ['Type', BUSINESS_TYPE_LABELS[p.businessType]],
    ['Owner', p.ownerName],
    ['Mobile', formatIndianPhone(p.mobile)],
    ['Focus', (p.goals ?? []).map((g) => GOAL_LABELS[g] ?? g).join(', ')],
  ] : [];
  return (
    <CrmMoreSubpage title="Business profile">
      <Panel flush className="md:max-w-2xl">
        <dl className="divide-y divide-line">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 px-4 py-3 md:px-5">
              <dt className="text-muted">{k}</dt>
              <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{v || '—'}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </CrmMoreSubpage>
  );
}

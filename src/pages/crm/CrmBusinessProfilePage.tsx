import { CrmPanel, CrmSubpage } from '../../components/crm/CrmSubpage';
import { BUSINESS_TYPE_LABELS } from '../../lib/crm/terminology';
import { crmPath } from '../../lib/crm/paths';
import { useCrm } from '../../lib/crm/context';

export function CrmBusinessProfilePage() {
  const { state } = useCrm();
  const p = state.profile;

  return (
    <CrmSubpage backTo={crmPath('more')} backLabel="More" title="Business profile">
      {p ? (
        <CrmPanel className="p-0">
          <dl className="divide-y divide-line">
            {[
              ['Business', p.businessName],
              ['Type', BUSINESS_TYPE_LABELS[p.businessType]],
              ['Owner', p.ownerName],
              ['Mobile', p.mobile],
              ['Focus', p.goals.join(', ')],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-5 py-3 text-sm sm:px-6">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </CrmPanel>
      ) : (
        <p className="text-sm text-muted">No profile yet.</p>
      )}
    </CrmSubpage>
  );
}
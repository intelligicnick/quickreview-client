import { EmptyState } from '../../components/crm/EmptyState';
import { CrmSubpage } from '../../components/crm/CrmSubpage';
import { crmPath } from '../../lib/crm/paths';

export function CrmTeamPage() {
  return (
    <CrmSubpage backTo={crmPath('more')} backLabel="More" title="Team">
      <EmptyState
        title="Team invites coming soon"
        description="Invite team members to share customers and follow-ups. We will notify you when it is ready."
      />
    </CrmSubpage>
  );
}
import { UsersRound } from 'lucide-react';
import { CrmMoreSubpage } from '../../components/crm/CrmSubpage';
import { EmptyState } from '../../components/ui';

export function CrmTeamPage() {
  return (
    <CrmMoreSubpage title="Team">
      <EmptyState icon={<UsersRound />} title="Team invites are coming soon"
        description="You’ll be able to invite team members to share customers and follow-ups." />
    </CrmMoreSubpage>
  );
}

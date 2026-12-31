import { Building2, ChartColumn, Package, Settings, ShoppingCart, UsersRound } from 'lucide-react';
import { CrmTabPage } from '../../components/crm/CrmSubpage';
import { CrmList, IconTile } from '../../components/crm/CrmUi';
import { ListRow, Panel } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { crmPath } from '../../lib/crm/paths';
import { catalogLabel, salesLabel } from '../../lib/crm/terminology';

export function CrmMorePage() {
  const type = useCrm().state.profile?.businessType;
  const links = [
    { to: 'sales', label: salesLabel(type), icon: ShoppingCart, desc: 'Deal stages and money due' },
    { to: 'products', label: catalogLabel(type), icon: Package, desc: 'Prices from your QuickPick catalogue' },
    { to: 'reports', label: 'Reports', icon: ChartColumn, desc: 'Revenue, customers and follow-ups' },
    { to: 'team', label: 'Team', icon: UsersRound, desc: 'Coming soon' },
    { to: 'settings', label: 'Settings', icon: Settings, desc: 'Backup and preferences' },
    { to: 'business', label: 'Business profile', icon: Building2, desc: 'Details from your CRM setup' },
  ];
  return (
    <CrmTabPage title="More in CRM">
      <Panel flush className="md:max-w-2xl">
        <CrmList label="More CRM pages">
          {links.map(({ to, label, icon: Icon, desc }) => (
            <ListRow key={to} to={crmPath(to)} leading={<IconTile><Icon /></IconTile>} title={label} subtitle={desc} />
          ))}
        </CrmList>
      </Panel>
    </CrmTabPage>
  );
}

import { useState } from 'react';
import { Building2, Store, User } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';
import { AccountSettings, SignOutButton } from '../components/settings/AccountSettings';
import { BusinessSettings, LEAVE_WARNING } from '../components/settings/BusinessSettings';
import { IconTile } from '../components/settings/shared';
import { ListRow, Panel, Tabs, useIsMobile } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useLocationContext } from '../lib/location-context';

type Tab = 'business' | 'account';

export function SettingsPage() {
  const { user } = useAuth();
  const { selected } = useLocationContext();
  const mobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const [dirty, setDirty] = useState(false);
  const requested = params.get('tab');
  // There are no notification preferences, so `?tab=notifications` falls back like any unknown tab.
  const chosen: Tab | null = requested === 'business' || requested === 'account' ? requested : null;
  const tab = chosen ?? 'business';

  function open(next: Tab | null) {
    if (next === tab && !mobile) return;
    if (dirty && !window.confirm(LEAVE_WARNING)) return;
    setParams(next ? { tab: next } : {}, { replace: !mobile });
    window.scrollTo(0, 0);
  }

  const content = tab === 'account' ? <AccountSettings /> : <BusinessSettings dirty={dirty} onDirty={setDirty} />;

  if (mobile && chosen) {
    return (
      <div>
        <PageHeader title={chosen === 'account' ? 'Account' : 'Business'} onBack={() => open(null)} />
        {content}
      </div>
    );
  }

  if (mobile) {
    return (
      <div>
        <PageHeader title="Settings" back="/app/more" />
        <div className="flex flex-col gap-4">
          <Panel flush>
            <ul className="divide-y divide-line">
              <ListRow to="?tab=business" leading={<IconTile><Store /></IconTile>} title="Business" subtitle="Details, address and locations" />
              <ListRow to="?tab=account" leading={<IconTile><User /></IconTile>} title="Account"
                subtitle={[user?.name, 'password, sign out'].filter(Boolean).join(', ')} />
            </ul>
          </Panel>
          {/* The More page sends people here to sign out. */}
          <SignOutButton variant="ghost" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" description={selected ? `For ${selected.businessName} and your sign-in` : 'For your business and your sign-in'} />
      <Tabs aria-label="Settings sections" value={tab} onChange={open} items={[
        { id: 'business', label: 'Business', icon: <Building2 /> },
        { id: 'account', label: 'Account', icon: <User /> },
      ]} />
      {content}
    </div>
  );
}

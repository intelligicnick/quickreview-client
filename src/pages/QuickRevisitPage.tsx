import { useEffect, useState, type ReactNode } from 'react';
import { CalendarCheck, Eye, Footprints, Gift, LayoutDashboard, Repeat, Settings, Store, Users } from 'lucide-react';
import { LockedQrGate } from '../components/LockedQrGate';
import { PageHeader } from '../components/PageHeader';
import { CommerceSectionSwitch } from '../components/quickcommerce/CommerceSectionSwitch';
import { RevisitCustomers } from '../components/revisit/RevisitCustomers';
import { RevisitOverview } from '../components/revisit/RevisitOverview';
import { RevisitPreview, RevisitPreviewSheet } from '../components/revisit/RevisitPreview';
import { RevisitRewards, toDrafts, type RewardDraft } from '../components/revisit/RevisitRewards';
import { RevisitSettingsForm } from '../components/revisit/RevisitSettingsForm';
import {
  Alert, Button, ConfirmDialog, EmptyState, ErrorState, IconButton, LoadingState, Panel, SplitLayout, StatTile, Tabs, useIsMobile,
} from '../components/ui';
import { api } from '../lib/api';
import { snapshotJson } from '../lib/form-snapshot';
import { useLocationContext } from '../lib/location-context';
import { productStatusLabel } from '../lib/location-workspace';
import {
  errorText, revisitPath, type RevisitReward, type RevisitSettings, type RevisitSummary, type RevisitTab,
} from '../lib/revisit-merchant';

const TABS: { id: RevisitTab; label: string; icon: ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard /> },
  { id: 'customers', label: 'Customers', icon: <Users /> },
  { id: 'rewards', label: 'Rewards', icon: <Gift /> },
  { id: 'settings', label: 'Settings', icon: <Settings /> },
];

const rewardsPayload = (rows: RevisitReward[]) => rows.map((r) => ({
  id: r.id,
  name: r.name.trim(),
  description: r.description?.trim() || undefined,
  visitThreshold: r.visitThreshold,
  rewardType: r.rewardType,
  rewardValue: r.rewardValue?.trim() || undefined,
  active: true,
}));

function Header(props: { status?: Parameters<typeof PageHeader>[0]['status']; mobileActions?: ReactNode }) {
  return (
    <PageHeader
      title="Quick Revisit"
      mobileTitle="Quick Revisit"
      description="Guests scan your QR, enter a mobile number and see their visits. No app or password."
      actions={<CommerceSectionSwitch />}
      {...props}
    />
  );
}

export function QuickRevisitPage() {
  const { selected, loading } = useLocationContext();
  if (selected) return <RevisitWorkspace key={selected.id} locationId={selected.id} name={selected.name} />;
  return (
    <div>
      <Header />
      <div className="md:mt-6">
        {loading ? <Panel flush><LoadingState label="Loading Quick Revisit" /></Panel>
          : <EmptyState icon={<Store />} title="No business selected" description="Select a location to manage Quick Revisit." />}
      </div>
    </div>
  );
}

function RevisitWorkspace({ locationId, name }: { locationId: string; name: string }) {
  const mobile = useIsMobile();
  const base = revisitPath(locationId);
  const [tab, setTab] = useState<RevisitTab>('overview');
  const [leaving, setLeaving] = useState<RevisitTab | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [summary, setSummary] = useState<RevisitSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [savedRewards, setSavedRewards] = useState<RewardDraft[]>([]);
  const [rewards, setRewards] = useState<RewardDraft[]>([]);
  const [settings, setSettings] = useState<RevisitSettings | null>(null);

  function resetRewards(rows: RevisitReward[]) {
    const drafts = toDrafts(rows);
    setSavedRewards(drafts);
    setRewards(drafts);
  }

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api<RevisitSummary>(base)
      .then(async (hub) => {
        const bundle = hub.revisitUnlocked ? await api<{ rewards: RevisitReward[] }>(`${base}/settings`) : { rewards: [] };
        if (cancelled) return;
        setSummary(hub);
        setSettings(hub.settings);
        resetRewards(bundle.rewards);
      })
      .catch((err) => !cancelled && setError(errorText(err, 'Check your connection and try again.')));
    return () => { cancelled = true; };
  }, [base, attempt]);

  if (!summary || !settings) {
    return (
      <div>
        <Header />
        <Panel flush className="md:mt-6">
          {error ? <ErrorState title="Quick Revisit didn’t load" description={error} onRetry={() => setAttempt((n) => n + 1)} />
            : <LoadingState label="Loading Quick Revisit" rows={4} />}
        </Panel>
      </div>
    );
  }

  if (!summary.revisitUnlocked) {
    return (
      <div>
        <Header />
        <div className="md:mt-6"><LockedQrGate unlockLabel="Activate QuickPick to unlock Quick Revisit" /></div>
      </div>
    );
  }

  const { stats, publicUrl, publicPath } = summary;
  const enabled = summary.settings.enabled;
  const rewardsDirty = snapshotJson(rewardsPayload(rewards)) !== snapshotJson(rewardsPayload(savedRewards));
  const settingsDirty = snapshotJson(settings) !== snapshotJson(summary.settings);
  const dirty = rewardsDirty || settingsDirty;

  function discard() {
    setRewards(savedRewards);
    setSettings(summary!.settings);
  }
  function go(next: RevisitTab) {
    if (next === tab) return;
    if (dirty) setLeaving(next);
    else setTab(next);
  }

  async function saveRewards() {
    const result = await api<{ rewards: RevisitReward[] }>(`${base}/rewards`, { method: 'PATCH', body: { rewards: rewardsPayload(rewards) } });
    resetRewards(result.rewards);
  }
  async function saveSettings() {
    const { otpEnabled: _, visitFrequencyHours, ...rest } = settings!;
    const body = rest.visitFrequency === 'every_x_hours' ? { ...rest, visitFrequencyHours } : rest;
    const result = await api<{ settings: RevisitSettings }>(`${base}/settings`, { method: 'PATCH', body });
    setSummary({ ...summary!, settings: result.settings });
    setSettings(result.settings);
  }

  const preview = {
    businessName: name, tab, settings, rewards,
    hasCustomers: stats.totalCustomers > 0,
    hasMenu: publicPath.startsWith('/go/'),
  };
  const tabs = <Tabs attached={mobile} aria-label="Quick Revisit sections" value={tab} onChange={go} items={TABS} />;
  const tiles = (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      <StatTile label="Total customers" value={stats.totalCustomers.toLocaleString('en-IN')} icon={<Users />} />
      <StatTile label="Total visits" value={stats.totalVisits.toLocaleString('en-IN')} icon={<Footprints />} />
      <StatTile label="Visits today" value={stats.visitsToday.toLocaleString('en-IN')} icon={<CalendarCheck />} />
      <StatTile label="Returning" value={stats.returningCustomers.toLocaleString('en-IN')} icon={<Repeat />} />
    </div>
  );

  const content = (
    <>
      {!enabled && (tab === 'customers' || tab === 'rewards') && (
        <Alert variant="warning">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <span>Quick Revisit is off, so guests can’t count visits.</span>
            <Button variant="secondary" size="sm" onClick={() => go('settings')}>Open Settings</Button>
          </div>
        </Alert>
      )}
      {tab === 'overview' && <RevisitOverview publicUrl={publicUrl} publicPath={publicPath} enabled={enabled} onOpenSettings={() => go('settings')} />}
      {tab === 'customers' && <RevisitCustomers locationId={locationId} rewards={savedRewards} onShare={() => go('overview')} />}
      {tab === 'rewards' && <RevisitRewards rows={rewards} pristine={!rewardsDirty} onChange={setRewards} onSave={saveRewards} onDiscard={discard} />}
      {tab === 'settings' && <RevisitSettingsForm value={settings} pristine={!settingsDirty} onChange={setSettings} onSave={saveSettings} onDiscard={discard} />}
    </>
  );

  const leaveDialog = (
    <ConfirmDialog open={Boolean(leaving)} title="Leave without saving?" confirmLabel="Discard changes" cancelLabel="Keep editing"
      onClose={() => setLeaving(null)}
      onConfirm={() => { discard(); if (leaving) setTab(leaving); setLeaving(null); }}>
      Your changes on this tab haven’t been saved.
    </ConfirmDialog>
  );

  const label = productStatusLabel(true, summary.revisitAccess.status);
  // One tree for both sizes, so open panels and form state survive a resize.
  return (
    <div data-hide-nav className="md:flex md:flex-col md:gap-6">
      {mobile
        ? <Header mobileActions={<IconButton variant="ghost" aria-label="Guest preview" onClick={() => setPreviewing(true)}><Eye aria-hidden /></IconButton>} />
        : <Header status={enabled ? { variant: label === 'Active' ? 'active' : 'pending', label } : { variant: 'neutral', label: 'Off' }} />}
      {mobile && tabs}
      <div className="max-md:pt-1 max-md:[&>div>div]:gap-4">
        <SplitLayout wide aside={!mobile && <RevisitPreview {...preview} />}>
          {(!mobile || tab === 'overview') && tiles}
          {!mobile && tabs}
          {content}
        </SplitLayout>
      </div>
      {mobile && previewing && <RevisitPreviewSheet {...preview} guestPath={enabled ? publicPath : undefined} onClose={() => setPreviewing(false)} />}
      {leaveDialog}
    </div>
  );
}

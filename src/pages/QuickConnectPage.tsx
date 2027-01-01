import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AtSign, ExternalLink, Eye, IdCard, Image, Link as LinkIcon, Phone, QrCode, Share2, SquarePen, User, UserPlus, Users, type LucideIcon } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import {
  Alert, Button, ConfirmDialog, EmptyState, ErrorState, FormSaveBar, ListRow, LoadingState,
  MobileActionBar, MobileHeader, Panel, PhonePreview, StatusPill, Tabs, useIsMobile,
} from '../components/ui';
import { CardAvatar, cardSubtitle, ConnectCardShell } from '../components/connect/ConnectCardShell';
import { CardLinkField, ContactFields, PhotoFields, ProfileFields } from '../components/connect/ConnectFields';
import { ConnectLeads } from '../components/connect/ConnectLeads';
import { ConnectLinks } from '../components/connect/ConnectLinks';
import { CardQr, CopyButton, ShareDialog, useCardShare } from '../components/connect/ConnectShare';
import { errorText, sameProfile, SECTIONS, sectionSummary, usesSameWhatsapp, type Hub, type Lead, type Profile, type SectionId } from '../components/connect/connect';
import { api } from '../lib/api';
import { isProductAccessLive, productAccessGateReason } from '../lib/product-access';
import { useLocationContext } from '../lib/location-context';

const SECTION_ICONS: Record<SectionId, LucideIcon> = { profile: User, contact: Phone, photos: Image, links: LinkIcon, link: AtSign };
const PHOTO_HINT = 'Paste an image URL or drop an image link from another tab';

const tile = (Icon: LucideIcon) => (
  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-paper text-body"><Icon size={18} /></span>
);

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-4 first:border-0 first:pt-0">
      <div>
        <h2 className="text-base/[23px] font-semibold">{title}</h2>
        {hint && <p className="text-[13px]/[19px] text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function QuickConnectPage() {
  const { selected, loading } = useLocationContext();
  if (selected) return <ConnectEditor key={selected.id} path={`/api/locations/${selected.id}/quickconnect`} />;
  return (
    <Frame>
      <Status>{loading ? <LoadingState label="Loading QuickConnect" /> : (
        <EmptyState icon={<IdCard />} title="Choose a business" description="Select a location to edit your card." />
      )}</Status>
    </Frame>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div>
      <PageHeader title="QuickConnect" mobileTitle="QuickConnect" description="Your digital business card. Share it by link or QR." />
      <div className="md:mt-6">{children}</div>
    </div>
  );
}

function Status({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-line bg-white [&>div]:border-0">{children}</div>;
}

function ConnectEditor({ path }: { path: string }) {
  const mobile = useIsMobile();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') ?? '';

  const [hub, setHub] = useState<Hub | null>(null);
  const [draft, setDraft] = useState<Profile | null>(null);
  const [sameWhatsapp, setSameWhatsapp] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState<string | null>(null);
  const [leadsAttempt, setLeadsAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const share = useCardShare(hub, mobile);

  function reset(next: Hub) {
    setHub(next);
    setDraft(next.profile);
    setSameWhatsapp(usesSameWhatsapp(next.profile));
    setSaveError(null);
  }

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    api<Hub>(path).then(
      (data) => { if (!cancelled) reset(data); },
      (err) => { if (!cancelled) setLoadError(errorText(err, 'Check your connection and try again.')); },
    );
    return () => { cancelled = true; };
  }, [path, attempt]);

  const loaded = Boolean(hub);
  useEffect(() => {
    // Wait for the hub: the first request creates the profile.
    if (!loaded) return;
    let cancelled = false;
    setLeadsLoading(true);
    setLeadsError(null);
    api<Lead[]>(`${path}/leads`).then(
      (rows) => { if (!cancelled) setLeads(rows); },
      (err) => { if (!cancelled) setLeadsError(errorText(err, 'Check your connection and try again.')); },
    ).finally(() => { if (!cancelled) setLeadsLoading(false); });
    return () => { cancelled = true; };
  }, [path, loaded, leadsAttempt]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 4000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  if (!hub || !draft) {
    return (
      <Frame>
        <Status>
          {loadError
            ? <ErrorState title="QuickConnect didn’t load" description={loadError} onRetry={() => setAttempt((n) => n + 1)} />
            : <LoadingState label="Loading QuickConnect" rows={4} />}
        </Status>
      </Frame>
    );
  }

  const gate = hub.connectAccess ? productAccessGateReason(hub.connectAccess) : 'inactive';
  const unlocked = hub.connectAccess ? isProductAccessLive(hub.connectAccess) : false;
  const pristine = sameProfile(draft, hub.profile);
  const status = unlocked ? { variant: 'live' as const } : gate === 'expired' ? { variant: 'expired' as const } : { variant: 'neutral' as const, label: 'Locked' };

  function open(next: string) {
    setSaved(false);
    setParams({ view: next }, { state: { fromList: true } });
    window.scrollTo(0, 0);
  }
  function back() {
    if (state?.fromList) navigate(-1);
    else setParams({}, { replace: true });
    window.scrollTo(0, 0);
  }

  async function save() {
    if (!draft || pristine) return;
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const updated = await api<Hub>(path, {
        method: 'PATCH',
        body: {
          displayName: draft.displayName,
          designation: draft.designation ?? '',
          companyName: draft.companyName ?? '',
          bio: draft.bio ?? '',
          phone: draft.phone ?? '',
          whatsappPhone: (sameWhatsapp ? draft.phone : draft.whatsappPhone) ?? '',
          email: (draft.email ?? '').trim(),
          slug: draft.slug,
          coverImageUrl: draft.coverImageUrl ?? '',
          profileImageUrl: draft.profileImageUrl ?? '',
        },
      });
      reset(updated);
      if (mobile) back();
      setSaved(true);
    } catch (err) {
      setSaveError(errorText(err, 'Could not save your card. Try again.'));
    } finally {
      setSaving(false);
    }
  }

  const fields = { draft, patch: (changes: Partial<Profile>) => setDraft((prev) => prev && { ...prev, ...changes }) };
  const contact = <ContactFields {...fields} sameWhatsapp={sameWhatsapp} onSameWhatsapp={setSameWhatsapp} />;
  const photos = <PhotoFields {...fields} />;
  const links = <ConnectLinks path={path} links={hub.links} onChange={(next) => setHub((prev) => prev && { ...prev, links: next })} />;
  const saveBar = (
    <FormSaveBar pristine={pristine} busy={saving} error={saveError} saveLabel="Save card"
      helper="Changes go live as soon as you save" onDiscard={() => reset(hub)} onSave={() => void save()} />
  );
  const shareButton = <Button onClick={share.share}><Share2 aria-hidden />Share card</Button>;
  const savedNote = saved && <Alert variant="success">Card saved</Alert>;
  const gateNote = !unlocked && (
    <Alert variant="warning">
      {gate === 'expired' ? 'QuickConnect plan expired. ' : 'Public card is locked. '}
      <Link to="/app/subscription" className="font-semibold underline">{gate === 'expired' ? 'Renew plan' : 'Activate QuickConnect'}</Link>
      {' '}so visitors can open {hub.publicPath}.
    </Alert>
  );
  const leadsList = (
    <ConnectLeads leads={leads} loading={leadsLoading} error={leadsError}
      onRetry={() => setLeadsAttempt((n) => n + 1)} shareAction={shareButton} />
  );
  const dialogs = (
    <>
      <ShareDialog hub={hub} share={share} unlocked={unlocked} />
      <span role="status" className="sr-only">{share.copied ? 'Link copied' : ''}</span>
    </>
  );
  const openIcon = unlocked && (
    <a href={hub.publicPath} target="_blank" rel="noreferrer" aria-label="Open public card" title="Open public card"
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-body hover:bg-line/60 hover:text-ink md:size-9">
      <ExternalLink aria-hidden className="size-5 md:size-4" />
    </a>
  );

  if (mobile) {
    if (view === 'preview') {
      return (
        <div className="fixed inset-0 z-30 flex flex-col bg-white px-4 pb-[calc(73px+env(safe-area-inset-bottom))]">
          <MobileHeader title="Card preview" close onBack={back} actions={openIcon} />
          <div className="-mx-4 -mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto">
            <ConnectCardShell profile={draft} links={hub.links} mode="preview" className="shrink-0" />
          </div>
          <MobileActionBar hideNav>
            <CopyButton share={share} />
            {shareButton}
          </MobileActionBar>
          {dialogs}
        </div>
      );
    }
    if (view === 'leads') {
      return <div><MobileHeader title="Contacts exchanged" onBack={back} />{leadsList}{dialogs}</div>;
    }
    if (Object.hasOwn(SECTIONS, view)) {
      const id = view as SectionId;
      const body: Record<SectionId, ReactNode> = {
        profile: <ProfileFields {...fields} />,
        contact,
        photos,
        links,
        link: <CardLinkField {...fields} share={share} />,
      };
      return (
        <div data-hide-nav>
          <MobileHeader title={SECTIONS[id]} onBack={() => (pristine ? back() : setConfirmLeave(true))} />
          <div className="flex flex-col gap-4">
            <Panel>
              <div className="flex flex-col gap-4">
                {id === 'photos' && <p className="text-[13px]/[19px] text-muted">Paste a link to an image that’s already online.</p>}
                {id === 'links' && <p className="text-[13px]/[19px] text-muted">Links you add or remove update your card right away.</p>}
                {body[id]}
              </div>
            </Panel>
            {id === 'link' && unlocked && <Panel title="QR code"><CardQr hub={hub} /></Panel>}
            {id !== 'links' && (!pristine || saving) && saveBar}
          </div>
          <ConfirmDialog open={confirmLeave} title="Discard your changes?" confirmLabel="Discard" cancelLabel="Keep editing"
            onClose={() => setConfirmLeave(false)}
            onConfirm={() => { reset(hub); setConfirmLeave(false); back(); }}>
            Your edits to this card haven’t been saved.
          </ConfirmDialog>
          {dialogs}
        </div>
      );
    }
    return (
      <div>
        <MobileHeader title="QuickConnect" back="/app/more" />
        <div className="mt-4 flex flex-col gap-4">
          {savedNote}
          {gateNote}
          <div className="flex items-center gap-3 rounded-xl border border-line bg-white p-4">
            <CardAvatar profile={draft} className="size-12 rounded-lg bg-blue-50 text-[17px]" />
            <div className="min-w-0 flex-1">
              <p className="text-base/[23px] font-semibold">{draft.displayName}</p>
              {cardSubtitle(draft) && <p className="text-[13px]/[19px] text-muted">{cardSubtitle(draft)}</p>}
            </div>
            <StatusPill {...status} className="shrink-0" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {shareButton}
            <Button variant="secondary" onClick={() => open('preview')}><Eye aria-hidden />Preview</Button>
          </div>
          <Panel flush>
            <ul className="divide-y divide-line">
              {(Object.keys(SECTIONS) as SectionId[]).map((id) => (
                <ListRow key={id} leading={tile(SECTION_ICONS[id])} title={SECTIONS[id]}
                  subtitle={sectionSummary(id, draft, hub)} onClick={() => open(id)} />
              ))}
            </ul>
          </Panel>
          <Panel flush>
            <ul className="divide-y divide-line">
              <ListRow leading={tile(Users)} title="Contacts exchanged" onClick={() => open('leads')}
                subtitle={hub.leadCount ? `${hub.leadCount} ${hub.leadCount === 1 ? 'contact exchanged' : 'contacts exchanged'}` : 'No contacts exchanged yet'} />
            </ul>
          </Panel>
          {/* Only appears if the phone's own back gesture left an editor with unsaved edits. */}
          {!pristine && saveBar}
        </div>
        {dialogs}
      </div>
    );
  }

  const tab = view === 'leads' ? 'leads' : 'edit';
  const emptyLeads = tab === 'leads' && !leadsLoading && !leadsError && !leads.length;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="QuickConnect"
        description="Your digital business card. Share it by link or QR."
        status={status}
        actions={<>
          {unlocked && <Button variant="secondary" onClick={share.showQr}><QrCode aria-hidden />Show QR</Button>}
          {!emptyLeads && shareButton}
        </>}
      />
      {gateNote}
      <Tabs aria-label="Sections" value={tab} onChange={(id) => setParams(id === 'leads' ? { view: 'leads' } : {}, { replace: true })}
        items={[{ id: 'edit', label: 'Edit card', icon: <SquarePen /> }, { id: 'leads', label: `Contacts exchanged (${hub.leadCount})`, icon: <UserPlus /> }]} />
      {tab === 'leads' ? (
        <>
          {leadsList}
          {!pristine && saveBar}
        </>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[2.4_1_560px] flex-col gap-6">
            <div className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
              <Section title="Profile"><ProfileFields {...fields} share={share} /></Section>
              <Section title="Contact">{contact}</Section>
              <Section title="Photos" hint={PHOTO_HINT}>{photos}</Section>
              <Section title="Links">{links}</Section>
            </div>
            {savedNote}
            {saveBar}
          </div>
          <div className="min-w-0 flex-[1_1_300px] xl:sticky xl:top-6">
            <Panel title="Live preview" subtitle="What your customers see" action={openIcon} className="[&>div:last-child]:pt-4">
              <PhonePreview footer={false} className="[&>div]:h-[530px]">
                <ConnectCardShell profile={draft} links={hub.links} mode="preview" compact />
              </PhonePreview>
            </Panel>
          </div>
        </div>
      )}
      {dialogs}
    </div>
  );
}

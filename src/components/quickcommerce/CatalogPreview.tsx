import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Lock, Pencil, Printer, QrCode, Share2, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { isProductAccessLive, productAccessGateReason, productStatusLabelFromAccess } from '../../lib/product-access';
import type { Hub, MenuCategory, MenuItem } from '../../pages/QuickMenuPage';
import { MenuGuestPreview } from '../menu/MenuGuestPreview';
import { QrCodePreview } from '../QrCodePreview';
import { Alert, Button, ErrorState, Field, IconButton, ListRow, LoadingState, MobileActionBar, MobileHeader, Panel, PhonePreview, StatusPill, useIsMobile } from '../ui';
import { downloadQrPng } from '../ui/QRCard';
import { CatalogBannerUpload } from './CatalogBannerUpload';
import { CatalogDialog } from './CatalogDialog';
import { QuickCommerceCatalogLayoutSettings } from './QuickCommerceCatalogLayoutSettings';
import { card, labelText, menuBase, useCatalogItems, useMutation } from './catalog-ui';

const displayUrl = (hub: Hub) => hub.publicUrl.replace(/^https?:\/\//, '');
const qrName = (hub: Hub) => `quickpick-${hub.slug}`;

function useShare(hub: Hub) {
  const [state, setState] = useState<'' | 'copied' | 'failed'>('');
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState(''), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  async function share(native: boolean) {
    setState('');
    try {
      if (native && navigator.share) await navigator.share({ title: hub.locationName, url: hub.publicUrl });
      else {
        await navigator.clipboard.writeText(hub.publicUrl);
        setState('copied');
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) setState('failed');
    }
  }
  const copied = state === 'copied';
  return {
    copied,
    share: () => void share(true),
    copy: () => void share(false),
    icon: copied ? <Check aria-hidden className="text-green-700" /> : <Copy aria-hidden />,
    status: <>
      <span role="status" className="sr-only">{copied ? 'Link copied' : ''}</span>
      {state === 'failed' && <Alert variant="error">Couldn’t copy. Select the link to copy it: <span className="font-semibold select-all">{hub.publicUrl}</span></Alert>}
    </>,
  };
}

function Locked({ hub }: { hub: Hub }) {
  const expired = productAccessGateReason(hub.menuAccess) === 'expired';
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      <span aria-hidden className="grid size-11 place-items-center rounded-lg bg-amber-50 text-amber-800"><Lock size={22} /></span>
      <p className="text-base/[23px] font-semibold">{expired ? 'Your QuickPick plan has expired' : 'Guest access is locked'}</p>
      <p className="max-w-sm text-muted">Status: {productStatusLabelFromAccess(hub.menuAccess)}. {expired ? 'Renew' : 'Choose'} a plan to publish your {hub.copy.productName.toLowerCase()} and unlock its QR code.</p>
      <Link to="/app/subscription" className="ui-btn ui-btn-primary mt-2">{expired ? 'Renew plan' : 'View plans'}</Link>
    </div>
  );
}

const LIMIT = 40;

function GuestMenu({ hub, tab, categoryId, compact }: { hub: Hub; tab: string; categoryId: string; compact: boolean }) {
  const [paging, setPaging] = useState({ key: '', page: 1 });
  const paged = !hub.complete;
  const category = paged ? categoryId : '';
  const featured = paged && tab === 'featured' ? true : undefined;
  const availability = paged && tab === 'unavailable' && hub.counts.unavailable ? 'unavailable' : '';
  const key = `${category}:${featured}:${availability}`;
  const page = paging.key === key ? paging.page : 1;
  const setPage = (next: number) => setPaging({ key, page: next });
  const list = useCatalogItems(hub, { categoryId: category, featured, availability, page, limit: LIMIT });
  const categories = useMemo(() => {
    if (!paged) return hub.categories;
    const grouped = new Map<string, MenuItem[]>();
    for (const item of list.items) grouped.set(item.categoryId, [...(grouped.get(item.categoryId) ?? []), item]);
    return hub.categories.flatMap((c): MenuCategory[] => {
      const rows = grouped.get(c.id);
      return rows ? [{ ...c, items: rows }] : [];
    });
  }, [paged, hub.categories, list.items]);
  const hasFeatured = categories.some((c) => c.items.some((i) => i.isFeatured && i.isAvailable));
  const active = tab === 'bundles' && hub.combos.some((c) => c.isAvailable) ? 'combos'
    : tab === 'featured' && hasFeatured ? 'featured'
    : categories.some((c) => c.id === categoryId && c.items.some((i) => i.isAvailable)) ? categoryId : 'all';

  const menu = list.error ? <ErrorState title="Preview didn’t load" onRetry={list.retry} />
    : list.loading ? <LoadingState label="Loading preview" rows={5} />
    : <MenuGuestPreview compact={compact} showUnavailableFirst={tab === 'unavailable'}
      locationName={hub.locationName} address={hub.address} phone={hub.phone} copy={hub.copy}
      categories={categories} combos={hub.combos} catalogBannerUrl={hub.catalogBannerUrl} priceVariantScope={hub.priceVariantScope}
      activeCategoryId={active}
      featuredTabLabel={hub.copy.tabs.find((t) => t.id === 'featured')?.label}
      comboTabLabel={hub.copy.tabs.find((t) => t.id === 'bundles')?.label}
      catalogGuestLayout={hub.effectiveCatalogGuestLayout} slug={hub.slug}
      menuCartEnabled={hub.menuCartEnabled || hub.canManage}
      cartStorageVariant={hub.canManage ? 'preview' : 'guest'}
      merchantTakeOrder={hub.canManage ? { locationId: hub.locationId, counterSale: true } : undefined} />;

  return <>
    {compact ? <PhonePreview footer={false} className="max-w-[278px]! [&>div]:h-[520px]!">{menu}</PhonePreview> : menu}
    {paged && list.total > LIMIT && (
      <div className={cn('flex items-center justify-between text-xs text-muted', !compact && 'px-4')}>
        <IconButton variant="ghost" aria-label="Previous preview items" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft aria-hidden /></IconButton>
        Preview page {page} of {Math.ceil(list.total / LIMIT)}
        <IconButton variant="ghost" aria-label="Next preview items" disabled={page * LIMIT >= list.total} onClick={() => setPage(page + 1)}><ChevronRight aria-hidden /></IconButton>
      </div>
    )}
  </>;
}

type Props = { hub: Hub; tab: string; categoryId: string };

/** Desktop side column. */
export function CatalogPreview({ hub, tab, categoryId }: Props) {
  const live = isProductAccessLive(hub.menuAccess);
  const qr = useRef<HTMLDivElement>(null);
  const link = useShare(hub);
  const place = hub.copy.productName;
  return (
    <aside aria-label="Guest preview" className={cn(card, 'flex flex-col gap-3 p-4')}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px]/[22px] font-semibold">Guest preview</h2>
          <p className="text-[13px]/[19px] text-muted">
            {hub.canManage ? 'Guest view — add items here for counter sale' : 'What your customers see'}
          </p>
        </div>
        {live ? <StatusPill variant="live" /> : <StatusPill variant="pending" label="Locked" />}
      </div>
      {!live ? <Locked hub={hub} /> : <>
        <GuestMenu hub={hub} tab={tab} categoryId={categoryId} compact />
        {tab !== 'qr' && <>
          <div className="grid grid-cols-2 gap-2 [&>button]:px-1.5! [&>button]:whitespace-nowrap">
            <Button variant="secondary" aria-label={`Share ${place.toLowerCase()}`} onClick={link.share}><Share2 aria-hidden /><span className="truncate">{place.length > 6 ? 'Share' : `Share ${place.toLowerCase()}`}</span></Button>
            <Button variant="secondary" onClick={() => downloadQrPng(qr.current, qrName(hub))}><QrCode aria-hidden />Download QR</Button>
          </div>
          <div hidden ref={qr}><QrCodePreview value={hub.publicUrl} size={256} /></div>
          <div className="flex flex-col gap-1.5">
            <span className={labelText}>{place} link</span>
            <div className="flex h-10 items-center rounded-lg border border-(--color-control-border) pr-0.5 pl-3">
              <a href={hub.publicPath} target="_blank" rel="noreferrer" title={hub.publicUrl} className="min-w-0 flex-1 truncate text-ink hover:underline">{displayUrl(hub)}</a>
              <IconButton variant="ghost" aria-label={link.copied ? 'Link copied' : `Copy ${place.toLowerCase()} link`} onClick={link.copy}>{link.icon}</IconButton>
            </div>
          </div>
          {link.status}
        </>}
      </>}
    </aside>
  );
}

/** Full-screen phone preview. */
export function MobilePreview({ hub, tab, categoryId, onClose }: Props & { onClose: () => void }) {
  const live = isProductAccessLive(hub.menuAccess);
  const link = useShare(hub);
  return (
    <div data-hide-nav className="[&>header]:mb-0!">
      <MobileHeader close title="Guest preview" onBack={onClose}
        actions={<span className="mr-2">{live ? <StatusPill variant="live" /> : <StatusPill variant="pending" label="Locked" />}</span>} />
      {live ? <>
        <div className="-mx-4 bg-white"><GuestMenu hub={hub} tab={tab} categoryId={categoryId} compact={false} /></div>
        {link.status}
        <MobileActionBar hideNav>
          <Button variant="secondary" onClick={link.copy}>{link.icon}{link.copied ? 'Copied' : 'Copy link'}</Button>
          <Button onClick={link.share}><Share2 aria-hidden />Share {hub.copy.productName.toLowerCase()}</Button>
        </MobileActionBar>
      </> : <div className={cn(card, 'mt-4')}><Locked hub={hub} /></div>}
    </div>
  );
}

function SlugDialog({ hub, refresh, onClose }: { hub: Hub; refresh: (message?: string) => Promise<void>; onClose: () => void }) {
  const id = useId();
  const [slug, setSlug] = useState(hub.slug);
  const { busy, error, run } = useMutation();
  const dirty = slug.trim() !== hub.slug;
  return (
    <CatalogDialog sheet title="Change link" busy={busy} dirty={dirty} error={error} onClose={onClose}
      submit={{ form: id, label: 'Save link', disabled: !dirty || !slug.trim() }}>
      <form id={id} className="flex flex-col gap-3" onSubmit={(e) => {
        e.preventDefault();
        if (!dirty || !slug.trim()) return;
        void run(async () => {
          await api(`${menuBase(hub)}?compact=1`, { method: 'PATCH', body: { slug: slug.trim() } });
          await refresh('Link updated');
          onClose();
        }, 'Couldn’t save this link. Please retry.');
      }}>
        <Field label="Link name" required minLength={2} maxLength={80} data-autofocus value={slug} disabled={busy} onChange={(e) => setSlug(e.target.value)} />
        <Alert variant="warning">Changing the link may stop previously printed QR codes from working.</Alert>
      </form>
    </CatalogDialog>
  );
}

const tile = (icon: ReactNode) => <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-paper text-body [&>svg]:size-[18px]">{icon}</span>;

export function CatalogPublishing({ hub, refresh, onPreview }: { hub: Hub; refresh: (message?: string) => Promise<void>; onPreview: () => void }) {
  const mobile = useIsMobile();
  const qr = useRef<HTMLDivElement>(null);
  const link = useShare(hub);
  const [editing, setEditing] = useState(false);
  const live = isProductAccessLive(hub.menuAccess);
  const place = hub.copy.productName.toLowerCase();
  const download = () => downloadQrPng(qr.current, qrName(hub));
  const code = <div ref={qr} className="shrink-0"><QrCodePreview value={hub.publicUrl} size={mobile ? 190 : 198} label={`${hub.copy.productName} QR code`} /></div>;
  const ghostLink = 'inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 font-semibold text-body hover:bg-line/60';

  return <>
    {!live ? <div className={card}><Locked hub={hub} /></div> : mobile ? <>
      <section className={cn(card, 'flex flex-col items-center gap-4 p-4')}>
        {code}
        <div className="w-full text-center">
          <h2 className="text-lg/6 font-semibold">Your {place} link</h2>
          <p className="text-sm text-muted select-all">{displayUrl(hub)}</p>
        </div>
        <Button className="w-full" onClick={link.share}><Share2 aria-hidden />Share {place}</Button>
        <div className="grid w-full grid-cols-2 gap-2">
          <Button variant="secondary" onClick={link.copy}>{link.icon}{link.copied ? 'Copied' : 'Copy link'}</Button>
          <Button variant="secondary" onClick={onPreview}><Eye aria-hidden />Preview</Button>
        </div>
        {link.status}
      </section>
      <ul className={cn(card, 'divide-y divide-line overflow-hidden text-[15px]/[22px]')}>
        <ListRow leading={tile(<Download />)} title="Download QR" onClick={download} />
        <ListRow leading={tile(<Printer />)} title="Print standee" to="/app/qr" />
        <ListRow leading={tile(<ExternalLink />)} title={`Open ${place}`} onClick={() => window.open(hub.publicPath, '_blank', 'noopener')} />
        {hub.canManage && <ListRow leading={tile(<Pencil />)} title="Change link" onClick={() => setEditing(true)} />}
      </ul>
    </> : (
      <section className={cn(card, 'flex flex-col gap-5 p-5')}>
        <div className="flex flex-wrap items-center gap-6">
          {code}
          <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
            <div>
              <h2 className="text-lg/[26px] font-semibold">Share your {place}</h2>
              <p className="text-muted">Guests scan to browse{hub.menuCartEnabled ? ' and order' : ''}. Price changes show up straight away.</p>
            </div>
            <Field label={`${hub.copy.productName} link`} hideLabel readOnly value={displayUrl(hub)} onFocus={(e) => e.target.select()} inputClassName="md:min-h-11!" />
            <div className="flex flex-wrap gap-2 [&>button]:min-h-11!">
              <Button onClick={link.share}><Share2 aria-hidden />Share {place}</Button>
              <Button variant="secondary" onClick={link.copy}>{link.icon}{link.copied ? 'Copied' : 'Copy link'}</Button>
            </div>
            {link.status}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1 border-t border-line pt-4">
          <Button variant="ghost" onClick={download}><Download aria-hidden />Download QR</Button>
          <Link to="/app/qr" className={ghostLink}><Printer size={16} aria-hidden />Print standee</Link>
          <a href={hub.publicPath} target="_blank" rel="noreferrer" className={ghostLink}><ExternalLink size={16} aria-hidden />Open {place}</a>
          {hub.canManage && <Button variant="ghost" onClick={() => setEditing(true)}><Pencil aria-hidden />Change link</Button>}
        </div>
      </section>
    )}
    {hub.canManage && (
      <Panel flush title="Guest page look">
        <div className="divide-y divide-line [&>div]:p-4 md:[&>div]:px-5">
          <CatalogBannerUpload locationId={hub.locationId} bannerUrl={hub.catalogBannerUrl ?? null} onUpdated={refresh} />
          <QuickCommerceCatalogLayoutSettings locationId={hub.locationId} initial={hub} onSaved={(m) => void refresh(m)} />
          {!live && <div><Button variant="secondary" onClick={() => setEditing(true)}><Pencil aria-hidden />Change link</Button></div>}
        </div>
      </Panel>
    )}
    {editing && <SlugDialog hub={hub} refresh={refresh} onClose={() => setEditing(false)} />}
  </>;
}

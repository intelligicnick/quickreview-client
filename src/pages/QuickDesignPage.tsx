import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { History, MessageCircle, Palette, Pencil, Sparkles } from 'lucide-react';
import { api, apiBlob, ApiError } from '../lib/api';
import { cn } from '../lib/cn';
import { compositedPosterBlob, downloadBlob, type ExportAspect } from '../lib/design-export';
import { formatIndianPhone } from '../lib/format-phone';
import { useLocationContext, type LocationOption } from '../lib/location-context';
import type { Location } from '../lib/types';
import { PageHeader } from '../components/PageHeader';
import { Alert, Button, Dialog, EmptyState, ErrorState, IconButton, LoadingState, MobileActionBar, MobileHeader, ProgressBar, Segmented, useIsMobile } from '../components/ui';
import { Chips, Group, MoodPicker } from '../components/design/controls';
import { DesignHistory } from '../components/design/DesignHistory';
import { DesktopExport, MobileExport, type ShareTarget } from '../components/design/ExportActions';
import { DesktopOfferFields, MobileOfferFields } from '../components/design/OfferFields';
import { PosterCanvas, type PosterArt } from '../components/design/PosterCanvas';
import {
  asAspect, composeOffer, DEFAULT_ASPECT_RATIOS, DEFAULT_LOOK, draftFromPoster, draftTheme, festivalLookId, festivalOf,
  hasOffer, posterText, PURPOSES, resolveTheme, type Draft, type FestivalChoice, type Hub, type Poster, type PreviewTheme, type Template,
} from '../components/design/options';

export { buildOfferLine } from '../components/design/options';

const DESCRIPTION = 'Pick a purpose, a mood and an offer. We make the poster.';
const errorText = (err: unknown, fallback: string) => (err instanceof ApiError && err.message) || fallback;
const card = 'rounded-xl border border-line bg-white';

export function QuickDesignPage() {
  const { selected, loading } = useLocationContext();
  if (selected) return <Studio key={selected.id} location={selected} />;
  return (
    <Frame>
      {loading ? <LoadingState label="Loading QuickDesign" />
        : <EmptyState icon={<Palette />} title="Choose a business" description="Select a location to design posters." />}
    </Frame>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div>
      <PageHeader title="QuickDesign" mobileTitle="QuickDesign" description={DESCRIPTION} />
      <div className={cn(card, 'md:mt-6 [&>div]:border-0')}>{children}</div>
    </div>
  );
}

type Notice = { variant: 'error' | 'info' | 'success'; text: string };

function Studio({ location }: { location: LocationOption }) {
  const path = `/api/locations/${location.id}/quickdesign`;
  const mobile = useIsMobile();
  const [hub, setHub] = useState<Hub | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<Record<string, string>>({});
  const imageCache = useRef<Record<string, string>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  // The mood isn't stored by the API; remember it for posters made in this session.
  const [made, setMade] = useState<Record<string, { draft: Draft; theme: PreviewTheme }>>({});
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fromHistory, setFromHistory] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    template: 'festival', look: 'festival-gold', moodOverride: false, picture: 'photos', aspectRatio: '9:16',
    festival: 'Diwali', customFestival: '', offerKind: 'percent', offerValue: 20, appliesTo: 'everything',
    customLine: '', prompt: '', includeBusinessName: true, includePhone: true, businessName: location.name, phoneNumber: '',
  });

  const noticeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [notice]);

  const set = (changes: Partial<Draft>) => setDraft((d) => ({ ...d, ...changes }));
  /** Editing the form on desktop returns from a finished poster to the live preview. */
  const change = (changes: Partial<Draft>) => {
    set(changes);
    if (!mobile) {
      setActiveId(null);
      setStep(1);
    }
  };

  function selectTemplate(template: Template) {
    if (template === draft.template) return;
    change({ template, look: DEFAULT_LOOK[template], moodOverride: false, customLine: '', ...(template === 'festival' ? { festival: 'Diwali' as const } : {}) });
  }
  function selectFestival(festival: FestivalChoice) {
    // On phones the mood is picked a step earlier, so keep an explicit choice.
    if (mobile && draft.moodOverride) return set({ festival });
    change({ festival, moodOverride: false, ...(festival !== 'Other' ? { look: festivalLookId(festival) } : {}) });
  }

  async function loadImage(id: string) {
    if (imageCache.current[id]) return;
    const url = URL.createObjectURL(await apiBlob(`${path}/posters/${id}/image`));
    imageCache.current = { ...imageCache.current, [id]: url };
    setImages(imageCache.current);
  }

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    void (async () => {
      try {
        const [data, details] = await Promise.all([api<Hub>(path), api<Location>(`/api/locations/${location.id}`)]);
        if (cancelled) return;
        setHub(data);
        set({ businessName: details.name, phoneNumber: formatIndianPhone(details.phone) });
        for (const poster of data.posters) {
          if (cancelled) return;
          await loadImage(poster.id).catch(() => undefined);
        }
      } catch (err) {
        if (!cancelled) setLoadError(errorText(err, 'Check your connection and try again.'));
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Studio is keyed by location
  }, [path, attempt]);

  useEffect(() => () => {
    Object.values(imageCache.current).forEach((url) => URL.revokeObjectURL(url));
    imageCache.current = {};
  }, []);

  if (!hub) {
    return (
      <Frame>
        {loadError ? <ErrorState title="QuickDesign didn’t load" description={loadError} onRetry={() => setAttempt((n) => n + 1)} />
          : <LoadingState label="Loading QuickDesign" rows={4} />}
      </Frame>
    );
  }

  const options = hub.options.aspectRatios ?? DEFAULT_ASPECT_RATIOS;
  const { quota } = hub;
  const monthlyLeft = Math.max(0, quota.monthlyLimit - quota.monthlyUsed);
  const dailyLeft = Math.max(0, quota.dailyLimit - quota.dailyUsed);
  const quotaText = `${monthlyLeft} of ${quota.monthlyLimit} left this month`;
  const dailyText = `${dailyLeft} of ${quota.dailyLimit} today`;

  const festival = festivalOf(draft);
  const offer = composeOffer(draft);
  const theme = draftTheme(draft);
  const missing = draft.template === 'custom' && draft.prompt.trim().length < 2 ? 'Describe your poster to continue.'
    : draft.template === 'festival' && festival.length < 2 ? 'Enter your event name to continue.' : null;

  const contact = (d: Draft) => [
    d.includeBusinessName ? d.businessName.trim() || location.name : null,
    d.includePhone ? d.phoneNumber.trim() || null : null,
  ] as const;

  function artFor(poster: Poster, ratio = asAspect(poster.aspectRatio)): PosterArt {
    const source = made[poster.id];
    return {
      ratio,
      imageUrl: images[poster.id],
      text: posterText(poster.template, poster.festival ?? '', poster.offerText ?? '', ...contact(source?.draft ?? draft)),
      theme: source?.theme ?? resolveTheme(poster.template, poster.festival ?? ''),
    };
  }

  const active = hub.posters.find((p) => p.id === activeId) ?? null;
  const art: PosterArt = active ? artFor(active, draft.aspectRatio) : {
    ratio: draft.aspectRatio,
    text: posterText(draft.template, festival, offer, ...contact(draft)),
    theme,
    lamp: draft.template === 'festival' && festival === 'Diwali',
  };

  function goTo(next: 1 | 2 | 3) {
    setStep(next);
    setNotice(null);
    window.scrollTo(0, 0);
  }

  async function generate() {
    setBusy(true);
    setNotice(null);
    setActiveId(null);
    const snapshot = draft;
    try {
      const result = await api<{ poster: Poster; quota: Hub['quota'] }>(`${path}/generate`, {
        method: 'POST',
        body: {
          template: draft.template,
          look: draft.look,
          picture: draft.picture,
          aspectRatio: draft.aspectRatio,
          offerText: offer.slice(0, 120) || undefined,
          festival: draft.template === 'festival' ? festival || undefined : undefined,
          prompt: draft.template === 'custom' ? draft.prompt : undefined,
          includeBusinessName: draft.includeBusinessName,
          includePhone: draft.includePhone,
          businessName: draft.businessName.trim() || undefined,
          phoneNumber: draft.phoneNumber.trim() || undefined,
        },
      });
      const { poster } = result;
      setHub((prev) => prev && { ...prev, posters: [poster, ...prev.posters], quota: result.quota });
      setMade((prev) => ({ ...prev, [poster.id]: { draft: snapshot, theme } }));
      await loadImage(poster.id);
      setActiveId(poster.id);
      setFromHistory(false);
      setStep(3);
      if (mobile) window.scrollTo(0, 0);
    } catch (err) {
      setNotice({ variant: 'error', text: errorText(err, 'Could not generate poster. Try again.') });
    } finally {
      setBusy(false);
    }
  }

  async function remove(poster: Poster) {
    try {
      await api(`${path}/posters/${poster.id}`, { method: 'DELETE' });
    } catch (err) {
      setNotice({ variant: 'error', text: errorText(err, 'Could not delete this poster.') });
      return;
    }
    setHub((prev) => prev && { ...prev, posters: prev.posters.filter((row) => row.id !== poster.id) });
    const { [poster.id]: url, ...rest } = imageCache.current;
    if (url) URL.revokeObjectURL(url);
    imageCache.current = rest;
    setImages(rest);
    if (activeId === poster.id) {
      setActiveId(null);
      if (step === 3) setStep(1);
    }
  }

  function openPoster(poster: Poster) {
    setActiveId(poster.id);
    set({ aspectRatio: asAspect(poster.aspectRatio) });
    setNotice(null);
    setHistoryOpen(false);
    setFromHistory(true);
    setStep(3);
    if (mobile) window.scrollTo(0, 0);
    loadImage(poster.id).catch(() => setNotice({ variant: 'error', text: 'This poster’s image didn’t load. Try again.' }));
  }

  function edit() {
    if (active) setDraft((d) => made[active.id]?.draft ?? draftFromPoster(d, active));
    setActiveId(null);
    goTo(2);
  }

  async function exportPoster(poster: Poster, ratio: ExportAspect, mode: 'download' | 'share' | 'whatsapp', target?: ShareTarget) {
    const input = artFor(poster, ratio);
    if (!input.imageUrl) return;
    setNotice(null);
    try {
      const blob = await compositedPosterBlob({ ...input, imageUrl: input.imageUrl });
      const filename = `quickdesign-${poster.id.slice(0, 8)}-${ratio.replace(':', 'x')}.png`;
      if (mode !== 'download') {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: 'QuickDesign story' });
            return;
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') return;
          }
        }
        if (mode === 'whatsapp') return openWhatsApp();
        setNotice({ variant: 'info', text: `Poster downloaded. Open ${target ?? 'the app you want'} to post it.` });
      }
      downloadBlob(blob, filename);
    } catch {
      setNotice({ variant: 'error', text: 'Could not export this poster. Try again.' });
    }
  }

  function openWhatsApp() {
    const line = active ? active.offerText : offer;
    const text = encodeURIComponent([art.text.businessName, line, art.text.phone].filter(Boolean).join(' · '));
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  }

  /** Phones can hand the image itself to WhatsApp; otherwise fall back to the text link. */
  function shareOnWhatsApp() {
    const probe = new File([''], 'poster.png', { type: 'image/png' });
    if (active && art.imageUrl && navigator.canShare?.({ files: [probe] })) void exportPoster(active, draft.aspectRatio, 'whatsapp');
    else openWhatsApp();
  }

  const exportProps = {
    disabled: !active || !art.imageUrl || busy,
    options,
    onDownload: (ratio: ExportAspect) => { if (active) void exportPoster(active, ratio, 'download'); },
    onShare: (target?: ShareTarget) => { if (active) void exportPoster(active, draft.aspectRatio, 'share', target); },
  };
  const history = (showAll?: boolean) => (
    <DesignHistory posters={hub.posters} images={images} options={options} activeId={activeId} showAll={showAll}
      onOpen={openPoster} onDownload={(p) => void exportPoster(p, asAspect(p.aspectRatio), 'download')} onDelete={remove} />
  );
  const noticeBox = notice && <div ref={noticeRef}><Alert variant={notice.variant}>{notice.text}</Alert></div>;
  const generateButton = (className?: string) => hub.designUnlocked ? (
    <Button className={className} disabled={Boolean(missing)} loading={busy} onClick={() => void generate()}>
      {!busy && <Sparkles aria-hidden />}
      {busy ? 'Generating your design…' : 'Generate design'}
    </Button>
  ) : <Link to="/app/subscription" className={cn('ui-btn ui-btn-primary', className)}>Select a plan</Link>;
  const hint = missing && hub.designUnlocked && <p className="text-center text-[13px]/[19px] text-muted">{missing}</p>;
  const purpose = (
    <Group label="What’s it for?">
      <Chips label="What’s it for?" value={draft.template} options={PURPOSES} onChange={selectTemplate} />
    </Group>
  );
  const mood = (
    <MoodPicker look={draft.look} onLook={(look) => change({ look, moodOverride: true })}
      picture={draft.picture} onPicture={(picture) => change({ picture })} />
  );
  const fields = { draft, set: change, onFestival: selectFestival };

  if (mobile) {
    const current = step === 3 && !active ? 2 : step;
    const sizeLabel = options.find((o) => o.id === draft.aspectRatio)?.label ?? draft.aspectRatio;
    const leave = () => { setActiveId(null); goTo(1); };
    return (
      <div>
        <MobileHeader
          title={current === 3 ? 'Your poster' : 'New poster'}
          subtitle={current === 3 ? sizeLabel : current === 2 ? `${quotaText} · ${dailyText}` : quotaText}
          back={current === 1 ? '/app/more' : undefined}
          onBack={current === 2 ? () => goTo(1) : current === 3 ? (fromHistory ? leave : edit) : undefined}
          actions={current === 1 && (
            <IconButton variant="ghost" aria-label="History" onClick={() => { setNotice(null); setHistoryOpen(true); }}><History aria-hidden /></IconButton>
          )}
        />
        <div className="mt-4 flex flex-col gap-4">
          <div role="img" aria-label={`Step ${current} of 3`} className="flex gap-1.5">
            {[1, 2, 3].map((n) => <span key={n} className={cn('h-1 flex-1 rounded-full', n <= current ? 'bg-brand' : 'bg-(--color-control-border)')} />)}
          </div>
          {current === 1 && <>{purpose}{mood}</>}
          {current === 2 && (
            <>
              <MobileOfferFields {...fields} options={options} />
              {hint}
              {noticeBox}
            </>
          )}
          {current === 3 && (
            <>
              <div className="flex justify-center">
                <PosterCanvas art={art} className={draft.aspectRatio === '9:16' ? 'w-[min(288px,max(200px,calc((100dvh-280px)*0.5625)))]' : 'w-full max-w-[358px]'} />
              </div>
              <MobileExport {...exportProps} />
              {noticeBox}
            </>
          )}
        </div>
        <MobileActionBar hideNav>
          {current === 1 && <Button onClick={() => goTo(2)}>{hasOffer(draft.template) ? 'Next: your offer' : 'Next: details'}</Button>}
          {current === 2 && generateButton()}
          {current === 3 && (
            <>
              <Button variant="secondary" onClick={edit}><Pencil aria-hidden />Edit</Button>
              <Button className="grow-[2.2]! whitespace-nowrap" onClick={shareOnWhatsApp}><MessageCircle aria-hidden />Share on WhatsApp</Button>
            </>
          )}
        </MobileActionBar>
        <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} title="History">
          <div className="-mx-4">
            {notice && <div className="px-4 pb-2">{noticeBox}</div>}
            {history(true)}
          </div>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="QuickDesign"
        description={DESCRIPTION}
        actions={
          <div className="w-[270px] max-w-full">
            <div className="flex items-center gap-3 text-[13px]/[19px]">
              <p className="flex-1 font-medium text-body">{quotaText}</p>
              <p className="text-muted">{dailyText}</p>
            </div>
            <ProgressBar className="mt-1.5" value={monthlyLeft} max={quota.monthlyLimit} aria-label={`${monthlyLeft} of ${quota.monthlyLimit} designs left`} />
          </div>
        }
      />
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Poster options" className={cn(card, 'flex min-w-0 flex-[1.5_1_520px] flex-col gap-5 p-5')}>
          {purpose}
          {mood}
          <hr className="border-line" />
          <DesktopOfferFields {...fields} />
        </section>
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-6">
          <section className={cn(card, 'flex flex-col gap-4 p-5')}>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="flex-1 text-sm font-semibold">{active ? 'Your poster' : 'Live preview'}</h2>
              {active && <Button variant="link" onClick={() => { setActiveId(null); setNotice(null); }}>Back to live preview</Button>}
              <Segmented aria-label="Size" className="[&>button]:min-h-[26px]" value={draft.aspectRatio}
                onChange={(aspectRatio) => set({ aspectRatio })} options={options.map(({ id }) => ({ id, label: id }))} />
            </div>
            <div className="flex justify-center rounded-lg bg-paper p-4">
              <PosterCanvas art={art} className={cn(draft.aspectRatio === '9:16' ? 'w-[236px]' : 'w-[320px]', busy && 'opacity-50 motion-safe:animate-pulse')} />
            </div>
            {generateButton('min-h-11! text-[15px]!')}
            {hint}
            {noticeBox}
            <DesktopExport {...exportProps} onWhatsApp={openWhatsApp} />
            {!active && !busy && <p className="-mt-2 text-center text-xs/[17px] text-muted">Download and sharing unlock after you generate.</p>}
          </section>
          <section className={cn(card, 'overflow-hidden')}>
            <h2 className="border-b border-line px-4 py-3 text-sm font-semibold">History</h2>
            {history()}
          </section>
        </div>
      </div>
    </div>
  );
}

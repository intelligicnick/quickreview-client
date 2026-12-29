import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Plus,
  Printer,
  Trash2,
  User,
} from 'lucide-react';
import { LockedQrGate } from '../components/LockedQrGate';
import { PageHeader } from '../components/PageHeader';
import { QrCodePreview } from '../components/QrCodePreview';
import { Button } from '../components/ui/Button';
import { FormSaveBar } from '../components/ui/FormSaveBar';
import { isSnapshotEqual, snapshotJson } from '../lib/form-snapshot';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Segmented } from '../components/ui/Segmented';
import { StatTile } from '../components/ui/StatTile';
import { StatusPill } from '../components/ui/StatusPill';
import { Switch } from '../components/ui/Switch';
import { Tabs } from '../components/ui/Tabs';
import { ReviewGrowthCard, type ReviewGrowthData } from '../components/review/ReviewGrowthCard';
import { ReviewGuestPreview } from '../components/review/ReviewGuestPreview';
import { api, ApiError } from '../lib/api';
import { isProductAccessLive, productAccessGateReason } from '../lib/product-access';
import { formatIndianPhone } from '../lib/format-phone';
import { useLocationContext } from '../lib/location-context';
import { qrAppearanceFromContrib, whatsappSharesFromContrib } from '../lib/plugins/contrib';
import { usePluginContrib } from '../lib/plugins/usePluginContrib';

type Tab = 'qr' | 'stats' | 'inbox' | 'settings';
type InboxFilter = 'open' | 'all';
type ReviewTone = 'friendly' | 'professional' | 'short';

type Summary = {
  reviewCode: string;
  publicPath: string;
  publicUrl: string;
  googlePlaceId: string | null;
  googleReviewUrl: string | null;
  reviewUnlocked: boolean;
  reviewAccess: {
    unlocked: boolean;
    status: string;
    endDate: string | null;
  };
  aiKeywords: string[];
  aiReviewQuestions: string[];
  guestReviewQuestions: string[];
  businessCategory: string | null;
  suggestedReviewAi: {
    label: string;
    questions: string[];
    keywords: string[];
  };
  askUnhappyPhone?: boolean;
  stats: {
    pageViews: number;
    stars: number;
    privateFeedback: number;
    googleOpens: number;
  };
};

type InboxItem = {
  id: string;
  stars: number | null;
  message: string | null;
  guestPhone: string | null;
  createdAt: string;
};

function inboxForFilter(items: InboxItem[], _filter: InboxFilter): InboxItem[] {
  return items;
}

function aiSettingsPayload(questions: string[], keywords: string[], askUnhappyPhone: boolean) {
  return {
    questions: questions.map((q) => q.trim()).filter(Boolean),
    keywords: [...keywords],
    askUnhappyPhone,
  };
}

const BTN_SECONDARY =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-brand/30';
const BTN_PRIMARY =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark';

function formatInboxWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function downloadQrPng(container: HTMLElement | null, filename: string) {
  const svg = container?.querySelector('svg');
  if (!svg) return;
  const serialized = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  const svgUrl = URL.createObjectURL(new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' }));
  img.onload = () => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${filename}.png`;
      anchor.click();
      URL.revokeObjectURL(url);
    });
    URL.revokeObjectURL(svgUrl);
  };
  img.src = svgUrl;
}

function InboxStars({ stars }: { stars: number }) {
  const value = Math.min(5, Math.max(0, stars));
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value;
        return (
          <span
            key={n}
            className={`text-lg leading-none ${filled ? 'text-orange-400' : 'text-slate-200'}`}
            aria-hidden
          >
            ★
          </span>
        );
      })}
    </div>
  );
}

function buildTabs(): { id: Tab; label: string }[] {
  return [
    { id: 'qr', label: 'QR & link' },
    { id: 'stats', label: 'Analytics' },
    { id: 'inbox', label: 'Inbox' },
    { id: 'settings', label: 'AI settings' },
  ];
}

function reviewShareWhatsAppUrl(publicUrl: string): string {
  return `https://wa.me/?text=${encodeURIComponent(publicUrl)}`;
}

export function QuickReviewPage() {
  const { selected } = useLocationContext();
  const pluginContrib = usePluginContrib(selected?.businessId, 'quickreview.qr', selected?.id);
  const qrAppearance = qrAppearanceFromContrib(pluginContrib);
  const pluginWhatsappShares = whatsappSharesFromContrib(pluginContrib);
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTabState] = useState<Tab>(() => {
    const t = searchParams.get('tab');
    if (t === 'stats' || t === 'inbox' || t === 'settings') return t;
    return 'qr';
  });

  function setTab(next: Tab) {
    setTabState(next);
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (next === 'qr') p.delete('tab');
        else p.set('tab', next);
        return p;
      },
      { replace: true },
    );
  }

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'stats' || t === 'inbox' || t === 'settings') setTabState(t);
    else if (!t) setTabState('qr');
  }, [searchParams]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [keywordDraft, setKeywordDraft] = useState('');
  const [reviewTone, setReviewTone] = useState<ReviewTone>('friendly');
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [statsRange, setStatsRange] = useState<'7' | '30' | '90' | 'all'>('30');
  const [reviewGrowth, setReviewGrowth] = useState<ReviewGrowthData | null>(null);
  const [reviewGrowthError, setReviewGrowthError] = useState<string | null>(null);
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('open');
  const [linkCopied, setLinkCopied] = useState(false);
  const [askUnhappyPhone, setAskUnhappyPhone] = useState(true);
  const [settingsSnapshot, setSettingsSnapshot] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selected) {
      setSummary(null);
      setInbox([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [hub, items] = await Promise.all([
          api<Summary>(`/api/locations/${selected.id}/quickreview`),
          api<InboxItem[]>(`/api/locations/${selected.id}/inbox`),
        ]);
        if (!cancelled) {
          setSummary(hub);
          setInbox(items);
          const qs =
            (hub.aiReviewQuestions?.length ? hub.aiReviewQuestions : hub.guestReviewQuestions) ?? [];
          const nextQuestions = qs.length ? [...qs] : ['What did you like most about working with us?'];
          const nextKeywords = [...(hub.aiKeywords ?? [])];
          const nextAsk = hub.askUnhappyPhone ?? true;
          setQuestions(nextQuestions);
          setKeywords(nextKeywords);
          setAskUnhappyPhone(nextAsk);
          setSettingsSnapshot(snapshotJson(aiSettingsPayload(nextQuestions, nextKeywords, nextAsk)));
          setError(null);
          setSettingsMsg(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load QuickReview');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selected]);

  useEffect(() => {
    if (!selected || tab !== 'stats') {
      setReviewGrowth(null);
      setReviewGrowthError(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const growth = await api<ReviewGrowthData>(
          `/api/locations/${selected.id}/quickreview/review-growth?range=${statsRange}`,
        );
        if (!cancelled) {
          setReviewGrowth(growth);
          setReviewGrowthError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setReviewGrowth(null);
          setReviewGrowthError(err instanceof ApiError ? err.message : 'Could not load review growth');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selected, tab, statsRange]);

  const filteredInbox = inboxForFilter(inbox, inboxFilter);

  const settingsPristine = useMemo(() => {
    if (!settingsSnapshot) return true;
    return isSnapshotEqual(
      settingsSnapshot,
      snapshotJson(aiSettingsPayload(questions, keywords, askUnhappyPhone)),
    );
  }, [settingsSnapshot, questions, keywords, askUnhappyPhone]);

  function resetSettingsDraft() {
    if (!settingsSnapshot) {
      resetSettingsDraftFromSummary();
      return;
    }
    const snap = JSON.parse(settingsSnapshot) as ReturnType<typeof aiSettingsPayload>;
    setQuestions(snap.questions.length ? snap.questions : ['What did you like most about working with us?']);
    setKeywords(snap.keywords);
    setKeywordDraft('');
    setAskUnhappyPhone(snap.askUnhappyPhone);
    setSettingsMsg(null);
  }

  function resetSettingsDraftFromSummary() {
    if (!summary) return;
    const qs =
      (summary.aiReviewQuestions?.length ? summary.aiReviewQuestions : summary.guestReviewQuestions) ??
      [];
    setQuestions(qs.length ? [...qs] : ['What did you like most about working with us?']);
    setKeywords([...(summary.aiKeywords ?? [])]);
    setKeywordDraft('');
    setAskUnhappyPhone(summary.askUnhappyPhone ?? true);
    setSettingsMsg(null);
  }

  async function saveAiSettings() {
    if (!selected || settingsPristine) return;
    const reviewQuestions = questions.map((q) => q.trim()).filter(Boolean);
    setSettingsSaving(true);
    try {
      await api(`/api/locations/${selected.id}/quickreview/settings`, {
        method: 'PATCH',
        body: { keywords, reviewQuestions, askUnhappyPhone },
      });
      const hub = await api<Summary>(`/api/locations/${selected.id}/quickreview`);
      setSummary(hub);
      const qs =
        (hub.aiReviewQuestions?.length ? hub.aiReviewQuestions : hub.guestReviewQuestions) ?? [];
      const nextQuestions = qs.length ? [...qs] : reviewQuestions;
      const nextKeywords = [...(hub.aiKeywords ?? [])];
      const nextAsk = hub.askUnhappyPhone ?? true;
      setQuestions(nextQuestions);
      setKeywords(nextKeywords);
      setAskUnhappyPhone(nextAsk);
      setSettingsSnapshot(snapshotJson(aiSettingsPayload(nextQuestions, nextKeywords, nextAsk)));
      setSettingsMsg('AI settings saved');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save AI settings');
    } finally {
      setSettingsSaving(false);
    }
  }

  async function copyReviewLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      setLinkCopied(false);
    }
  }

  const planGate = summary?.reviewAccess ? productAccessGateReason(summary.reviewAccess) : 'inactive';
  const unlocked = summary?.reviewAccess ? isProductAccessLive(summary.reviewAccess) : false;
  const pageViews = summary?.stats.pageViews ?? 0;
  const googleOpens = summary?.stats.googleOpens ?? 0;
  const privateFeedback = summary?.stats.privateFeedback ?? 0;
  const googlePct = pageViews > 0 ? Math.round((googleOpens / pageViews) * 100) : 0;
  const leftWithoutFinishing = Math.max(0, pageViews - googleOpens - privateFeedback);
  const leftPct = pageViews > 0 ? (leftWithoutFinishing / pageViews) * 100 : 0;

  const tabItems = buildTabs().map((t) => ({
    id: t.id,
    label: t.label,
    badge:
      t.id === 'inbox' && inbox.length > 0 ? (
        <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">{inbox.length}</span>
      ) : undefined,
  }));

  return (
    <div>
      <PageHeader
        breadcrumb="Get customers / QuickReview"
        title="QuickReview"
        description="Guests can review you on Google or send private feedback at any rating."
        status={unlocked ? { variant: 'live' } : undefined}
        actions={
          summary && tab === 'stats' ? (
            <>
              <Button variant="secondary" size="sm" type="button" onClick={() => void copyReviewLink(summary.publicUrl)}>
                Copy review link
              </Button>
              <Button size="sm" type="button" onClick={() => downloadQrPng(qrWrapRef.current, 'review-qr')}>
                Download QR
              </Button>
            </>
          ) : undefined
        }
      />

      {!selected ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-6 text-center">
          <p className="font-semibold">Pick a location first</p>
          <p className="mt-1 text-sm text-muted">Import your shop from Google on the Dashboard.</p>
          <Link to="/app" className={`mt-4 ${BTN_PRIMARY}`}>
            Go to Dashboard
          </Link>
        </div>
      ) : null}

      {error ? <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      {selected && summary ? (
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <Tabs
              aria-label="QuickReview sections"
              value={tab}
              onChange={setTab}
              items={tabItems}
              className="max-sm:justify-between max-sm:gap-0 max-sm:[&>button]:min-h-11 max-sm:[&>button]:shrink max-sm:[&>button]:px-1 max-sm:[&>button]:text-xs"
            />

          {tab === 'qr' ? (
            <div className="mt-6 space-y-5">
              {!unlocked ? (
                <LockedQrGate
                  className="max-w-lg"
                  reason={planGate === 'expired' ? 'expired' : 'inactive'}
                />
              ) : (
                <>
                  <article className="overflow-hidden rounded-2xl border-2 border-brand/40 bg-white shadow-sm">
                    <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-start">
                      <div
                        ref={qrWrapRef}
                        className="flex shrink-0 justify-center rounded-xl border border-line bg-white p-3 sm:w-44"
                      >
                        <QrCodePreview
                          value={summary.publicUrl}
                          size={148}
                          label="Review QR code"
                          appearance={qrAppearance}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-bold">Your review QR &amp; link</h2>
                        <p className="mt-1 text-sm text-muted">
                          Print it on standees and bills, or share the link on WhatsApp and SMS.
                        </p>
                        <div className="mt-4 flex gap-2">
                          <input
                            readOnly
                            value={summary.publicUrl.replace(/^https?:\/\//, '')}
                            className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 py-2.5 font-mono text-sm"
                            aria-label="Review link"
                          />
                          <button
                            type="button"
                            onClick={() => void copyReviewLink(summary.publicUrl)}
                            className={BTN_PRIMARY}
                          >
                            {linkCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                            {linkCopied ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={BTN_SECONDARY}
                            onClick={() => downloadQrPng(qrWrapRef.current, 'review-qr')}
                          >
                            <Download className="h-4 w-4" />
                            Download PNG
                          </button>
                          <Link to="/app/marketplace" className={BTN_SECONDARY}>
                            <Printer className="h-4 w-4" />
                            Print standee
                          </Link>
                          <a
                            href={reviewShareWhatsAppUrl(summary.publicUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className={BTN_SECONDARY}
                          >
                            Share on WhatsApp
                          </a>
                          {pluginWhatsappShares.map((share) => (
                            <a
                              key={share.href}
                              href={share.href}
                              target="_blank"
                              rel="noreferrer"
                              className={BTN_SECONDARY}
                            >
                              {share.label}
                            </a>
                          ))}
                          <a href={summary.publicPath} target="_blank" rel="noreferrer" className={BTN_SECONDARY}>
                            <ExternalLink className="h-4 w-4" />
                            Open guest page ↗
                          </a>
                        </div>
                        <Link
                          to="/app/qr"
                          className="mt-4 inline-block text-sm font-semibold text-brand hover:text-brand-dark"
                        >
                          Manage all QR codes &amp; standees →
                        </Link>
                      </div>
                    </div>
                  </article>

                  <article className="rounded-2xl border border-line bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted" aria-hidden />
                          <h2 className="font-bold">Google review link</h2>
                        </div>
                        <p className="mt-0.5 text-sm text-muted">Where guests can post a public review</p>
                      </div>
                      {summary.googleReviewUrl ? <StatusPill variant="connected" /> : null}
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm">
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted">Business</span>
                        <input
                          readOnly
                          value={selected.businessName}
                          className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm"
                        />
                      </label>
                      <label className="block text-sm">
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted">Place ID</span>
                        <input
                          readOnly
                          value={summary.googlePlaceId ?? '—'}
                          className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2.5 font-mono text-xs"
                        />
                      </label>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {summary.googleReviewUrl ? (
                        <a
                          href={summary.googleReviewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={BTN_SECONDARY}
                        >
                          Test link
                        </a>
                      ) : null}
                      <Link
                        to={`/app/businesses/${selected.businessId}`}
                        className={summary.googleReviewUrl ? BTN_SECONDARY : BTN_PRIMARY}
                      >
                        Change business
                      </Link>
                    </div>
                  </article>

                  <section>
                    <h2 className="font-bold">How guests share feedback</h2>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-line bg-white p-4">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-orange text-sm font-bold">1–5</span>
                        <p className="mt-2 font-bold text-ink">Private → Inbox</p>
                        <p className="mt-1 text-sm text-muted">
                          Guests can send a message directly to your inbox.
                        </p>
                      </div>
                      <div className="rounded-2xl border border-line bg-white p-4">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-brand text-sm font-bold">1–5</span>
                        <p className="mt-2 font-bold text-ink">Public → Google</p>
                        <p className="mt-1 text-sm text-muted">
                          Guests post on Google. At 4–5 stars they can also edit an AI draft.
                        </p>
                      </div>
                    </div>
                  </section>
                </>
              )}
            </div>
          ) : null}

          {!unlocked && tab !== 'qr' ? (
            <p className="mt-4 text-sm text-muted">
              Review page is locked —{' '}
              <Link to="/app/subscription" className="font-semibold text-brand">select a plan</Link> on the QR
              &amp; link tab.
            </p>
          ) : null}

          {tab === 'stats' && unlocked ? (
            <div className="mt-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold">Performance</h2>
                <Segmented
                  aria-label="Date range"
                  value={statsRange}
                  onChange={setStatsRange}
                  options={[
                    { id: '7', label: '7 days' },
                    { id: '30', label: '30 days' },
                    { id: '90', label: '90 days' },
                    { id: 'all', label: 'All time' },
                  ]}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Page views', value: pageViews, hint: 'QR scans + link opens' },
                  {
                    label: 'Sent to Google',
                    value: googleOpens,
                    hint: `${googlePct}% of page views`,
                    accent: 'text-brand',
                  },
                  {
                    label: 'Private feedback',
                    value: privateFeedback,
                    hint: (
                      <>
                        In your inbox ·{' '}
                        <button type="button" className="font-semibold text-brand" onClick={() => setTab('inbox')}>
                          read it →
                        </button>
                      </>
                    ),
                    accent: 'text-orange',
                  },
                  {
                    label: 'Star taps',
                    value: summary.stats.stars,
                    hint: 'Counts every tap, incl. changes',
                  },
                ].map((card) => (
                  <StatTile
                    key={card.label}
                    label={card.label}
                    value={card.value.toLocaleString('en-IN')}
                    helper={card.hint}
                    accentClassName={card.accent}
                  />
                ))}
              </div>

              <article className="rounded-2xl border border-line bg-white p-5">
                <h3 className="font-bold">Guest funnel</h3>
                <p className="text-sm text-muted">Out of every guest who opened your page</p>
                <ul className="mt-5 space-y-4">
                  {[
                    { label: 'Opened review page', value: pageViews, pct: 100, bar: 'bg-ink' },
                    {
                      label: 'Went to Google',
                      value: googleOpens,
                      pct: pageViews > 0 ? (googleOpens / pageViews) * 100 : 0,
                      bar: 'bg-brand',
                    },
                    {
                      label: 'Private feedback',
                      value: privateFeedback,
                      pct: pageViews > 0 ? (privateFeedback / pageViews) * 100 : 0,
                      bar: 'bg-orange',
                    },
                    {
                      label: 'Left without finishing',
                      value: leftWithoutFinishing,
                      pct: leftPct,
                      bar: 'bg-muted',
                    },
                  ].map((row) => (
                    <li key={row.label}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold">{row.label}</span>
                        <span className="tabular-nums text-muted">
                          {row.pct < 100 && row.pct > 0 ? `${row.pct % 1 === 0 ? row.pct : row.pct.toFixed(1)}%` : row.pct === 100 ? '100%' : `${row.pct % 1 === 0 ? row.pct : row.pct.toFixed(1)}%`}{' '}
                          <span className="font-bold text-ink">· {row.value}</span>
                        </span>
                      </div>
                      <ProgressBar value={row.pct} max={100} barClassName={row.bar} className="mt-2" />
                    </li>
                  ))}
                </ul>
                {leftPct > 50 ? (
                  <p className="mt-4 rounded-[10px] bg-blue-50 px-3 py-2 text-sm text-brand-dark">
                    Most guests leave before tapping a star — try asking for feedback earlier in{' '}
                    <button type="button" className="font-semibold underline" onClick={() => setTab('settings')}>
                      AI settings
                    </button>
                    .
                  </p>
                ) : null}
              </article>

              {reviewGrowthError ? (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{reviewGrowthError}</p>
              ) : null}
              {reviewGrowth ? <ReviewGrowthCard data={reviewGrowth} /> : null}
            </div>
          ) : null}

          {tab === 'inbox' && unlocked ? (
            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold">Private feedback</h2>
                  <p className="text-sm text-muted">
                    Messages guests chose to share privately with your business.
                  </p>
                </div>
                <Segmented
                  aria-label="Inbox filter"
                  value={inboxFilter}
                  onChange={setInboxFilter}
                  options={[
                    { id: 'open', label: `Open · ${inbox.length}` },
                    { id: 'all', label: `All · ${inbox.length}` },
                  ]}
                />
              </div>

              {filteredInbox.length === 0 ? (
                <p className="mt-6 text-sm text-muted">No private feedback in this view yet.</p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {filteredInbox.map((item) => {
                    const stars = item.stars ?? 0;
                    return (
                      <li key={item.id} className="rounded-2xl border border-line bg-white p-4 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 gap-3">
                            <span
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper text-muted"
                              aria-hidden
                            >
                              <User className="h-5 w-5" />
                            </span>
                            <div>
                              <p className="font-semibold">Anonymous guest</p>
                              <p className="text-xs text-muted">
                                {formatInboxWhen(item.createdAt)} · via QR {summary.reviewCode}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <InboxStars stars={stars} />
                            <span className="rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                              Needs attention
                            </span>
                          </div>
                        </div>
                        <p className="mt-3 rounded-xl bg-paper px-3 py-2.5 text-[15px] leading-relaxed text-ink">
                          {item.message?.trim() ? `"${item.message.trim()}"` : '—'}
                        </p>
                        {item.guestPhone ? (
                          <p className="mt-4 text-sm">
                            <span className="text-muted">Phone · </span>
                            <a
                              href={`tel:+${item.guestPhone.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`}
                              className="font-semibold text-brand"
                            >
                              {formatIndianPhone(item.guestPhone)}
                            </a>
                          </p>
                        ) : (
                          <p className="mt-4 flex items-start gap-1.5 text-xs text-muted">
                            The guest didn&apos;t leave a phone number or email, so you can&apos;t contact them.
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {summary.askUnhappyPhone === false ? (
                <p className="mt-4 rounded-[10px] bg-blue-50 px-3 py-2 text-sm text-brand-dark">
                  Tip: ask for a phone number in{' '}
                  <button type="button" className="font-semibold underline" onClick={() => setTab('settings')}>
                    AI settings
                  </button>{' '}
                  so you can call guests back.
                </p>
              ) : null}
            </div>
          ) : null}

          {tab === 'settings' && unlocked ? (
            <div className="relative mt-6">
              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="font-bold">Review draft questions (4–5★)</h2>
                <ul className="mt-4 space-y-3">
                  {questions.map((q, index) => (
                    <li key={index} className="flex gap-2">
                      <span className="mt-2.5 w-5 shrink-0 text-sm font-bold text-muted">{index + 1}</span>
                      <div className="min-w-0 flex-1">
                        <input
                          className="w-full rounded-xl border border-line px-3 py-2.5 text-sm"
                          value={q}
                          onChange={(e) =>
                            setQuestions((prev) => prev.map((row, i) => (i === index ? e.target.value : row)))
                          }
                        />
                        <span
                          className={`mt-1 inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            index === 0 ? 'bg-brand/10 text-brand-dark' : 'bg-paper text-muted'
                          }`}
                        >
                          {index === 0 ? 'Required' : 'Optional'}
                        </span>
                      </div>
                      {questions.length > 1 ? (
                        <button
                          type="button"
                          className="mt-1 rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-700"
                          aria-label="Remove question"
                          onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== index))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {questions.length < 5 ? (
                  <button
                    type="button"
                    className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand"
                    onClick={() => setQuestions((prev) => [...prev, ''])}
                  >
                    <Plus className="h-4 w-4" />
                    Add question
                  </button>
                ) : null}
              </section>

              <section className="mt-5 rounded-2xl border border-line bg-white p-5">
                <h2 className="font-bold">Keywords AI may mention</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {keywords.map((word) => (
                    <span
                      key={word}
                      className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-3 py-1 text-sm"
                    >
                      {word}
                      <button
                        type="button"
                        className="text-muted hover:text-ink"
                        aria-label={`Remove ${word}`}
                        onClick={() => setKeywords((prev) => prev.filter((k) => k !== word))}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-sm"
                    placeholder="Type a keyword…"
                    value={keywordDraft}
                    onChange={(e) => setKeywordDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const next = keywordDraft.trim();
                        if (next && !keywords.includes(next)) setKeywords((prev) => [...prev, next]);
                        setKeywordDraft('');
                      }
                    }}
                  />
                  <button
                    type="button"
                    className={BTN_SECONDARY}
                    onClick={() => {
                      const next = keywordDraft.trim();
                      if (next && !keywords.includes(next)) setKeywords((prev) => [...prev, next]);
                      setKeywordDraft('');
                    }}
                  >
                    Add
                  </button>
                </div>
              </section>

              <section className="mt-5 rounded-2xl border border-line bg-white p-5">
                <h2 className="font-bold">Review tone</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Review tone">
                  {(
                    [
                      ['friendly', 'Friendly', 'Warm, conversational'],
                      ['professional', 'Professional', 'Polished, to the point'],
                      ['short', 'Short', '1–2 sentences'],
                    ] as const
                  ).map(([id, title, sub]) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={reviewTone === id}
                      onClick={() => setReviewTone(id)}
                      className={`rounded-2xl border p-4 text-left ${
                        reviewTone === id ? 'border-brand border-2 bg-white' : 'border-line bg-white'
                      }`}
                    >
                      <p className="font-bold">{title}</p>
                      <p className="mt-0.5 text-sm text-muted">{sub}</p>
                    </button>
                  ))}
                </div>
              </section>

              <section className="mt-5 rounded-2xl border border-line bg-white p-5">
                <h2 className="font-bold text-ink">Private feedback</h2>
                <div className="mt-3">
                  <Switch
                    id="ask-unhappy-phone"
                    checked={askUnhappyPhone}
                    onChange={setAskUnhappyPhone}
                    label={askUnhappyPhone ? 'Ask for a phone number' : 'Do not ask for phone'}
                  />
                </div>
              </section>

              <FormSaveBar
                className="mt-5"
                pristine={settingsPristine}
                busy={settingsSaving}
                onDiscard={resetSettingsDraft}
                onSave={() => void saveAiSettings()}
                saveLabel="Save changes"
              />
              {settingsMsg ? <p className="mt-2 text-sm text-brand-dark">{settingsMsg}</p> : null}
            </div>
          ) : null}
          </div>

          <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
            <ReviewGuestPreview locationName={selected.name} locked={!unlocked} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

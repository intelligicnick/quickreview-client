import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { ConnectCardShell, type ConnectCardLink, type ConnectCardProfile } from '../../components/connect/ConnectCardShell';
import { api, ApiError } from '../../lib/api';
import {
  GuestPlanBlocked,
  guestPlanBlockFromApiError,
  type GuestPlanBlockReason,
} from '../../components/GuestPlanBlocked';
import { downloadConnectVCard } from '../../lib/vcard';
import { BrandMark } from '../../components/BrandMark';
import { Alert, Button, ConfirmDialog, Dialog, ErrorState, Field, LoadingState } from '../../components/ui';

type PublicCard = ConnectCardProfile & { slug: string; links: ConnectCardLink[] };

const EMPTY_FORM = { name: '', phone: '', email: '', note: '' };

export function ConnectPage() {
  const { slug = '' } = useParams();
  const [card, setCard] = useState<PublicCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [planBlock, setPlanBlock] = useState<GuestPlanBlockReason | null>(null);
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadSent, setLeadSent] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const dirty = Object.values(form).some((value) => value.trim());

  useEffect(() => {
    let cancelled = false;
    setError(null);
    void (async () => {
      try {
        const data = await api<PublicCard>(`/api/public/c/${encodeURIComponent(slug)}`, { auth: false });
        if (!cancelled) {
          setCard(data);
          setPlanBlock(null);
        }
      } catch (err) {
        if (!cancelled) {
          setPlanBlock(guestPlanBlockFromApiError(err));
          setError(err instanceof ApiError ? err.message : 'This card is not available');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  async function submitLead(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setLeadError(null);
    try {
      await api(`/api/public/c/${encodeURIComponent(slug)}/leads`, {
        method: 'POST',
        auth: false,
        // The API rejects an empty string for the optional email.
        body: { ...form, email: form.email.trim() || undefined },
      });
      setLeadSent(true);
      setForm(EMPTY_FORM);
    } catch (err) {
      setLeadError(err instanceof ApiError ? err.message : 'Could not send. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (planBlock) {
    return <div className="merchant-theme"><GuestPlanBlocked reason={planBlock} detail={error} /></div>;
  }

  if (!card) {
    return (
      <main id="main-content" tabIndex={-1} className="merchant-theme flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper px-4">
        {error ? (
          <>
            <BrandMark />
            <div className="w-full max-w-sm rounded-xl border border-line bg-white">
              <ErrorState title="This card isn’t available" description={error} onRetry={() => setAttempt((n) => n + 1)} />
            </div>
          </>
        ) : (
          <div className="w-full max-w-sm"><LoadingState label="Loading card" /></div>
        )}
      </main>
    );
  }

  const set = (key: keyof typeof EMPTY_FORM) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="merchant-theme flex min-h-dvh flex-col bg-white sm:bg-paper sm:py-8">
      <main id="main-content" tabIndex={-1}
        className="mx-auto flex w-full max-w-[420px] flex-1 flex-col pb-[env(safe-area-inset-bottom)] sm:my-auto sm:min-h-[min(680px,calc(100dvh-64px))] sm:flex-none sm:overflow-hidden sm:rounded-xl sm:border sm:border-line">
        <ConnectCardShell
          profile={card}
          links={card.links}
          mode="live"
          onSaveContact={() => downloadConnectVCard(card)}
          onExchange={() => {
            setLeadSent(false);
            setLeadError(null);
            setLeadOpen(true);
          }}
        />
      </main>

      <Dialog
        open={leadOpen}
        busy={busy}
        onClose={() => (dirty ? setConfirmClose(true) : setLeadOpen(false))}
        title="Exchange contact"
        description={leadSent ? undefined : `Share your details with ${card.displayName}.`}
        footer={leadSent
          ? <Button onClick={() => setLeadOpen(false)}>Done</Button>
          : <Button type="submit" form="exchange-form" loading={busy}>{busy ? 'Sending…' : 'Send'}</Button>}
      >
        {leadSent ? (
          <Alert variant="success">Thanks. Your details were sent to {card.displayName}.</Alert>
        ) : (
          <form id="exchange-form" className="flex flex-col gap-3 p-0.5 pt-2" onSubmit={(e) => void submitLead(e)}>
            <Field label="Your name" required minLength={2} maxLength={120} autoComplete="name" value={form.name} onChange={set('name')} data-autofocus />
            <Field label="Phone" type="tel" required minLength={6} maxLength={32} autoComplete="tel" value={form.phone} onChange={set('phone')} />
            <Field label="Email (optional)" type="email" maxLength={254} autoComplete="email" value={form.email} onChange={set('email')} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="exchange-note" className="text-[13px]/[18px] font-medium text-body">Note (optional)</label>
              <textarea id="exchange-note" rows={2} maxLength={500} className="field min-h-16!" value={form.note} onChange={set('note')} />
            </div>
            {leadError && <Alert variant="error">{leadError}</Alert>}
          </form>
        )}
      </Dialog>
      <ConfirmDialog
        open={confirmClose}
        title="Discard your details?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onClose={() => setConfirmClose(false)}
        onConfirm={() => {
          setForm(EMPTY_FORM);
          setConfirmClose(false);
          setLeadOpen(false);
        }}
      >
        What you typed hasn’t been sent.
      </ConfirmDialog>
    </div>
  );
}

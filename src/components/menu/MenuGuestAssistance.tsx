import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { api } from '../../lib/api';

const QUICK_TYPES = [
  { id: 'call_waiter', label: 'Call waiter' },
  { id: 'water', label: 'Water' },
  { id: 'bill', label: 'Request bill' },
  { id: 'cleaning', label: 'Clean table' },
] as const;

type Props = {
  slug: string;
  tableToken: string;
};

export function MenuGuestAssistance({ slug, tableToken }: Props) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(type: string) {
    setSent(false);
    setBusy(true);
    setError(null);
    try {
      await api(`/api/public/menu/${encodeURIComponent(slug)}/restaurant/assistance`, {
        method: 'POST',
        auth: false,
        body: { tableToken, requestType: type },
      });
      setSent(true);
      setOpen(false);
    } catch {
      setError('Could not send request. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed right-4 bottom-20 z-20 flex flex-col items-end gap-2" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      {sent ? <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700 shadow-(--shadow-menu-and-sheet)">Request sent</p> : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {open ? (
        <div className="flex w-48 flex-col rounded-xl border border-line bg-white p-1 shadow-(--shadow-menu-and-sheet)">
          {QUICK_TYPES.map((t) => (
            <button key={t.id} type="button" disabled={busy} className="min-h-11 rounded-lg px-3 text-left text-[15px] font-medium text-ink hover:bg-paper" onClick={() => void send(t.id)}>
              {t.label}
            </button>
          ))}
          <button type="button" className="min-h-11 rounded-lg px-3 text-left text-sm text-muted hover:bg-paper" onClick={() => setOpen(false)}>Close</button>
        </div>
      ) : null}
      <button type="button" aria-expanded={open} disabled={busy}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white shadow-(--shadow-menu-and-sheet)"
        onClick={() => { setSent(false); setError(null); setOpen((v) => !v); }}>
        <BellRing size={16} aria-hidden />Need help?
      </button>
    </div>
  );
}

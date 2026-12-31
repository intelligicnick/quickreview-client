import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { isSafeExternalUrl } from '../../lib/safe-external-url';
import { Alert, Button, ConfirmDialog, Field, IconButton } from '../ui';
import { LINK_TYPES, linkType } from './ConnectCardShell';
import { errorText, type ConnectLink } from './connect';

const EMPTY = { type: 'WEBSITE', label: '', url: '' };

/** Links save immediately, separately from the profile form. */
export function ConnectLinks({ path, links, onChange }: { path: string; links: ConnectLink[]; onChange: (links: ConnectLink[]) => void }) {
  const [draft, setDraft] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ConnectLink | null>(null);

  async function run(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    const label = draft.label.trim();
    const typed = draft.url.trim();
    if (!label || !typed) return setError('Enter a label and a URL for the link.');
    // Owners often type "example.com" without the scheme.
    const url = /^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`;
    if (!isSafeExternalUrl(url)) return setError('Enter a link that starts with https://');
    void run(async () => {
      const link = await api<ConnectLink>(`${path}/links`, { method: 'POST', body: { type: draft.type, label, url } });
      onChange([...links, link]);
      setDraft(EMPTY);
    }, 'Could not add link');
  }

  function remove(link: ConnectLink) {
    void run(async () => {
      try {
        await api(`${path}/links/${link.id}`, { method: 'DELETE' });
        onChange(links.filter((row) => row.id !== link.id));
      } finally {
        setRemoving(null);
      }
    }, 'Could not delete link');
  }

  return (
    <>
      {links.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {links.map((link) => {
            const { icon: Icon, label } = linkType(link.type);
            return (
              <li key={link.id} className="flex items-center gap-3 py-2 pr-2 pl-3">
                <Icon size={18} aria-hidden className="text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{link.label}</p>
                  <p className="truncate text-[13px]/[19px] text-muted">{label} · {link.url.replace(/^https?:\/\//, '')}</p>
                </div>
                <IconButton variant="ghost" aria-label={`Remove ${link.label}`} onClick={() => setRemoving(link)}>
                  <Trash2 aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end md:gap-2">
        <div className="flex flex-col gap-1.5 md:w-[130px]">
          <label htmlFor="connect-link-type" className="text-[13px]/[18px] font-medium text-body">Link type</label>
          <select id="connect-link-type" className="field h-12 px-2! md:h-10" value={draft.type}
            onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
            {Object.entries(LINK_TYPES).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <Field label="Label" placeholder="Our menu" maxLength={80} className="md:flex-[1_1_140px]"
          value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
        <Field label="URL" placeholder="https://…" inputMode="url" maxLength={1000} className="md:flex-[2_1_180px]"
          value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
        <Button type="submit" variant="secondary" loading={busy && !removing} className="md:min-h-10!">
          {!(busy && !removing) && <Plus aria-hidden />}
          <span className="md:hidden">Add link</span><span className="max-md:hidden">Add</span>
        </Button>
      </form>
      {error && <Alert variant="error">{error}</Alert>}
      <ConfirmDialog open={Boolean(removing)} title="Remove this link?" confirmLabel="Remove" busy={busy}
        onClose={() => setRemoving(null)} onConfirm={() => removing && remove(removing)}>
        “{removing?.label}” will be removed from your public card right away.
      </ConfirmDialog>
    </>
  );
}

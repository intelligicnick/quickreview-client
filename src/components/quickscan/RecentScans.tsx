import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Pencil, Search, Trash2 } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { customerPath } from '../../lib/crm/paths';
import { downloadCloudVcard, updateCloudContact, type CloudContact } from '../../lib/quickscan/cloud';
import { formatPhone, primaryPhone } from '../../lib/quickscan/crm';
import { formatScanned, initials } from '../../lib/quickscan/format';
import type { QuickScanContact, QuickScanHistoryRow } from '../../lib/quickscan/types';
import { downloadQuickScanVcard } from '../../lib/quickscan/vcard';
import { joinContactList, splitContactList } from '../../lib/scanned-vcard';
import { Alert, Button, ConfirmDialog, ErrorState, Field, IconButton, ListRow, LoadingState, Dialog, StatusPill, useIsMobile } from '../ui';
import { ScanMenu } from './ScanUi';

export type ScanEntry = {
  id: string;
  scannedAt: string;
  contact: QuickScanContact;
  local?: QuickScanHistoryRow;
  cloud?: CloudContact;
  customerId?: string;
};

type Props = {
  entries: ScanEntry[];
  loading: boolean;
  error: string | null;
  crm: boolean;
  locationId?: string;
  onRetry: () => void;
  onCheck: (entry: ScanEntry) => void;
  onDelete: (entry: ScanEntry) => Promise<void>;
  onClear: () => Promise<void>;
  onCloudChange: (entry: ScanEntry, contact: CloudContact) => void;
  /** Wraps the phone layout so the history menu can sit in its header. */
  frame?: (menu: ReactNode, body: ReactNode) => ReactNode;
};

const nameOf = (e: ScanEntry) => e.contact.fullName || e.contact.company || 'Unnamed contact';
const companyOf = (e: ScanEntry) => (e.contact.fullName ? e.contact.company : null);
const download = (e: ScanEntry) => (!e.local && e.cloud ? downloadCloudVcard(e.cloud) : downloadQuickScanVcard(e.contact));
const empty = 'No scans yet. Cards you scan are listed here, saved or not.';
const PAGE = 20;
// Styled here because the shared .ui-table layer can load before Tailwind's reset and lose to it.
const table = 'w-full min-w-[600px] xl:min-w-[760px] border-separate border-spacing-0 text-left text-sm text-body tabular-nums '
  + '[&_th]:border-b [&_th]:border-line [&_th]:bg-(--color-table-header) [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-xs/[18px] [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:text-muted '
  + '[&_td]:border-b [&_td]:border-line [&_td]:px-4 [&_td]:py-3 [&_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-paper';

function Status({ entry, crm }: { entry: ScanEntry; crm: boolean }) {
  if (entry.customerId) return <StatusPill variant="active" dot={false} label="In CRM" />;
  if (crm) return <StatusPill variant="pending" label="Not saved" />;
  return <StatusPill variant="neutral" label={entry.cloud ? 'Backed up' : 'On this device'} />;
}

export function RecentScans({ entries, loading, error, crm, locationId, onRetry, onCheck, onDelete, onClear, onCloudChange, frame }: Props) {
  const mobile = useIsMobile();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ScanEntry | 'all' | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const q = query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, '');
  const shown = entries.filter((e) => !q
    || `${e.contact.fullName ?? ''} ${e.contact.company ?? ''}`.toLowerCase().includes(q)
    || (qDigits.length > 1 && primaryPhone(e.contact).replace(/\D/g, '').includes(qDigits)));
  const page = shown.slice(0, limit);
  const open = entries.find((e) => e.id === openId);
  const checkLabel = crm ? 'Check and save' : 'View details';

  async function runConfirm() {
    if (!confirm) return;
    setBusy(true);
    setFailure(null);
    try {
      await (confirm === 'all' ? onClear() : onDelete(confirm));
      setConfirm(null);
      setOpenId(null);
    } catch (err) {
      setFailure(err instanceof ApiError ? err.message : 'Couldn’t delete. Try again.');
    } finally {
      setBusy(false);
    }
  }
  const ask = (target: ScanEntry | 'all') => { setFailure(null); setConfirm(target); };

  const search = (
    <Field label="Search scans" hideLabel type="search" prefix={<Search />} placeholder="Search name, company or phone" value={query}
      className="md:flex-[0_1_300px]" inputClassName="md:min-h-9!" onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} />
  );
  const menu = entries.some((e) => e.local) && (
    <ScanMenu label="History options" actions={[{ label: 'Clear history on this device', icon: <Trash2 aria-hidden />, danger: true, onClick: () => ask('all') }]} />
  );
  const more = shown.length > limit && (
    <div className="flex justify-center border-t border-line p-3">
      <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>Show more</Button>
    </div>
  );
  const state = loading ? <LoadingState label="Loading recent scans" />
    : error && !entries.length ? <ErrorState title="Recent scans didn’t load" description={error} onRetry={onRetry} />
    : entries.length && !shown.length ? <p role="status" className="p-6 text-center text-muted">No scans match “{query.trim()}”.</p> : null;
  const partial = error && entries.length > 0 && (
    <Alert variant="error" className="md:m-4">{error} <button type="button" className="font-semibold underline" onClick={onRetry}>Try again</button></Alert>
  );

  const dialogs = (
    <>
      {open && (
        <EntryDialog key={open.id} entry={open} crm={crm} checkLabel={checkLabel} locationId={locationId}
          onClose={() => setOpenId(null)} onCheck={() => { setOpenId(null); onCheck(open); }}
          onDelete={() => ask(open)} onCloudChange={(c) => onCloudChange(open, c)} />
      )}
      <ConfirmDialog open={Boolean(confirm)} busy={busy} onClose={() => setConfirm(null)} onConfirm={() => void runConfirm()}
        title={confirm === 'all' ? 'Clear scan history?' : 'Delete this scan?'} confirmLabel={confirm === 'all' ? 'Clear history' : 'Delete'}>
        {confirm === 'all' ? 'Scans kept on this device will be removed. Customers in your CRM and backed-up contacts stay.'
          : confirm && <>{nameOf(confirm)} will be removed from recent scans{confirm.cloud && ' and your backup'}.{confirm.customerId && ' They’ll stay in your CRM.'}</>}
        {failure && <Alert variant="error" className="mt-3">{failure}</Alert>}
      </ConfirmDialog>
    </>
  );

  if (mobile) {
    const body = (
      <div className="flex flex-col gap-4 pt-1">
        {entries.length > 0 && search}
        {partial}
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          {state ?? (entries.length ? (
            <ul role="list" aria-label="Recent scans" className="divide-y divide-line text-[15px]/[22px] text-ink">
              {page.map((e) => (
                <ListRow key={e.id} leading={initials(nameOf(e))} title={nameOf(e)} onClick={() => setOpenId(e.id)}
                  subtitle={[companyOf(e), formatScanned(e.scannedAt, true)].filter(Boolean).join(', ')} trailing={<Status entry={e} crm={crm} />} />
              ))}
            </ul>
          ) : <p className="p-4 text-muted">{empty}</p>)}
          {more}
        </div>
        {dialogs}
      </div>
    );
    return frame ? frame(menu, body) : body;
  }

  if (!loading && !error && !entries.length) {
    return (
      <section className="flex flex-col gap-1 rounded-xl border border-line bg-white p-5">
        <h2 className="text-base/[23px] font-semibold">Recent scans</h2>
        <p className="text-muted">{empty}</p>
      </section>
    );
  }

  return (
    <section className="min-w-0 rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <h2 className="flex-1 text-base/[23px] font-semibold">Recent scans</h2>
        {entries.length > 0 && search}
        {menu}
      </div>
      {partial}
      <div className="overflow-hidden rounded-b-xl">
        {state ?? (
          <div className="overflow-x-auto">
            <table aria-label="Recent scans" className={table}>
              <thead>
                <tr>
                  <th scope="col" className="w-[28%]">Name</th>
                  <th scope="col" className="w-[20%]">Phone</th>
                  <th scope="col" className="w-[17%] max-xl:hidden">Scanned</th>
                  <th scope="col" className="w-[15%]">Status</th>
                  <th scope="col" className="w-[20%] text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {page.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <button type="button" onClick={() => setOpenId(e.id)} className="group flex items-center gap-3 rounded-lg text-left">
                        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-50 text-[13px] font-semibold text-brand-dark">{initials(nameOf(e))}</span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink group-hover:underline">{nameOf(e)}</span>
                          {companyOf(e) && <span className="block text-[13px]/[19px] text-muted">{companyOf(e)}</span>}
                        </span>
                      </button>
                    </td>
                    <td className="whitespace-nowrap">{formatPhone(primaryPhone(e.contact)) || '—'}</td>
                    <td className="whitespace-nowrap max-xl:hidden">{formatScanned(e.scannedAt)}</td>
                    <td><Status entry={e} crm={crm} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        {e.customerId
                          ? <Link className="ui-btn" to={customerPath(e.customerId)}>Open in CRM</Link>
                          : <Button variant="secondary" onClick={() => onCheck(e)}>{checkLabel}</Button>}
                        <IconButton aria-label={`Delete scan of ${nameOf(e)}`} className="md:size-8!" onClick={() => ask(e)}><Trash2 aria-hidden /></IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {more}
      </div>
      {dialogs}
    </section>
  );
}

function EntryDialog({ entry, crm, checkLabel, locationId, onClose, onCheck, onDelete, onCloudChange }: {
  entry: ScanEntry; crm: boolean; checkLabel: string; locationId?: string;
  onClose: () => void; onCheck: () => void; onDelete: () => void; onCloudChange: (c: CloudContact) => void;
}) {
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const { contact, cloud } = entry;
  const initial = { name: cloud?.fullName ?? '', phones: joinContactList(cloud?.phones ?? []), emails: joinContactList(cloud?.emails ?? []) };
  const [edit, setEdit] = useState<typeof initial | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const dirty = Boolean(edit) && JSON.stringify(edit) !== JSON.stringify(initial);

  async function save() {
    if (!edit || !cloud || !locationId) return;
    setBusy(true);
    setError(null);
    try {
      onCloudChange(await updateCloudContact(locationId, cloud.id, { ...cloud, fullName: edit.name, phones: splitContactList(edit.phones), emails: splitContactList(edit.emails) }));
      setEdit(null);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Couldn’t save. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  const leave = () => (dirty ? setLeaving(true) : setEdit(null));

  const details = ([
    ['Company', contact.company],
    ['Phone', [...contact.mobiles, ...(contact.whatsapp ? [contact.whatsapp] : []), ...contact.workPhones, ...contact.homePhones].map(formatPhone).join(', ')],
    ['Email', contact.emails.join(', ')],
    ['Scanned', formatScanned(entry.scannedAt)],
  ] as const).filter(([, v]) => v);

  if (edit) {
    return (
      <>
        <Dialog open variant="side" title="Edit backed-up contact" description={entry.customerId ? 'This changes the backup only, not the customer in CRM.' : undefined}
          busy={busy} onClose={leave}
          footer={<>
            <Button variant="secondary" disabled={busy} onClick={leave}>Cancel</Button>
            <Button type="submit" form="scan-cloud-form" loading={busy} disabled={!dirty}>{busy ? 'Saving…' : 'Save'}</Button>
          </>}>
          <form id="scan-cloud-form" className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
            {error && <Alert variant="error">{error}</Alert>}
            <Field label="Name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <Field label="Phones (separate with commas)" value={edit.phones} onChange={(e) => setEdit({ ...edit, phones: e.target.value })} />
            <Field label="Emails (separate with commas)" value={edit.emails} onChange={(e) => setEdit({ ...edit, emails: e.target.value })} />
          </form>
        </Dialog>
        <ConfirmDialog open={leaving} title="Discard your changes?" confirmLabel="Discard" cancelLabel="Keep editing"
          onClose={() => setLeaving(false)} onConfirm={() => { setLeaving(false); setEdit(null); setError(null); }}>
          Your edits to this contact won’t be saved.
        </ConfirmDialog>
      </>
    );
  }

  return (
    <Dialog open title={nameOf(entry)} onClose={onClose}
      footer={entry.customerId
        ? <Button onClick={() => navigate(customerPath(entry.customerId!))}>Open in CRM</Button>
        : <Button onClick={onCheck}>{checkLabel}</Button>}>
      <div className="flex flex-col gap-4">
        {saved && <Alert variant="success">Changes saved.</Alert>}
        <div className="flex items-center gap-2"><Status entry={entry} crm={crm} />{cloud && crm && <StatusPill variant="neutral" label="Backed up" />}</div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {details.map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="text-ink [overflow-wrap:anywhere]">{v}</dd></div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => download(entry)}><Download aria-hidden />Download vCard</Button>
          {cloud && <Button variant="secondary" size="sm" onClick={() => { setSaved(false); setEdit(initial); }}><Pencil aria-hidden />Edit backup</Button>}
          {mobile && <Button variant="danger" size="sm" onClick={onDelete}><Trash2 aria-hidden />Delete</Button>}
        </div>
      </div>
    </Dialog>
  );
}

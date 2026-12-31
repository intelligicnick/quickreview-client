import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, Image as ImageIcon, ScanLine } from 'lucide-react';
import { CardCameraCapture } from '../components/CardCameraCapture';
import { PageHeader } from '../components/PageHeader';
import { CardImageEditor } from '../components/quickscan/CardImageEditor';
import { QuickScanReviewPanel, type CrmAccess } from '../components/quickscan/QuickScanReviewPanel';
import { RecentScans, type ScanEntry } from '../components/quickscan/RecentScans';
import { ProblemCard, ReadingCard, SavedBanner, SavedScreen, type Problem, type Saved } from '../components/quickscan/ScanStatus';
import { useLeaveGuard } from '../components/quickscan/ScanUi';
import { Button, ConfirmDialog, LoadingState, MobileActionBar, MobileHeader, useIsMobile } from '../components/ui';
import { ApiError } from '../lib/api';
import { cn } from '../lib/cn';
import { formatFollowUpTime } from '../lib/crm/format';
import type { Customer } from '../lib/crm/types';
import { loadLocationBilling } from '../lib/location-billing';
import { useLocationContext, type LocationOption } from '../lib/location-context';
import { backUpContact, deleteCloudContact, loadHub, updateCloudContact, type CloudContact, type ScanHub } from '../lib/quickscan/cloud';
import {
  addReminder, applyDraft, draftFromContact, draftPhone, findDuplicate, loadCrm, mergeBackSide, primaryPhone, readCard,
  reminderTime, saveCustomer, unclearFields, validateDraft, writeCrm,
  type CardField, type DraftErrors, type Duplicate, type Reminder, type ScanDraft,
} from '../lib/quickscan/crm';
import { deleteScanHistory, listScanHistory, saveScanHistory } from '../lib/quickscan/history';
import { ACCEPTED_IMAGES, makePhoto, ocrBlob, photoFromFile, turnPhoto, type CardPhoto } from '../lib/quickscan/image-process';
import { recognizeCardBlob, stopOcr } from '../lib/quickscan/ocr';
import { mergeQuickScanContacts } from '../lib/quickscan/parse-card-text';
import { quickScanToServerFields, serverFieldsToQuickScan } from '../lib/quickscan/server-map';
import { emptyQuickScanContact, type QuickScanContact, type QuickScanHistoryRow } from '../lib/quickscan/types';

type Source = 'camera' | 'file';
type Intent = 'new' | 'again' | 'back';
type Notice = { variant: 'success' | 'info' | 'warning' | 'error'; text: string };

type Session = {
  row: QuickScanHistoryRow;
  /** Created in this visit, so discarding removes it from history. */
  fresh: boolean;
  contact: QuickScanContact;
  draft: ScanDraft;
  unclear: CardField[];
  photos: CardPhoto[];
  source: Source;
  dirty: boolean;
};

type View =
  | { kind: 'home' }
  | { kind: 'review' }
  | { kind: 'saved' }
  | { kind: 'reading'; intent: Intent; photos: CardPhoto[]; source: Source }
  | { kind: 'problem'; problem: Problem; intent: Intent; photos: CardPhoto[]; source: Source };

type Guard = { title: string; text: string; label: string; danger?: boolean; run: () => void };

const message = (err: unknown, fallback: string) => (err instanceof ApiError && err.status < 500 && err.message ? err.message : fallback);

export function QuickScanPage() {
  const { selected, loading } = useLocationContext();
  if (loading && !selected) return <LoadingState label="Loading QuickScan" />;
  return <QuickScan key={selected?.id ?? 'none'} location={selected} />;
}

function QuickScan({ location }: { location: LocationOption | null }) {
  const mobile = useIsMobile();
  const navigate = useNavigate();
  const businessId = location?.businessId;

  const [history, setHistory] = useState<QuickScanHistoryRow[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  const [hub, setHub] = useState<ScanHub | null>(null);
  const [hubError, setHubError] = useState<string | null>(null);
  const [access, setAccess] = useState<CrmAccess>(location ? 'loading' : 'none');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [attempt, setAttempt] = useState(0);

  const [view, setView] = useState<View>({ kind: 'home' });
  const [camera, setCamera] = useState<Intent | null>(mobile ? 'new' : null);
  const [session, setSession] = useState<Session | null>(null);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [duplicate, setDuplicate] = useState<Duplicate | null>(null);
  const [saved, setSaved] = useState<(Saved & { undo?: Reminder }) | null>(null);
  const [remindError, setRemindError] = useState<string | null>(null);
  const [guard, setGuard] = useState<Guard | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [dragging, setDragging] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const fileIntent = useRef<Intent>('new');
  const job = useRef(0);
  const latest = useRef(session);
  latest.current = session;

  useEffect(() => {
    let live = true;
    setHistoryError(false);
    setHubError(null);
    listScanHistory().then((rows) => live && setHistory(rows), () => {
      if (!live) return;
      setHistory([]);
      setHistoryError(true);
    });
    if (location) {
      loadHub(location.id).then((h) => live && setHub(h), (err) => {
        if (!live) return;
        // Members without manager rights can scan but have no backup.
        if (err instanceof ApiError && err.status === 403) setHub({ scanUnlocked: false, contacts: [] });
        else setHubError(message(err, 'Backed-up contacts didn’t load.'));
      });
      setAccess('loading');
      void (async () => {
        try {
          const billing = await loadLocationBilling<{ products: { quickCrm?: { unlocked: boolean } } }>(location.id, attempt ? 0 : 30_000);
          if (!billing.products.quickCrm?.unlocked) {
            if (live) setAccess('locked');
            return;
          }
          const state = await loadCrm(location.businessId);
          if (!live) return;
          setCustomers(state.customers);
          setAccess('ready');
        } catch {
          if (live) setAccess('error');
        }
      })();
    }
    return () => { live = false; };
  }, [location?.id, location?.businessId, attempt]);

  useEffect(() => () => { job.current++; }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [view.kind, camera]);
  useLeaveGuard(Boolean(session?.dirty));

  const retryLoad = () => setAttempt((n) => n + 1);

  const remember = useCallback(async (row: QuickScanHistoryRow) => {
    setHistory((rows) => [row, ...(rows ?? []).filter((r) => r.id !== row.id)].sort((a, b) => b.scannedAt.localeCompare(a.scannedAt)));
    await saveScanHistory(row).catch(() => undefined);
  }, []);
  const forget = useCallback(async (id: string) => {
    await deleteScanHistory(id);
    setHistory((rows) => (rows ?? []).filter((r) => r.id !== id));
  }, []);

  const entries = useMemo<ScanEntry[]>(() => {
    const cloud = new Map((hub?.scanUnlocked ? hub.contacts : []).map((c) => [c.id, c]));
    const match = (c: QuickScanContact, id?: string) =>
      (id && customers.find((x) => x.id === id)?.id) || findDuplicate(customers, primaryPhone(c))?.customer.id;
    const list: ScanEntry[] = (history ?? []).filter((r) => !r.businessId || r.businessId === businessId).map((r) => {
      const linked = r.cloudId ? cloud.get(r.cloudId) : undefined;
      if (linked) cloud.delete(linked.id);
      return { id: r.id, scannedAt: r.scannedAt, contact: r.contact, local: r, cloud: linked, customerId: match(r.contact, r.customerId) };
    });
    for (const c of cloud.values()) {
      const contact = serverFieldsToQuickScan(c);
      list.push({ id: c.id, scannedAt: c.createdAt, contact, cloud: c, customerId: match(contact) });
    }
    return list.sort((a, b) => b.scannedAt.localeCompare(a.scannedAt));
  }, [history, hub, customers, businessId]);

  const patch = (change: Partial<Session>) => setSession((s) => s && { ...s, ...change });
  const rowOf = (s: Session): QuickScanHistoryRow => ({ ...s.row, contact: applyDraft(s.contact, s.draft), note: s.draft.note.trim() || undefined });

  function reset() {
    job.current++;
    setSession(null);
    setErrors({});
    setNotice(null);
    setDuplicate(null);
    setView({ kind: 'home' });
  }

  function begin(contact: QuickScanContact, photos: CardPhoto[], source: Source, keep?: Session | null) {
    const row: QuickScanHistoryRow = {
      ...(keep?.row ?? { id: crypto.randomUUID(), scannedAt: new Date().toISOString(), businessId }),
      contact,
    };
    const fresh = keep?.fresh ?? true;
    const draft = { ...draftFromContact(contact, keep?.draft.note), ...(keep && { stage: keep.draft.stage, remind: keep.draft.remind }) };
    const read = Boolean(contact.rawOcrText);
    if (read && fresh) void remember(row);
    setSession({ row, fresh, contact, draft, unclear: unclearFields(contact), photos, source, dirty: read && !fresh });
    setErrors({});
    setNotice(null);
    setView({ kind: 'review' });
  }

  function chooseFile(intent: Intent) {
    fileIntent.current = intent;
    fileRef.current?.click();
  }

  function start(source: Source, intent: Intent) {
    setSaved(null);
    if (source === 'camera') setCamera(intent);
    else chooseFile(intent);
  }

  async function accept(file: File, source: Source, intent: Intent) {
    setCamera(null);
    setSaved(null);
    let photo: CardPhoto;
    try {
      photo = await photoFromFile(file);
    } catch {
      setView({ kind: 'problem', problem: 'file', intent, photos: [], source });
      return;
    }
    void read([photo], source, intent);
  }

  async function read(photos: CardPhoto[], source: Source, intent: Intent) {
    const id = ++job.current;
    setView({ kind: 'reading', intent, photos, source });
    try {
      const results = [];
      for (const photo of photos) {
        results.push(await recognizeCardBlob(await ocrBlob(photo)));
        if (id !== job.current) return;
      }
      const cards = results.map(readCard).filter((c): c is QuickScanContact => Boolean(c));
      const current = latest.current;
      if (!cards.length) {
        if (intent === 'back') return backToReview({ variant: 'warning', text: 'We couldn’t read the back of the card. Try another photo.' });
        setView({ kind: 'problem', problem: 'unclear', intent, photos, source });
        return;
      }
      const card = cards.reduce(mergeQuickScanContacts);
      if (intent === 'back' && current) {
        const merged = mergeBackSide(current.contact, current.draft, card);
        patch({ contact: merged.contact, draft: merged.draft, unclear: [...current.unclear, ...merged.unclear], photos: [...current.photos, ...photos], dirty: true });
        backToReview({ variant: 'info', text: 'Added details from the back of the card.' });
        return;
      }
      begin(card, photos, source, intent === 'again' ? current : null);
    } catch {
      if (id !== job.current) return;
      if (intent === 'back') backToReview({ variant: 'error', text: 'The card reader didn’t load. Check your connection and try again.' });
      else setView({ kind: 'problem', problem: 'offline', intent, photos, source });
    }
  }

  function backToReview(next: Notice | null = null) {
    setNotice(next);
    setView(latest.current ? { kind: 'review' } : { kind: 'home' });
  }

  function cancel() {
    if (view.kind === 'reading') stopOcr();
    job.current++;
    backToReview();
  }

  const whenClean = (run: () => void) => {
    if (!session?.dirty) return run();
    setGuard({ title: 'Discard your changes?', text: 'The changes you made to these details will be lost.', label: 'Discard', run });
  };

  function leave() {
    whenClean(() => {
      reset();
      if (mobile && session?.fresh) setCamera('new');
    });
  }

  function discard() {
    if (!session) return;
    setGuard({
      title: 'Discard this scan?',
      text: session.fresh ? 'These details won’t be saved or kept in recent scans.' : 'Your changes will be lost. The scan stays in recent scans.',
      label: 'Discard',
      run: () => {
        if (session.fresh && !session.row.cloudId) void forget(session.row.id).catch(() => undefined);
        reset();
      },
    });
  }

  function check(entry: ScanEntry) {
    const row = entry.local ?? { id: crypto.randomUUID(), scannedAt: entry.scannedAt, contact: entry.contact, businessId, cloudId: entry.cloud?.id };
    setSaved(null);
    setErrors({});
    setNotice(null);
    setSession({ row, fresh: false, contact: entry.contact, draft: draftFromContact(entry.contact, row.note), unclear: unclearFields(entry.contact), photos: [], source: mobile ? 'camera' : 'file', dirty: false });
    setView({ kind: 'review' });
  }

  async function save(choice?: 'update' | 'new') {
    if (!session || !businessId || saving) return;
    const found = validateDraft(session.draft);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.querySelector<HTMLInputElement>(`#scan-form [name=${first}]`)?.focus();
      return;
    }
    setSaving(true);
    setNotice(null);
    const { draft } = session;
    try {
      if (!choice) {
        const state = await loadCrm(businessId);
        setCustomers(state.customers);
        const match = findDuplicate(state.customers, draftPhone(draft), draft.email);
        if (match) {
          setDuplicate(match);
          return;
        }
      }
      const existing = choice === 'update' ? duplicate?.customer.id : undefined;
      const { state, result } = await writeCrm(businessId, (s) => {
        const customer = saveCustomer(s, draft, existing);
        const undo = draft.remind && !mobile ? addReminder(s, customer.id) : undefined;
        return { customer, undo };
      });
      setCustomers(state.customers);
      const row = { ...rowOf(session), customerId: result.customer.id, businessId };
      await remember(row);
      let warning: string | undefined;
      if (row.cloudId && location && hub?.contacts.some((c) => c.id === row.cloudId)) {
        await updateCloudContact(location.id, row.cloudId, quickScanToServerFields(row.contact)).then(putCloud, () => {
          warning = 'Saved to CRM, but the backup copy wasn’t updated.';
        });
      }
      reset();
      setRemindError(null);
      setSaved({ ...result, reminder: result.undo ? formatFollowUpTime(result.undo.followUp.dueAt) : null, warning });
      if (mobile) setView({ kind: 'saved' });
    } catch (err) {
      setDuplicate(null);
      setNotice({ variant: 'error', text: message(err, 'Couldn’t save to CRM. Check your connection and try again.') });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  }

  async function remind(on: boolean) {
    if (!saved || !businessId) return;
    setSaving(true);
    setRemindError(null);
    try {
      const { state, result } = await writeCrm(businessId, (s) => {
        if (on) return addReminder(s, saved.customer.id);
        saved.undo?.undo(s);
        return undefined;
      });
      setCustomers(state.customers);
      setSaved({ ...saved, undo: result, reminder: result ? formatFollowUpTime(result.followUp.dueAt) : null });
    } catch (err) {
      setRemindError(message(err, 'Couldn’t update the reminder. Try again.'));
    } finally {
      setSaving(false);
    }
  }

  function putCloud(contact: CloudContact) {
    setHub((h) => h && { ...h, contacts: [contact, ...h.contacts.filter((c) => c.id !== contact.id)] });
  }

  async function backUp() {
    if (!session || !location) return;
    setBackingUp(true);
    setNotice({ variant: 'info', text: 'Backing up this card. This can take a minute.' });
    try {
      const row = rowOf(session);
      const contact = await backUpContact(location.id, session.photos, row.contact);
      putCloud(contact);
      const linked = { ...row, cloudId: contact.id };
      await remember(linked);
      if (latest.current?.row.id === row.id) {
        patch({ row: linked });
        setNotice({ variant: 'success', text: `Backed up to ${location.name}.` });
      }
    } catch (err) {
      if (latest.current?.row.id === session.row.id) setNotice({ variant: 'error', text: message(err, 'Couldn’t back up this card. Try again.') });
    } finally {
      setBackingUp(false);
    }
  }

  async function remove(entry: ScanEntry) {
    if (entry.cloud && location) {
      await deleteCloudContact(location.id, entry.cloud.id);
      setHub((h) => h && { ...h, contacts: h.contacts.filter((c) => c.id !== entry.cloud!.id) });
    }
    if (entry.local) await forget(entry.local.id);
  }

  const again = (source: Source) => whenClean(() => start(mobile ? 'camera' : source, 'again'));

  const fileInput = (
    <input ref={fileRef} type="file" accept={ACCEPTED_IMAGES} hidden aria-label="Card photo"
      onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) void accept(file, 'file', fileIntent.current);
      }} />
  );
  const cameraView = camera && (
    <CardCameraCapture back={camera === 'back'} allowFile={camera !== 'new'}
      onCapture={(file) => void accept(file, 'camera', camera)}
      onChooseFile={() => chooseFile(camera)}
      onProblem={(problem) => { setCamera(null); setView({ kind: 'problem', problem, intent: camera, photos: [], source: 'camera' }); }}
      onClose={() => { setCamera(null); if (mobile && camera === 'new') navigate('/app/more'); }}
      onHistory={camera === 'new' ? () => setCamera(null) : undefined} />
  );
  const guardDialog = (
    <ConfirmDialog open={Boolean(guard)} title={guard?.title} confirmLabel={guard?.label ?? ''} danger={guard?.danger ?? true}
      cancelLabel={guard?.danger === false ? 'Cancel' : 'Keep editing'}
      onClose={() => setGuard(null)} onConfirm={() => { setGuard(null); guard?.run(); }}>
      {guard?.text}
    </ConfirmDialog>
  );

  const listError = [historyError && 'Scans on this device didn’t load.', hubError, access === 'error' && 'Your CRM didn’t load.'].filter(Boolean).join(' ') || null;
  const locked = location && hub && !hub.scanUnlocked && (
    <p className="text-[13px]/[19px] text-muted">
      Scans are kept on this device. Backing up cards to your account needs a QuickScan plan.{' '}
      <Link to="/app/subscription" className="font-semibold text-brand hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center">View plans</Link>
    </p>
  );
  const mobileFrame = (menu: ReactNode, content: ReactNode) => (
    <>
      <MobileHeader title="Recent scans" onBack={() => setCamera('new')} actions={menu} />
      <div className="flex flex-col gap-4">{content}{locked}</div>
      <MobileActionBar hideNav><Button onClick={() => start('camera', 'new')}><ScanLine aria-hidden />Scan a card</Button></MobileActionBar>
    </>
  );
  const list = (
    <>
      <RecentScans frame={mobileFrame} entries={entries} crm={access === 'ready'} locationId={location?.id} error={listError} onRetry={retryLoad}
        loading={!history || access === 'loading' || Boolean(location && !hub && !hubError)}
        onCheck={check} onDelete={remove}
        onClear={async () => { for (const e of entries) if (e.local) await forget(e.local.id); }}
        onCloudChange={(entry, contact) => {
          putCloud(contact);
          if (entry.local) void remember({ ...entry.local, contact: { ...entry.contact, fullName: contact.fullName, mobiles: contact.phones, whatsapp: null, workPhones: [], homePhones: [], emails: contact.emails } });
        }} />
      {!mobile && locked}
    </>
  );

  let status = null;
  if (view.kind === 'reading') status = <ReadingCard url={view.photos[view.photos.length - 1]!.url} onCancel={cancel} />;
  if (view.kind === 'problem') {
    const { problem, intent, photos, source } = view;
    status = (
      <>
        <ProblemCard problem={problem} onClose={cancel}
          onChooseFile={() => chooseFile(intent)}
          onRetry={() => (problem === 'offline' ? void read(photos, source, intent) : start(mobile ? 'camera' : source, intent))}
          onType={() => begin(emptyQuickScanContact(), photos, source, intent === 'again' ? session : null)}
          onAdjust={photos.length ? () => setAdjusting(true) : undefined} />
        {adjusting && photos[0] && (
          <CardImageEditor photo={photos[0]} onCancel={() => setAdjusting(false)}
            onConfirm={(next) => { setAdjusting(false); void read([next, ...photos.slice(1)], source, intent); }} />
        )}
      </>
    );
  }

  let body;
  if (mobile && camera) body = cameraView;
  else if (mobile && status) body = status;
  else if (view.kind === 'review' && session) {
    body = (
      <QuickScanReviewPanel {...session} errors={errors} access={access} saving={saving} notice={notice} duplicate={duplicate}
        backupTo={hub?.scanUnlocked && !session.row.cloudId ? location?.name : undefined} backingUp={backingUp}
        onChange={(change, field) => {
          setSession((s) => s && { ...s, draft: { ...s.draft, ...change }, dirty: true, unclear: s.unclear.filter((f) => f !== field) });
          if (field) setErrors((e) => ({ ...e, [field]: undefined }));
        }}
        onContact={(contact) => patch({ contact, dirty: true })}
        onRotate={(i) => patch({ photos: session.photos.map((p, n) => (n === i ? makePhoto(turnPhoto(p, 1)) : p)) })}
        onReread={(photos) => whenClean(() => void read(photos, session.source, 'again'))}
        onAddBack={() => start(mobile ? 'camera' : session.source, 'back')}
        onAgain={() => again(session.source)}
        onBack={leave} onDiscard={discard} onSave={() => void save()} onRetryCrm={retryLoad}
        onResolve={(choice) => (choice === 'back' ? setDuplicate(null) : void save(choice))}
        onDownloaded={() => {
          const row = rowOf(session);
          void remember(row);
          patch({ row, dirty: false, fresh: false });
          setNotice({ variant: 'success', text: 'Contact file downloaded and kept in recent scans.' });
        }}
        onBackup={() => !backingUp && setGuard({
          title: `Back up to ${location?.name}?`, label: 'Back up', danger: false, run: () => void backUp(),
          text: 'The card photo and its details will be uploaded to your account, so you can find them on other devices.',
        })} />
    );
  } else if (mobile && view.kind === 'saved' && saved) {
    body = (
      <SavedScreen saved={saved} when={saved.reminder ?? formatFollowUpTime(reminderTime())} busy={saving} error={remindError}
        onRemind={(on) => void remind(on)} onClose={() => { setSaved(null); reset(); }} onAgain={() => { reset(); start('camera', 'new'); }} />
    );
  } else if (mobile) {
    body = list;
  } else {
    body = (
      <div className="flex flex-col gap-6">
        <PageHeader title="QuickScan" description="Turn business cards into CRM customers" />
        {saved && !status && <SavedBanner saved={saved} />}
        {status ?? (
          <section aria-label="Add a card photo"
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files[0];
              if (file) void accept(file, 'file', 'new');
            }}
            className={cn('flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-9 text-center transition-colors',
              dragging ? 'border-brand bg-blue-50' : 'border-(--color-toggle-off) bg-white')}>
            <span aria-hidden className="grid size-11 place-items-center rounded-lg bg-blue-50 text-brand-dark"><ScanLine size={22} /></span>
            <h2 className="text-lg/[26px] font-semibold">Drop a card photo here</h2>
            <p className="text-muted">JPG or PNG. You check every detail before it’s saved.</p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2 [&_button]:min-h-10!">
              <Button onClick={() => start('file', 'new')}><ImageIcon aria-hidden />Choose photo</Button>
              <Button variant="secondary" onClick={() => start('camera', 'new')}><Camera aria-hidden />Use camera</Button>
            </div>
          </section>
        )}
        {view.kind !== 'reading' && !(status && session) && list}
      </div>
    );
  }

  return (
    <div>
      {body}
      {!mobile && cameraView}
      {fileInput}
      {guardDialog}
    </div>
  );
}

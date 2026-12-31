import { useState, type ComponentProps, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Camera, CloudUpload, Copy, Crop, Download, FileText, IdCard, Plus, RefreshCw, RotateCw, Trash2, TriangleAlert } from 'lucide-react';
import { cn } from '../../lib/cn';
import { formatFollowUpTime } from '../../lib/crm/format';
import { DEAL_STAGE_LABELS } from '../../lib/crm/terminology';
import type { DealStage } from '../../lib/crm/types';
import { applyDraft, reminderTime, typePhone, type CardField, type DraftErrors, type Duplicate, type ScanDraft } from '../../lib/quickscan/crm';
import type { CardPhoto } from '../../lib/quickscan/image-process';
import type { QuickScanContact } from '../../lib/quickscan/types';
import { copyQuickScanSummary, downloadQuickScanVcard } from '../../lib/quickscan/vcard';
import { PageHeader } from '../PageHeader';
import { Alert, Button, Dialog, Field, MobileActionBar, Segmented, useIsMobile } from '../ui';
import { CardImageEditor } from './CardImageEditor';
import { ContactFileDialog, TextPreview } from './ContactFileDialog';
import { ScanMenu, ToggleRow, type MenuAction } from './ScanUi';

export type CrmAccess = 'loading' | 'ready' | 'locked' | 'none' | 'error';

type Props = {
  contact: QuickScanContact;
  draft: ScanDraft;
  unclear: CardField[];
  errors: DraftErrors;
  photos: CardPhoto[];
  access: CrmAccess;
  saving: boolean;
  notice: { variant: 'success' | 'info' | 'warning' | 'error'; text: string } | null;
  duplicate: Duplicate | null;
  backupTo?: string;
  backingUp: boolean;
  onChange: (patch: Partial<ScanDraft>, field?: CardField) => void;
  onContact: (contact: QuickScanContact) => void;
  onRotate: (side: number) => void;
  onReread: (photos: CardPhoto[]) => void;
  onAddBack: () => void;
  onAgain: () => void;
  onBack: () => void;
  onDiscard: () => void;
  onSave: () => void;
  onResolve: (choice: 'update' | 'new' | 'back') => void;
  onDownloaded: () => void;
  onBackup: () => void;
  onRetryCrm: () => void;
};

function CardInput({ warn, ...props }: ComponentProps<typeof Field> & { warn: boolean }) {
  const id = `scan-${props.name}-warn`;
  const show = warn && !props.error;
  return (
    <div className="flex min-w-0 md:flex-1 md:basis-[220px] flex-col gap-1.5">
      <Field {...props} aria-describedby={show ? id : undefined} inputClassName={show ? 'border-(--color-warning)!' : undefined} />
      {show && (
        <p id={id} className="flex items-center gap-1.5 text-[13px]/[19px] text-amber-800 md:text-xs/[17px]">
          <TriangleAlert size={14} aria-hidden />Hard to read. Compare with the card.
        </p>
      )}
    </div>
  );
}

const row = 'flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start';

export function QuickScanReviewPanel(p: Props) {
  const mobile = useIsMobile();
  const [side, setSide] = useState(0);
  const [open, setOpen] = useState<'edit' | 'file' | 'text' | null>(null);
  const [copied, setCopied] = useState(false);
  const { draft, photos, access } = p;
  const index = Math.min(side, photos.length - 1);
  const photo = photos[index];
  const full = applyDraft(p.contact, draft);
  const crm = access === 'ready';
  const offlineOnly = access === 'locked' || access === 'none';
  const download = () => { downloadQuickScanVcard(full); p.onDownloaded(); };

  const extras: MenuAction[] = [
    ...(photo ? [
      ...(mobile ? [{ label: 'Rotate photo', icon: <RotateCw aria-hidden />, onClick: () => p.onRotate(index) }] : []),
      ...(mobile && photos.length < 2 ? [{ label: 'Add back side', icon: <Plus aria-hidden />, onClick: p.onAddBack }] : []),
      { label: 'Adjust photo', icon: <Crop aria-hidden />, onClick: () => setOpen('edit') },
      { label: 'Read photo again', icon: <RefreshCw aria-hidden />, onClick: () => p.onReread(photos) },
    ] : []),
    { label: 'Contact file (vCard)', icon: <IdCard aria-hidden />, onClick: () => setOpen('file') },
    {
      label: 'Copy details', icon: <Copy aria-hidden />,
      onClick: () => void navigator.clipboard.writeText(copyQuickScanSummary(full)).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }, () => undefined),
    },
    ...(p.contact.rawOcrText ? [{ label: 'Text read from card', icon: <FileText aria-hidden />, onClick: () => setOpen('text') }] : []),
    ...(p.backupTo && photo ? [{ label: p.backingUp ? 'Backing up…' : `Back up to ${p.backupTo}`, icon: <CloudUpload aria-hidden />, onClick: p.onBackup }] : []),
    ...(mobile ? [{ label: 'Discard scan', icon: <Trash2 aria-hidden />, onClick: p.onDiscard, danger: true }] : []),
  ];
  const menu = <ScanMenu label="More options" actions={extras} />;

  const submit = offlineOnly ? download : p.onSave;
  const primary = (
    <Button type="submit" form="scan-form" loading={p.saving} disabled={access === 'loading' || access === 'error'}>
      {offlineOnly && <Download aria-hidden />}
      {p.saving ? 'Saving…' : offlineOnly ? 'Download vCard' : 'Save to CRM'}
    </Button>
  );

  const input = (field: CardField, label: string, extra: Partial<ComponentProps<typeof Field>> = {}) => (
    <CardInput name={field} label={label} autoComplete="off" value={draft[field]} error={p.errors[field]} warn={p.unclear.includes(field)}
      onChange={(e) => p.onChange({ [field]: e.target.value }, field)} {...extra} />
  );

  const image = photo && (
    <>
      {photos.length > 1 && (
        <Segmented aria-label="Card side" className="self-center" value={String(index)} onChange={(v) => setSide(Number(v))}
          options={[{ id: '0', label: 'Front' }, { id: '1', label: 'Back' }]} />
      )}
      <img src={photo.url} alt={index ? 'Back of the card' : 'Scanned card'}
        className="max-h-44 max-w-full md:max-w-[min(420px,100%)] self-center rounded-lg border border-line object-contain md:max-h-80" />
    </>
  );

  const heading = (title: string, action?: ReactNode) => (
    <div className="flex min-h-[23px] items-center gap-3">
      <h2 className="flex-1 text-base/[23px] font-semibold">{title}</h2>
      {action && <div className="-my-1.5 -mr-2">{action}</div>}
    </div>
  );
  const card = 'flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-white p-5';

  const form = (
    <form id="scan-form" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}
      className={mobile ? 'flex flex-col gap-4' : cn(card, photo ? 'flex-[1.4_1_480px]' : 'w-full max-w-2xl')}>
      {!mobile && heading('Details from the card', !photo && menu)}
      {access === 'locked' && (
        <Alert>Saving to CRM needs a CRM plan. You can still download a contact file. <Link to="/app/subscription" className="font-semibold underline">View plans</Link></Alert>
      )}
      {access === 'none' && <Alert>Choose a business to save contacts to CRM. You can still download a contact file.</Alert>}
      {access === 'error' && (
        <Alert variant="error">Your CRM didn’t load. <button type="button" className="font-semibold underline" onClick={p.onRetryCrm}>Try again</button></Alert>
      )}
      {copied ? <Alert variant="success">Details copied.</Alert> : p.notice && <Alert variant={p.notice.variant}>{p.notice.text}</Alert>}
      <div className={row}>
        {input('name', 'Name', { required: crm })}
        {input('company', 'Company')}
      </div>
      <div className={row}>
        {input('phone', 'Phone', {
          type: 'tel', required: crm, prefix: draft.india ? '+91' : undefined,
          onChange: (e) => p.onChange(typePhone(e.target.value, draft.india), 'phone'),
        })}
        {input('email', 'Email', { type: 'email' })}
      </div>
      {crm && (
        <>
          {!mobile && <hr className="border-line" />}
          <div className={row}>
            <div className="flex min-w-0 md:flex-1 md:basis-[220px] flex-col gap-1.5">
              <label htmlFor="scan-stage" className="text-[13px]/[18px] font-medium text-body">CRM stage</label>
              <select id="scan-stage" className="field max-md:min-h-12!" value={draft.stage} onChange={(e) => p.onChange({ stage: e.target.value as DealStage })}>
                {Object.entries(DEAL_STAGE_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
            <Field className="md:flex-1 md:basis-[220px]" label="Note" placeholder="Where did you meet?" autoComplete="off" value={draft.note}
              onChange={(e) => p.onChange({ note: e.target.value })} />
          </div>
          {!mobile && <ToggleRow label="Remind me to follow up" hint={formatFollowUpTime(reminderTime())} checked={draft.remind} onChange={(remind) => p.onChange({ remind })} />}
        </>
      )}
    </form>
  );

  const dup = p.duplicate;
  const dialogs = (
    <>
      <Dialog open={Boolean(dup)} onClose={() => p.onResolve('back')} title="Already in your CRM" busy={p.saving}
        footer={<div className="flex w-full flex-wrap items-center gap-2 ">
          <Button variant="ghost" className="max-md:flex-1" disabled={p.saving} onClick={() => p.onResolve('back')} data-autofocus>Go back</Button>
          <span className="flex-1 max-md:hidden" />
          <Button variant="secondary" className="max-md:flex-1" disabled={p.saving} onClick={() => p.onResolve('new')}>Save as new</Button>
          <Button className="max-md:order-first max-md:mb-1.5 max-md:basis-full" loading={p.saving} onClick={() => p.onResolve('update')}>Update customer</Button>
        </div>}>
        {dup && <p className="text-[15px]/[22px]">{dup.customer.name}{dup.customer.company && ` at ${dup.customer.company}`} has the same {dup.reason}. Update that customer, or save a second one?</p>}
      </Dialog>
      {open === 'edit' && photo && (
        <CardImageEditor photo={photo} onCancel={() => setOpen(null)}
          onConfirm={(next) => { setOpen(null); p.onReread(photos.map((ph, i) => (i === index ? next : ph))); }} />
      )}
      {open === 'file' && <ContactFileDialog contact={full} onChange={p.onContact} onDownload={p.onDownloaded} onClose={() => setOpen(null)} />}
      <Dialog open={open === 'text'} onClose={() => setOpen(null)} title="Text read from card">
        <TextPreview title="Text read from card" text={p.contact.rawOcrText} />
      </Dialog>
    </>
  );

  if (mobile) {
    return (
      <>
        <PageHeader title="Check details" onBack={p.onBack} mobileActions={menu} />
        <div className="-mx-4 -mt-3 -mb-[calc(96px+var(--mobile-nav-height))] flex min-h-[calc(100dvh-56px)] flex-col gap-4 bg-white px-4 pt-4 pb-[calc(96px+var(--mobile-nav-height))]">
          {image}
          {form}
        </div>
        <MobileActionBar hideNav>
          <Button variant="secondary" disabled={p.saving} onClick={p.onAgain}><Camera aria-hidden />Scan again</Button>
          {primary}
        </MobileActionBar>
        {dialogs}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button variant="link" onClick={p.onBack}><ArrowLeft aria-hidden />QuickScan</Button>
      </div>
      <PageHeader icon={false} title="Check details" description="Fix anything we misread, then save"
        actions={<><Button variant="secondary" disabled={p.saving} onClick={p.onDiscard}>Discard</Button>{primary}</>} />
      <div className="flex flex-wrap items-start gap-6">
        {photo && (
          <section className={cn(card, 'flex-[1_1_360px]')}>
            {heading('Card photo', menu)}
            {image}
            <div className="flex flex-wrap gap-1">
              <Button variant="ghost" onClick={() => p.onRotate(index)}><RotateCw aria-hidden />Rotate</Button>
              {photos.length < 2 && <Button variant="ghost" onClick={p.onAddBack}><Plus aria-hidden />Add back side</Button>}
              <Button variant="ghost" onClick={p.onAgain}><Camera aria-hidden />Scan again</Button>
            </div>
          </section>
        )}
        {form}
      </div>
      {dialogs}
    </div>
  );
}

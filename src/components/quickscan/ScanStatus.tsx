import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CameraOff, Check, Crop, FilePlus, FileX, Image as ImageIcon, LoaderCircle, MessageCircle, RefreshCw, ScanLine, ScanSearch, WifiOff, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { customerPath, newDocPath } from '../../lib/crm/paths';
import type { Customer } from '../../lib/crm/types';
import { whatsAppHref } from '../../lib/crm/whatsapp';
import { formatPhone } from '../../lib/quickscan/crm';
import type { CameraProblem } from '../CardCameraCapture';
import { Alert, Button, IconButton, MobileActionBar, MobileHeader, useIsMobile } from '../ui';
import { ToggleRow } from './ScanUi';

const quotationPath = (customer: string) => newDocPath({ customer });

export type Problem = 'unclear' | 'offline' | 'file' | CameraProblem;

const camera = (title: string, text: string) => ({ icon: CameraOff, tone: 'bg-line/60 text-body', title, text });
const problems: Record<Problem, { icon: typeof Camera; tone: string; title: string; text: string }> = {
  unclear: { icon: ScanSearch, tone: 'bg-amber-50 text-amber-800', title: 'We couldn’t read this card', text: 'Try brighter light and keep the card flat.' },
  offline: { icon: WifiOff, tone: 'bg-amber-50 text-amber-800', title: 'The card reader didn’t load', text: 'Check your connection and try again, or type the details.' },
  file: { icon: FileX, tone: 'bg-red-50 text-red-700', title: 'That file can’t be scanned', text: 'Choose a JPG or PNG photo of the card.' },
  blocked: camera('Your browser is blocking the camera', 'Allow the camera in your browser’s site settings, or use a photo.'),
  missing: camera('We couldn’t find a camera', 'Connect a camera, or use a photo of the card.'),
  busy: camera('Your camera is busy', 'Close other apps using the camera, or use a photo.'),
};

const frame = 'flex flex-col items-center justify-center gap-2.5 px-4 pt-28 text-center md:min-h-[300px] md:rounded-xl md:border md:border-line md:bg-white md:p-6';

export function ReadingCard({ url, onCancel }: { url: string; onCancel: () => void }) {
  const mobile = useIsMobile();
  const cancel = <Button variant="secondary" onClick={onCancel}>Cancel</Button>;
  return (
    <>
      {mobile && <MobileHeader close title="Scan a card" onBack={onCancel} />}
      <div className={frame}>
        <img src={url} alt="Card photo" className="max-h-40 max-w-[260px] rounded-lg border border-line object-contain" />
        <div role="status" className="flex flex-col items-center gap-2.5">
          <p className="flex items-center gap-2 text-xl/7 font-semibold md:text-base/[23px]">
            <LoaderCircle size={18} aria-hidden className="text-brand motion-safe:animate-spin" />Reading the card
          </p>
          <p className="text-muted">This usually takes a few seconds.</p>
        </div>
        {!mobile && cancel}
      </div>
      {mobile && <MobileActionBar hideNav>{cancel}</MobileActionBar>}
    </>
  );
}

export function ProblemCard({ problem, onRetry, onType, onChooseFile, onAdjust, onClose }: {
  problem: Problem; onRetry: () => void; onType: () => void; onChooseFile: () => void; onAdjust?: () => void; onClose: () => void;
}) {
  const mobile = useIsMobile();
  const { icon: Icon, tone, title, text } = problems[problem];
  const reading = problem === 'unclear' || problem === 'offline';
  const primary: ReactNode = reading
    ? <Button onClick={onRetry}>{problem === 'unclear' ? <Camera aria-hidden /> : <RefreshCw aria-hidden />}Try again</Button>
    : <Button onClick={onChooseFile}><ImageIcon aria-hidden />{problem === 'file' ? 'Choose another' : 'Choose photo'}</Button>;
  const secondary = reading && <Button variant="secondary" onClick={onType}>Type details</Button>;
  return (
    <>
      {mobile && <MobileHeader close title="Scan a card" onBack={onClose} />}
      <div className={cn(frame, 'relative')}>
        {!mobile && <IconButton variant="ghost" aria-label="Close" onClick={onClose} className="absolute top-3 right-3"><X aria-hidden /></IconButton>}
        <span aria-hidden className={cn('grid size-14 place-items-center rounded-lg md:size-11', tone)}><Icon className="size-7 md:size-[22px]" /></span>
        <div role="alert" className="flex flex-col gap-2.5">
          <h2 className="text-xl/7 font-semibold md:text-base/[23px]">{title}</h2>
          <p className="text-muted">{text}</p>
        </div>
        {!mobile && <div className="flex flex-wrap justify-center gap-2">{primary}{secondary}</div>}
        {problem === 'unclear' && onAdjust && <Button variant="link" size="sm" onClick={onAdjust}><Crop aria-hidden />Crop or rotate this photo</Button>}
      </div>
      {mobile && <MobileActionBar hideNav>{secondary}{primary}</MobileActionBar>}
    </>
  );
}

export type Saved = { customer: Customer; reminder: string | null; warning?: string };

export function SavedBanner({ saved }: { saved: Saved }) {
  return (
    <div className="flex flex-col gap-2">
      <Alert variant="success">
        <div className="flex flex-wrap justify-between gap-x-4">
          <span>{saved.customer.name} is in your CRM.{saved.reminder && ` Follow-up set for ${saved.reminder.replace(/^T/, 't')}.`}</span>
          <Link to={quotationPath(saved.customer.id)} className="font-semibold text-brand hover:underline">Create quotation</Link>
        </div>
      </Alert>
      {saved.warning && <Alert variant="warning">{saved.warning}</Alert>}
    </div>
  );
}

export function SavedScreen({ saved, when, busy, error, onRemind, onClose, onAgain }: {
  saved: Saved; when: string; busy: boolean; error: string | null; onRemind: (on: boolean) => void; onClose: () => void; onAgain: () => void;
}) {
  const { customer } = saved;
  return (
    <>
      <MobileHeader close title="Saved" onBack={onClose} />
      <div className="flex flex-col gap-4 pt-1">
        <div role="status" className="flex flex-col items-center gap-2 px-2 pt-8 pb-2 text-center">
          <span aria-hidden className="grid size-14 place-items-center rounded-lg bg-green-50 text-green-700"><Check size={28} /></span>
          <h2 className="text-[22px]/[30px] font-semibold">{customer.name} is in your CRM</h2>
          <p className="text-muted">{[customer.company, formatPhone(customer.mobile)].filter(Boolean).join(' · ')}</p>
        </div>
        {saved.warning && <Alert variant="warning">{saved.warning}</Alert>}
        <div className="rounded-xl border border-line bg-white p-4">
          <ToggleRow label="Remind me to follow up" hint={busy ? 'Saving…' : when} checked={Boolean(saved.reminder)} disabled={busy} onChange={onRemind} />
        </div>
        {error && <Alert variant="error">{error}</Alert>}
        <div className="flex gap-2 [&>a]:min-h-12! [&>a]:px-3! [&>a]:whitespace-nowrap">
          <a className="ui-btn flex-1" href={whatsAppHref(customer.mobile)} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden />WhatsApp</a>
          <Link className="ui-btn flex-[1.5]" to={quotationPath(customer.id)}><FilePlus size={18} aria-hidden />Create quotation</Link>
        </div>
      </div>
      <MobileActionBar hideNav>
        <Link className="ui-btn" to={customerPath(customer.id)}>View in CRM</Link>
        <Button onClick={onAgain}><ScanLine aria-hidden />Scan another</Button>
      </MobileActionBar>
    </>
  );
}

import { ExternalLink, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  isWholeNumber, ordinal, previewCheckIn, type RevisitReward, type RevisitSettings, type RevisitTab,
} from '../../lib/revisit-merchant';
import { IconButton, PhonePreview } from '../ui';
import { RevisitGuestForm, RevisitGuestFrame, RevisitGuestResult, RevisitMenuLink } from './RevisitGuestView';

type Props = {
  businessName: string;
  tab: RevisitTab;
  settings: RevisitSettings;
  rewards: RevisitReward[];
  hasCustomers: boolean;
  hasMenu: boolean;
};

function previewScene({ businessName, tab, rewards, hasCustomers }: Props) {
  const valid = rewards
    .filter((r) => r.name.trim() && isWholeNumber(r.visitThreshold, 9999))
    .sort((a, b) => a.visitThreshold - b.visitThreshold);
  const top = valid.at(-1)?.visitThreshold;
  let total = 0;
  if (tab === 'customers' && hasCustomers && top) total = top;
  if (tab === 'rewards') total = top ? Math.max(1, top - 2) : 3;
  if (!total) return { caption: 'After scanning your QR', result: null };
  return {
    caption: `On their ${ordinal(total)} visit`,
    result: previewCheckIn(businessName, valid, total, tab === 'customers'),
  };
}

function Scene(props: Props & { compact?: boolean }) {
  const { compact } = props;
  const { result } = previewScene(props);
  return (
    <div tabIndex={0} role="group" aria-label="Guest screen" className="flex flex-1 flex-col overflow-y-auto [scrollbar-width:none] focus-visible:-outline-offset-2">
      <div inert className="flex flex-1 flex-col">
        <RevisitGuestFrame businessName={props.businessName} compact={compact}>
          {result ? (
            <RevisitGuestResult result={result} businessName={props.businessName} compact={compact} action={props.hasMenu && <RevisitMenuLink compact={compact} />} />
          ) : (
            <RevisitGuestForm businessName={props.businessName} compact={compact} nameRequired={props.settings.customerNameMode === 'required'} />
          )}
        </RevisitGuestFrame>
      </div>

    </div>
  );
}

export function RevisitPreview(props: Props) {
  const { caption } = previewScene(props);
  return (
    <section aria-label="Guest preview" className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
      <div>
        <h2 className="text-[15px]/[22px] font-semibold">Guest preview</h2>
        <p className="text-[13px]/[19px] text-muted">
          {props.settings.enabled ? caption : 'Once Quick Revisit is on'}
        </p>
      </div>
      <PhonePreview footer={false} className="max-w-[278px]! [&>div]:h-[520px]">
        <Scene {...props} compact />
      </PhonePreview>
    </section>
  );
}

/** Full-screen phone version of the preview. */
export function RevisitPreviewSheet({ guestPath, onClose, ...props }: Props & { guestPath?: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Guest preview"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="fixed inset-0 m-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-hidden bg-white p-0 text-ink"
    >
      <header className="flex min-h-[calc(56px+env(safe-area-inset-top))] shrink-0 items-center gap-1 border-b border-line px-2 pt-[env(safe-area-inset-top)]">
        <IconButton variant="ghost" aria-label="Close" onClick={onClose}><X aria-hidden /></IconButton>
        <h2 className="min-w-0 flex-1 truncate text-[17px]/[22px] font-semibold">Guest preview</h2>
        {guestPath && (
          <a href={guestPath} target="_blank" rel="noreferrer" aria-label="Open guest page" title="Open guest page"
            className="grid size-11 place-items-center rounded-lg text-body hover:bg-paper">
            <ExternalLink size={20} aria-hidden />
          </a>
        )}
      </header>
      <div className="flex min-h-0 flex-1 flex-col overscroll-contain">
        <Scene {...props} />
      </div>
    </dialog>
  );
}

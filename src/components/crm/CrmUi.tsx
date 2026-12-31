import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { useCrm } from '../../lib/crm/context';
import { customerPath } from '../../lib/crm/paths';
import { DEAL_STAGE_LABELS } from '../../lib/crm/terminology';
import type { Customer, DealStage, DocStatus, Quotation } from '../../lib/crm/types';
import { docStatusLabel } from '../../lib/crm/view';
import { telHref, whatsAppHref } from '../../lib/crm/whatsapp';
import { initialsFromName } from '../../lib/initials';
import { Button, Panel, Segmented, StatusPill, useIsMobile } from '../ui';
import type { StatusPillVariant } from '../ui/StatusPill';

export const cardClass = 'min-w-0 overflow-hidden rounded-xl border border-line bg-white';
export const stackClass = 'flex min-w-0 flex-col gap-4 md:gap-6';
export const linkClass = 'inline-flex items-center text-sm font-semibold whitespace-nowrap text-brand hover:text-brand-dark hover:underline max-md:-my-3 max-md:min-h-11';
export const btnIcon = 'size-[18px] md:size-4';
export const captionClass = 'text-[13px]/[19px] text-muted';

const avatarSizes = { sm: 'size-8 text-xs', md: 'size-10 text-sm md:size-9 md:text-[13px]', lg: 'size-14 text-xl' };
export function CrmAvatar({ name, size = 'md' }: { name: string; size?: keyof typeof avatarSizes }) {
  return (
    <span aria-hidden className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-blue-50 font-semibold text-brand-dark', avatarSizes[size])}>
      {initialsFromName(name)}
    </span>
  );
}

export function IconTile({ children, blue, small }: { children: ReactNode; blue?: boolean; small?: boolean }) {
  return (
    <span aria-hidden className={cn(
      'inline-flex shrink-0 items-center justify-center rounded-lg',
      small ? 'size-9 md:size-8 [&>svg]:size-[18px] md:[&>svg]:size-4' : 'size-9 [&>svg]:size-[18px]',
      blue ? 'bg-blue-50 text-brand-dark' : 'bg-paper text-body',
    )}>{children}</span>
  );
}

const stageTone: Record<DealStage, StatusPillVariant> = {
  new: 'neutral', interested: 'offer', quotation: 'pending', negotiation: 'pending', won: 'active', lost: 'expired',
};
export function StagePill({ stage }: { stage: DealStage }) {
  return <StatusPill variant={stageTone[stage] ?? 'neutral'} label={DEAL_STAGE_LABELS[stage] ?? stage} dot={false} />;
}

const docTone: Record<DocStatus, StatusPillVariant> = {
  draft: 'neutral', sent: 'offer', accepted: 'active', paid: 'active', cancelled: 'expired',
};
export function DocPill({ doc }: { doc: Quotation }) {
  const tone = doc.documentType === 'invoice' ? (doc.status === 'paid' ? 'active' : 'pending') : docTone[doc.status] ?? 'neutral';
  return <StatusPill variant={tone} label={docStatusLabel(doc)} dot={false} />;
}

/** Avatar, linked name and a second line. */
export function CustomerCell({ customer, detail, size = 'md', className }: {
  customer: Customer; detail?: ReactNode; size?: 'sm' | 'md'; className?: string;
}) {
  const sub = detail ?? customer.company;
  return (
    <div className={cn('flex min-w-0 items-center', size === 'sm' ? 'gap-2.5' : 'gap-3', className)}>
      <CrmAvatar name={customer.name} size={size} />
      <div className="min-w-0 flex-1">
        <Link to={customerPath(customer.id)} className="block font-semibold text-ink hover:underline max-md:-my-2.5 max-md:py-2.5">{customer.name}</Link>
        {sub ? <p className={captionClass}>{sub}</p> : null}
      </div>
    </div>
  );
}

type ContactProps = { customer: Customer; message?: string };

export function CallLink({ customer, className }: { customer: Customer; className?: string }) {
  const { logCall } = useCrm();
  return (
    <a href={telHref(customer.mobile)} onClick={() => logCall(customer.id)} className={cn('ui-btn', className)}>
      <Phone aria-hidden className={btnIcon} />Call
    </a>
  );
}

export function WhatsAppLink({ customer, message, className }: ContactProps & { className?: string }) {
  return (
    <a href={whatsAppHref(customer.mobile, message)} target="_blank" rel="noreferrer" className={cn('ui-btn', className)}>
      <MessageCircle aria-hidden className={btnIcon} />WhatsApp
    </a>
  );
}

export function ContactLinks({ customer, message, className }: ContactProps & { className?: string }) {
  return <><CallLink customer={customer} className={className} /><WhatsAppLink customer={customer} message={message} className={className} /></>;
}

export const iconLinkClass = 'inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-(--color-control-border) bg-white text-body hover:bg-paper md:size-8';

export function ContactIcons({ customer, message, bordered }: ContactProps & { bordered?: boolean }) {
  const { logCall } = useCrm();
  const cls = bordered ? iconLinkClass : 'inline-flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-paper md:size-8';
  return (
    <div className="flex shrink-0 items-center md:gap-1.5">
      <a href={telHref(customer.mobile)} onClick={() => logCall(customer.id)} aria-label={`Call ${customer.name}`} title="Call" className={cls}>
        <Phone aria-hidden className="size-5 text-brand md:size-4" />
      </a>
      <a href={whatsAppHref(customer.mobile, message)} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${customer.name}`} title="WhatsApp" className={cls}>
        <MessageCircle aria-hidden className="size-5 text-green-700 md:size-4" />
      </a>
    </div>
  );
}

/** Titled card on desktop; heading above a card on phones. */
export function CrmSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  if (!useIsMobile()) return <Panel title={title} action={action} flush>{children}</Panel>;
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-3">
        <h2 className="min-w-0 flex-1 font-semibold">{title}</h2>
        {action}
      </div>
      <div className={cardClass}>{children}</div>
    </section>
  );
}

export function CrmList({ label, children }: { label?: string; children: ReactNode }) {
  return <ul role="list" aria-label={label} className="ui-list">{children}</ul>;
}

export function QuietEmpty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-5 text-muted md:px-5">{children}</p>;
}

export function FilterBar<T extends string>({ label, value, onChange, options }: {
  label: string; value: T; onChange: (id: T) => void; options: { id: T; label: string }[];
}) {
  const mobile = useIsMobile();
  return <Segmented aria-label={label} value={value} onChange={onChange} options={options} variant={mobile ? 'chips' : 'track'} className={mobile ? 'crm-chips' : 'self-start'} />;
}

export type Column = { label: string; width?: string; right?: boolean };

/** Toolbar and table in one card on desktop; toolbar above a list on phones. */
export function CrmTable({ label, toolbar, columns, rows, mobileRows, empty }: {
  label: string; toolbar?: ReactNode; columns: Column[]; rows: ReactNode; mobileRows: ReactNode; empty?: ReactNode;
}) {
  if (useIsMobile()) {
    return (
      <div className={stackClass}>
        {toolbar}
        {empty ?? <div className={cardClass}><CrmList label={label}>{mobileRows}</CrmList></div>}
      </div>
    );
  }
  return (
    <section className={cardClass}>
      {toolbar && <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3.5">{toolbar}</div>}
      {empty ? <div className="[&>div]:rounded-none [&>div]:border-0">{empty}</div> : (
        <div className="overflow-x-auto">
          <table aria-label={label} className="ui-table min-w-[760px]">
            <thead>
              <tr>
                {columns.map((c) => <th key={c.label} scope="col" style={{ width: c.width }} className={c.right ? 'text-right' : undefined}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody>{rows}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Renders long lists in parts. */
export function usePaged<T>(rows: T[], step = 50) {
  const [limit, setLimit] = useState(step);
  const more = rows.length > limit
    ? <div className="flex justify-center p-3"><Button variant="secondary" onClick={() => setLimit(limit + step)}>Show more ({rows.length - limit} left)</Button></div>
    : null;
  return { visible: rows.slice(0, limit), more };
}

const labelClass = 'text-[13px]/[18px] font-medium text-body';

export function SelectField({ label, className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const id = useId();
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <select id={id} className="field disabled:bg-paper disabled:text-muted" {...props}>{children}</select>
    </div>
  );
}

export function TextAreaField({ label, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <textarea id={id} rows={3} className="field crm-short-text placeholder:text-muted" {...props} />
    </div>
  );
}

export function CustomerSelect({ label = 'Customer', ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  const { state } = useCrm();
  return (
    <SelectField label={label} required {...props}>
      <option value="">Select customer</option>
      {state.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </SelectField>
  );
}

/** Rupee input with a tight prefix. */
export function MoneyInput({ label, hideLabel, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hideLabel?: boolean }) {
  const id = useId();
  return (
    <div className={cn('crm-money flex min-w-0 flex-col gap-1.5', className)}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : labelClass}>{label}</label>
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">₹</span>
        <input id={id} type="number" inputMode="decimal" min={0} step="any" className="field block" {...props} />
      </div>
    </div>
  );
}

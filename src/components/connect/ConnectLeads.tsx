import { UserPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatShortDate } from '../../lib/crm/format';
import { CRM_BASE } from '../../lib/crm/paths';
import { formatIndianPhone } from '../../lib/format-phone';
import { initialsFromName } from '../../lib/initials';
import { EmptyState, ResponsiveTable } from '../ui';
import { telHref } from './ConnectCardShell';
import type { Lead } from './connect';

const linkClass = 'text-brand-dark hover:underline';
// Explicit cell styles: the shared layered table styles can lose to the CSS reset.
const th = 'border-b border-line bg-(--color-table-header) px-4 py-2.5 text-xs/[18px] font-medium whitespace-nowrap text-muted';
const td = 'border-b border-line px-4 py-3 align-middle group-last:border-0';
const avatar = (name: string, size: string) => (
  <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-blue-50 font-semibold text-brand-dark ${size}`}>
    {initialsFromName(name)}
  </span>
);

export function ConnectLeads({ leads, loading, error, onRetry, shareAction }: {
  leads: Lead[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  shareAction: ReactNode;
}) {
  return (
    <ResponsiveTable
      label="Contacts exchanged"
      loading={loading}
      error={error}
      onRetry={onRetry}
      empty={!leads.length && (
        <div className="md:[&>div]:py-[76px]">
          <EmptyState
            icon={<UserPlus />}
            title="No contacts exchanged yet"
            description="When a visitor taps Exchange on your card, their details show up here."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {shareAction}
                <Link to={CRM_BASE} className="ui-btn max-md:min-h-12!">Open CRM</Link>
              </div>
            }
          />
        </div>
      )}
      mobileRows={leads.map((lead) => (
        <li key={lead.id} className="flex items-start gap-3 border-t border-line px-4 pt-3 pb-1 first:border-0">
          {avatar(lead.name, 'size-10 text-sm')}
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold text-ink">{lead.name}</p>
              <p className="shrink-0 text-xs/[17px] text-muted">{formatShortDate(lead.createdAt)}</p>
            </div>
            {lead.note && <p className="mt-0.5 text-sm text-body">{lead.note}</p>}
            <div className="flex flex-wrap gap-x-4 text-sm">
              <a href={telHref(lead.phone)} className={`inline-flex min-h-11 items-center ${linkClass}`}>{formatIndianPhone(lead.phone)}</a>
              {lead.email && <a href={`mailto:${lead.email}`} className={`inline-flex min-h-11 items-center ${linkClass}`}>{lead.email}</a>}
            </div>
          </div>
        </li>
      ))}
    >
      <thead>
        <tr>
          {['Name', 'Phone', 'Email', 'Note', 'Received'].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {leads.map((lead) => (
          <tr key={lead.id} className="group hover:bg-paper">
            <td className={td}>
              <span className="flex items-center gap-3">
                {avatar(lead.name, 'size-8 text-xs')}
                <strong className="font-semibold text-ink">{lead.name}</strong>
              </span>
            </td>
            <td className={`${td} whitespace-nowrap`}><a href={telHref(lead.phone)} className={linkClass}>{formatIndianPhone(lead.phone)}</a></td>
            <td className={td}>{lead.email ? <a href={`mailto:${lead.email}`} className={linkClass}>{lead.email}</a> : <span className="text-muted">—</span>}</td>
            <td className={`${td} max-w-sm [overflow-wrap:anywhere]`}>{lead.note || <span className="text-muted">—</span>}</td>
            <td className={`${td} whitespace-nowrap text-muted`}>{formatShortDate(lead.createdAt)}</td>
          </tr>
        ))}
      </tbody>
    </ResponsiveTable>
  );
}

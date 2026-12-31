import type { ReactNode } from 'react';
import { ArrowLeft, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { crmPath } from '../../lib/crm/paths';
import { PageHeader } from '../PageHeader';
import { EmptyState, MobileHeader, useIsMobile } from '../ui';
import { CrmNotice } from './CrmNotice';
import { captionClass, stackClass } from './CrmUi';

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex min-h-9 items-center gap-2 self-start rounded-lg px-1 text-sm font-semibold text-brand hover:text-brand-dark">
      <ArrowLeft size={16} aria-hidden />{label}
    </Link>
  );
}

/** Standalone page: back link and title on desktop, compact header on phones. */
export function CrmSubpage({ title, description, mobileSubtitle, backTo, backLabel = 'Back', onBack, close, actions, mobileActions, children }: {
  title: string; description?: ReactNode; mobileSubtitle?: ReactNode; backTo: string; backLabel?: string;
  onBack?: () => void;
  /** Marks a form: X on phones, and the form reports its own save errors. */
  close?: boolean; actions?: ReactNode; mobileActions?: ReactNode; children: ReactNode;
}) {
  const notice = close ? null : <CrmNotice />;
  if (useIsMobile()) {
    return (
      <div>
        <MobileHeader title={title} subtitle={mobileSubtitle} back={onBack ? undefined : backTo} onBack={onBack} close={close} actions={mobileActions} />
        <div className={stackClass}>{notice}{children}</div>
      </div>
    );
  }
  return (
    <div className={stackClass}>
      <BackLink to={backTo} label={backLabel} />
      <PageHeader icon={false} title={title} description={description} actions={actions} />
      {notice}
      {children}
    </div>
  );
}

/** Page reached from the CRM tabs or More. Desktop chrome comes from CrmLayout. */
export function CrmTabPage({ title, back = crmPath(), mobileActions, children }: {
  title: string; back?: string; mobileActions?: ReactNode; children: ReactNode;
}) {
  if (useIsMobile()) {
    return (
      <div>
        <MobileHeader title={title} back={back} actions={mobileActions} />
        <div className={stackClass}><CrmNotice />{children}</div>
      </div>
    );
  }
  return <div className={stackClass}><CrmNotice />{children}</div>;
}

/** Secondary page under More, with its own heading on desktop. */
export function CrmMoreSubpage({ title, description, actions, mobileActions, children }: {
  title: string; description?: string; actions?: ReactNode; mobileActions?: ReactNode; children: ReactNode;
}) {
  const mobile = useIsMobile();
  return (
    <CrmTabPage title={title} back={crmPath('more')} mobileActions={mobileActions}>
      {!mobile && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg/7 font-semibold">{title}</h2>
            {description && <p className="text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {mobile && description && <p className={captionClass}>{description}</p>}
      {children}
    </CrmTabPage>
  );
}

export function CustomerNotFound() {
  return (
    <CrmSubpage title="Customer" backTo={crmPath('customers')} backLabel="Customers">
      <EmptyState icon={<Users />} title="Customer not found" description="This customer may have been removed, or the link is wrong."
        action={<Link to={crmPath('customers')} className="ui-btn">View customers</Link>} />
    </CrmSubpage>
  );
}

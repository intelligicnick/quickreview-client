import { Fragment, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, ConfirmDialog, MobileActionBar, Panel, SplitLayout, useIsMobile } from '../../ui';
import { SaveError, useUnsavedGuard, type CrmSubmit } from '../CrmForm';
import { CrmSubpage } from '../CrmSubpage';

/** Two-column builder used for quotations, invoices and sales. */
export function BuilderPage({ title, description, mobileSubtitle, backTo, backLabel, form, dirty, error, actions, sections, summary, aside }: {
  title: string; description?: string; mobileSubtitle?: string; backTo: string; backLabel: string;
  form: CrmSubmit; dirty: boolean; error: string | null;
  /** Main actions, primary last. */
  actions: ReactNode;
  sections: ReactNode[]; summary: ReactNode; aside?: ReactNode;
}) {
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const [asking, setAsking] = useState(false);
  const unsaved = dirty && !form.failed;
  useUnsavedGuard(unsaved);
  const leave = () => navigate(backTo, { replace: true });
  const locked = form.busy || form.failed;
  const buttons = form.failed
    ? <>
        <Button variant="secondary" disabled={form.busy} onClick={leave}>Close</Button>
        <Button loading={form.busy} onClick={() => void form.submit(() => () => undefined)}>Try again</Button>
      </>
    : actions;

  return (
    <CrmSubpage title={title} description={description} mobileSubtitle={mobileSubtitle} backTo={backTo} backLabel={backLabel} close
      onBack={() => { if (!form.busy) { if (unsaved) setAsking(true); else leave(); } }} actions={buttons}>
      <SaveError form={form} />
      {error && <Alert variant="error">{error}</Alert>}
      <SplitLayout aside={<>
        <Panel className={mobile ? undefined : 'crm-snug'} title={mobile ? undefined : 'Summary'}>{summary}</Panel>
        {aside}
      </>}>
        {mobile
          ? <fieldset disabled={locked} className="flex flex-col gap-4">{sections.map((s, i) => <Fragment key={i}>{s}</Fragment>)}</fieldset>
          : (
            <Panel>
              <fieldset disabled={locked} className="flex flex-col gap-4">
                {sections.map((s, i) => <Fragment key={i}>{i > 0 && <hr className="border-line" />}{s}</Fragment>)}
              </fieldset>
            </Panel>
          )}
      </SplitLayout>
      {mobile && <MobileActionBar hideNav>{buttons}</MobileActionBar>}
      <ConfirmDialog open={asking} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing"
        onConfirm={leave} onClose={() => setAsking(false)}>
        What you entered here won’t be saved.
      </ConfirmDialog>
    </CrmSubpage>
  );
}

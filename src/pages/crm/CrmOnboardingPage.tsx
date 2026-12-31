import { useEffect, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { SaveError, useCrmSubmit, useUnsavedGuard } from '../../components/crm/CrmForm';
import { PageHeader } from '../../components/PageHeader';
import { Button, Field, MobileActionBar, Panel, ProgressBar, useIsMobile } from '../../components/ui';
import { cn } from '../../lib/cn';
import { useCrm } from '../../lib/crm/context';
import { crmPath } from '../../lib/crm/paths';
import { BUSINESS_TYPE_LABELS, GOAL_LABELS } from '../../lib/crm/terminology';
import type { BusinessType, CrmProfile } from '../../lib/crm/types';
import { useLocationContext } from '../../lib/location-context';

type Goal = CrmProfile['goals'][number];
const STEPS = 5;

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn(
      'flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left font-medium',
      on ? 'border-brand bg-blue-50 text-brand-dark' : 'border-(--color-control-border) bg-white text-body hover:bg-paper',
    )}>
      {children}{on && <Check size={16} aria-hidden />}
    </button>
  );
}

export function CrmOnboardingPage() {
  const { state, setProfile } = useCrm();
  const { selected } = useLocationContext();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const form = useCrmSubmit();
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const [draft, setDraft] = useState<Partial<CrmProfile>>({ goals: ['customers', 'followups'] });
  useUnsavedGuard(!started && (step > 0 || Boolean(draft.ownerName || draft.mobile)));

  useEffect(() => {
    if (draft.businessName?.trim()) return;
    const fromProfile = selected?.businessName?.trim() || selected?.name?.trim() || '';
    if (!fromProfile) return;
    setDraft((prev) => ({ ...prev, businessName: fromProfile }));
  }, [selected?.businessName, selected?.name, draft.businessName]);

  if (state.profile?.onboardedAt && !started) return <Navigate to={crmPath()} replace />;

  const canNext = Boolean([draft.businessName?.trim(), draft.businessType, draft.ownerName?.trim(), draft.mobile?.trim(), true][step]);
  const goals = draft.goals ?? [];

  function next() {
    if (!canNext) return;
    if (step < STEPS - 1) { setStep(step + 1); return; }
    setStarted(true);
    void form.submit(() => {
      setProfile({
        businessName: draft.businessName!.trim(),
        businessType: draft.businessType!,
        ownerName: draft.ownerName!.trim(),
        mobile: draft.mobile!.trim(),
        goals: goals.length ? goals : ['customers'],
        onboardedAt: new Date().toISOString(),
      });
      return () => navigate(crmPath(), { replace: true });
    });
  }

  const progress = `Step ${step + 1} of ${STEPS}`;
  const actions = <>
    {step > 0 && !started && <Button variant="secondary" onClick={() => setStep(step - 1)}>Back</Button>}
    <Button type="submit" form="crm-onboarding" disabled={!canNext} loading={form.busy}>
      {form.busy ? 'Saving…' : form.failed ? 'Try again' : step === STEPS - 1 ? 'Open CRM' : 'Continue'}
    </Button>
  </>;

  return (
    <div>
      <PageHeader title="Set up CRM" description="A few quick questions to get started." mobileSubtitle={progress} back={false} />
      <form id="crm-onboarding" className="flex flex-col gap-4 md:mt-6 md:max-w-xl" onSubmit={(e) => { e.preventDefault(); next(); }}>
        <div className="flex flex-col gap-2">
          {!mobile && <p className="text-[13px]/[18px] font-medium text-body">{progress}</p>}
          <ProgressBar aria-label={progress} value={step + 1} max={STEPS} />
        </div>
        <SaveError form={form} />
        <Panel>
          {step === 0 && <Field key="b" label="Business name" required autoFocus value={draft.businessName ?? ''}
            onChange={(e) => setDraft({ ...draft, businessName: e.target.value })} />}
          {step === 1 && (
            <fieldset>
              <legend className="mb-3 text-base/[23px] font-semibold">What type of business do you run?</legend>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(BUSINESS_TYPE_LABELS) as BusinessType[]).map((key) => (
                  <Choice key={key} on={draft.businessType === key} onClick={() => setDraft({ ...draft, businessType: key })}>{BUSINESS_TYPE_LABELS[key]}</Choice>
                ))}
              </div>
            </fieldset>
          )}
          {step === 2 && <Field key="o" label="Your name" required autoFocus value={draft.ownerName ?? ''}
            onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })} />}
          {step === 3 && <Field key="m" label="Mobile number" required autoFocus type="tel" inputMode="tel" value={draft.mobile ?? ''}
            onChange={(e) => setDraft({ ...draft, mobile: e.target.value })} />}
          {step === 4 && (
            <fieldset disabled={started}>
              <legend className="mb-3 text-base/[23px] font-semibold">What do you want to manage?</legend>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(GOAL_LABELS) as Goal[]).map((g) => {
                  const on = goals.includes(g);
                  return <Choice key={g} on={on} onClick={() => setDraft({ ...draft, goals: on ? goals.filter((x) => x !== g) : [...goals, g] })}>{GOAL_LABELS[g]}</Choice>;
                })}
              </div>
            </fieldset>
          )}
        </Panel>
        {mobile ? <MobileActionBar>{actions}</MobileActionBar> : <div className="flex justify-end gap-2">{actions}</div>}
      </form>
    </div>
  );
}

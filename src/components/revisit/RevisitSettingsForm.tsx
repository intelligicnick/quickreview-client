import { isWholeNumber, type RevisitSettings } from '../../lib/revisit-merchant';
import { Field, StatusPill } from '../ui';
import { RevisitSaveBar, SelectField, SwitchRow, useSave } from './RevisitForm';

export function RevisitSettingsForm({ value, pristine, onChange, onSave, onDiscard }: {
  value: RevisitSettings;
  pristine: boolean;
  onChange: (next: RevisitSettings) => void;
  onSave: () => Promise<void>;
  onDiscard: () => void;
}) {
  const state = useSave(onSave, 'Couldn’t save your settings. Try again.');
  const set = (patch: Partial<RevisitSettings>) => onChange({ ...value, ...patch });
  const hours = value.visitFrequencyHours;
  const byHours = value.visitFrequency === 'every_x_hours';
  const valid = !byHours || isWholeNumber(hours, 168);

  return (
    <>
      <section className="rounded-xl border border-line bg-white p-4">
        <SwitchRow label="Quick Revisit" checked={value.enabled} onChange={(enabled) => set({ enabled })}
          description={value.enabled ? 'Guests can count visits and earn rewards' : 'Turn on so guests can count visits and earn rewards'} />
      </section>
      <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4 md:p-5">
        <h2 className="text-base/[23px] font-semibold">Counting visits</h2>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <SelectField label="Visit frequency" value={value.visitFrequency} onChange={(visitFrequency) => set({ visitFrequency })}
            options={[['once_per_day', 'Once per day'], ['every_x_hours', 'Once every set number of hours'], ['unlimited', 'Every time they scan']]} />
          {byHours && (
            <div className="flex flex-col gap-1.5">
              <Field label="Hours between visits" type="number" inputMode="numeric" min={1} max={168} value={hours || ''}
                aria-describedby={valid ? 'revisit-hours-help' : undefined}
                error={valid ? undefined : 'Enter a whole number from 1 to 168'}
                onChange={(e) => set({ visitFrequencyHours: Number(e.target.value) })} />
              {valid && (
                <p id="revisit-hours-help" className="text-xs/[17px] text-muted">
                  Scanning again within {hours} {hours === 1 ? 'hour' : 'hours'} doesn’t count
                </p>
              )}
            </div>
          )}
          <div className="md:col-start-1">
            <SelectField label="Where visits count" value={value.loyaltyScope} onChange={(loyaltyScope) => set({ loyaltyScope })}
              options={[['per_location', 'This location only'], ['business_wide', 'All locations']]} />
          </div>
          <SelectField label="Ask for customer name" value={value.customerNameMode} onChange={(customerNameMode) => set({ customerNameMode })}
            options={[['optional', 'Optional'], ['required', 'Required']]} />
        </div>
        <div className="border-t border-line pt-4">
          <SwitchRow label="Check numbers with an OTP" description="Guests confirm their number with a code"
            badge={<StatusPill variant="neutral" label="Coming soon" />} checked={value.otpEnabled} disabled />
        </div>
      </section>
      <RevisitSaveBar pristine={pristine} state={state} onDiscard={onDiscard} onSave={() => valid && void state.run()} />
    </>
  );
}

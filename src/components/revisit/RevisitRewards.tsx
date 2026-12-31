import { useState } from 'react';
import { Gift, Plus, Trash2 } from 'lucide-react';
import { isWholeNumber, type RevisitReward } from '../../lib/revisit-merchant';
import { Button, ConfirmDialog, EmptyState, Field, IconButton, useIsMobile } from '../ui';
import { RevisitSaveBar, useSave } from './RevisitForm';

export type RewardDraft = RevisitReward & { key: string };

let seq = 0;
export const toDrafts = (rows: RevisitReward[]): RewardDraft[] =>
  rows.filter((r) => r.active !== false).map((r) => ({ ...r, key: r.id ?? `new-${++seq}` }));

export function RevisitRewards({ rows, pristine, onChange, onSave, onDiscard }: {
  rows: RewardDraft[];
  pristine: boolean;
  onChange: (rows: RewardDraft[]) => void;
  onSave: () => Promise<void>;
  onDiscard: () => void;
}) {
  const mobile = useIsMobile();
  const [checked, setChecked] = useState(false);
  const [removing, setRemoving] = useState<RewardDraft | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const state = useSave(onSave, 'Couldn’t save your rewards. Try again.');

  const update = (key: string, patch: Partial<RewardDraft>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key: string) => onChange(rows.filter((r) => r.key !== key));
  function add() {
    const key = `new-${++seq}`;
    const last = Math.max(0, ...rows.map((r) => r.visitThreshold || 0));
    setAdded(key);
    onChange([...rows, { key, name: '', visitThreshold: last ? Math.min(9999, last + 5) : 3, rewardValue: '' }]);
  }
  function save() {
    setChecked(true);
    if (rows.every((r) => r.name.trim() && isWholeNumber(r.visitThreshold, 9999))) {
      setChecked(false);
      void state.run();
    }
  }

  const addButton = <Button variant="link" className="self-start" onClick={add} disabled={state.busy}><Plus aria-hidden />Add milestone</Button>;

  const list = rows.map((r) => {
    const title = r.name.trim() || 'New reward';
    const trash = (
      <IconButton variant="ghost" aria-label={`Remove ${title}`} disabled={state.busy}
        className={mobile ? undefined : 'mt-[26px] size-10!'}
        onClick={() => (!r.id && !r.name.trim() && !r.rewardValue?.trim() ? remove(r.key) : setRemoving(r))}>
        <Trash2 aria-hidden />
      </IconButton>
    );
    const name = (
      <Field label="Reward name" placeholder="e.g. Regular" maxLength={120} autoFocus={r.key === added}
        className="md:flex-[1_1_180px]" value={r.name} onChange={(e) => update(r.key, { name: e.target.value })}
        error={checked && !r.name.trim() ? 'Enter a name' : undefined} />
    );
    const visits = (
      <Field label="After visits" type="number" inputMode="numeric" min={1} max={9999} className="w-[110px] shrink-0"
        value={r.visitThreshold || ''} onChange={(e) => update(r.key, { visitThreshold: Number(e.target.value) })}
        error={checked && !isWholeNumber(r.visitThreshold, 9999) ? 'Enter 1 to 9999' : undefined} />
    );
    const value = (
      <Field label="Guest gets" placeholder="e.g. 10% off" maxLength={120} className="flex-1 md:basis-40"
        value={r.rewardValue ?? ''} onChange={(e) => update(r.key, { rewardValue: e.target.value })} />
    );
    return mobile ? (
      <section key={r.key} aria-label={title} className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
        <div className="-my-2 -mr-2 flex items-center gap-3">
          <h2 className="min-w-0 flex-1 font-semibold">{title}</h2>
          {trash}
        </div>
        {name}
        <div className="flex items-start gap-3">{visits}{value}</div>
      </section>
    ) : (
      <div key={r.key} role="group" aria-label={title} className="flex flex-wrap items-start gap-3 border-b border-line pb-4">
        {name}{visits}{value}{trash}
      </div>
    );
  });

  return (
    <>
      {!rows.length ? (
        <EmptyState icon={<Gift />} title="No rewards yet"
          description="Choose what guests get, and after how many visits."
          action={<Button variant={pristine ? 'primary' : 'secondary'} onClick={add}><Plus aria-hidden />Add milestone</Button>} />
      ) : mobile ? (
        <>{list}{addButton}</>
      ) : (
        <section className="flex flex-col gap-4 rounded-xl border border-line bg-white p-5">
          <div>
            <h2 className="text-base/[23px] font-semibold">Visit rewards</h2>
            <p className="text-[13px]/[19px] text-muted">Choose what guests get, and after how many visits</p>
          </div>
          {list}
          {addButton}
        </section>
      )}
      {(rows.length > 0 || !pristine) && (
        <RevisitSaveBar pristine={pristine} state={state} onSave={save} onDiscard={() => { setChecked(false); onDiscard(); }} />
      )}
      <ConfirmDialog open={Boolean(removing)} title="Remove this reward?" confirmLabel="Remove reward"
        onClose={() => setRemoving(null)}
        onConfirm={() => { if (removing) remove(removing.key); setRemoving(null); }}>
        Guests will no longer see or earn “{removing?.name.trim() || 'New reward'}” once you save your changes.
      </ConfirmDialog>
    </>
  );
}

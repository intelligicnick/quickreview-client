import { Plus, Type, X } from 'lucide-react';
import { useState } from 'react';
import { Button, Dialog, Field, ListRow, Segmented } from '../ui';
import { Chip, Chips, Group, labelClass, Stepper, Toggle } from './controls';
import { DEFAULT_LINES, FESTIVALS, hasOffer, OFFERS, SCOPES, type AspectOption, type Draft, type FestivalChoice, type OfferKind } from './options';

type Props = { draft: Draft; set: (changes: Partial<Draft>) => void; onFestival: (f: FestivalChoice) => void };

const chip = (id: FestivalChoice) => ({ id, label: id === 'Other' ? 'Other event' : id });

function FestivalPicker({ draft, set, onFestival, mobile }: Props & { mobile: boolean }) {
  const [more, setMore] = useState(false);
  const count = mobile ? 4 : 6;
  const top: FestivalChoice[] = FESTIVALS.slice(0, count);
  const rest: FestivalChoice[] = [...FESTIVALS.slice(count), 'Other'];
  const expanded = !mobile && more;
  const shown = expanded ? [...top, ...rest] : rest.includes(draft.festival) ? [...top, draft.festival] : top;
  const pick = (f: FestivalChoice) => { onFestival(f); setMore(false); };

  return (
    <Group label="Festival">
      <Chips label="Festival" value={draft.festival} options={shown.map(chip)} onChange={onFestival}>
        {!expanded && <Chip expanded={more} onClick={() => setMore(true)}>{mobile ? 'More' : 'More festivals'}</Chip>}
      </Chips>
      {draft.festival === 'Other' && (
        <Field label="Event name" placeholder="Your event name" maxLength={80} autoFocus={!draft.customFestival}
          value={draft.customFestival} onChange={(e) => set({ customFestival: e.target.value })} />
      )}
      {mobile && (
        <Dialog open={more} onClose={() => setMore(false)} title="Choose a festival">
          <ul className="divide-y divide-line -mx-4">
            {rest.map((f) => <ListRow key={f} title={chip(f).label} onClick={() => pick(f)} />)}
          </ul>
        </Dialog>
      )}
    </Group>
  );
}

function OfferChoices({ draft, set, mobile }: Props & { mobile: boolean }) {
  const { offerKind, offerValue } = draft;
  const pickKind = (kind: OfferKind) =>
    set({ offerKind: kind, offerValue: kind === 'percent' ? Math.min(100, offerValue) : offerValue });
  const offer = <Group label="Offer"><Chips label="Offer" value={offerKind} options={OFFERS} onChange={pickKind} /></Group>;
  const stepper = (offerKind === 'percent' || offerKind === 'flat') && (
    <Stepper kind={offerKind} value={offerValue} onChange={(value) => set({ offerValue: value })} />
  );
  return (
    <>
      {mobile ? (
        <>
          {offer}
          {stepper && (
            <div className="flex items-center gap-3">
              <h2 className="flex-1 text-[15px]/[22px] font-semibold">Value</h2>
              {stepper}
            </div>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-start gap-x-6 gap-y-5">
          {offer}
          {stepper && <Group label="Value">{stepper}</Group>}
        </div>
      )}
      <Group label="Applies to">
        <Chips label="Applies to" value={draft.appliesTo} options={SCOPES} onChange={(appliesTo) => set({ appliesTo })} />
      </Group>
    </>
  );
}

function MainFields(props: Props & { mobile: boolean }) {
  const { draft, set } = props;
  if (draft.template === 'custom') {
    return (
      <div className="flex flex-col gap-2">
        <label htmlFor="design-prompt" className={labelClass}>Describe your poster</label>
        <textarea id="design-prompt" className="field" rows={3} maxLength={500} placeholder="Grand opening banner with gold ribbons…"
          value={draft.prompt} onChange={(e) => set({ prompt: e.target.value })} />
      </div>
    );
  }
  if (!hasOffer(draft.template)) {
    return (
      <Field label="Line for the poster" placeholder={DEFAULT_LINES[draft.template]} maxLength={60}
        value={draft.customLine} onChange={(e) => set({ customLine: e.target.value })} />
    );
  }
  return (
    <>
      {draft.template === 'festival' && <FestivalPicker {...props} />}
      <OfferChoices {...props} />
    </>
  );
}

const contactFields = ({ draft, set }: Pick<Props, 'draft' | 'set'>) => [
  { key: 'businessName' as const, label: 'Business name', on: draft.includeBusinessName, toggle: (on: boolean) => set({ includeBusinessName: on }),
    input: { maxLength: 80, placeholder: 'Your business name', autoComplete: 'organization' } },
  { key: 'phoneNumber' as const, label: 'Phone number', on: draft.includePhone, toggle: (on: boolean) => set({ includePhone: on }),
    input: { maxLength: 24, placeholder: '+91 98765 43210', type: 'tel', autoComplete: 'tel' } },
];

const lineInput = { placeholder: 'e.g. Valid till Sunday', maxLength: 60 };

export function DesktopOfferFields(props: Props) {
  const { draft, set } = props;
  const [adding, setAdding] = useState(false);
  return (
    <>
      <MainFields {...props} mobile={false} />
      {hasOffer(draft.template) && (adding || draft.customLine ? (
        <div className="flex items-end gap-2">
          <Field label="Custom line" className="flex-1" autoFocus={adding} {...lineInput}
            value={draft.customLine} onChange={(e) => set({ customLine: e.target.value })} />
          <Button variant="ghost" className="md:min-h-10!" onClick={() => { set({ customLine: '' }); setAdding(false); }}>
            <X aria-hidden />Remove
          </Button>
        </div>
      ) : (
        <Button variant="link" className="self-start" onClick={() => setAdding(true)}><Plus aria-hidden />Add a custom line</Button>
      ))}
      <hr className="border-line" />
      <div className="grid grid-cols-2 gap-4">
        {contactFields(props).map((f) => (
          <div key={f.key} className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center gap-3">
              <span aria-hidden className={`${labelClass} flex-1`}>{f.label}</span>
              <Toggle label={`Show ${f.label.toLowerCase()}`} checked={f.on} onChange={f.toggle} />
            </div>
            <Field label={f.label} hideLabel disabled={!f.on} {...f.input} value={draft[f.key]} onChange={(e) => set({ [f.key]: e.target.value })} />
          </div>
        ))}
      </div>
    </>
  );
}

type SheetKey = 'businessName' | 'phoneNumber' | 'customLine';

export function MobileOfferFields({ options, ...props }: Props & { options: AspectOption[] }) {
  const { draft, set } = props;
  const [sheet, setSheet] = useState<{ key: SheetKey; value: string } | null>(null);
  const fields = contactFields(props);
  const editing = fields.find((f) => f.key === sheet?.key);

  function commit() {
    if (!sheet) return;
    set({ [sheet.key]: sheet.value.trim() });
    if (editing && sheet.value.trim()) editing.toggle(true);
    setSheet(null);
  }

  return (
    <>
      <MainFields {...props} mobile />
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
        {fields.map((f) => (
          <li key={f.key} className="flex items-center gap-2 pr-4">
            <button type="button" aria-label={`Edit ${f.label.toLowerCase()}: ${draft[f.key] || 'not added'}`}
              onClick={() => setSheet({ key: f.key, value: draft[f.key] })}
              className="min-w-0 flex-1 cursor-pointer py-2.5 pl-4 text-left focus-visible:-outline-offset-2">
              <span className="block font-semibold text-ink">{f.label}</span>
              <span className="block truncate text-[13px]/[19px] text-muted">{draft[f.key] || 'Tap to add'}</span>
            </button>
            <Toggle label={`Show ${f.label.toLowerCase()}`} checked={f.on} onChange={f.toggle} />
          </li>
        ))}
        {hasOffer(draft.template) && (
          <ListRow
            leading={<span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-paper text-body"><Type size={18} /></span>}
            title={draft.customLine ? 'Custom line' : 'Add a custom line'}
            subtitle={draft.customLine || 'Optional'}
            onClick={() => setSheet({ key: 'customLine', value: draft.customLine })}
          />
        )}
      </ul>
      <Group label="Size">
        <Segmented aria-label="Size" className="w-full [&>button]:px-1.5" value={draft.aspectRatio}
          onChange={(aspectRatio) => set({ aspectRatio })} options={options.map(({ id, label }) => ({ id, label }))} />
      </Group>
      <Dialog open={Boolean(sheet)} onClose={() => setSheet(null)} title={editing?.label ?? 'Custom line'}
        footer={<>
          {sheet?.key === 'customLine' && draft.customLine && (
            <Button variant="secondary" onClick={() => { set({ customLine: '' }); setSheet(null); }}>Remove</Button>
          )}
          <Button type="submit" form="design-sheet">Done</Button>
        </>}>
        {sheet && (
          <form id="design-sheet" className="p-0.5" onSubmit={(e) => { e.preventDefault(); commit(); }}>
            <Field label={editing?.label ?? 'Custom line'} hideLabel data-autofocus {...(editing?.input ?? lineInput)}
              value={sheet.value} onChange={(e) => setSheet({ ...sheet, value: e.target.value })} />
          </form>
        )}
      </Dialog>
    </>
  );
}

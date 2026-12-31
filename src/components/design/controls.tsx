import { Minus, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { formatInr } from '../../lib/crm/format';
import { IconButton, Segmented } from '../ui';
import { LOOKS, PICTURE_MODES, type OfferKind, type PictureMode } from './options';

export const labelClass = 'text-[13px]/[19px] font-medium text-body';

export function Group({ label, action, children, className }: { label: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <div className="flex items-center gap-3">
        <h2 className={cn(labelClass, 'flex-1')}>{label}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}

export function Chip({ pressed, onClick, children, expanded }: { pressed?: boolean; onClick: () => void; children: ReactNode; expanded?: boolean }) {
  return (
    <button type="button" aria-pressed={pressed} aria-expanded={expanded} onClick={onClick}
      className={cn('inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border px-3 text-sm/[18px] font-medium whitespace-nowrap transition-colors md:min-h-8 md:text-[13px]/[18px]',
        pressed ? 'border-brand bg-blue-50 text-brand-dark' : 'border-(--color-control-border) bg-white text-body hover:bg-paper')}>
      {children}
    </button>
  );
}

export function Chips<T extends string>({ label, value, options, onChange, children }: {
  label: string; value: T; options: { id: T; label: string }[]; onChange: (id: T) => void; children?: ReactNode;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => <Chip key={o.id} pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</Chip>)}
      {children}
    </div>
  );
}

export function MoodPicker({ look, onLook, picture, onPicture }: {
  look: string; onLook: (id: string) => void; picture: PictureMode; onPicture: (id: PictureMode) => void;
}) {
  return (
    <Group label="Mood" action={<Segmented aria-label="Picture style" value={picture} onChange={onPicture} options={PICTURE_MODES} className="md:[&>button]:min-h-[26px]" />}>
      <div role="group" aria-label="Mood" className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        {LOOKS.map((item) => (
          <button key={item.id} type="button" aria-pressed={look === item.id} onClick={() => onLook(item.id)}
            className={cn('flex min-w-0 cursor-pointer flex-col rounded-[10px] border-2 bg-white p-1 text-left transition-colors',
              look === item.id ? 'border-brand' : 'border-white ring-1 ring-(--color-control-border) hover:ring-(--color-toggle-off)')}>
            <span aria-hidden className="block h-[52px] w-full rounded-md" style={{ background: item.swatch }} />
            <span className="block px-1 pt-1.5 pb-0.5 text-[13px]/[18px] font-semibold text-ink">{item.label}</span>
            <span className="block px-1 pb-0.5 text-xs/4 text-muted">{item.hint}</span>
          </button>
        ))}
      </div>
    </Group>
  );
}

export function Stepper({ kind, value, onChange }: { kind: OfferKind; value: number; onChange: (value: number) => void }) {
  const step = kind === 'percent' ? 5 : 50;
  const max = kind === 'percent' ? 100 : Infinity;
  return (
    <div role="group" aria-label="Value" className="flex items-center gap-2">
      <IconButton aria-label="Decrease value" className="md:size-8" disabled={value <= 1} onClick={() => onChange(Math.max(1, value - step))}>
        <Minus aria-hidden />
      </IconButton>
      <output aria-live="polite" className="min-w-[52px] text-center text-lg/[26px] font-semibold text-ink tabular-nums">
        {kind === 'percent' ? `${value}%` : formatInr(value)}
      </output>
      <IconButton aria-label="Increase value" className="md:size-8" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        <Plus aria-hidden />
      </IconButton>
    </div>
  );
}

/** Switch without a visible label, for rows that lay out their own text. */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-end rounded-lg md:min-h-6 md:min-w-0">
      <span aria-hidden className={cn('h-5 w-9 rounded-full p-0.5 transition-colors', checked ? 'bg-brand' : 'bg-(--color-toggle-off)')}>
        <span className={cn('block size-4 rounded-full bg-white motion-safe:transition-transform', checked && 'translate-x-4')} />
      </span>
    </button>
  );
}

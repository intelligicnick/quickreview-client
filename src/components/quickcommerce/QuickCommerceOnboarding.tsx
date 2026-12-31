import { useState } from 'react';
import { Car, Check, Croissant, Gem, Package, Pill, Scissors, Shapes, Shirt, ShoppingBasket, Smartphone, Sofa, Store, Utensils, Wrench, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { itemWording } from '../../lib/catalog-copy';
import { Button, MobileActionBar, useIsMobile } from '../ui';
import { card } from './catalog-ui';

export type OnboardingOption = { id: string; emoji: string; title: string; subtitle: string };

const icons: Record<string, LucideIcon> = {
  restaurant: Utensils, grocery: ShoppingBasket, jewellery: Gem, fashion: Shirt, electronics: Smartphone, beauty: Scissors,
  pharmacy: Pill, bakery: Croissant, home_furniture: Sofa, automobile: Car, services: Wrench, retail: Store, general: Package,
};

type Props = {
  options: OnboardingOption[];
  busy?: boolean;
  initialPrimary?: string | null;
  initialAlso?: string[];
  title?: string;
  subtitle?: string;
  onCancel?: () => void;
  onComplete: (primary: string, alsoSelected: string[]) => void | Promise<void>;
};

export function QuickCommerceOnboarding({
  options, busy = false, initialPrimary = null, initialAlso = [],
  title = 'Let’s set up your QuickPick', subtitle = 'What type of business do you run?', onCancel, onComplete,
}: Props) {
  const mobile = useIsMobile();
  const [primary, setPrimary] = useState<string | null>(initialPrimary);
  const [multi, setMulti] = useState(initialAlso.length > 0);
  const [also, setAlso] = useState<string[]>(initialAlso);

  function choose(id: string) {
    if (!multi) { setPrimary(id); setAlso([]); }
    else if (!primary || primary === id) { setPrimary(id); setAlso((prev) => prev.filter((row) => row !== id)); }
    else setAlso((prev) => (prev.includes(id) ? prev.filter((row) => row !== id) : [...prev, id]));
  }

  const actions = <>
    {onCancel && <Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button>}
    <Button disabled={!primary} loading={busy} onClick={() => void onComplete(primary!, also.filter((row) => row !== primary))}>
      {busy ? 'Saving…' : onCancel ? 'Save' : 'Continue'}
    </Button>
  </>;

  return (
    <section className={cn(card, 'flex w-full max-w-4xl flex-col gap-4 p-4 md:p-5')}>
      <div>
        <h2 className="text-base/[23px] font-semibold">{title}</h2>
        <p className="text-muted">{subtitle}</p>
      </div>
      <label className="inline-flex min-h-11 items-center gap-2 self-start text-body md:min-h-6">
        <input type="checkbox" className="size-5 accent-brand md:size-4" checked={multi}
          onChange={(e) => { setMulti(e.target.checked); if (!e.target.checked) setAlso([]); }} />
        I run more than one type of business
      </label>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((option) => {
          const isPrimary = primary === option.id;
          const isSecondary = multi && also.includes(option.id);
          const Icon = icons[option.id] ?? Shapes;
          return (
            <li key={option.id}>
              <button type="button" disabled={busy} aria-pressed={isPrimary || isSecondary} onClick={() => choose(option.id)}
                className={cn('flex h-full w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors',
                  isPrimary || isSecondary ? 'border-brand bg-blue-50' : 'border-line bg-white hover:bg-paper')}>
                <Icon size={20} aria-hidden className={isPrimary || isSecondary ? 'text-brand-dark' : 'text-body'} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{itemWording(option.title)}</span>
                  <span className="block text-[13px]/[18px] text-body">{isPrimary && multi ? 'Main type' : itemWording(option.subtitle)}</span>
                </span>
                {(isPrimary || isSecondary) && <Check size={18} aria-hidden className="text-brand-dark" />}
              </button>
            </li>
          );
        })}
      </ul>
      {mobile ? <MobileActionBar>{actions}</MobileActionBar> : <div className="flex justify-end gap-2">{actions}</div>}
    </section>
  );
}

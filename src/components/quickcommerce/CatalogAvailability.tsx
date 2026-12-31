import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import type { Hub, MenuItem } from '../../pages/QuickMenuPage';
import { Alert, Button, ErrorState, FormSaveBar, LoadingState, Panel, useIsMobile } from '../ui';
import { ItemPicker } from './ItemPicker';
import { saveCartEnabled } from './QuickCommerceCartSettings';
import { ToggleSwitch } from './ToggleSwitch';
import { card, itemPhoto, menuBase, Pager, SearchInput, Thumb, useCatalogItems, useDebounced, useMutation } from './catalog-ui';

type Refresh = (message?: string) => Promise<void>;

export function TakingOrders({ hub, checked, onChange, disabled, action }: {
  hub: Hub; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean; action?: ReactNode;
}) {
  const mobile = useIsMobile();
  const place = hub.copy.productName.toLowerCase();
  const hint = !checked ? `Guests can browse your ${place} but can’t order`
    : mobile ? 'Turn off to pause new orders' : `Turn off any time to pause new orders. Guests can still see your ${place}.`;
  return (
    <section className={cn(card, 'flex items-center gap-3 px-4 py-3 md:py-4')}>
      <div className="max-md:order-last"><ToggleSwitch label="Taking orders" checked={checked} onChange={onChange} disabled={disabled} /></div>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-ink">Taking orders</h2>
        <p className="text-[13px]/[19px] text-muted">{hint}</p>
      </div>
      {!mobile && action}
    </section>
  );
}

const SIZE = 20;

export function CatalogAvailability({ hub, refresh, onDirty }: { hub: Hub; refresh: Refresh; onDirty: (dirty: boolean) => void }) {
  const mobile = useIsMobile();
  const { copy, canManage, counts } = hub;
  const live = Boolean(hub.menuCartEnabled);
  const [taking, setTaking] = useState<boolean | null>(null);
  const [added, setAdded] = useState<MenuItem[]>([]);
  const [restored, setRestored] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [saved, setSaved] = useState(false);
  const q = useDebounced(search.trim());
  const { busy, error, setError, run } = useMutation();
  const list = useCatalogItems(hub, { q, availability: 'unavailable', page, limit: SIZE });
  const names = useMemo(() => new Map(hub.categories.map((c) => [c.id, c.name])), [hub.categories]);
  const noun = copy.itemLabel.toLowerCase();
  const nouns = copy.itemLabelPlural.toLowerCase();
  const checked = taking ?? live;
  const dirty = checked !== live || added.length > 0 || restored.length > 0;
  const rows = [...added, ...list.items.filter((item) => !restored.includes(item.id))];
  const shownAs = copy.unavailableItem ?? copy.tabs.find((t) => t.id === 'unavailable')?.label ?? 'Not available';

  useEffect(() => { onDirty(dirty); }, [dirty, onDirty]);
  useEffect(() => () => onDirty(false), [onDirty]);
  useEffect(() => {
    const last = Math.max(1, Math.ceil(list.total / SIZE));
    if (list.loaded && !list.pending && page > last) setPage(last);
  }, [list.loaded, list.pending, list.total, page]);

  const reset = () => { setTaking(null); setAdded([]); setRestored([]); setError(''); };
  const bulk = (ids: string[], isAvailable: boolean) => api(`${menuBase(hub)}/bulk-availability`, { method: 'PATCH', body: { ids, isAvailable } });

  function save() {
    setSaved(false);
    void run(async () => {
      // Each step clears its own draft so a retry never repeats finished work.
      try {
        if (checked !== live) { await saveCartEnabled(hub.locationId, checked); }
        if (restored.length) { await bulk(restored, true); setRestored([]); }
        if (added.length) { await bulk(added.map((i) => i.id), false); setAdded([]); }
      } catch (err) {
        await refresh();
        throw err;
      }
      await refresh();
      setTaking(null);
      setSaved(true);
    });
  }

  return (
    <>
      <TakingOrders hub={hub} checked={checked} disabled={!canManage || busy} onChange={(next) => { setSaved(false); setTaking(next); }} />
      {saved && !dirty && <Alert variant="success">Availability saved</Alert>}
      <Panel flush title={`Unavailable ${nouns}`} subtitle={`Shown to guests as “${shownAs}” until you bring them back`}>
        {counts.unavailable > SIZE && (
          <div className="border-b border-line p-3 md:px-4"><SearchInput compact label={`Search unavailable ${nouns}`} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
        )}
        {list.error ? <ErrorState description={list.error} onRetry={list.retry} />
          : list.loading ? <LoadingState rows={2} />
          : !rows.length ? <p className="px-4 py-6 text-center text-muted md:px-5">{q ? `Nothing matches “${q}”.` : `All ${nouns} are available.`}</p>
          : (
            <ul className="divide-y divide-line">
              {rows.map((item) => {
                const fresh = added.includes(item);
                return (
                  <li key={item.id} className="flex min-h-[60px] items-center gap-3 px-4 py-2">
                    <Thumb src={itemPhoto(item)} className="size-10 md:h-9 md:w-11" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink">{item.name}</p>
                      <p className="truncate text-[13px]/[18px] text-muted">{names.get(item.categoryId)}{fresh && ' · Not saved yet'}</p>
                    </div>
                    {canManage && (
                      <Button size="sm" variant="secondary" aria-label={`Bring back ${item.name}`} disabled={busy || (!fresh && restored.length >= 100)}
                        onClick={() => { setSaved(false); if (fresh) setAdded(added.filter((i) => i !== item)); else setRestored([...restored, item.id]); }}>
                        Bring back
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        {list.total > SIZE && <Pager page={page} size={SIZE} total={list.total} onPage={setPage} className="max-md:border-t max-md:border-line max-md:px-4" />}
        {canManage && counts.total > counts.unavailable && (
          <div className="border-t border-line px-3 py-1 md:px-4">
            <Button variant="link" disabled={busy || added.length >= 100} onClick={() => setPicking(true)}><Plus aria-hidden />Mark {/^[aeiou]/.test(noun) ? 'an' : 'a'} {noun} unavailable</Button>
          </div>
        )}
      </Panel>
      {canManage && (dirty || busy || error) && (
        <FormSaveBar pristine={!dirty} busy={busy} error={error} onDiscard={reset} onSave={save} saveLabel="Save changes" />
      )}
      {picking && (
        <ItemPicker hub={hub} availability="available" max={100 - added.length} title="Mark unavailable"
          description={mobile ? `Choose ${nouns} guests can’t order` : `Choose ${nouns} to show as unavailable`}
          confirmLabel={(n) => (n ? `Mark ${n} unavailable` : 'Mark unavailable')} onClose={() => setPicking(false)}
          onConfirm={(items) => {
            setSaved(false);
            setAdded([...added, ...items.filter((item) => !added.some((a) => a.id === item.id))]);
            setPicking(false);
          }} />
      )}
    </>
  );
}

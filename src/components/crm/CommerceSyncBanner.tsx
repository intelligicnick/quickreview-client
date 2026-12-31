import { useState } from 'react';
import { RefreshCw, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCrm } from '../../lib/crm/context';
import { formatDayMonth, formatShortDate, plural } from '../../lib/crm/format';
import type { CommerceSyncMeta } from '../../lib/crm/types';
import { Button } from '../ui';
import { captionClass, IconTile } from './CrmUi';

export function syncSummary(sync: CommerceSyncMeta, short = false) {
  if (!sync.itemCount) return 'Sync prices and items for quotations';
  const updated = sync.lastSyncedAt ? `, updated ${(short ? formatDayMonth : formatShortDate)(sync.lastSyncedAt)}` : '';
  return `${plural(sync.itemCount, 'item')}${updated}`;
}

function useSync() {
  const { syncCommerce, commerceSyncing } = useCrm();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  async function run() {
    setResult(null);
    const r = await syncCommerce();
    setResult(r.ok ? { ok: true, text: `Synced: ${r.added} new, ${r.updated} updated` } : { ok: false, text: r.error });
  }
  return { run, syncing: commerceSyncing, result };
}

/** One-line sync control for the quotations toolbar. */
export function SyncInline() {
  const { run, syncing, result } = useSync();
  return (
    <div className="flex flex-wrap items-center gap-x-2 md:ml-auto">
      <p role="status" className={result && !result.ok ? 'text-[13px]/[19px] text-red-700' : captionClass}>
        {syncing ? 'Syncing prices…' : result?.text ?? 'Prices sync from QuickPick'}
      </p>
      <Button variant="link" disabled={syncing} onClick={() => void run()}>Sync now</Button>
    </div>
  );
}

export function CommerceSyncBanner() {
  const { state } = useCrm();
  const { run, syncing, result } = useSync();
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 md:p-5">
      <div className="flex items-center gap-3">
        <IconTile blue><ShoppingBag /></IconTile>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">QuickPick catalogue</h2>
          <p className={captionClass}>{syncSummary(state.commerceSync)}</p>
        </div>
      </div>
      <p role="status" className={result ? `text-[13px]/[19px] ${result.ok ? 'text-green-700' : 'text-red-700'}` : captionClass}>
        {result?.text ?? 'Prices in new quotations come from here.'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" loading={syncing} onClick={() => void run()}>
          {!syncing && <RefreshCw aria-hidden />}Sync now
        </Button>
        <Link to="/app/quickcommerce" className="inline-flex min-h-11 items-center rounded-lg px-3.5 font-semibold text-body hover:bg-paper md:min-h-9">
          Edit catalogue
        </Link>
      </div>
    </section>
  );
}

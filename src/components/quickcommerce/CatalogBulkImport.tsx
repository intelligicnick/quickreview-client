import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { api } from '../../lib/api';
import { countLabel } from '../../lib/catalog-copy';
import { bulkImportColumns, type BulkImportResult } from '../../lib/catalog-bulk-import';
import type { Hub } from '../../pages/QuickMenuPage';
import { Alert, Button, Panel } from '../ui';

export function CatalogBulkImport({ hub, refresh }: { hub: Hub; refresh: (message?: string) => Promise<void> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState<BulkImportResult | null>(null);
  const [error, setError] = useState('');
  const { copy } = hub;
  const nouns = copy.itemLabelPlural.toLowerCase();
  const plural = copy.categoryLabelPlural.toLowerCase();
  const sample = {
    showVegBadge: copy.showVegBadge,
    featured: copy.tabs.some((t) => t.id === 'featured' && t.enabled),
    categories: hub.categories.map((category) => category.name),
    sizes: hub.priceVariantScope === 'category'
      ? hub.categories.flatMap((category) => category.priceVariants.map((variant) => variant.name))
      : hub.categories.flatMap((category) => category.items.flatMap((item) => (item.priceVariants ?? []).map((variant) => variant.name))),
    sizesByCategory: Object.fromEntries(hub.categories.map((category) => [
      category.name,
      hub.priceVariantScope === 'category'
        ? category.priceVariants.map((variant) => variant.name)
        : category.items.flatMap((item) => (item.priceVariants ?? []).map((variant) => variant.name)),
    ])),
  };
  const columns = bulkImportColumns(sample).map((col) => {
    if (col === 'type') return 'type (veg/non-veg)';
    if (col === 'available' || col === 'featured') return `${col} (yes/no)`;
    if (col === 'customize_options') return 'customize_options (optional, e.g. Extra ghee:30; No onion)';
    if (col === 'variant_name' || col === 'image_url' || col === 'description') return `${col} (optional)`;
    return col;
  }).join(', ');

  async function downloadSample() {
    setDownloading(true);
    setError('');
    try {
      const { downloadBulkImportSample } = await import('../../lib/catalog-bulk-import');
      downloadBulkImportSample(sample);
    } catch {
      setError('Could not download the sample. Check your connection and retry.');
    } finally {
      setDownloading(false);
    }
  }

  async function handleFile(file: File) {
    setBusy(true);
    setResult(null);
    setError('');
    try {
      const { parseBulkImportFile, runBulkImport } = await import('../../lib/catalog-bulk-import');
      const rows = await parseBulkImportFile(file);
      if (!rows.length) {
        setError('No rows found. Use the columns from the sample file.');
        return;
      }
      setResult(await runBulkImport(hub.locationId, hub.priceVariantScope, hub.categories, rows, api));
      await refresh();
    } catch {
      setError('Could not read file. Use an .xlsx or .csv file based on the sample.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <Panel title={`Import ${nouns} from a spreadsheet`} subtitle={`Download the sample, fill in your ${nouns}, then upload it. Missing ${plural} are created for you.`}>
        <div className="flex flex-col gap-4">
          <p className="rounded-lg bg-paper p-3 text-[13px]/[19px] text-body [overflow-wrap:anywhere]">
            Columns: {columns}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" loading={downloading} onClick={() => void downloadSample()}>
              {!downloading && <Download aria-hidden />}{downloading ? 'Preparing sample…' : 'Download sample Excel'}
            </Button>
            <Button loading={busy} onClick={() => inputRef.current?.click()}>{!busy && <Upload aria-hidden />}{busy ? 'Importing…' : 'Upload file'}</Button>
            <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" aria-label="Choose import file"
              onChange={(e) => { const file = e.target.files?.[0]; if (file) void handleFile(file); }} />
          </div>
        </div>
      </Panel>
      {error && <Alert variant="error">{error}</Alert>}
      {result && (
        <Alert variant={result.errors.length ? 'warning' : 'success'}>
          {[
            `${countLabel(result.itemsCreated, copy.itemLabel, copy.itemLabelPlural)} imported`,
            result.categoriesCreated ? `${countLabel(result.categoriesCreated, copy.categoryLabel, copy.categoryLabelPlural)} created` : null,
            result.rowsSkipped ? `${countLabel(result.rowsSkipped, 'row', 'rows')} skipped` : null,
          ].filter(Boolean).join(', ')}.
          {result.errors.length > 0 && <ul className="mt-1 list-disc pl-4">{result.errors.slice(0, 5).map((e, i) => <li key={i}>{e}</li>)}</ul>}
          {result.errors.length > 5 && <p className="mt-1">And {result.errors.length - 5} more issues. Fix those rows and import again.</p>}
        </Alert>
      )}
    </div>
  );
}

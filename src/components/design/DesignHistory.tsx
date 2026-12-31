import { Download, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../lib/cn';
import { formatShortDate } from '../../lib/crm/format';
import { Button, ConfirmDialog, IconButton } from '../ui';
import { asAspect, cssGradient, POSTER_TITLES, resolveTheme, type AspectOption, type Poster } from './options';

const LIMIT = 4;
export const posterTitle = (p: Poster) => (p.festival ? `${p.festival} poster` : POSTER_TITLES[p.template] ?? 'Poster');

export function DesignHistory({ posters, images, options, activeId, showAll, onOpen, onDownload, onDelete }: {
  posters: Poster[];
  images: Record<string, string>;
  options: AspectOption[];
  activeId: string | null;
  showAll?: boolean;
  onOpen: (poster: Poster) => void;
  onDownload: (poster: Poster) => void;
  onDelete: (poster: Poster) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [removing, setRemoving] = useState<Poster | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = showAll || expanded ? posters : posters.slice(0, LIMIT);

  if (!posters.length) return <p className="px-4 py-5 text-sm text-muted">No designs yet. Posters you generate will appear here.</p>;

  return (
    <>
      <ul className="divide-y divide-line">
        {rows.map((poster) => {
          const title = posterTitle(poster);
          const ratio = asAspect(poster.aspectRatio);
          const meta = `${formatShortDate(poster.createdAt)} · ${options.find((o) => o.id === ratio)?.label ?? ratio}`;
          return (
            <li key={poster.id} className={cn('flex items-center gap-1 pr-2', activeId === poster.id && 'bg-blue-50')}>
              <button type="button" onClick={() => onOpen(poster)} aria-current={activeId === poster.id || undefined}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pl-4 text-left focus-visible:-outline-offset-2">
                <span aria-hidden className="h-10 w-7 shrink-0 overflow-hidden rounded"
                  style={{ background: cssGradient(resolveTheme(poster.template, poster.festival ?? '')) }}>
                  {images[poster.id] && <img src={images[poster.id]} alt="" className="size-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{title}</span>
                  <span className="block truncate text-[13px]/[19px] text-muted">{meta}</span>
                </span>
              </button>
              <IconButton variant="ghost" aria-label={`Download ${title}, ${meta}`} disabled={!images[poster.id]} onClick={() => onDownload(poster)}>
                <Download aria-hidden />
              </IconButton>
              <IconButton variant="ghost" aria-label={`Delete ${title}, ${meta}`} onClick={() => setRemoving(poster)}>
                <Trash2 aria-hidden />
              </IconButton>
            </li>
          );
        })}
      </ul>
      {!showAll && posters.length > LIMIT && (
        <div className="border-t border-line px-3 py-1">
          <Button variant="link" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : `Show all ${posters.length}`}</Button>
        </div>
      )}
      <ConfirmDialog open={Boolean(removing)} title="Delete this poster?" confirmLabel="Delete" busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          setBusy(true);
          await onDelete(removing);
          setBusy(false);
          setRemoving(null);
        }}>
        {removing && posterTitle(removing)} will be removed from your history. This can’t be undone.
      </ConfirmDialog>
    </>
  );
}

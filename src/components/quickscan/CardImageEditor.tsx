import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import { cn } from '../../lib/cn';
import { croppedCanvas, enhanceForOcr, makePhoto, rotatedCanvas, turnPhoto, type CardPhoto, type CropRect } from '../../lib/quickscan/image-process';
import { Button, Dialog } from '../ui';
import { ToggleRow } from './ScanUi';

type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se';
const handles: [Handle, string, string][] = [
  ['nw', 'top-0 left-0 cursor-nwse-resize', 'top left'],
  ['ne', 'top-0 right-0 cursor-nesw-resize', 'top right'],
  ['sw', 'bottom-0 left-0 cursor-nesw-resize', 'bottom left'],
  ['se', 'right-0 bottom-0 cursor-nwse-resize', 'bottom right'],
];
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function adjust(r: CropRect, handle: Handle, dx: number, dy: number, w: number, h: number): CropRect {
  if (handle === 'move') return { ...r, x: clamp(r.x + dx, 0, w - r.width), y: clamp(r.y + dy, 0, h - r.height) };
  const min = Math.min(w, h) * 0.15;
  let [x0, y0, x1, y1] = [r.x, r.y, r.x + r.width, r.y + r.height];
  if (handle.includes('w')) x0 = clamp(x0 + dx, 0, x1 - min);
  else x1 = clamp(x1 + dx, x0 + min, w);
  if (handle.includes('n')) y0 = clamp(y0 + dy, 0, y1 - min);
  else y1 = clamp(y1 + dy, y0 + min, h);
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

export function CardImageEditor({ photo, onConfirm, onCancel }: { photo: CardPhoto; onConfirm: (next: CardPhoto) => void; onCancel: () => void }) {
  const [edit, setEdit] = useState<Omit<CardPhoto, 'url'>>(photo);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ handle: Handle; x: number; y: number; start: CropRect; scale: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const { original, rotation, crop, enhanced } = edit;

  const base = useMemo(() => {
    const canvas = rotatedCanvas({ original, rotation });
    return { w: canvas.width, h: canvas.height, url: canvas.toDataURL('image/jpeg', 0.85) };
  }, [original, rotation]);
  const [settled, setSettled] = useState(crop);
  const preview = useMemo(() => {
    if (!enhanced) return null;
    return enhanceForOcr(croppedCanvas({ original, rotation, crop: settled, enhanced })).toDataURL('image/jpeg', 0.8);
  }, [original, rotation, settled, enhanced]);

  const rect = crop ?? { x: 0, y: 0, width: base.w, height: base.h };
  const commit = (next: Omit<CardPhoto, 'url'>) => {
    setEdit(next);
    setSettled(next.crop);
  };

  function start(handle: Handle, e: PointerEvent<HTMLElement>) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { handle, x: e.clientX, y: e.clientY, start: rect, scale: base.w / (box.current?.clientWidth || base.w) };
    setDragging(true);
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (d) setEdit({ ...edit, crop: adjust(d.start, d.handle, (e.clientX - d.x) * d.scale, (e.clientY - d.y) * d.scale, base.w, base.h) });
  }
  function end() {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    setSettled(crop);
  }
  function key(handle: Handle, e: KeyboardEvent) {
    const step = Math.min(base.w, base.h) * 0.02;
    const delta = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[e.key];
    if (!delta) return;
    e.preventDefault();
    e.stopPropagation();
    commit({ ...edit, crop: adjust(rect, handle, delta[0], delta[1], base.w, base.h) });
  }
  const bind = (handle: Handle) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => start(handle, e),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
    onKeyDown: (e: KeyboardEvent) => key(handle, e),
  });
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    <Dialog open variant="side" title="Adjust photo" description="Crop to the card, straighten it, then read it again." onClose={onCancel}
      footer={<>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button onClick={() => onConfirm(makePhoto(edit))}>Read again</Button>
      </>}>
      <div className="flex flex-col gap-5">
        <div className="grid place-items-center rounded-xl bg-paper p-5">
          <div ref={box} className="relative touch-none select-none" style={{ width: `min(100%, ${(base.w / base.h) * 40}dvh)` }}>
            <img src={base.url} alt="Original card photo" draggable={false} className="block w-full" />
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute outline-[9999px] outline-ink/50 outline-solid"
                style={{ left: pct(rect.x, base.w), top: pct(rect.y, base.h), width: pct(rect.width, base.w), height: pct(rect.height, base.h) }} />
            </div>
            <div className="absolute border-2 border-brand"
              style={{ left: pct(rect.x, base.w), top: pct(rect.y, base.h), width: pct(rect.width, base.w), height: pct(rect.height, base.h) }}>
              <div role="group" tabIndex={0} aria-label="Crop area. Use arrow keys to move it." {...bind('move')} className="absolute inset-0 cursor-move" />
              {handles.map(([handle, pos, name]) => (
                <button key={handle} type="button" aria-label={`Resize crop from ${name}. Use arrow keys.`} {...bind(handle)}
                  className={cn('absolute grid size-11 -translate-1/2 place-items-center md:size-7', pos, handle.includes('e') && 'translate-x-1/2', handle.includes('s') && 'translate-y-1/2')}>
                  <span className="size-4 rounded-full border-2 border-brand bg-white" />
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => commit(turnPhoto(edit, -1))}><RotateCcw aria-hidden />Rotate left</Button>
          <Button variant="secondary" size="sm" onClick={() => commit(turnPhoto(edit, 1))}><RotateCw aria-hidden />Rotate right</Button>
          {crop && <Button variant="ghost" size="sm" onClick={() => commit({ ...edit, crop: null })}>Reset crop</Button>}
        </div>
        <ToggleRow label="Boost contrast" hint="Helps with faded or dim photos" checked={enhanced} onChange={(next) => commit({ ...edit, enhanced: next })} />
        {preview && (
          <figure className={cn('flex flex-col gap-2', dragging && 'opacity-50')}>
            <figcaption className="text-[13px]/[18px] font-medium text-body">What we’ll read</figcaption>
            <img src={preview} alt="Preview with boosted contrast" className="max-h-56 self-start rounded-lg border border-line object-contain" />
          </figure>
        )}
      </div>
    </Dialog>
  );
}

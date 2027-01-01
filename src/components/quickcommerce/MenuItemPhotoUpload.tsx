import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { api, apiForm } from '../../lib/api';
import { Alert, Button, ConfirmDialog, IconButton, useIsMobile } from '../ui';
import { errorText, labelText, Thumb } from './catalog-ui';

type Props = {
  locationId: string;
  /** Absent while creating: the chosen file is held and uploaded after the item is saved. */
  itemId?: string;
  imageUrls?: string[];
  pending?: File | null;
  onPending?: (file: File | null) => void;
  onUpdated: () => void | Promise<void>;
  onBusyChange?: (busy: boolean) => void;
};

const photoPath = (locationId: string, itemId: string, slot: number) => `/api/locations/${locationId}/quickmenu/items/${itemId}/photos/${slot}`;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const photoOk = (file: File) => PHOTO_TYPES.has(file.type) || (!file.type && /\.(jpe?g|png|webp)$/i.test(file.name));

export function uploadItemPhoto(locationId: string, itemId: string, slot: number, file: File) {
  const form = new FormData();
  form.set('image', file);
  return apiForm<{ imageUrls: string[] }>(photoPath(locationId, itemId, slot), form);
}

export function MenuItemPhotoUpload({ locationId, itemId, imageUrls = [], pending, onPending, onUpdated, onBusyChange }: Props) {
  const mobile = useIsMobile();
  const inputRef = useRef<HTMLInputElement>(null);
  const target = useRef(0);
  const working = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState<string[]>();
  const [removing, setRemoving] = useState<number | null>(null);
  const [preview, setPreview] = useState('');
  const source = JSON.stringify(imageUrls);
  useEffect(() => { setUpdated(undefined); }, [itemId, source]);
  useEffect(() => {
    if (!pending) { setPreview(''); return; }
    const url = URL.createObjectURL(pending);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [pending]);

  // The public URLs preserve slot numbers even if the first photo is removed.
  const photos = !itemId ? (preview ? [{ url: preview, slot: 0 as number | null }] : [])
    : (updated ?? imageUrls).slice(0, 2).map((url) => {
      const match = url.match(/\/photos\/([01])(?:[?#]|$)/);
      return { url, slot: match ? Number(match[1]) : null };
    });
  const nextSlot = photos.length === 0 || photos[0]!.slot === 1 ? 0 : 1;
  const canAdd = photos.length < (itemId ? 2 : 1);
  const first = photos[0];

  function pick(slot: number) {
    target.current = slot;
    inputRef.current?.click();
  }

  async function changePhoto(slot: number, file?: File) {
    if (working.current) return;
    if (file && (!photoOk(file) || file.size > 25 * 1024 * 1024)) {
      setError('Choose a JPEG, PNG or WebP image up to 25 MB.');
      return;
    }
    setError('');
    if (!itemId) { onPending?.(file ?? null); return; }
    working.current = true;
    setBusy(true);
    onBusyChange?.(true);
    try {
      const result = file ? await uploadItemPhoto(locationId, itemId, slot, file)
        : await api<{ imageUrls: string[] }>(photoPath(locationId, itemId, slot), { method: 'DELETE' });
      setUpdated(result.imageUrls);
      try {
        await onUpdated();
      } catch {
        setError('Photo saved, but the catalogue could not refresh. Reload after saving your edits.');
      }
    } catch (err) {
      setError(errorText(err, 'Could not update the photo. Please try again.'));
    } finally {
      working.current = false;
      setBusy(false);
      setRemoving(null);
      onBusyChange?.(false);
    }
  }
  const remove = (slot: number) => (itemId ? setRemoving(slot) : onPending?.(null));

  const addTile = (
    <button type="button" disabled={busy} onClick={() => pick(nextSlot)}
      className="flex size-22 shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-(--color-toggle-off) bg-paper text-[13px] font-medium text-body hover:bg-blue-50 md:size-28">
      {busy ? <LoaderCircle size={20} aria-hidden className="motion-safe:animate-spin" /> : <ImagePlus size={20} aria-hidden />}
      {busy ? 'Uploading…' : 'Add photo'}
    </button>
  );

  return (
    <fieldset className="min-w-0 shrink-0" disabled={busy} aria-busy={busy}>
      <legend className={mobile && first ? 'sr-only' : `mb-1.5 ${labelText}`}>Photo</legend>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" aria-label="Choose item photo" className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void changePhoto(target.current, file);
        }} />
      <div className="flex flex-col gap-1.5">
      {!first ? addTile : mobile ? (
        <div className="flex flex-col gap-2">
          {photos.map(({ url, slot }, index) => (
            <div key={url} className="flex items-center gap-3">
              <Thumb src={url} className="size-22 rounded-lg!" />
              {slot !== null && <>
                <Button variant="secondary" size="sm" loading={busy && index === 0} onClick={() => pick(slot)}><Camera aria-hidden />Change photo</Button>
                <IconButton variant="ghost" aria-label={`Remove photo ${index + 1}`} onClick={() => remove(slot)}><Trash2 aria-hidden /></IconButton>
              </>}
            </div>
          ))}
          {canAdd && <Button variant="link" className="self-start" onClick={() => pick(nextSlot)}><ImagePlus aria-hidden />Add second photo</Button>}
        </div>
      ) : (
        <div className="flex w-28 flex-col gap-1">
          {photos.map(({ url, slot }, index) => (
            <div key={url} className="relative">
              <Thumb src={url} className="size-28 rounded-lg!" />
              {slot !== null && (
                <div className="absolute right-1 bottom-1 flex gap-1">
                  <IconButton className="md:size-7!" aria-label={`Change photo ${index + 1}`} onClick={() => pick(slot)}><Camera aria-hidden /></IconButton>
                  <IconButton className="md:size-7!" aria-label={`Remove photo ${index + 1}`} onClick={() => remove(slot)}><Trash2 aria-hidden /></IconButton>
                </div>
              )}
            </div>
          ))}
          {canAdd && <Button variant="link" className="text-[13px]!" onClick={() => pick(nextSlot)}>{busy ? 'Updating…' : 'Add another'}</Button>}
        </div>
      )}
      <span role="status" className="sr-only">{busy ? 'Updating photos' : ''}</span>
      {itemId && first && <p className="text-xs/[17px] text-muted md:w-28">Photos save immediately.</p>}
      {error && <Alert variant="error" className="md:w-28 md:px-2!">{error}</Alert>}
      </div>
      <ConfirmDialog open={removing !== null} title="Remove this photo?" confirmLabel="Remove" busy={busy}
        onConfirm={() => { if (removing !== null) void changePhoto(removing); }} onClose={() => setRemoving(null)}>
        The photo is removed straight away. This cannot be undone.
      </ConfirmDialog>
    </fieldset>
  );
}

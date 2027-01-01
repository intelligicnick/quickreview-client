import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { api, apiForm, mediaSrc } from '../../lib/api';
import { Alert, Button, ConfirmDialog } from '../ui';
import { useMutation } from './catalog-ui';

type Props = {
  locationId: string;
  bannerUrl: string | null;
  onUpdated: (message?: string) => void | Promise<void>;
};

export function CatalogBannerUpload({ locationId, bannerUrl, onUpdated }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState(false);
  const { busy, error, setError, run } = useMutation();

  async function update(file?: File) {
    if (file && file.size > 25 * 1024 * 1024) {
      setError('Choose an image no larger than 25 MB.');
      return;
    }
    const path = `/api/locations/${locationId}/quickmenu/banner`;
    await run(async () => {
      if (file) {
        const form = new FormData();
        form.set('image', file);
        await apiForm(path, form);
      } else {
        await api(path, { method: 'DELETE' });
      }
      await onUpdated(file ? 'Banner updated' : 'Banner removed');
    }, 'Couldn’t update your banner. Please try again.');
    setRemoving(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {bannerUrl && <img src={mediaSrc(bannerUrl)} alt="Current banner" className="aspect-[3/1] w-full shrink-0 rounded-lg object-cover sm:w-48" />}
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-ink">Banner</h3>
          <p className="text-[13px]/[19px] text-muted">Shown at the top of your guest page. Use a wide image, such as 1200×400, up to 25 MB.</p>
        </div>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Choose banner image"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void update(file);
          }} />
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button variant="secondary" size="sm" loading={busy && !removing} onClick={() => inputRef.current?.click()}>
            {!busy && <ImagePlus aria-hidden />}{busy && !removing ? 'Uploading…' : bannerUrl ? 'Replace' : 'Upload banner'}
          </Button>
          {bannerUrl && <Button variant="ghost" size="sm" disabled={busy} onClick={() => setRemoving(true)}><Trash2 aria-hidden />Remove</Button>}
        </div>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      <ConfirmDialog open={removing} title="Remove the banner?" confirmLabel="Remove" busy={busy} onConfirm={() => void update()} onClose={() => setRemoving(false)}>
        Guests will see a plain header until you upload another banner.
      </ConfirmDialog>
    </div>
  );
}

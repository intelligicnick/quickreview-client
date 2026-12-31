import { ImagePlus, Trash2 } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { cn } from '../../lib/cn';
import { ConfirmDialog, Field, IconButton } from '../ui';

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (url: string) => void;
};

const isImageUrl = (value: string) => /^https?:\/\/\S+$/i.test(value.trim());

function droppedUrl(event: DragEvent) {
  const data = event.dataTransfer;
  const fromHtml = data.getData('text/html').match(/<img[^>]+src="([^"]+)"/i)?.[1];
  const url = fromHtml ?? (data.getData('text/uri-list') || data.getData('text/plain')).split('\n')[0].trim();
  return isImageUrl(url) ? url : null;
}

/** Preview box. QuickConnect has no upload API, so it accepts image links only. */
export function ImageDropZone({ id, label, value, onChange, addLabel, className }: Props & { addLabel: string; className?: string }) {
  const [over, setOver] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const show = isImageUrl(value);

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="text-[13px]/[18px] font-medium whitespace-nowrap text-body">{label}</span>
      <div
        className="relative h-24"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const url = droppedUrl(e);
          setRejected(!url);
          if (url) onChange(url);
        }}
      >
        {show ? (
          <>
            <img src={value} alt={label} className="size-full rounded-lg border border-line bg-paper object-cover" />
            <IconButton aria-label={`Remove ${label.toLowerCase()}`} className="absolute top-1.5 right-1.5" onClick={() => setConfirm(true)}>
              <Trash2 aria-hidden />
            </IconButton>
          </>
        ) : (
          <button
            type="button"
            aria-label={`Add ${label.toLowerCase()}`}
            onClick={() => document.getElementById(id)?.focus()}
            className={cn('flex size-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed p-2 text-[13px]/[18px] font-medium text-body transition-colors',
              over ? 'border-brand bg-blue-50' : 'border-(--color-toggle-off) bg-paper hover:border-brand')}
          >
            <ImagePlus size={20} aria-hidden />
            {addLabel}
          </button>
        )}
      </div>
      {rejected && <p role="alert" className="text-xs/[17px] text-red-700">Files can’t be uploaded. Paste an image URL.</p>}
      <ConfirmDialog open={confirm} title={`Remove ${label.toLowerCase()}?`} confirmLabel="Remove"
        onClose={() => setConfirm(false)} onConfirm={() => { onChange(''); setConfirm(false); }}>
        It comes off your public card when you save.
      </ConfirmDialog>
    </div>
  );
}

export function ImageUrlField({ id, label, value, onChange }: Props) {
  const [touched, setTouched] = useState(false);
  return (
    <Field
      id={id}
      label={`${label} URL`}
      type="url"
      inputMode="url"
      maxLength={1000}
      placeholder="https://… image URL"
      value={value}
      error={touched && value && !isImageUrl(value) ? 'Enter a full link starting with https://' : undefined}
      onBlur={() => setTouched(true)}
      onChange={(e) => onChange(e.target.value.trim())}
    />
  );
}

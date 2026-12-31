import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../lib/api';
import type { Location } from '../../lib/types';
import { PageHeader } from '../PageHeader';
import { Button, Dialog, Field, StatusPill } from '../ui';

export type LocationDetails = Location & { googlePlaceId?: string | null; gbpLocationName?: string | null };

export const errorText = (err: unknown, fallback: string) => (err instanceof ApiError && err.message) || fallback;

/** Warns before a reload or an in-app link drops unsaved input. */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    const guard = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.origin !== location.origin) return;
      if (!window.confirm('Leave without saving your changes?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', guard, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guard, true);
    };
  }, [dirty]);
}

/** Restores table spacing that Tailwind's reset drops when responsive-table.css loads first. */
export const tableFix = '[&_th]:px-4 [&_th]:py-2.5 [&_th]:font-medium [&_td]:px-4 [&_td]:py-3 [&_tr>*]:border-b [&_tr>*]:border-line [&_tbody_tr:last-child>td]:border-b-0 [&_ul>li+li]:border-t [&_ul>li+li]:border-line';

export const textLink = 'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg text-sm font-semibold text-brand hover:text-brand-dark md:min-h-9';

export function IconTile({ children, blue }: { children: ReactNode; blue?: boolean }) {
  return (
    <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-lg [&>svg]:size-[18px] ${blue ? 'bg-blue-50 text-brand-dark' : 'bg-paper text-body'}`}>
      {children}
    </span>
  );
}

export function ArrowLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className={`${textLink} self-start`}><ArrowRight size={16} aria-hidden />{children}</Link>;
}

/** Header for a page reached from another page. */
export function SubpageHeader({ back, backLabel, title, description, actions }: {
  back: string; backLabel: string; title: string; description?: string; actions?: ReactNode;
}) {
  return (
    <div className="md:mb-6 md:flex md:flex-col md:gap-4">
      <Link to={back} className={`${textLink} self-start px-1 max-md:hidden`}><ArrowLeft size={16} aria-hidden />{backLabel}</Link>
      <PageHeader icon={false} title={title} description={description} actions={actions} back={back} />
    </div>
  );
}

export function LocationStatus({ status }: { status: Location['status'] }) {
  return status === 'ACTIVE' ? <StatusPill variant="active" /> : <StatusPill variant="neutral" label="Inactive" />;
}

/** Mirrors the server, which only builds a guest review link from a place ID. */
export function parsePlaceId(input: string | null | undefined): string | null {
  const value = input?.trim();
  if (!value) return null;
  if (/^ChI[\w-]{10,}$/.test(value)) return value;
  try {
    const url = new URL(value);
    const id = url.searchParams.get('placeid') ?? url.searchParams.get('place_id');
    if (id) return id;
  } catch {
    // Not a full URL.
  }
  return /placeid=([^&]+)/i.exec(value)?.[1] ?? null;
}

export const placeIdOf = (location: LocationDetails) => location.googlePlaceId || parsePlaceId(location.googleReviewUrl);
export const reviewUrl = (placeId: string) => `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;

export function GoogleLinkDialog({ location, onClose, onSaved }: {
  location: LocationDetails; onClose: () => void; onSaved: (location: LocationDetails) => void;
}) {
  const current = placeIdOf(location);
  const initial = current ? reviewUrl(current) : location.googleReviewUrl ?? '';
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (value === initial || window.confirm('Leave without saving your changes?')) onClose();
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    const placeId = parsePlaceId(value);
    if (!placeId || placeId.length > 120) {
      setError('Paste a Google review link that contains “placeid=”, or the place ID itself.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      onSaved(await api<LocationDetails>(`/api/locations/${location.id}`, {
        method: 'PATCH', body: { googleReviewUrl: reviewUrl(placeId), googlePlaceId: placeId },
      }));
    } catch (err) {
      setError(errorText(err, 'Could not save the link. Try again.'));
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={close} busy={busy} title="Google review link" description={`Where guests of ${location.name} post public reviews`}
      footer={<>
        <Button variant="secondary" disabled={busy} onClick={close}>Cancel</Button>
        <Button type="submit" form="google-link-form" loading={busy} disabled={value === initial}>Save link</Button>
      </>}>
      <form id="google-link-form" onSubmit={(e) => void save(e)} className="flex flex-col gap-2 py-2">
        <Field label="Review link or place ID" value={value} onChange={(e) => { setValue(e.target.value); setError(undefined); }}
          placeholder="https://search.google.com/local/writereview?placeid=…" maxLength={1000} error={error} data-autofocus />
        <a href="https://developers.google.com/maps/documentation/places/web-service/place-id" target="_blank" rel="noreferrer" className={`${textLink} self-start`}>
          Find your place ID on Google
        </a>
      </form>
    </Dialog>
  );
}

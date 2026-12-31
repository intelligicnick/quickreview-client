import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLeaveGuard, errorText, GoogleLinkDialog, IconTile, LocationStatus, placeIdOf, SubpageHeader, textLink, type LocationDetails } from '../components/settings/shared';
import { Alert, Button, Dialog, EmptyState, ErrorState, Field, LoadingState, MobileActionBar, Panel, SplitLayout, useIsMobile } from '../components/ui';
import { api } from '../lib/api';
import { useLocationContext } from '../lib/location-context';
import type { Business } from '../lib/types';

const EMPTY = { name: '', address: '', googleReviewUrl: '' };

export function BusinessDetailPage() {
  const { refresh: refreshLocations, setSelectedId } = useLocationContext();
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const { businessId = '' } = useParams();
  const [params] = useSearchParams();
  const wantsAdd = params.get('add') === 'location';
  const [business, setBusiness] = useState<Business | null>(null);
  const [locations, setLocations] = useState<LocationDetails[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string>();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(wantsAdd);
  const [editing, setEditing] = useState<LocationDetails | null>(null);
  const dirty = Object.values(form).some(Boolean);
  useLeaveGuard(dirty);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [biz, locs] = await Promise.all([
        api<Business>(`/api/businesses/${businessId}`),
        api<LocationDetails[]>(`/api/businesses/${businessId}/locations`),
      ]);
      setBusiness(biz);
      setLocations(locs);
    } catch (err) {
      setLoadError(errorText(err, 'Could not load business'));
    }
  }, [businessId]);

  useEffect(() => { void load(); }, [load]);

  function reset() {
    setForm(EMPTY);
    setFormError(null);
    setNameError(undefined);
  }

  function closeAdd() {
    if (dirty && !window.confirm('Leave without adding this location?')) return;
    reset();
    setAdding(false);
  }

  async function addLocation(event?: FormEvent) {
    event?.preventDefault();
    if (busy) return;
    if (form.name.trim().length < 2) {
      setNameError('Enter at least 2 characters.');
      return;
    }
    setBusy(true);
    setFormError(null);
    setNotice(null);
    try {
      await api(`/api/businesses/${businessId}/locations`, {
        method: 'POST',
        body: { name: form.name, address: form.address || undefined, googleReviewUrl: form.googleReviewUrl || undefined },
      });
      setNotice(`${form.name.trim()} added.`);
      reset();
      setAdding(false);
      await load();
      await refreshLocations();
    } catch (err) {
      setFormError(errorText(err, 'Could not create location'));
    } finally {
      setBusy(false);
    }
  }

  const bind = (key: keyof typeof EMPTY) => ({
    value: form[key], name: key, disabled: busy,
    onChange: (e: { target: { value: string } }) => {
      const value = e.target.value;
      setForm((prev) => ({ ...prev, [key]: value }));
      if (key === 'name') setNameError(undefined);
    },
  });

  const fields = (
    <form id="add-location" noValidate onSubmit={(e) => void addLocation(e)} className="flex flex-col gap-4">
      <Field label="Name" required maxLength={160} error={nameError} autoFocus={wantsAdd && !mobile} data-autofocus {...bind('name')} />
      <Field label="Address (optional)" maxLength={500} {...bind('address')} />
      <Field label="Google review URL (optional)" maxLength={1000} placeholder="https://search.google.com/local/writereview?placeid=…" {...bind('googleReviewUrl')} />
      {formError && <Alert variant="error">{formError}</Alert>}
      {!mobile && (
        <div className="flex justify-end gap-2">
          {dirty && <Button variant="secondary" disabled={busy} onClick={reset}>Clear</Button>}
          <Button type="submit" loading={busy}>{busy ? 'Adding…' : 'Add location'}</Button>
        </div>
      )}
    </form>
  );

  const header = <SubpageHeader back="/app/businesses" backLabel="All businesses" title={business?.name ?? 'Business'}
    description={business ? business.category || 'No category' : undefined} />;

  if (!business) {
    return (
      <div>
        {header}
        <Panel flush>
          {loadError ? <ErrorState title="Business didn’t load" description={loadError} onRetry={() => void load()} /> : <LoadingState label="Loading business" />}
        </Panel>
      </div>
    );
  }

  return (
    <div>
      {header}
      <div className="flex flex-col gap-4 md:gap-6">
        {notice && <Alert variant="success">{notice}</Alert>}
        {loadError && <Alert variant="error">{loadError} <button type="button" className="font-semibold underline" onClick={() => void load()}>Try again</button></Alert>}
        <SplitLayout aside={!mobile && <Panel title="Add location">{fields}</Panel>}>
          {locations.length === 0 ? (
            <EmptyState icon={<MapPin />} title="No locations yet" description="Add your first location to start using QuickReview." />
          ) : (
            <Panel flush title="Locations">
              <ul className="divide-y divide-line">
                {locations.map((location) => {
                  const linked = Boolean(placeIdOf(location));
                  return (
                    <li key={location.id} className="flex flex-wrap items-center gap-3 px-4 py-4 md:px-5">
                      <IconTile blue><MapPin /></IconTile>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{location.name}</h3>
                          <LocationStatus status={location.status} />
                        </div>
                        <p className="text-[13px]/[19px] text-muted">{location.address || 'No address'}</p>
                        <button type="button" className={textLink} onClick={() => setEditing(location)}
                          aria-label={`${linked ? 'Change Google link' : 'Add Google link'} for ${location.name}`}>
                          {linked ? 'Change Google link' : 'Add Google link'}
                        </button>
                      </div>
                      <Button variant="secondary" className="max-md:w-full" aria-label={`Open workspace for ${location.name}`}
                        onClick={() => {
                          if (dirty && !window.confirm('Leave without saving your changes?')) return;
                          setSelectedId(location.id);
                          navigate('/app/quickreview');
                        }}>Open workspace</Button>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
        </SplitLayout>
      </div>
      {mobile && (
        <>
          <MobileActionBar><Button onClick={() => setAdding(true)}><Plus aria-hidden />Add location</Button></MobileActionBar>
          <Dialog open={adding} onClose={closeAdd} busy={busy} variant="side" title="Add location" description={business.name}
            footer={<Button type="submit" form="add-location" loading={busy}>Add location</Button>}>
            {fields}
          </Dialog>
        </>
      )}
      {editing && (
        <GoogleLinkDialog location={editing} onClose={() => setEditing(null)} onSaved={(saved) => {
          setLocations((prev) => prev.map((loc) => (loc.id === saved.id ? saved : loc)));
          setNotice(`Google review link saved for ${saved.name}.`);
          setEditing(null);
        }} />
      )}
    </div>
  );
}

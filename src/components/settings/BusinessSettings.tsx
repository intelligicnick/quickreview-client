import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { CreditCard, IdCard, MapPin, Palette, Plus, QrCode, ScanLine, ShoppingBag, Star, Store, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { CRM_BASE } from '../../lib/crm/paths';
import { useLocationBillingSummary } from '../../hooks/useLocationBillingSummary';
import { filterMerchantNavItems } from '../../lib/merchant-product-visibility';
import { useLocationContext, type LocationOption } from '../../lib/location-context';
import type { Business } from '../../lib/types';
import { QuickCommerceCartSettings } from '../quickcommerce/QuickCommerceCartSettings';
import { Alert, Button, EmptyState, ErrorState, Field, FormSaveBar, ListRow, LoadingState, Panel, StatusPill } from '../ui';
import { ArrowLink, errorText, GoogleLinkDialog, IconTile, placeIdOf, textLink, type LocationDetails } from './shared';

const PRODUCT_LINKS = [
  { to: '/app/quickreview', label: 'QuickReview', icon: Star, blurb: 'Reviews, inbox, QR' },
  { to: '/app/quickcommerce', label: 'QuickPick', icon: ShoppingBag, blurb: 'Catalogue and revisit' },
  { to: CRM_BASE, label: 'CRM', icon: Users, blurb: 'Customers, quotes, invoices' },
  { to: '/app/quickconnect', label: 'QuickConnect', icon: IdCard, blurb: 'Digital business card' },
  { to: '/app/quickdesign', label: 'QuickDesign', icon: Palette, blurb: 'Posters for social' },
  { to: '/app/quickscan', label: 'QuickScan', icon: ScanLine, blurb: 'Scan cards into CRM' },
  { to: '/app/qr', label: 'QR codes and standees', icon: QrCode, blurb: 'Print and link standees' },
  { to: '/app/subscription', label: 'Plans and billing', icon: CreditCard, blurb: 'Renew products' },
];

const EDITOR_ROLES = ['BUSINESS_OWNER', 'BUSINESS_ADMIN', 'RESTAURANT_MANAGER'];

type Values = { name: string; category: string; locationName: string; phone: string; email: string; address: string; opensAt: string; closesAt: string };
type Loaded = { business: Business; location: LocationDetails; canEdit: boolean; sharedName: boolean };

const toValues = ({ business, location }: Loaded): Values => ({
  name: business.name, category: business.category ?? '', locationName: location.name,
  phone: location.phone ?? '', email: location.email ?? '', address: location.address ?? '',
  opensAt: location.opensAt ?? '', closesAt: location.closesAt ?? '',
});

export const LEAVE_WARNING = 'Leave without saving your changes?';

export function BusinessSettings({ dirty, onDirty }: { dirty: boolean; onDirty: (dirty: boolean) => void }) {
  const { selected, loading } = useLocationContext();
  if (!selected) {
    return (
      <div className="flex flex-col gap-4 md:gap-6">
        {loading ? <Panel flush><LoadingState label="Loading business" /></Panel> : (
          <EmptyState icon={<Store />} title="No locations yet" description="Import your shop from Google to get started."
            action={<Link to="/app/businesses" className="ui-btn ui-btn-primary">Import from Google</Link>} />
        )}
        <ProductLinks />
      </div>
    );
  }
  return <LoadedSettings key={selected.id} selected={selected} dirty={dirty} onDirty={onDirty} />;
}

function LoadedSettings({ selected, dirty, onDirty }: { selected: LocationOption; dirty: boolean; onDirty: (dirty: boolean) => void }) {
  const { user } = useAuth();
  const { refresh } = useLocationContext();
  const [data, setData] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<Values | null>(null);
  const [errors, setErrors] = useState<Partial<Values>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editingGoogle, setEditingGoogle] = useState(false);
  const { id, businessId } = selected;

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [business, siblings, members] = await Promise.all([
        api<Business>(`/api/businesses/${businessId}`),
        api<LocationDetails[]>(`/api/businesses/${businessId}/locations`),
        user?.isSuperAdmin ? [] : api<{ role: string; user: { id: string } | null }[]>(`/api/businesses/${businessId}/members`).catch(() => null),
      ]);
      const location = siblings.find((loc) => loc.id === id);
      if (!location) throw new Error('Location missing');
      const role = members?.find((m) => m.user?.id === user?.id)?.role;
      const next = {
        business, location,
        // The server still enforces roles if this lookup fails.
        canEdit: Boolean(user?.isSuperAdmin) || !role || EDITOR_ROLES.includes(role),
        sharedName: siblings.length === 1 && business.name === location.name,
      };
      setData(next);
      setValues(toValues(next));
    } catch (err) {
      setLoadError(errorText(err, 'Could not load business details'));
    }
  }, [id, businessId, user?.id, user?.isSuperAdmin]);

  useEffect(() => { void load(); }, [load]);

  const initial = data ? toValues(data) : null;
  const changed = (key: keyof Values) => Boolean(values && initial && values[key] !== initial[key]);
  const isDirty = Boolean(values && ((Object.keys(values) as (keyof Values)[]).some(changed) || (data?.sharedName && values.name !== data.location.name)));
  useEffect(() => {
    onDirty(isDirty);
    return () => onDirty(false);
  }, [isDirty, onDirty]);

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (!data || !values || busy) return;
    const v = Object.fromEntries(Object.entries(values).map(([k, val]) => [k, val.trim()])) as Values;
    const found: Partial<Values> = {};
    if (v.name.length < 2) found.name = 'Enter at least 2 characters.';
    if (v.locationName.length < 2) found.locationName = 'Enter at least 2 characters.';
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) found.email = 'Enter a valid email address.';
    // The API accepts a new email but has no way to remove one.
    if (!v.email && data.location.email) found.email = 'Email can be changed but not removed.';
    setErrors(found);
    if (Object.keys(found).length) return;

    const pick = (keys: (keyof Values)[], rename: Partial<Record<keyof Values, string>> = {}) =>
      Object.fromEntries(keys.filter(changed).map((key) => [rename[key] ?? key, v[key]]));
    const businessPatch = pick(['name', 'category']);
    const locationPatch: Record<string, string | null> = pick(['locationName', 'phone', 'email', 'address'], { locationName: 'name' });
    if (changed('opensAt')) locationPatch.opensAt = v.opensAt || null;
    if (changed('closesAt')) locationPatch.closesAt = v.closesAt || null;
    if (data.sharedName && v.name !== data.location.name) locationPatch.name = v.name;

    setBusy(true);
    setSaveError(null);
    setSaved(false);
    let next = data;
    try {
      if (Object.keys(businessPatch).length) {
        next = { ...next, business: await api<Business>(`/api/businesses/${businessId}`, { method: 'PATCH', body: businessPatch }) };
        setData(next);
      }
      if (Object.keys(locationPatch).length) {
        next = { ...next, location: await api<LocationDetails>(`/api/locations/${id}`, { method: 'PATCH', body: locationPatch }) };
        setData(next);
      }
      setValues(toValues(next));
      setSaved(true);
    } catch (err) {
      setSaveError(errorText(err, 'Could not save your changes. Try again.'));
    } finally {
      setBusy(false);
      if (next !== data) void refresh();
    }
  }

  function discard() {
    // A half-finished save can leave the two names apart.
    if (data?.sharedName && data.business.name !== data.location.name) setData({ ...data, sharedName: false });
    setValues(initial);
    setErrors({});
    setSaveError(null);
  }

  const field = (key: keyof Values) => ({
    value: values?.[key] ?? '',
    error: errors[key],
    disabled: !data?.canEdit || busy,
    onChange: (e: { target: { value: string } }) => {
      const value = e.target.value;
      setValues((prev) => prev && { ...prev, [key]: value });
      setErrors((prev) => ({ ...prev, [key]: undefined }));
      setSaved(false);
    },
  });

  const connected = data ? Boolean(placeIdOf(data.location)) : false;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {saved && <Alert variant="success">Business details saved.</Alert>}
      <div className="flex flex-wrap items-start gap-4 md:gap-6">
        <div className="flex min-w-0 flex-[1.9_1_540px] flex-col gap-4 md:gap-6">
          {!data ? (
            <Panel flush>
              {loadError ? <ErrorState title="Business details didn’t load" description={loadError} onRetry={() => void load()} />
                : <LoadingState label="Loading business details" />}
            </Panel>
          ) : (
            <Panel title="Business details" subtitle={data.canEdit ? 'Used on your menu and review page' : 'Only owners and managers can change these details'}>
              <form noValidate onSubmit={(e) => void save(e)}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Business name" required maxLength={160} autoComplete="organization" {...field('name')} />
                  <Field label="Business type" maxLength={80} placeholder="For example, Restaurant" {...field('category')} />
                  {!data.sharedName && <Field className="sm:col-span-2" label="Location name" required maxLength={160} {...field('locationName')} />}
                  <Field label="Phone" type="tel" maxLength={32} autoComplete="tel" placeholder="98765 43210" {...field('phone')} />
                  <Field label="Email" type="email" maxLength={254} autoComplete="email" placeholder="you@business.com" {...field('email')} />
                  <Field className="sm:col-span-2" label="Address" maxLength={500} autoComplete="street-address" placeholder="Street, area, city" {...field('address')} />
                  <Field label="Opens at" type="time" {...field('opensAt')} />
                  <Field label="Closes at" type="time" {...field('closesAt')} />
                  <p className="sm:col-span-2 text-[13px]/[19px] text-muted">Set both times to show open hours on your guest menu. Leave empty to hide hours and stay always open for orders.</p>
                </div>
                <button type="submit" hidden tabIndex={-1} aria-hidden />
              </form>
            </Panel>
          )}
          <Panel title="QuickPick" subtitle="Changes here save straight away">
            <QuickCommerceCartSettings locationId={id} compact />
          </Panel>
        </div>
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 md:gap-6">
          {data && (
            <Panel title={connected ? 'Connected to Google' : 'Google reviews'} subtitle="Where guests post public reviews">
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3 text-sm">
                  <IconTile blue><MapPin /></IconTile>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{data.location.name}</p>
                    <p className="text-[13px]/[19px] text-muted">{data.location.gbpLocationName ? 'Google Business Profile' : connected ? 'Google review link' : 'No review link yet'}</p>
                  </div>
                  {connected ? <StatusPill variant="connected" /> : <StatusPill variant="pending" label="Missing" />}
                </div>
                <div className="flex flex-wrap items-center gap-x-5">
                  {data.canEdit && (
                    <button type="button" className={textLink} onClick={() => setEditingGoogle(true)}>{connected ? 'Change link' : 'Add review link'}</button>
                  )}
                  <ArrowLink to="/app/quickreview">Open QuickReview</ArrowLink>
                </div>
              </div>
            </Panel>
          )}
          <LocationsPanel dirty={dirty} />
        </div>
      </div>
      <ProductLinks />
      {data?.canEdit && (
        <FormSaveBar pristine={!isDirty} busy={busy} error={saveError} saveLabel="Save changes" onDiscard={discard} onSave={() => void save()} />
      )}
      {editingGoogle && data && (
        <GoogleLinkDialog location={data.location} onClose={() => setEditingGoogle(false)}
          onSaved={(location) => { setData({ ...data, location }); setEditingGoogle(false); }} />
      )}
    </div>
  );
}

function LocationsPanel({ dirty }: { dirty: boolean }) {
  const { locations, selected, setSelectedId } = useLocationContext();
  const groups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; locations: LocationOption[] }>();
    for (const loc of locations) {
      const group = map.get(loc.businessId) ?? { id: loc.businessId, name: loc.businessName, locations: [] };
      group.locations.push(loc);
      map.set(loc.businessId, group);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [locations]);

  return (
    <Panel flush title="Businesses and locations" subtitle="Products and billing are set up per location">
      <div className="divide-y divide-line">
        {groups.map((group) => (
          <div key={group.id} className="px-4 py-3 md:px-5">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold">{group.name}</h3>
                <p className="text-[13px]/[19px] text-muted">{group.locations.length} location{group.locations.length === 1 ? '' : 's'}</p>
              </div>
              <Link to={`/app/businesses/${group.id}`} className={textLink} aria-label={`Manage business ${group.name}`}>Manage</Link>
            </div>
            <ul className="mt-1">
              {group.locations.map((loc) => (
                <li key={loc.id} className="flex min-h-11 items-center gap-3 text-sm">
                  <MapPin size={16} aria-hidden className="text-muted" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{loc.name}</span>
                  {loc.id === selected?.id ? <StatusPill variant="offer" label="Viewing now" /> : (
                    <Button variant="secondary" size="sm" aria-label={`Switch to ${loc.name}`}
                      onClick={() => { if (!dirty || window.confirm(LEAVE_WARNING)) setSelectedId(loc.id); }}>Switch</Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="flex flex-wrap gap-x-5 px-4 py-2 md:px-5">
          <Link to="/app/locations" className={textLink}>All locations ({locations.length})</Link>
          <Link to="/app/businesses" className={textLink}><Plus size={16} aria-hidden />Add business from Google</Link>
          {selected && <Link to={`/app/businesses/${selected.businessId}?add=location`} className={textLink}><Plus size={16} aria-hidden />Add location</Link>}
        </div>
      </div>
    </Panel>
  );
}

function ProductLinks() {
  const { selected } = useLocationContext();
  const { products, billingReady } = useLocationBillingSummary(selected?.id ?? null);
  const links = filterMerchantNavItems(PRODUCT_LINKS, products, billingReady);
  return (
    <Panel flush title="Product settings">
      <ul className="grid md:grid-cols-2 xl:grid-cols-3 [&>li]:border-b [&>li]:border-line -mb-px">
        {links.map(({ to, label, icon: Icon, blurb }) => (
          <ListRow key={to} to={to} leading={<IconTile><Icon /></IconTile>} title={label} subtitle={blurb} />
        ))}
      </ul>
    </Panel>
  );
}

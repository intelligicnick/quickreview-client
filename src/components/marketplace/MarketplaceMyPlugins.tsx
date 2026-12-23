import { useEffect, useState } from 'react';
import { Sheet } from '../admin/ui/Sheet';
import { PluginConfigForm } from '../plugins/PluginConfigForm';
import { api, ApiError } from '../../lib/api';
import { useLocationContext } from '../../lib/location-context';
import type { MyPlugin } from '../../lib/plugins/types';

const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark';
const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:bg-paper';
const BTN_DANGER =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700';

type Props = {
  onBrowseStore?: () => void;
};

export function MarketplaceMyPlugins({ onBrowseStore }: Props) {
  const { selected } = useLocationContext();
  const businessId = selected?.businessId ?? null;
  const locationId = selected?.id ?? null;
  const [rows, setRows] = useState<MyPlugin[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState<MyPlugin | null>(null);
  const [configDraft, setConfigDraft] = useState<Record<string, unknown>>({});
  const [uninstallSlug, setUninstallSlug] = useState<string | null>(null);
  const [purgeOnUninstall, setPurgeOnUninstall] = useState(false);

  async function load() {
    if (!businessId) return;
    setRows(await api<MyPlugin[]>(`/api/businesses/${businessId}/plugins`));
  }

  useEffect(() => {
    if (!businessId) return;
    void load().catch((err) =>
      setError(err instanceof ApiError ? err.message : 'Could not load plugins'),
    );
  }, [businessId]);

  function openSettings(plugin: MyPlugin) {
    setSettings(plugin);
    const base = { ...plugin.config };
    delete base.byLocation;
    if (locationId && plugin.config.byLocation && typeof plugin.config.byLocation === 'object') {
      const loc = (plugin.config.byLocation as Record<string, Record<string, unknown>>)[locationId];
      if (loc) Object.assign(base, loc);
    }
    setConfigDraft(base);
  }

  async function saveConfig() {
    if (!businessId || !settings || !locationId) return;
    const schema = settings.configSchema.fields;
    const hasLocationFields = schema.some((f) => f.scope === 'location');
    let payload: Record<string, unknown>;
    if (hasLocationFields) {
      const businessOnly: Record<string, unknown> = {};
      for (const f of schema.filter((x) => x.scope !== 'location')) {
        if (settings.config[f.key] !== undefined) businessOnly[f.key] = settings.config[f.key];
      }
      const prevByLoc =
        (settings.config.byLocation as Record<string, Record<string, unknown>> | undefined) ?? {};
      payload = { ...businessOnly, byLocation: { ...prevByLoc, [locationId]: configDraft } };
    } else {
      payload = configDraft;
    }
    setBusy(true);
    setError(null);
    try {
      await api(`/api/businesses/${businessId}/plugins/${settings.slug}/config`, {
        method: 'PATCH',
        body: { config: payload },
      });
      await load();
      setSettings(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save settings');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(plugin: MyPlugin, active: boolean) {
    if (!businessId) return;
    setBusy(true);
    try {
      await api(`/api/businesses/${businessId}/plugins/${plugin.slug}/${active ? 'activate' : 'deactivate'}`, {
        method: 'PATCH',
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  async function confirmUninstall() {
    if (!businessId || !uninstallSlug) return;
    setBusy(true);
    try {
      await api(`/api/businesses/${businessId}/plugins/${uninstallSlug}`, {
        method: 'DELETE',
        body: { purgeData: purgeOnUninstall },
      });
      setUninstallSlug(null);
      setPurgeOnUninstall(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Uninstall failed');
    } finally {
      setBusy(false);
    }
  }

  const settingsFields =
    settings?.configSchema.fields.filter((f) =>
      f.scope === 'location' ? Boolean(locationId) : true,
    ) ?? [];

  if (!businessId) {
    return (
      <p className="mt-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center text-sm text-muted">
        Select a location to manage plugins.
      </p>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm text-muted">Plugins you got from the store for this business.</p>
      {error ? <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-muted">
          No plugins installed yet.{' '}
          {onBrowseStore ? (
            <button type="button" onClick={onBrowseStore} className="font-semibold text-brand">
              Browse plugin store
            </button>
          ) : null}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((plugin) => (
            <li key={plugin.slug} className="rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold">{plugin.name}</h2>
                  <p className="mt-0.5 text-sm text-muted">{plugin.shortDescription}</p>
                  <p className="mt-2 text-xs font-medium uppercase tracking-wide text-muted">
                    {plugin.status === 'active' ? (
                      <span className="text-green-700">Active</span>
                    ) : (
                      <span>Inactive</span>
                    )}
                    {plugin.globallyDisabled ? ' · Disabled platform-wide' : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={BTN_SECONDARY} onClick={() => openSettings(plugin)}>
                    Settings
                  </button>
                  {plugin.status === 'active' ? (
                    <button
                      type="button"
                      className={BTN_SECONDARY}
                      disabled={busy}
                      onClick={() => void toggleActive(plugin, false)}
                    >
                      Deactivate
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={BTN_PRIMARY}
                      disabled={busy}
                      onClick={() => void toggleActive(plugin, true)}
                    >
                      Activate
                    </button>
                  )}
                  <button type="button" className={BTN_DANGER} onClick={() => setUninstallSlug(plugin.slug)}>
                    Uninstall
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={settings != null} title={settings ? `${settings.name} settings` : 'Settings'} onClose={() => setSettings(null)}>
        {settings ? (
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
            {settings.configSchema.fields.some((f) => f.scope === 'location') && locationId ? (
              <p className="text-xs text-muted">
                Per-location settings apply to <strong>{selected?.name}</strong>.
              </p>
            ) : null}
            <PluginConfigForm
              fields={settingsFields}
              values={configDraft}
              onChange={setConfigDraft}
              idPrefix={settings.slug}
            />
            <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => void saveConfig()}>
              Save settings
            </button>
          </div>
        ) : null}
      </Sheet>

      <Sheet open={uninstallSlug != null} title="Uninstall plugin?" onClose={() => setUninstallSlug(null)}>
        <div className="space-y-4 p-4">
          <p className="text-sm text-muted">
            This removes access for your business. Your settings are kept unless you choose to clear them.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={purgeOnUninstall}
              onChange={(e) => setPurgeOnUninstall(e.target.checked)}
              className="h-4 w-4 rounded border-line"
            />
            Also reset saved plugin settings
          </label>
          <div className="flex gap-2">
            <button type="button" className={BTN_SECONDARY} onClick={() => setUninstallSlug(null)}>
              Cancel
            </button>
            <button type="button" className={BTN_DANGER} disabled={busy} onClick={() => void confirmUninstall()}>
              Uninstall
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
import { Puzzle, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useLocationContext } from '../../lib/location-context';
import type { MyPlugin } from '../../lib/plugins/types';
import { readConfig, writeConfig, type Config } from '../plugins/plugin-config';
import { PluginConfigForm } from '../plugins/PluginConfigForm';
import { PluginIcon } from '../plugins/PluginIcon';
import { Alert, Button, ConfirmDialog, Dialog, EmptyState, ErrorState, LoadingState, StatusPill, Switch } from '../ui';
import { errorText, StateFrame, useDiscardGuard } from './shared';

function SettingsDialog({ plugin, locationId, locationName, onClose, onSave }: {
  plugin: MyPlugin;
  locationId: string;
  locationName: string;
  onClose: () => void;
  onSave: (config: Config) => Promise<void>;
}) {
  const [initial] = useState(() => readConfig(plugin, locationId));
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fields = plugin.configSchema.fields;
  const dirty = fields.some(({ key }) => draft[key] !== initial[key]);
  const guard = useDiscardGuard(dirty, onClose);
  const editable = fields.length > 0 && !plugin.globallyDisabled;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave(writeConfig(plugin, locationId, draft));
    } catch (err) {
      setError(errorText(err, 'Could not save settings. Try again.'));
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog
        open
        variant="side"
        title={`${plugin.name} settings`}
        busy={busy}
        onClose={guard.requestClose}
        footer={editable ? (
          <>
            {dirty && <span className="mr-auto max-md:hidden"><StatusPill variant="pending" label="Unsaved changes" dot /></span>}
            <Button variant="secondary" disabled={busy} onClick={guard.requestClose}>Cancel</Button>
            <Button disabled={!dirty} loading={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save settings'}</Button>
          </>
        ) : <Button variant="secondary" onClick={onClose}>Done</Button>}
      >
        <div className="flex flex-col gap-5">
          {plugin.globallyDisabled && <Alert variant="warning">This plugin is turned off for everyone right now, so its settings can’t be changed.</Alert>}
          {fields.some((f) => f.scope === 'location') && (
            <Alert>These settings apply to <strong className="font-semibold">{locationName}</strong>.</Alert>
          )}
          <PluginConfigForm fields={fields} values={draft} onChange={setDraft} idPrefix={plugin.slug} disabled={busy || !editable} />
          {error && <Alert variant="error">{error}</Alert>}
        </div>
      </Dialog>
      {guard.confirm}
    </>
  );
}

export function MarketplaceMyPlugins({ onBrowseStore }: { onBrowseStore?: () => void }) {
  const { selected } = useLocationContext();
  const businessId = selected?.businessId ?? null;
  const [rows, setRows] = useState<MyPlugin[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState<MyPlugin | null>(null);
  const [removing, setRemoving] = useState<MyPlugin | null>(null);
  const [purge, setPurge] = useState(false);
  const base = `/api/businesses/${businessId}/plugins`;

  useEffect(() => {
    if (!businessId) return;
    let cancelled = false;
    setLoadError(null);
    api<MyPlugin[]>(base)
      .then((data) => !cancelled && setRows(data))
      .catch((err) => !cancelled && setLoadError(errorText(err, 'Could not load plugins')));
    return () => {
      cancelled = true;
    };
  }, [base, businessId, attempt]);

  const reload = async () => setRows(await api<MyPlugin[]>(base));
  const clearNotes = () => { setError(null); setMessage(null); };

  async function run(action: () => Promise<unknown>, done: string, fallback: string) {
    setBusy(true);
    clearNotes();
    try {
      await action();
      setRemoving(null);
      setMessage(done);
      await reload();
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      setBusy(false);
    }
  }

  const toggle = (plugin: MyPlugin, active: boolean) => run(
    () => api(`${base}/${plugin.slug}/${active ? 'activate' : 'deactivate'}`, { method: 'PATCH' }),
    `${plugin.name} is now ${active ? 'active' : 'inactive'}.`,
    'Could not update this plugin. Try again.',
  );

  if (!selected || !businessId) {
    return <EmptyState icon={<Puzzle />} title="Select a location" description="Choose a location to manage plugins." />;
  }
  if (!rows) {
    return (
      <StateFrame>
        {loadError
          ? <ErrorState title="Your plugins didn’t load" description={loadError} onRetry={() => setAttempt((n) => n + 1)} />
          : <LoadingState label="Loading your plugins" />}
      </StateFrame>
    );
  }

  return (
    <div className="flex flex-col gap-3 md:gap-6">
      {message && <Alert variant="success">{message}</Alert>}
      {error && !removing && <Alert variant="error">{error}</Alert>}

      {rows.length === 0 ? (
        <EmptyState icon={<Puzzle />} title="No plugins installed yet" description="Plugins you get from the store for this business show up here."
          action={onBrowseStore && <Button onClick={onBrowseStore}>Browse plugin store</Button>} />
      ) : (
        <>
          <ul role="list" className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
            {rows.map((plugin) => {
              const active = plugin.status === 'active';
              return (
                <li key={plugin.slug} className="flex flex-wrap items-center gap-3 p-4 md:px-5 md:py-[18px]">
                  <div className="flex min-w-0 flex-[1_1_100%] items-center gap-3 md:flex-[1_1_372px]">
                    <PluginIcon slug={plugin.slug} iconUrl={plugin.iconUrl} />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[15px]/[22px] font-semibold">{plugin.name}</h2>
                      <p className="text-[13px]/[19px] text-muted">{plugin.shortDescription}</p>
                      {plugin.globallyDisabled && <StatusPill variant="pending" label="Turned off for everyone" className="mt-1.5" />}
                    </div>
                  </div>
                  <div role="group" aria-label={`${plugin.name} controls`} className="flex flex-wrap items-center gap-2 max-md:w-full md:gap-3">
                    <div className="max-md:w-full">
                      <Switch id={`plugin-${plugin.slug}`} checked={active} label={active ? 'Active' : 'Inactive'}
                        disabled={busy || plugin.globallyDisabled} onChange={(next) => void toggle(plugin, next)} />
                    </div>
                    <Button variant="secondary" size="sm" className="max-md:flex-1 md:px-3.5!" aria-label={`Settings for ${plugin.name}`}
                      onClick={() => { clearNotes(); setSettings(plugin); }}>
                      <Settings aria-hidden />Settings
                    </Button>
                    <Button variant="danger" size="sm" className="max-md:flex-1 md:px-3.5!" aria-label={`Uninstall ${plugin.name}`}
                      onClick={() => { clearNotes(); setPurge(false); setRemoving(plugin); }}>
                      Uninstall
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {onBrowseStore && (
            <button type="button" onClick={onBrowseStore} className="cursor-pointer self-start font-semibold text-brand hover:text-brand-dark hover:underline">
              Find more plugins
            </button>
          )}
        </>
      )}

      {settings && (
        <SettingsDialog
          plugin={settings}
          locationId={selected.id}
          locationName={selected.name}
          onClose={() => setSettings(null)}
          onSave={async (config) => {
            const saved = await api<{ config: Config }>(`${base}/${settings.slug}/config`, { method: 'PATCH', body: { config } });
            setRows((list) => list && list.map((r) => (r.slug === settings.slug ? { ...r, config: saved?.config ?? config } : r)));
            setSettings(null);
            setMessage(`Settings saved for ${settings.name}.`);
          }}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        title={removing ? `Uninstall ${removing.name}?` : 'Uninstall plugin?'}
        confirmLabel="Uninstall"
        busy={busy}
        onClose={() => { setRemoving(null); setError(null); }}
        onConfirm={() => removing && void run(
          () => api(`${base}/${removing.slug}`, { method: 'DELETE', body: { purgeData: purge } }),
          `${removing.name} was uninstalled.`,
          'Could not uninstall this plugin. Try again.',
        )}
      >
        <div className="flex flex-col gap-3">
          <p>This removes access for your business. Your settings are kept unless you choose to clear them.</p>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-ink md:min-h-8">
            <input type="checkbox" className="size-4 accent-brand" checked={purge} disabled={busy} onChange={(e) => setPurge(e.target.checked)} />
            Also reset saved plugin settings
          </label>
          {error && <Alert variant="error">{error}</Alert>}
        </div>
      </ConfirmDialog>
    </div>
  );
}

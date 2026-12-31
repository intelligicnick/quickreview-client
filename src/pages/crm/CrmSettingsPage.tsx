import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CrmMoreSubpage } from '../../components/crm/CrmSubpage';
import { captionClass, linkClass } from '../../components/crm/CrmUi';
import { Alert, Button, ConfirmDialog, Panel } from '../../components/ui';
import { useCrm } from '../../lib/crm/context';
import { crmPath } from '../../lib/crm/paths';
import { migrateState, saveState } from '../../lib/crm/store';
import type { CrmState } from '../../lib/crm/types';

export function CrmSettingsPage() {
  const { workspaceId, state, serverBacked } = useCrm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pending, setPending] = useState<CrmState | null>(null);
  const name = state.profile?.businessName ?? 'this business';

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `quickcrm-${workspaceId}-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function onImportFile(file: File | undefined) {
    setImportError(null);
    if (!file) return;
    try {
      const raw: unknown = JSON.parse(await file.text());
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid backup');
      const parsed = { ...state, ...raw } as CrmState;
      migrateState(parsed);
      setPending(parsed);
    } catch {
      setImportError('That file isn’t a valid CRM backup. Choose a JSON file exported from CRM.');
    }
  }

  function restore() {
    if (!pending) return;
    try {
      saveState(workspaceId, pending);
      window.location.reload();
    } catch {
      setPending(null);
      setImportError('The backup couldn’t be restored on this device.');
    }
  }

  return (
    <CrmMoreSubpage title="Settings">
      <div className="flex flex-col gap-4 md:max-w-2xl md:gap-6">
        <Alert variant={serverBacked ? 'info' : 'warning'}>
          {serverBacked
            ? `CRM data for ${name} is saved to your business account.`
            : `CRM data for ${name} is stored only in this browser. Select a business with an active CRM plan to sync it.`}
        </Alert>
        <Panel flush>
          <dl className="divide-y divide-line">
            <div className="flex justify-between gap-4 px-4 py-3 md:px-5"><dt className="text-muted">Currency</dt><dd className="font-medium">INR (₹)</dd></div>
            <div className="flex justify-between gap-4 px-4 py-3 md:px-5"><dt className="text-muted">Follow-up notifications</dt><dd className="font-medium">Coming soon</dd></div>
          </dl>
        </Panel>
        <Panel title="Backup and restore" subtitle="Download a JSON copy of your CRM data or restore from a file.">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={exportBackup}><Download aria-hidden />Export JSON</Button>
              <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload aria-hidden />Import JSON</Button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Backup file"
                onChange={(e) => { void onImportFile(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            {importError && <Alert variant="error">{importError}</Alert>}
          </div>
        </Panel>
        <p className={captionClass}>
          See the details from your setup in <Link to={crmPath('business')} className={linkClass}>Business profile</Link>.
        </p>
      </div>
      <ConfirmDialog open={Boolean(pending)} title="Restore this backup?" confirmLabel="Restore" onConfirm={restore} onClose={() => setPending(null)}>
        {serverBacked
          ? 'The backup is restored to your account only if your CRM is empty. Otherwise your current data is kept.'
          : 'This replaces the CRM data stored in this browser.'}
      </ConfirmDialog>
    </CrmMoreSubpage>
  );
}

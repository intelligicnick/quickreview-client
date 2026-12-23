import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Upload } from 'lucide-react';
import { CrmPanel, CrmSectionHeading, CrmSubpage } from '../../components/crm/CrmSubpage';
import { Button } from '../../components/ui/Button';
import { useCrm } from '../../lib/crm/context';
import { crmPath } from '../../lib/crm/paths';
import { migrateState, saveState } from '../../lib/crm/store';
import type { CrmState } from '../../lib/crm/types';

export function CrmSettingsPage() {
  const { workspaceId, state, serverBacked } = useCrm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `quickcrm-${workspaceId}-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function onImportFile(file: File | undefined) {
    setImportError(null);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = { ...state, ...JSON.parse(String(reader.result)) } as CrmState;
        migrateState(parsed);
        saveState(workspaceId, parsed);
        window.location.reload();
      } catch {
        setImportError('That file is not valid Quick CRM backup JSON.');
      }
    };
    reader.readAsText(file);
  }

  return (
    <CrmSubpage backTo={crmPath('more')} backLabel="More" title="Settings">
      <div
        className={`rounded-2xl border p-4 text-sm ${serverBacked ? 'border-line bg-surface-2 text-body' : 'border-amber-line bg-amber-50 text-amber-900'}`}
        role="status"
      >
        <p className="font-semibold">
          {serverBacked ? 'CRM syncs to your business account' : 'CRM data stays on this browser'}
        </p>
        <p className={`mt-1 ${serverBacked ? 'text-muted' : 'text-amber-800'}`}>
          {serverBacked ? (
            <>
              Data for{' '}
              <span className="font-medium">{state.profile?.businessName ?? 'this business'}</span> is saved securely on
              the server when Quick CRM is active. Export JSON anytime for an offline backup.
            </>
          ) : (
            <>
              Customers, quotes, and invoices for{' '}
              <span className="font-medium">{state.profile?.businessName ?? 'this workspace'}</span> are stored under
              local storage on this device. Select a business with an active Quick CRM plan to enable cloud sync.
            </>
          )}
        </p>
      </div>

      <CrmPanel className="space-y-4 text-sm">
        <div>
          <CrmSectionHeading>Currency</CrmSectionHeading>
          <p className="mt-2 text-muted">INR (₹)</p>
        </div>
        <hr className="border-line" />
        <div>
          <CrmSectionHeading>Notifications</CrmSectionHeading>
          <p className="mt-2 text-muted">Follow-up reminders — coming soon</p>
        </div>
      </CrmPanel>

      <CrmPanel className="space-y-4">
        <CrmSectionHeading>Backup & restore</CrmSectionHeading>
        <p className="text-sm text-muted">Download a JSON copy of this workspace or restore from a file.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={exportBackup}>
            <Download className="h-4 w-4" aria-hidden />
            Export JSON
          </Button>
          <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden />
            Import JSON
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => onImportFile(e.target.files?.[0])}
          />
        </div>
        {importError ? <p className="text-sm text-red-700">{importError}</p> : null}
        <p className="text-xs text-muted">
          <Link to={crmPath('business')} className="font-semibold text-brand">
            Business profile
          </Link>{' '}
          — view onboarding details.
        </p>
      </CrmPanel>
    </CrmSubpage>
  );
}
import { useState, type ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { postSignOutPath, useAuth } from '../../lib/auth';
import { formatIndianPhone } from '../../lib/format-phone';
import { Alert, Button, ConfirmDialog, Panel, StatusPill } from '../ui';
import { ArrowLink, errorText } from './shared';

export function SignOutButton({ variant = 'secondary' }: { variant?: 'secondary' | 'ghost' }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant={variant} loading={busy} onClick={async () => {
      setBusy(true);
      await signOut();
      navigate(postSignOutPath(), { replace: true });
    }}>{!busy && <LogOut aria-hidden />}Sign out</Button>
  );
}

function ActionRow({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-[13px]/[19px] text-muted">{hint}</p>
      </div>
      {children}
    </div>
  );
}

export function AccountSettings() {
  const { user, impersonation } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  async function sendReset() {
    setBusy(true);
    setError(null);
    try {
      await api('/api/auth/forgot-password', { method: 'POST', auth: false, body: { email: user!.email } });
      setSent(true);
      setConfirming(false);
    } catch (err) {
      setError(errorText(err, 'Could not send the reset email. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  const details: [string, ReactNode][] = [['Name', user.name || 'Not added']];
  if (user.mobile) details.push(['Phone', formatIndianPhone(user.mobile)]);
  details.push(['Email', <>{user.email}{user.emailVerified && <StatusPill variant="active" label="Verified" />}</>]);
  if (user.isSuperAdmin) details.push(['Role', <StatusPill variant="pending" label="Super Admin" />]);

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {sent && <Alert variant="success">We sent a reset link to {user.email}. Check your spam folder if it hasn’t arrived.</Alert>}
      <div className="flex flex-wrap items-start gap-4 md:gap-6">
        <Panel className="flex-[1.4_1_480px]" title="Your details" subtitle="Managed by your login account">
          <dl className="flex flex-col gap-4">
            {details.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1">
                <dt className="text-[13px]/[18px] font-medium text-muted">{label}</dt>
                <dd className="flex flex-wrap items-center gap-2 font-medium [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
          {user.isSuperAdmin && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-sm text-body">You can see every business, approve UPI and cash payments and manage Marketplace orders.</p>
              <ArrowLink to="/admin">Open Super Admin console</ArrowLink>
            </div>
          )}
        </Panel>
        <Panel flush className="flex-[1_1_320px]">
          <div className="divide-y divide-line">
            {!impersonation && (
              <ActionRow title="Password" hint="Used to sign in">
                <Button variant="secondary" aria-label="Change password" onClick={() => { setError(null); setConfirming(true); }}>Change</Button>
              </ActionRow>
            )}
            <ActionRow title="This device" hint="Signs you out here only"><SignOutButton /></ActionRow>
          </div>
        </Panel>
      </div>
      <ConfirmDialog open={confirming} title="Change your password?" confirmLabel="Send reset link" danger={false} busy={busy}
        onConfirm={() => void sendReset()} onClose={() => setConfirming(false)}>
        <p>We’ll email a link to <strong className="font-semibold text-ink [overflow-wrap:anywhere]">{user.email}</strong> so you can choose a new password.</p>
        {error && <Alert variant="error" className="mt-3">{error}</Alert>}
      </ConfirmDialog>
    </div>
  );
}

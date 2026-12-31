import { useId, useState } from 'react';
import { api } from '../../lib/api';
import { errorText, useDiscardGuard, useLeaveGuard } from '../marketplace/shared';
import { Alert, Button, Dialog, Field } from '../ui';

const DESTINATIONS = {
  review: { option: 'Review page', target: 'review page' },
  menu: { option: 'Catalogue and Quick Revisit', target: 'catalogue' },
  revisit: { option: 'Quick Revisit only', target: 'Quick Revisit page' },
  connect: { option: 'Business card', target: 'QuickConnect card' },
};
type Kind = keyof typeof DESTINATIONS;

const TITLE = 'Link a physical standee';
const HINT = 'Enter the code printed on your standee or NFC card, then choose where it goes';

export function LinkStandeeForm({ locationId, onLinked, sheet }: {
  locationId: string;
  onLinked: () => Promise<void>;
  /** Renders the form in a bottom sheet. */
  sheet?: { open: boolean; onClose: () => void };
}) {
  const id = useId();
  const [code, setCode] = useState('');
  const [kind, setKind] = useState<Kind>('review');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const dirty = code.trim() !== '';
  useLeaveGuard(!sheet && dirty);
  const guard = useDiscardGuard(Boolean(sheet?.open) && dirty, () => {
    setCode('');
    setError(null);
    setDone(null);
    sheet?.onClose();
  });

  async function link() {
    if (!dirty || busy) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const result = await api<{ targetUrl: string; code: string }>(`/api/locations/${locationId}/qr-codes/claim`, {
        method: 'POST',
        body: { code: code.trim(), kind },
      });
      setDone(`${result.code} is linked. Scans now open your ${DESTINATIONS[kind].target}.`);
      setCode('');
      await onLinked();
    } catch (err) {
      setError(errorText(err, 'Could not link this standee. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  const submit = (
    <Button
      type="submit"
      form={id}
      variant={sheet ? 'primary' : 'secondary'}
      className={sheet ? undefined : 'md:min-h-10!'}
      disabled={!dirty}
      loading={busy}
    >
      {busy ? 'Linking…' : 'Link standee'}
    </Button>
  );

  const form = (
    <>
      <form
        id={id}
        className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-end md:gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void link();
        }}
      >
        <Field
          label="Standee code"
          className="md:flex-[1_1_160px]"
          inputClassName="uppercase"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={busy}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="AB12CD34"
        />
        <div className="flex min-w-0 flex-col gap-1.5 md:flex-[1_1_160px]">
          <label htmlFor={`${id}-kind`} className="text-[13px]/[18px] font-medium text-body">Destination</label>
          <select
            id={`${id}-kind`}
            className="field max-md:min-h-12! md:h-10 md:px-2!"
            disabled={busy}
            value={kind}
            onChange={(e) => setKind(e.target.value as Kind)}
          >
            {Object.entries(DESTINATIONS).map(([value, { option }]) => <option key={value} value={value}>{option}</option>)}
          </select>
        </div>
        {!sheet && submit}
      </form>
      {done && <Alert variant="success">{done}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
    </>
  );

  if (sheet) {
    return (
      <>
        <Dialog open={sheet.open} onClose={guard.requestClose} busy={busy} title={TITLE} description={HINT} footer={submit}>
          <div className="flex flex-col gap-4 pt-3">{form}</div>
        </Dialog>
        {guard.confirm}
      </>
    );
  }

  return (
    <section className="flex min-w-0 flex-[1.4_1_440px] flex-col only:max-w-3xl gap-4 rounded-xl border border-line bg-white p-5 print:hidden">
      <div>
        <h2 className="text-base/[23px] font-semibold">{TITLE}</h2>
        <p className="text-[13px]/[19px] text-muted">{HINT}</p>
      </div>
      {form}
    </section>
  );
}

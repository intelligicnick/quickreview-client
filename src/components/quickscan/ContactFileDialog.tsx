import { useId, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { primaryPhone } from '../../lib/quickscan/crm';
import type { QuickScanContact } from '../../lib/quickscan/types';
import { buildQuickScanVcard, copyQuickScanSummary, downloadQuickScanVcard } from '../../lib/quickscan/vcard';
import { Button, Dialog, Field } from '../ui';

type TextKey = { [K in keyof QuickScanContact]: QuickScanContact[K] extends string | null ? (null extends QuickScanContact[K] ? K : never) : never }[keyof QuickScanContact];
type ListKey = { [K in keyof QuickScanContact]: QuickScanContact[K] extends string[] ? K : never }[keyof QuickScanContact];

const groups: { title: string; fields: ([TextKey | ListKey, string])[] }[] = [
  { title: 'Name', fields: [['firstName', 'First name'], ['lastName', 'Last name'], ['namePrefix', 'Prefix'], ['nameSuffix', 'Suffix']] },
  { title: 'Work', fields: [['jobTitle', 'Job title'], ['department', 'Department']] },
  { title: 'Other ways to reach them', fields: [['mobiles', 'Other mobile numbers'], ['workPhones', 'Work phones'], ['homePhones', 'Home phones'], ['emails', 'Other email addresses'], ['fax', 'Fax'], ['whatsapp', 'WhatsApp'], ['websites', 'Websites'], ['socialLinks', 'Social links']] },
  { title: 'Address', fields: [['addressFull', 'Full address'], ['addressStreet', 'Street'], ['addressCity', 'City'], ['addressState', 'State'], ['addressPostal', 'Postal code'], ['addressCountry', 'Country']] },
  { title: 'More', fields: [['services', 'Services'], ['products', 'Products'], ['notes', 'Other text']] },
];

const labelClass = 'text-[13px]/[18px] font-medium text-body';

function ListField({ label, values, onChange }: { label: string; values: string[]; onChange: (v: string[]) => void }) {
  const id = useId();
  const [text, setText] = useState(values.join('\n'));
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <textarea id={id} rows={2} className="field min-h-16!" placeholder="One per line" value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(e.target.value.split('\n').map((v) => v.trim()).filter(Boolean));
        }} />
    </div>
  );
}

export function TextPreview({ title, text }: { title: string; text: string }) {
  return <pre aria-label={title} tabIndex={0} className="max-h-72 overflow-auto rounded-lg bg-paper p-3 text-xs/[18px] break-words whitespace-pre-wrap text-body">{text}</pre>;
}

/** Extra card details that only travel in the downloadable contact file. */
export function ContactFileDialog({ contact, onChange, onDownload, onClose }: {
  contact: QuickScanContact; onChange: (next: QuickScanContact) => void; onDownload: () => void; onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const set = (key: string, value: unknown) => onChange({ ...contact, [key]: value });
  // The main phone and email are edited on the form itself.
  const [main] = useState(() => ({
    key: (['mobiles', 'whatsapp', 'workPhones', 'homePhones'] as const).find((k) => primaryPhone(contact) && contact[k]?.length),
    phone: primaryPhone(contact),
    email: contact.emails[0],
  }));
  const lead = (key: string) => (key === 'emails' ? main.email : key === main.key ? main.phone : undefined);
  return (
    <Dialog open variant="side" title="Contact file (vCard)" description="These extra details go in the contact file only. CRM doesn’t store them." onClose={onClose}
      footer={<>
        <Button variant="secondary" onClick={() => void navigator.clipboard.writeText(copyQuickScanSummary(contact)).then(() => setCopied(true), () => undefined)}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? 'Copied' : 'Copy details'}
        </Button>
        <Button onClick={() => { downloadQuickScanVcard(contact); onDownload(); }}><Download aria-hidden />Download vCard</Button>
      </>}>
      <div className="flex flex-col gap-6">
        {groups.map((g) => (
          <fieldset key={g.title}>
            <legend className="mb-3 text-base/[23px] font-semibold">{g.title}</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {g.fields.map(([key, label]) => {
                const value = contact[key];
                const first = lead(key);
                if (first && !Array.isArray(value)) return null;
                return Array.isArray(value)
                  ? <ListField key={key} label={label} values={first ? value.slice(1) : value} onChange={(v) => set(key, first ? [first, ...v] : v)} />
                  : <Field key={key} label={label} value={value ?? ''} onChange={(e) => set(key, e.target.value || null)} />;
              })}
            </div>
          </fieldset>
        ))}
        <details>
          <summary className="cursor-pointer py-2 font-semibold">Preview file contents</summary>
          <TextPreview title="vCard contents" text={buildQuickScanVcard(contact)} />
        </details>
      </div>
    </Dialog>
  );
}

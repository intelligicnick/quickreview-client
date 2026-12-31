import { useState, type ReactNode } from 'react';
import { EllipsisVertical, Plus, Search, ShoppingBag, Trash2, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCrm } from '../../../lib/crm/context';
import { formatInr } from '../../../lib/crm/format';
import type { CatalogItem, QuotationLine } from '../../../lib/crm/types';
import { joinParts } from '../../../lib/crm/view';
import { formatIndianPhone } from '../../../lib/format-phone';
import { Button, ConfirmDialog, Dialog, Field, IconButton, ListRow, useIsMobile } from '../../ui';
import { SyncInline } from '../CommerceSyncBanner';
import { CrmFormDialog } from '../CrmForm';
import { captionClass, cardClass, CrmAvatar, CrmList, MoneyInput, usePaged } from '../CrmUi';
import { AddCustomerForm } from './AddCustomerForm';

function PickerList<T extends { id: string }>({ label, items, text, row, empty }: {
  label: string; items: T[]; text: (item: T) => string; row: (item: T) => ReactNode; empty: string;
}) {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const found = needle ? items.filter((i) => text(i).toLowerCase().includes(needle)) : items;
  const { visible, more } = usePaged(found, 30);
  return (
    <div className="flex flex-col gap-2 pt-2">
      <Field label={label} hideLabel type="search" prefix={<Search />} placeholder={label} data-autofocus value={q} onChange={(e) => setQ(e.target.value)} />
      {found.length ? <div className="-mx-4"><CrmList>{visible.map(row)}</CrmList></div> : <p className="py-6 text-center text-muted">{empty}</p>}
      {more}
    </div>
  );
}

export function CustomerPicker({ value, onChange, allowNew }: { value: string; onChange: (id: string) => void; allowNew?: boolean }) {
  const { state, customerById } = useCrm();
  const mobile = useIsMobile();
  const [mode, setMode] = useState<'pick' | 'new' | null>(null);
  const customer = value ? customerById(value) : undefined;
  const choose = (id: string) => { onChange(id); setMode(null); };
  const start = () => setMode(allowNew && !state.customers.length ? 'new' : 'pick');

  return (
    <>
      <div className={mobile ? `flex items-center gap-3 px-4 py-2.5 ${cardClass}` : 'flex items-center gap-3'}>
        {customer ? <>
          <CrmAvatar name={customer.name} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{customer.name}</p>
            <p className={captionClass}>{mobile ? customer.company || formatIndianPhone(customer.mobile) : joinParts([customer.company, formatIndianPhone(customer.mobile)])}</p>
          </div>
          <Button variant={mobile ? 'link' : 'secondary'} onClick={start}>Change</Button>
        </> : mobile
          ? <Button variant="link" onClick={start}><UserPlus aria-hidden />Choose customer</Button>
          : <Button variant="secondary" onClick={start}><UserPlus aria-hidden />Choose customer</Button>}
      </div>
      <Dialog open={mode === 'pick'} onClose={() => setMode(null)} title="Choose customer"
        footer={allowNew && <Button variant="secondary" onClick={() => setMode('new')}><Plus aria-hidden />Add new customer</Button>}>
        <PickerList label="Search customers" items={state.customers} empty={state.customers.length ? 'No customers match.' : 'Add a customer first.'}
          text={(c) => `${c.name} ${c.company ?? ''} ${c.mobile}`}
          row={(c) => <ListRow key={c.id} leading={<CrmAvatar name={c.name} />} title={c.name} subtitle={c.company || formatIndianPhone(c.mobile)} onClick={() => choose(c.id)} />} />
      </Dialog>
      {mode === 'new' && (
        <CrmFormDialog long title="Add customer" onClose={() => setMode(null)}>
          <AddCustomerForm onCreated={(c) => choose(c.id)} />
        </CrmFormDialog>
      )}
    </>
  );
}

function CataloguePicker({ onPick, onClose }: { onPick: (item: CatalogItem) => void; onClose: () => void }) {
  const { state } = useCrm();
  return (
    <Dialog open onClose={onClose} title="Add from catalogue" description="Prices come from your QuickPick catalogue.">
      {state.catalog.length ? (
        <PickerList label="Search catalogue" items={state.catalog} empty="No items match." text={(i) => `${i.name} ${i.commerceCategory ?? ''}`}
          row={(i) => <ListRow key={i.id} title={i.name} subtitle={i.commerceCategory || i.description} onClick={() => onPick(i)}
            trailing={<span className="font-semibold text-ink tabular-nums">{formatInr(i.price)}</span>} />} />
      ) : (
        <div className="flex flex-col items-start gap-3 py-2">
          <p>Your catalogue is empty. Add items in QuickPick, then sync them here.</p>
          <SyncInline />
          <Link to="/app/quickcommerce" className="ui-btn">Open QuickPick</Link>
        </div>
      )}
    </Dialog>
  );
}

const qtyProps = { type: 'number', inputMode: 'decimal', min: 0, step: 'any', className: 'crm-number' } as const;
const taxText = (t: number) => (t > 0 ? `${t}%` : 'None');

function CustomItemDialog({ onAdd, onClose }: { onAdd: (line: QuotationLine) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [rate, setRate] = useState('');
  const [qty, setQty] = useState('1');
  return (
    <Dialog open onClose={onClose} title="Add custom item" footer={<>
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button type="submit" form="crm-custom-item">Add item</Button>
    </>}>
      <form id="crm-custom-item" className="flex flex-col gap-4 pt-1" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        onAdd({ name: name.trim(), quantity: Number(qty) || 1, unitPrice: Number(rate) || 0, taxPercent: 0 });
        onClose();
      }}>
        <Field label="Name" required data-autofocus value={name} onChange={(e) => setName(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <MoneyInput label="Rate" required value={rate} onChange={(e) => setRate(e.target.value)} />
          <Field label="Qty" required {...qtyProps} value={qty} onChange={(e) => setQty(e.target.value)} />
        </div>
      </form>
    </Dialog>
  );
}

function ReadOnlyCell({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className="text-[13px]/[18px] font-medium text-body">{label}</span>
      <span title={value} className="flex h-10 items-center rounded-lg border border-line bg-paper px-3 text-body"><span className="truncate">{value}</span></span>
    </div>
  );
}

/** Catalogue lines. Only quantity is editable; rate and tax come from the catalogue. */
export function LineItemsEditor({ lines, onChange, allowCustom }: { lines: QuotationLine[]; onChange: (lines: QuotationLine[]) => void; allowCustom?: boolean }) {
  const mobile = useIsMobile();
  const [dialog, setDialog] = useState<'pick' | 'custom' | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const add = (line: QuotationLine) => onChange([...lines, line]);
  const setQty = (i: number, v: string) => onChange(lines.map((l, j) => (j === i ? { ...l, quantity: Math.max(0, Number(v) || 0) } : l)));
  const current = editing != null ? lines[editing] : undefined;

  return (
    <>
      {mobile ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">Items</h2>
          <div className={cardClass}>
            <ul>
              {lines.map((l, i) => (
                <li key={i} className="flex items-center gap-3 border-b border-line py-2.5 pr-1 pl-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{l.name}</p>
                    <p className={captionClass}>{l.quantity} × {formatInr(l.unitPrice)}{l.taxPercent > 0 && `, ${l.taxPercent}% tax`}</p>
                  </div>
                  <p className="font-semibold tabular-nums">{formatInr(l.quantity * l.unitPrice)}</p>
                  <IconButton variant="ghost" aria-label={`Options for ${l.name}`} onClick={() => setEditing(i)}><EllipsisVertical aria-hidden /></IconButton>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-x-4 px-3 py-1">
              <Button variant="link" onClick={() => setDialog('pick')}><Plus aria-hidden />Add from catalogue</Button>
              {allowCustom && <Button variant="link" onClick={() => setDialog('custom')}><Plus aria-hidden />Custom item</Button>}
            </div>
          </div>
        </section>
      ) : (
        <>
          <div>
            <h2 className="text-base/[23px] font-semibold">Items</h2>
            <p className={captionClass}>{allowCustom ? 'Pick from your QuickPick catalogue or type your own' : 'Pick from your QuickPick catalogue'}</p>
          </div>
          {lines.map((l, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2">
              <ReadOnlyCell label="Item" value={l.name} className="flex-[3_1_200px]" />
              <Field label="Qty" aria-label={`Qty for ${l.name}`} {...qtyProps} className="crm-number flex-[0_1_80px]"
                value={l.quantity || ''} onChange={(e) => setQty(i, e.target.value)} />
              <ReadOnlyCell label="Rate" value={formatInr(l.unitPrice)} className="flex-[1_1_110px]" />
              <ReadOnlyCell label="Tax" value={taxText(l.taxPercent)} className="flex-[0_1_80px]" />
              <IconButton variant="ghost" className="mb-0.5" aria-label={`Remove ${l.name}`} onClick={() => setRemoving(i)}><Trash2 aria-hidden /></IconButton>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setDialog('pick')}><ShoppingBag aria-hidden />Add from catalogue</Button>
            {allowCustom && <Button variant="ghost" onClick={() => setDialog('custom')}><Plus aria-hidden />Add custom item</Button>}
          </div>
        </>
      )}

      {dialog === 'pick' && <CataloguePicker onClose={() => setDialog(null)} onPick={(item) => {
        add({ catalogItemId: item.id, name: item.name, quantity: 1, unitPrice: item.price, taxPercent: item.taxPercent });
        setDialog(null);
      }} />}
      {dialog === 'custom' && <CustomItemDialog onAdd={add} onClose={() => setDialog(null)} />}
      {current && editing != null && (
        <Dialog open onClose={() => setEditing(null)} title={current.name}
          description={joinParts([`${formatInr(current.unitPrice)} each`, current.taxPercent > 0 && `${current.taxPercent}% tax`])}
          footer={<>
            <Button variant="danger" onClick={() => { setRemoving(editing); setEditing(null); }}><Trash2 aria-hidden />Remove</Button>
            <Button onClick={() => setEditing(null)}>Done</Button>
          </>}>
          <div className="pt-2">
            <Field label="Quantity" {...qtyProps} value={current.quantity || ''} onChange={(e) => setQty(editing, e.target.value)} />
          </div>
        </Dialog>
      )}
      <ConfirmDialog open={removing != null} title="Remove this item?" confirmLabel="Remove" onClose={() => setRemoving(null)}
        onConfirm={() => { onChange(lines.filter((_, i) => i !== removing)); setRemoving(null); }}>
        {removing != null && `${lines[removing]?.name} will be taken off this list.`}
      </ConfirmDialog>
    </>
  );
}

export function validateLines(customerId: string, lines: QuotationLine[]): string | null {
  if (!customerId) return 'Choose a customer.';
  if (!lines.length) return 'Add at least one item.';
  if (lines.some((l) => !(l.quantity > 0))) return 'Enter a quantity above 0 for every item.';
  return null;
}

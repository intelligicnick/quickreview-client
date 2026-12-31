import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { formatInr, formatShortDate } from '../../lib/crm/format';
import { customerPath } from '../../lib/crm/paths';
import { quotationLineTotal, quotationSubtotal, quotationTaxTotal, quotationTotal } from '../../lib/crm/store';
import type { CrmState, Customer, Quotation, QuotationLine } from '../../lib/crm/types';
import { joinParts, sourceQuote, taxLabel } from '../../lib/crm/view';
import { formatIndianPhone } from '../../lib/format-phone';
import { captionClass, DocPill } from './CrmUi';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <dt className="flex-1 text-muted">{label}</dt>
      <dd className="text-ink tabular-nums">{value}</dd>
    </div>
  );
}

export function Totals({ lines, discount = 0, total, roomy, extra }: {
  lines: QuotationLine[]; discount?: number; total?: number; roomy?: boolean; extra?: ReactNode;
}) {
  const tax = quotationTaxTotal(lines);
  return (
    <dl className={cn('flex flex-col', roomy ? 'gap-2.5 md:gap-4' : 'gap-1.5')}>
      <Row label="Subtotal" value={formatInr(quotationSubtotal(lines))} />
      {(tax > 0 || roomy) && <Row label={taxLabel(lines)} value={formatInr(tax)} />}
      {extra}
      {!extra && discount > 0 && <Row label="Discount" value={`−${formatInr(discount)}`} />}
      <div className={cn('flex items-center gap-3 font-semibold text-ink', roomy && 'border-t border-line pt-2.5 md:pt-4')}>
        <dt className="flex-1 text-base/[23px]">Total</dt>
        <dd className="text-xl/[29px] tabular-nums">{formatInr(total ?? quotationTotal(lines, discount))}</dd>
      </div>
    </dl>
  );
}

const th = 'border-b border-line py-2 pl-2 text-right text-xs font-medium text-muted first:pl-0 first:text-left';
const td = 'border-b border-line py-3 pl-2 text-right whitespace-nowrap tabular-nums';

export function QuotationPreview({ state, doc, customer, showStatus }: {
  state: CrmState; doc: Quotation; customer: Customer; showStatus?: boolean;
}) {
  const source = sourceQuote(state, doc);
  return (
    <article className="flex flex-col gap-5 rounded-xl border border-line bg-white p-4 text-ink md:p-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-lg/[26px] font-semibold">{state.profile?.businessName?.trim() || 'Your business'}</p>
          {state.profile?.mobile && <p className={captionClass}>{formatIndianPhone(state.profile.mobile)}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs/[17px] text-muted">{doc.documentType === 'invoice' ? 'Invoice' : 'Quotation'}</p>
          <p className="text-base/[23px] font-semibold">{doc.number}</p>
          <p className={captionClass}>{formatShortDate(doc.createdAt)}</p>
        </div>
      </div>
      {showStatus && <div><DocPill doc={doc} /></div>}
      <div>
        <p className="text-xs/[17px] text-muted">Bill to</p>
        <p className="text-[15px]/[22px] font-semibold"><Link to={customerPath(customer.id)} className="hover:underline">{customer.name}</Link></p>
        <p className={captionClass}>{joinParts([customer.company, formatIndianPhone(customer.mobile)], ', ')}</p>
      </div>
      <table className="crm-doc-table w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th scope="col" className={cn(th, 'w-[46%]')}>Item</th>
            <th scope="col" className={cn(th, 'w-[12%]')}>Qty</th>
            <th scope="col" className={cn(th, 'w-[21%]')}>Rate</th>
            <th scope="col" className={cn(th, 'w-[21%]')}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((line, i) => (
            <tr key={i}>
              <td className="border-b border-line py-3">
                <p className="font-semibold">{line.name}</p>
                {line.taxPercent > 0 && <p className={captionClass}>Includes {line.taxPercent}% tax</p>}
              </td>
              <td className={td}>{line.quantity}</td>
              <td className={td}>{formatInr(line.unitPrice)}</td>
              <td className={td}>{formatInr(quotationLineTotal(line))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-t border-line pt-3.5">
        <Totals lines={doc.lines} discount={doc.discount} total={doc.total} />
      </div>
      {source && <p className={captionClass}>From quotation {source.number}</p>}
    </article>
  );
}

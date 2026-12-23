import { formatIndianPhone } from '../../lib/format-phone';
import { formatInr, formatShortDate } from '../../lib/crm/format';
import {
  previewQuotationNumber,
  quotationLineTotal,
  quotationSubtotal,
  quotationTaxTotal,
  quotationTotal,
} from '../../lib/crm/store';
import type { CrmState, Customer, Quotation, QuotationLine } from '../../lib/crm/types';

type Props = {
  state: CrmState;
  customer?: Customer;
  lines: QuotationLine[];
  discount: number;
  /** Saved quotation or invoice — uses stored number, date, and total. */
  document?: Quotation;
  heading?: string;
  sourceQuoteNumber?: string;
  /** Sale drawer preview — no quotation number. */
  mode?: 'quotation' | 'invoice' | 'sale';
};

export function QuotationPreview({
  state,
  customer,
  lines,
  discount,
  document,
  heading,
  sourceQuoteNumber,
  mode,
}: Props) {
  const businessName = state.profile?.businessName?.trim() || 'Your business';
  const resolvedMode = mode ?? (document?.documentType === 'invoice' ? 'invoice' : 'quotation');
  const docNumber =
    document?.number ?? (resolvedMode === 'sale' ? 'Draft' : previewQuotationNumber(state));
  const issued = formatShortDate(document?.createdAt ?? new Date().toISOString());
  const subtotal = quotationSubtotal(lines);
  const tax = quotationTaxTotal(lines);
  const discountAmt = Math.max(0, document?.discount ?? (Number(discount) || 0));
  const total = document?.total ?? quotationTotal(lines, discountAmt);
  const hasLines = lines.length > 0;
  const header = heading ?? (document ? 'Quotation' : 'Live preview');
  const isInvoice = resolvedMode === 'invoice';
  const isSale = resolvedMode === 'sale';
  const docTypeLabel = isSale ? 'Sale' : isInvoice ? 'Invoice' : 'Quotation';
  const paid = isInvoice && document?.status === 'paid';

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <div className="border-b border-line bg-surface-2 px-4 py-2">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{header}</p>
      </div>
      <div className="space-y-4 p-4 text-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-lg font-bold text-ink">{businessName}</p>
            {state.profile?.mobile ? (
              <p className="text-xs text-muted">{formatIndianPhone(state.profile.mobile)}</p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{docTypeLabel}</p>
            <p className="font-display font-bold text-brand-dark">{docNumber}</p>
            <p className="text-xs text-muted">{issued}</p>
            {isInvoice ? (
              <span
                className={`mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  paid ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-800'
                }`}
              >
                {paid ? 'Paid' : 'Unpaid'}
              </span>
            ) : null}
          </div>
        </div>

        <div className="rounded-xl border border-dashed border-line bg-paper px-3 py-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Bill to</p>
          {customer ? (
            <>
              <p className="mt-1 font-semibold text-ink">{customer.name}</p>
              {customer.company ? <p className="text-muted">{customer.company}</p> : null}
              <p className="text-xs text-muted">{formatIndianPhone(customer.mobile)}</p>
            </>
          ) : (
            <p className="mt-1 text-muted">Select a customer</p>
          )}
        </div>

        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-line text-muted">
              <th className="pb-2 font-semibold">Item</th>
              <th className="pb-2 text-right font-semibold">Qty</th>
              <th className="pb-2 text-right font-semibold">Rate</th>
              <th className="pb-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {hasLines ? (
              lines.map((line, i) => (
                <tr key={i} className="border-b border-line/70">
                  <td className="py-2 pr-2">
                    <p className="font-medium text-ink">{line.name}</p>
                    {line.taxPercent > 0 ? (
                      <p className="text-[11px] text-muted">Incl. {line.taxPercent}% tax</p>
                    ) : null}
                  </td>
                  <td className="py-2 text-right tabular-nums">{line.quantity}</td>
                  <td className="py-2 text-right tabular-nums">{formatInr(line.unitPrice)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">
                    {formatInr(quotationLineTotal(line))}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="py-4 text-center text-muted">
                  Choose a product or service to see line items
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <dl className="space-y-1 border-t border-line pt-3 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Subtotal</dt>
            <dd className="tabular-nums font-medium">{formatInr(subtotal)}</dd>
          </div>
          {tax > 0 ? (
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Tax</dt>
              <dd className="tabular-nums font-medium">{formatInr(tax)}</dd>
            </div>
          ) : null}
          {discountAmt > 0 ? (
            <div className="flex justify-between gap-2 text-green-800">
              <dt>Discount</dt>
              <dd className="tabular-nums font-medium">− {formatInr(discountAmt)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-2 border-t border-line pt-2 font-display text-base font-bold text-ink">
            <dt>Total</dt>
            <dd className="tabular-nums text-brand-dark">{formatInr(total)}</dd>
          </div>
        </dl>

        {sourceQuoteNumber ? (
          <p className="text-center text-[11px] text-muted">From quotation {sourceQuoteNumber}</p>
        ) : null}
        {!document ? (
          <p className="text-center text-[11px] text-muted">
            {isSale ? 'Deal total preview' : 'What your customer will see — draft until you generate'}
          </p>
        ) : null}
      </div>
    </div>
  );
}
import { Download } from 'lucide-react';
import { CrmDrawer } from './CrmDrawer';
import { QuotationPreview } from './QuotationPreview';
import { useCrmCreateDrawer } from './CrmCreateDrawer';
import { Button } from '../ui/Button';
import { downloadDocumentPdf } from '../../lib/crm/invoice-pdf';
import type { CrmState, Customer, Quotation } from '../../lib/crm/types';

type Props = {
  open: boolean;
  doc: Quotation | null;
  customer: Customer | undefined;
  state: CrmState;
  onClose: () => void;
};

export function QuotationViewDrawer({ open, doc, customer, state, onClose }: Props) {
  const { openEditDocument } = useCrmCreateDrawer();
  const show = open && doc != null && customer != null;
  const isInvoice = doc?.documentType === 'invoice';
  const canEdit = doc != null && !(isInvoice && doc.status === 'paid');
  const sourceQuote = doc?.sourceQuotationId
    ? state.quotations.find((q) => q.id === doc.sourceQuotationId)
    : null;
  const lineHint =
    doc && doc.lines.length > 1
      ? `${doc.lines.length} items`
      : (doc?.lines[0]?.name ?? (isInvoice ? 'Invoice' : 'Quotation'));

  function onEdit() {
    if (!doc) return;
    onClose();
    openEditDocument(doc.id);
  }

  return (
    <CrmDrawer
      open={show}
      title={doc?.number ?? (isInvoice ? 'Invoice' : 'Quotation')}
      description={lineHint}
      onClose={onClose}
      wide
    >
      {doc && customer ? (
        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <QuotationPreview
            state={state}
            customer={customer}
            lines={doc.lines}
            discount={doc.discount}
            document={doc}
            heading={isInvoice ? 'View invoice' : 'View quotation'}
            sourceQuoteNumber={sourceQuote?.number}
          />
          <div className="flex flex-col gap-2 lg:sticky lg:top-0">
            {canEdit ? (
              <Button type="button" className="w-full" onClick={onEdit}>
                Edit {isInvoice ? 'invoice' : 'quotation'}
              </Button>
            ) : null}
            <Button
              type="button"
              variant={canEdit ? 'secondary' : undefined}
              className="w-full"
              onClick={() =>
                downloadDocumentPdf(doc, customer, state.profile, {
                  sourceQuoteNumber: sourceQuote?.number,
                })
              }
            >
              <Download className="h-4 w-4" aria-hidden />
              Download PDF
            </Button>
            <Button type="button" variant="secondary" className="w-full" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </CrmDrawer>
  );
}
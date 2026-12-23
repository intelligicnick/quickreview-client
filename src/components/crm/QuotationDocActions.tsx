import { Download, Eye, Pencil } from 'lucide-react';
import { Button } from '../ui/Button';
import { downloadDocumentPdf } from '../../lib/crm/invoice-pdf';
import type { CrmProfile, Customer, Quotation } from '../../lib/crm/types';

type Props = {
  doc: Quotation;
  customer: Customer;
  profile?: Pick<CrmProfile, 'businessName' | 'mobile'> | null;
  onView: () => void;
  onEdit?: () => void;
  size?: 'sm' | 'md';
};

export function QuotationDocActions({ doc, customer, profile, onView, onEdit, size = 'sm' }: Props) {
  const canEdit = onEdit && !(doc.documentType === 'invoice' && doc.status === 'paid');

  return (
    <>
      <Button type="button" variant="secondary" size={size} onClick={onView}>
        <Eye className="h-4 w-4" aria-hidden />
        View
      </Button>
      {canEdit ? (
        <Button type="button" variant="secondary" size={size} onClick={onEdit}>
          <Pencil className="h-4 w-4" aria-hidden />
          Edit
        </Button>
      ) : null}
      <Button
        type="button"
        variant="secondary"
        size={size}
        onClick={() => downloadDocumentPdf(doc, customer, profile)}
      >
        <Download className="h-4 w-4" aria-hidden />
        Download
      </Button>
    </>
  );
}
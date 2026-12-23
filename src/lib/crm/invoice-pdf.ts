import { jsPDF } from 'jspdf';
import type { CrmProfile, Customer, Quotation } from './types';
import { formatInr, formatShortDate } from './format';
import { quotationLineTotal, quotationSubtotal, quotationTaxTotal } from './store';

const PAGE_W = 210;
const MARGIN = 18;
const RIGHT = PAGE_W - MARGIN;
const CONTENT_W = RIGHT - MARGIN;

const BRAND: [number, number, number] = [26, 109, 255];
const BRAND_DARK: [number, number, number] = [20, 82, 196];
const INK: [number, number, number] = [16, 24, 40];
const MUTED: [number, number, number] = [100, 116, 139];
const LINE: [number, number, number] = [226, 232, 240];
const PAPER: [number, number, number] = [248, 250, 252];

function truncate(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function drawDocHeader(
  pdf: jsPDF,
  opts: {
    businessName: string;
    mobile?: string;
    kind: string;
    number: string;
    issued: string;
    statusLabel?: string;
    statusPaid?: boolean;
  },
): number {
  pdf.setFillColor(...BRAND);
  pdf.rect(0, 0, PAGE_W, 5.5, 'F');

  let y = 16;
  pdf.setTextColor(...INK);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.text(truncate(opts.businessName, 36), MARGIN, y);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  const metaX = RIGHT;
  pdf.text(opts.kind.toUpperCase(), metaX, y, { align: 'right' });
  y += 5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(...BRAND_DARK);
  pdf.text(opts.number, metaX, y, { align: 'right' });
  y += 5;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  pdf.text(`Issued ${opts.issued}`, metaX, y, { align: 'right' });

  if (opts.mobile) {
    pdf.text(opts.mobile, MARGIN, y);
  }
  y += 8;

  if (opts.statusLabel) {
    const paid = opts.statusPaid === true;
    if (paid) {
      pdf.setFillColor(236, 253, 245);
      pdf.setDrawColor(167, 243, 208);
    } else {
      pdf.setFillColor(255, 251, 235);
      pdf.setDrawColor(253, 230, 138);
    }
    const badgeW = 28;
    const badgeH = 6;
    pdf.roundedRect(metaX - badgeW, y - 4.5, badgeW, badgeH, 1.5, 1.5, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    if (paid) pdf.setTextColor(21, 128, 61);
    else pdf.setTextColor(146, 64, 14);
    pdf.text(opts.statusLabel, metaX - badgeW / 2, y, { align: 'center' });
    y += 6;
  }

  return y;
}

function drawBillTo(pdf: jsPDF, y: number, customer: Customer): number {
  const boxH = customer.company ? 26 : 22;
  pdf.setFillColor(...PAPER);
  pdf.setDrawColor(...LINE);
  pdf.setLineWidth(0.2);
  pdf.setLineDashPattern([1.2, 1.2], 0);
  pdf.roundedRect(MARGIN, y, CONTENT_W, boxH, 2, 2, 'FD');
  pdf.setLineDashPattern([], 0);

  let innerY = y + 6;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text('BILL TO', MARGIN + 4, innerY);
  innerY += 5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(...INK);
  pdf.text(truncate(customer.name, 48), MARGIN + 4, innerY);
  innerY += 5;
  if (customer.company) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(...MUTED);
    pdf.text(truncate(customer.company, 48), MARGIN + 4, innerY);
    innerY += 5;
  }
  pdf.setFontSize(9);
  pdf.text(customer.mobile, MARGIN + 4, innerY);

  return y + boxH + 8;
}

function drawLineTable(pdf: jsPDF, y: number, doc: Quotation): number {
  const colQty = MARGIN + CONTENT_W * 0.52;
  const colRate = MARGIN + CONTENT_W * 0.68;
  const colAmt = RIGHT;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text('ITEM', MARGIN, y);
  pdf.text('QTY', colQty, y, { align: 'right' });
  pdf.text('RATE', colRate, y, { align: 'right' });
  pdf.text('AMOUNT', colAmt, y, { align: 'right' });
  y += 2;
  pdf.setDrawColor(...LINE);
  pdf.setLineWidth(0.3);
  pdf.line(MARGIN, y, RIGHT, y);
  y += 5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  for (const line of doc.lines) {
    if (y > 250) {
      pdf.addPage();
      y = 20;
    }
    const lineAmount = quotationLineTotal(line);
    pdf.setTextColor(...INK);
    pdf.text(truncate(line.name, 40), MARGIN, y);
    pdf.text(String(line.quantity), colQty, y, { align: 'right' });
    pdf.text(formatInr(line.unitPrice), colRate, y, { align: 'right' });
    pdf.setFont('helvetica', 'bold');
    pdf.text(formatInr(lineAmount), colAmt, y, { align: 'right' });
    pdf.setFont('helvetica', 'normal');
    y += 4.5;
    if (line.taxPercent > 0) {
      pdf.setFontSize(8);
      pdf.setTextColor(...MUTED);
      pdf.text(`Incl. ${line.taxPercent}% tax`, MARGIN, y);
      pdf.setFontSize(9);
      y += 4;
    }
    y += 2;
    pdf.setDrawColor(...LINE);
    pdf.setLineWidth(0.15);
    pdf.line(MARGIN, y, RIGHT, y);
    y += 5;
  }

  return y + 2;
}

function drawTotals(pdf: jsPDF, y: number, doc: Quotation): number {
  const labelX = MARGIN + CONTENT_W * 0.48;
  const valueX = RIGHT;
  const subtotal = quotationSubtotal(doc.lines);
  const tax = quotationTaxTotal(doc.lines);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  pdf.text('Subtotal', labelX, y);
  pdf.setTextColor(...INK);
  pdf.text(formatInr(subtotal), valueX, y, { align: 'right' });
  y += 5;

  if (tax > 0) {
    pdf.setTextColor(...MUTED);
    pdf.text('Tax', labelX, y);
    pdf.setTextColor(...INK);
    pdf.text(formatInr(tax), valueX, y, { align: 'right' });
    y += 5;
  }

  if (doc.discount > 0) {
    pdf.setTextColor(21, 128, 61);
    pdf.text('Discount', labelX, y);
    pdf.text(`− ${formatInr(doc.discount)}`, valueX, y, { align: 'right' });
    y += 5;
  }

  y += 2;
  pdf.setDrawColor(...LINE);
  pdf.setLineWidth(0.4);
  pdf.line(labelX - 4, y, RIGHT, y);
  y += 7;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(...INK);
  pdf.text('Total', labelX, y);
  pdf.setTextColor(...BRAND_DARK);
  pdf.text(formatInr(doc.total), valueX, y, { align: 'right' });

  return y + 10;
}

export function downloadDocumentPdf(
  doc: Quotation,
  customer: Customer,
  profile?: Pick<CrmProfile, 'businessName' | 'mobile'> | null,
  options?: { sourceQuoteNumber?: string },
): void {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const kind = doc.documentType === 'invoice' ? 'Invoice' : 'Quotation';
  const businessName = profile?.businessName?.trim() || 'Your business';
  const isInvoice = doc.documentType === 'invoice';
  const statusLabel =
    isInvoice && doc.status === 'paid' ? 'Paid' : isInvoice ? 'Unpaid' : undefined;

  let y = drawDocHeader(pdf, {
    businessName,
    mobile: profile?.mobile?.trim() || undefined,
    kind,
    number: doc.number,
    issued: formatShortDate(doc.createdAt),
    statusLabel,
    statusPaid: isInvoice && doc.status === 'paid',
  });

  y = drawBillTo(pdf, y, customer);
  y = drawLineTable(pdf, y, doc);
  y = drawTotals(pdf, y, doc);

  if (options?.sourceQuoteNumber) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...MUTED);
    pdf.text(`Converted from quotation ${options.sourceQuoteNumber}`, MARGIN, y);
    y += 6;
  }

  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text('Thank you for your business.', MARGIN, Math.min(y + 4, 285));

  pdf.save(`${doc.number}.pdf`);
}

export function downloadInvoicePdf(
  doc: Quotation,
  customer: Customer,
  profile?: Pick<CrmProfile, 'businessName' | 'mobile'> | null,
  sourceQuoteNumber?: string,
): void {
  downloadDocumentPdf(doc, customer, profile, { sourceQuoteNumber });
}

export function downloadQuotationPdf(
  doc: Quotation,
  customer: Customer,
  profile?: Pick<CrmProfile, 'businessName' | 'mobile'> | null,
): void {
  downloadDocumentPdf(doc, customer, profile);
}
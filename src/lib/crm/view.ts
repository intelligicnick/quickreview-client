import { formatInr, isBeforeToday, isToday, pendingAmount } from './format';
import type { CrmState, Customer, FollowUp, Quotation, QuotationLine } from './types';

export const isOpenQuote = (doc: Quotation) => doc.documentType === 'quotation' && (doc.status === 'sent' || doc.status === 'draft');
export const isUnpaidInvoice = (doc: Quotation) => doc.documentType === 'invoice' && doc.status !== 'paid';
export const canEditDoc = (doc: Quotation) => !(doc.documentType === 'invoice' && doc.status === 'paid');

const sum = <T,>(rows: T[], pick: (row: T) => number) => rows.reduce((total, row) => total + pick(row), 0);

export function openFollowUps(state: CrmState): FollowUp[] {
  return state.followUps.filter((f) => !f.completedAt).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export function crmSummary(state: CrmState) {
  const quotes = state.quotations.filter((q) => q.documentType === 'quotation');
  const invoices = state.quotations.filter((q) => q.documentType === 'invoice');
  const openQuotes = quotes.filter(isOpenQuote);
  const unpaid = invoices.filter(isUnpaidInvoice);
  return {
    quotes, invoices, openQuotes, unpaid,
    openQuotesValue: sum(openQuotes, (q) => q.total),
    unpaidValue: sum(unpaid, (q) => q.total),
    salesDue: sum(state.sales, pendingAmount),
    followUps: openFollowUps(state),
  };
}

export function customerMoney(state: CrmState, customerId: string) {
  const sales = state.sales.filter((s) => s.customerId === customerId);
  return {
    orders: sales.filter((s) => s.amount > 0).length,
    payments: state.payments.filter((p) => p.customerId === customerId).length,
    total: sum(sales, (s) => s.amount),
    received: sum(sales, (s) => s.received),
    due: sum(sales, pendingAmount),
  };
}

export type FollowUpBucket = 'overdue' | 'today' | 'upcoming' | 'done';
export function followUpBucket(f: FollowUp): FollowUpBucket {
  if (f.completedAt) return 'done';
  if (isToday(f.dueAt)) return 'today';
  return isBeforeToday(f.dueAt) ? 'overdue' : 'upcoming';
}

export function tomorrowAt11(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(11, 0, 0, 0);
  return d;
}

export function docStatusLabel(doc: Quotation): string {
  if (doc.documentType === 'invoice') return doc.status === 'paid' ? 'Paid' : 'Unpaid';
  if (doc.status === 'cancelled') return 'Declined';
  return doc.status.charAt(0).toUpperCase() + doc.status.slice(1);
}

export function docTitle(doc: Quotation): string {
  const first = doc.lines[0]?.name ?? (doc.documentType === 'invoice' ? 'Invoice' : 'Quotation');
  return doc.lines.length > 1 ? `${first} +${doc.lines.length - 1} more` : first;
}

export function sourceQuote(state: CrmState, doc: Quotation): Quotation | undefined {
  return doc.sourceQuotationId ? state.quotations.find((q) => q.id === doc.sourceQuotationId) : undefined;
}

export function docMessage(doc: Quotation, customer: Customer): string {
  if (isUnpaidInvoice(doc)) return `Hi ${customer.name}, reminder for invoice ${doc.number} (${formatInr(doc.total)}).`;
  const names = doc.lines.slice(0, 3).map((l) => l.name).join(', ') || 'our services';
  const more = doc.lines.length > 3 ? ` +${doc.lines.length - 3} more` : '';
  return `Hi ${customer.name}, here is your ${doc.documentType} ${doc.number} for ${names}${more}. Total ${formatInr(doc.total)}.`;
}

export function taxLabel(lines: QuotationLine[]): string {
  const rates = new Set(lines.map((l) => l.taxPercent));
  const [rate] = rates;
  return rates.size === 1 && rate > 0 ? `Tax (${rate}%)` : 'Tax';
}

export const joinParts = (parts: (string | false | null | undefined)[], sep = ' · ') => parts.filter(Boolean).join(sep);

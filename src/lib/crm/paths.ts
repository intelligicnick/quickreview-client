export const CRM_BASE = '/app/quickcrm';

export function crmPath(segment = ''): string {
  if (!segment) return CRM_BASE;
  return `${CRM_BASE}${segment.startsWith('/') ? segment : `/${segment}`}`;
}

export const customerPath = (id: string) => crmPath(`customers/${encodeURIComponent(id)}`);

/** Opens a quotation or invoice on its list page. */
export function docPath(doc: { id: string; documentType: string }): string {
  return `${crmPath(doc.documentType === 'invoice' ? 'invoices' : 'quotations')}?doc=${encodeURIComponent(doc.id)}`;
}

export function newDocPath(opts: { customer?: string; edit?: string } = {}): string {
  const query = new URLSearchParams(opts).toString();
  return `${crmPath('quotations/new')}${query ? `?${query}` : ''}`;
}

export function newSalePath(customer?: string): string {
  return `${crmPath('sales/new')}${customer ? `?customer=${encodeURIComponent(customer)}` : ''}`;
}

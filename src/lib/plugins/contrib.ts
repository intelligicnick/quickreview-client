import type { PluginContribRow, QrAppearanceContrib, WhatsappShareContrib } from './types';

export function qrAppearanceFromContrib(rows: PluginContribRow[]): QrAppearanceContrib | null {
  const hit = rows.find((r) => r.kind === 'qr-appearance');
  return hit?.kind === 'qr-appearance' ? hit : null;
}

export function whatsappSharesFromContrib(rows: PluginContribRow[]): WhatsappShareContrib[] {
  return rows.filter((r): r is WhatsappShareContrib => r.kind === 'whatsapp-share');
}
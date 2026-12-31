import { api, apiForm } from '../api';
import { buildScannedVcard, type ScannedContactFields } from '../scanned-vcard';
import { canvasToBlob, croppedCanvas, type CardPhoto } from './image-process';
import { quickScanToServerFields } from './server-map';
import type { QuickScanContact } from './types';
import { vcardFilename } from './vcard';

export type CloudContact = ScannedContactFields & { id: string; createdAt: string };
export type ScanHub = { scanUnlocked: boolean; contacts: CloudContact[] };

const base = (locationId: string) => `/api/locations/${locationId}/quickscan`;

function normalize(row: CloudContact): CloudContact {
  return {
    ...row,
    phones: row.phones ?? [],
    emails: row.emails ?? [],
    websites: row.websites ?? [],
    services: row.services ?? [],
    products: row.products ?? [],
    other: row.other ?? null,
  };
}

export async function loadHub(locationId: string): Promise<ScanHub> {
  const hub = await api<ScanHub>(base(locationId));
  return { scanUnlocked: hub.scanUnlocked, contacts: hub.contacts.map(normalize) };
}

const clip = (list: string[], max: number) => list.map((v) => v.slice(0, max));

export async function updateCloudContact(locationId: string, id: string, f: ScannedContactFields): Promise<CloudContact> {
  const { contact } = await api<{ contact: CloudContact }>(`${base(locationId)}/contacts/${id}`, {
    method: 'PATCH',
    body: {
      fullName: (f.fullName ?? '').slice(0, 160),
      phones: clip(f.phones, 40),
      emails: clip(f.emails, 254),
      websites: clip(f.websites, 500),
      address: (f.address ?? '').slice(0, 500),
      services: clip(f.services, 200),
      products: clip(f.products, 200),
      other: (f.other ?? '').slice(0, 2000),
    },
  });
  return normalize(contact);
}

/** Uploads the card photos to the account, then stores the checked details. */
export async function backUpContact(locationId: string, photos: CardPhoto[], contact: QuickScanContact): Promise<CloudContact> {
  const form = new FormData();
  form.set('mode', photos.length > 1 ? 'both' : 'front');
  for (const [i, side] of ['front', 'back'].entries()) {
    if (photos[i]) form.append(side, await canvasToBlob(croppedCanvas(photos[i]), 'image/jpeg', 0.9), `${side}.jpg`);
  }
  const { contact: created } = await apiForm<{ contact: CloudContact }>(`${base(locationId)}/scan`, form);
  return updateCloudContact(locationId, created.id, quickScanToServerFields(contact));
}

export async function deleteCloudContact(locationId: string, id: string): Promise<void> {
  await api(`${base(locationId)}/contacts/${id}`, { method: 'DELETE' });
}

export function downloadCloudVcard(contact: CloudContact) {
  buildScannedVcard(contact, vcardFilename({ fullName: contact.fullName, company: null }));
}

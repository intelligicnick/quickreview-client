import { ApiError } from '../../lib/api';
import type { ConnectCardLink, ConnectCardProfile } from './ConnectCardShell';

export type ConnectLink = ConnectCardLink & { sortOrder: number };
export type Profile = ConnectCardProfile & { slug: string };

export type Hub = {
  slug: string;
  publicPath: string;
  publicUrl: string;
  connectUnlocked: boolean;
  connectAccess: { unlocked: boolean; status: string; endDate?: string | null };
  leadCount: number;
  profile: Profile;
  links: ConnectLink[];
};

export type Lead = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  note: string | null;
  createdAt: string;
};

export type SectionId = 'profile' | 'contact' | 'photos' | 'links' | 'link';

export const SECTIONS: Record<SectionId, string> = {
  profile: 'Profile',
  contact: 'Contact',
  photos: 'Photos',
  links: 'Links',
  link: 'Card link',
};

export const errorText = (err: unknown, fallback: string) => (err instanceof ApiError && err.message) || fallback;

/** Null and empty mean the same thing to the API. */
export const sameProfile = (a: Profile, b: Profile) =>
  (Object.keys(a) as (keyof Profile)[]).every((key) => (a[key] ?? '') === (b[key] ?? ''));

export const usesSameWhatsapp = (p: Profile) => (p.whatsappPhone ?? '') === (p.phone ?? '');

const joinAnd = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0]);
const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

function summary(items: [string, string | null][], none: string) {
  const added = items.filter(([, v]) => v).map(([k]) => k);
  const missing = items.filter(([, v]) => !v).map(([k]) => k);
  if (!added.length) return none;
  return capitalize(`${joinAnd(added)} added${missing.length ? `, ${joinAnd(missing)} missing` : ''}`);
}

export function sectionSummary(id: SectionId, p: Profile, hub: Hub): string {
  switch (id) {
    case 'profile': return 'Name, role, company and bio';
    case 'contact': return summary([['phone', p.phone], ['WhatsApp', p.whatsappPhone], ['email', p.email]], 'No contact details yet');
    case 'photos': return summary([['profile photo', p.profileImageUrl], ['cover', p.coverImageUrl]], 'No profile photo or cover yet');
    case 'links': return hub.links.length ? `${hub.links.length} added` : 'None added';
    case 'link': return hub.publicPath;
  }
}

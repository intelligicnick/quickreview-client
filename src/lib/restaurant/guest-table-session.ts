const KEY_PREFIX = 'qr-table-session:';

export function guestSessionStorageKey(slug: string, tableToken: string): string {
  return `${KEY_PREFIX}${slug}:${tableToken}`;
}

export function readGuestSessionKey(slug: string, tableToken: string): string | null {
  try {
    return localStorage.getItem(guestSessionStorageKey(slug, tableToken));
  } catch {
    return null;
  }
}

export function writeGuestSessionKey(slug: string, tableToken: string, key: string): void {
  try {
    localStorage.setItem(guestSessionStorageKey(slug, tableToken), key);
  } catch {
    /* ignore */
  }
}
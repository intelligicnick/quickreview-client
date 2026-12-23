const storageKey = (slug: string) => `qr.storeGuest.${slug.trim().toLowerCase()}`;

export type StoreGuestSession = {
  mobile: string;
  name?: string;
};

export function readStoreGuestSession(slug: string): StoreGuestSession | null {
  if (!slug.trim()) return null;
  try {
    const raw = localStorage.getItem(storageKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreGuestSession;
    if (!parsed?.mobile?.trim()) return null;
    return { mobile: parsed.mobile.trim(), name: parsed.name?.trim() || undefined };
  } catch {
    return null;
  }
}

export function writeStoreGuestSession(slug: string, session: StoreGuestSession): void {
  try {
    localStorage.setItem(
      storageKey(slug),
      JSON.stringify({
        mobile: session.mobile.trim(),
        name: session.name?.trim() || undefined,
      }),
    );
  } catch {
    // ignore quota errors
  }
}

export function clearStoreGuestSession(slug: string): void {
  try {
    localStorage.removeItem(storageKey(slug));
  } catch {
    // ignore
  }
}
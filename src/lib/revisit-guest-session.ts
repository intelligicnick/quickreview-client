const storageKey = (code: string) => `qr.quickRevisit.${code.trim().toUpperCase()}`;

export type QuickRevisitGuestSession = {
  mobile: string;
  name?: string;
};

export function readQuickRevisitGuestSession(code: string): QuickRevisitGuestSession | null {
  if (!code.trim()) return null;
  try {
    const raw = localStorage.getItem(storageKey(code));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuickRevisitGuestSession;
    if (!parsed?.mobile?.trim()) return null;
    return { mobile: parsed.mobile.trim(), name: parsed.name?.trim() || undefined };
  } catch {
    return null;
  }
}

export function writeQuickRevisitGuestSession(code: string, session: QuickRevisitGuestSession): void {
  try {
    localStorage.setItem(
      storageKey(code),
      JSON.stringify({
        mobile: session.mobile.trim(),
        name: session.name?.trim() || undefined,
      }),
    );
  } catch {
  }
}

export function clearQuickRevisitGuestSession(code: string): void {
  try {
    localStorage.removeItem(storageKey(code));
  } catch {
  }
}

export function deviceSessionIdForCode(code: string): string {
  const key = `${storageKey(code)}.deviceSession`;
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch {
    return `ephemeral-${code}`;
  }
}
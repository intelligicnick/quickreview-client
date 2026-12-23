const ALLOWED = new Set(['http:', 'https:', 'mailto:', 'tel:']);

export function isSafeExternalUrl(raw: string): boolean {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    return ALLOWED.has(parsed.protocol);
  } catch {
    return false;
  }
}

/** Use for href; returns null when the URL must not be navigated. */
export function safeExternalHref(raw: string): string | null {
  return isSafeExternalUrl(raw) ? raw.trim() : null;
}
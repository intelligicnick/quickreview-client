// The server has no read state for private feedback, so it lives in this browser.
const key = (locationId: string) => `qr_review_read_${locationId}`;
export const INBOX_READ_EVENT = 'qr-inbox-read';

export function loadReadMessages(locationId: string): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key(locationId)) ?? '[]');
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

export function saveReadMessages(locationId: string, ids: string[]) {
  try {
    localStorage.setItem(key(locationId), JSON.stringify(ids));
  } catch {
    // Storage can be unavailable in private browsing.
  }
  window.dispatchEvent(new Event(INBOX_READ_EVENT));
}

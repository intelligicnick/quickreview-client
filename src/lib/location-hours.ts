export type MenuHours = {
  opensAt: string | null;
  closesAt: string | null;
  configured: boolean;
  openNow: boolean;
  label: string | null;
};

const TZ_OFFSET_MIN = 330;

function localNow(): Date {
  return new Date(Date.now() + TZ_OFFSET_MIN * 60_000);
}

function parseHm(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function formatHm12(totalMin: number): string {
  const h24 = Math.floor(totalMin / 60) % 24;
  const min = totalMin % 60;
  const h12 = h24 % 12 || 12;
  const ampm = h24 < 12 ? 'am' : 'pm';
  return min ? `${h12}:${String(min).padStart(2, '0')} ${ampm}` : `${h12} ${ampm}`;
}

export function menuHoursStatus(opensAt?: string | null, closesAt?: string | null): MenuHours {
  const open = opensAt?.trim() || null;
  const close = closesAt?.trim() || null;
  if (!open || !close) {
    return { opensAt: open, closesAt: close, configured: false, openNow: true, label: null };
  }
  const start = parseHm(open);
  const end = parseHm(close);
  if (start == null || end == null) {
    return { opensAt: open, closesAt: close, configured: false, openNow: true, label: null };
  }
  const now = localNow();
  const cur = now.getUTCHours() * 60 + now.getUTCMinutes();
  const overnight = end <= start;
  const openNow = overnight ? cur >= start || cur < end : cur >= start && cur < end;
  const label = openNow
    ? `Open now, until ${formatHm12(end)}`
    : `Closed, opens at ${formatHm12(start)}`;
  return { opensAt: open, closesAt: close, configured: true, openNow, label };
}

export function closedOrderFromLabel(hours: MenuHours | null | undefined): string | null {
  if (!hours?.configured || hours.openNow || !hours.opensAt) return null;
  const end = parseHm(hours.opensAt);
  return end == null ? null : `You can look at the menu and order from ${formatHm12(end)}.`;
}
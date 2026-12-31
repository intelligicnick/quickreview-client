import { formatDayMonth, formatFollowUpTime, formatRelativeDay } from '../crm/format';

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? '?') + (words.length > 1 ? words[words.length - 1]![0] : '')).toUpperCase();
}

export function formatScanned(iso: string, short = false): string {
  if (!short && Date.now() - new Date(iso).getTime() < 60_000) return 'Just now';
  const day = formatRelativeDay(iso);
  if (short) return day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : formatDayMonth(iso);
  return day === 'Today' ? formatFollowUpTime(iso) : day;
}

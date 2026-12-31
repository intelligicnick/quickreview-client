import { ApiError } from './api';
import type { RevisitCheckInResult, RevisitProgress } from './revisit-check-in';

export type RevisitTab = 'overview' | 'customers' | 'rewards' | 'settings';

export type RevisitSettings = {
  enabled: boolean;
  visitFrequency: 'once_per_day' | 'every_x_hours' | 'unlimited';
  visitFrequencyHours: number;
  loyaltyScope: 'business_wide' | 'per_location';
  customerNameMode: 'optional' | 'required';
  otpEnabled: boolean;
};

export type RevisitSummary = {
  publicUrl: string;
  publicPath: string;
  revisitUnlocked: boolean;
  revisitAccess: { status: string; unlocked: boolean };
  settings: RevisitSettings;
  stats: { totalCustomers: number; totalVisits: number; returningCustomers: number; visitsToday: number };
};

export type RevisitCustomer = {
  id: string;
  name: string | null;
  mobile: string;
  totalVisits: number;
  firstVisitAt: string | null;
  lastVisitAt: string | null;
  currentReward: string | null;
  rewardStatus: string | null;
};

export type RevisitCustomerDetail = Omit<RevisitCustomer, 'currentReward' | 'rewardStatus'> & {
  progress: RevisitProgress;
  rewardsUnlocked: { id: string; name: string; rewardCode: string; status: string; unlockedAt: string }[];
  visits: { id: string; visitedAt: string; visitNumber: number }[];
};

export type RevisitReward = {
  id?: string;
  name: string;
  description?: string | null;
  visitThreshold: number;
  rewardType?: string;
  rewardValue?: string | null;
  active?: boolean;
};

export const revisitPath = (locationId: string) => `/api/locations/${locationId}/quickrevisit`;

export const errorText = (err: unknown, fallback: string) => (err instanceof ApiError && err.message) || fallback;

export const visitsLabel = (n: number) => `${n.toLocaleString('en-IN')} ${n === 1 ? 'visit' : 'visits'}`;

/** What the guest gets, falling back to the reward's name. */
export const rewardLabel = (r: { name: string; rewardValue?: string | null }) => r.rewardValue?.trim() || r.name.trim();

export const isWholeNumber = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;

export function formatDay(iso: string | null, withYear = true) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: withYear ? 'numeric' : undefined });
}

export function formatPhone(mobile: string) {
  const m = /^\+91(\d{5})(\d{5})$/.exec(mobile);
  return m ? `+91 ${m[1]} ${m[2]}` : mobile;
}

export function ordinal(n: number) {
  const words = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
  if (words[n - 1]) return words[n - 1];
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

/** Builds the check-in result a guest would get on visit `total`, for the merchant preview. */
export function previewCheckIn(businessName: string, rewards: RevisitReward[], total: number, celebrate: boolean): RevisitCheckInResult {
  const rows = rewards.map((r, i) => ({
    id: String(i),
    name: r.name.trim(),
    description: r.description ?? null,
    rewardValue: r.rewardValue?.trim() || null,
    visitThreshold: r.visitThreshold,
  }));
  const earned = rows.filter((r) => r.visitThreshold <= total);
  const upcoming = rows.filter((r) => r.visitThreshold > total);
  const next = upcoming[0];
  const fresh = celebrate ? earned.find((r) => r.visitThreshold === total) : undefined;
  return {
    outcome: total === 1 ? 'first_visit' : 'new_visit',
    businessName,
    customer: { name: null, mobileMasked: '' },
    totalVisits: total,
    alreadyCheckedInToday: false,
    progress: {
      hasRewards: rows.length > 0,
      nextReward: next ? { ...next, threshold: next.visitThreshold } : null,
      remaining: next ? next.visitThreshold - total : 0,
      progressCurrent: total,
      progressTarget: next?.visitThreshold ?? total,
    },
    unlockedReward: fresh ? { name: fresh.name, rewardCode: '', customerRewardId: fresh.id } : null,
    entitledRewards: earned.map((r) => ({ ...r, rewardCode: '', unlockedAt: '' })),
    upcomingRewards: upcoming.map((r) => ({ ...r, visitsRemaining: r.visitThreshold - total })),
  };
}

import { api } from './api';

export type RevisitProgress = {
  hasRewards: boolean;
  nextReward: {
    name: string;
    description: string | null;
    threshold: number;
    rewardValue: string | null;
  } | null;
  remaining: number;
  progressCurrent: number;
  progressTarget: number;
};

export type RevisitCheckInResult = {
  outcome: string;
  businessName: string;
  customer: { name: string | null; mobileMasked: string };
  totalVisits: number;
  alreadyCheckedInToday: boolean;
  progress: RevisitProgress;
  unlockedReward: {
    name: string;
    rewardCode: string;
    customerRewardId: string;
  } | null;
  entitledRewards: {
    id: string;
    name: string;
    description: string | null;
    rewardValue: string | null;
    rewardCode: string;
    unlockedAt: string;
  }[];
  upcomingRewards: {
    id: string;
    name: string;
    description: string | null;
    rewardValue: string | null;
    visitThreshold: number;
    visitsRemaining: number;
  }[];
  nextVisitAt?: string | null;
  nextVisitLabel?: string | null;
};

function revisitBase(code: string) {
  return `/api/public/quick-revisit/${encodeURIComponent(code)}`;
}

export function newRevisitIdempotencyKey(): string {
  return crypto.randomUUID();
}

export async function revisitCheckIn(
  code: string,
  input: {
    mobile: string;
    name?: string;
    idempotencyKey: string;
    sessionId: string;
  },
): Promise<RevisitCheckInResult> {
  return api<RevisitCheckInResult>(`${revisitBase(code)}/check-in`, {
    method: 'POST',
    auth: false,
    body: {
      mobile: input.mobile,
      name: input.name,
      idempotencyKey: input.idempotencyKey,
      sessionId: input.sessionId,
    },
  });
}

export async function revisitGuestWallet(code: string, mobile: string): Promise<RevisitCheckInResult> {
  return api<RevisitCheckInResult>(`${revisitBase(code)}/wallet`, {
    method: 'POST',
    auth: false,
    body: { mobile },
  });
}
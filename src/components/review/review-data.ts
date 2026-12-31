import { ApiError } from '../../lib/api';
import type { ProductAccessLike } from '../../lib/product-access';

export type ReviewStats = {
  pageViews: number;
  stars: number;
  privateFeedback: number;
  googleOpens: number;
};

export type ReviewSummary = {
  reviewCode: string;
  publicPath: string;
  publicUrl: string;
  googlePlaceId: string | null;
  googleReviewUrl: string | null;
  reviewAccess: ProductAccessLike;
  aiKeywords: string[];
  aiReviewQuestions: string[];
  guestReviewQuestions: string[];
  stats: ReviewStats;
};

export type InboxItem = {
  id: string;
  stars: number | null;
  message: string | null;
  createdAt: string;
};

export const DEFAULT_REVIEW_QUESTIONS = [
  'How was your experience with us?',
  'What mattered most about your experience?',
  'What else should others know?',
];

export function savedQuestions(summary: ReviewSummary): string[] {
  if (summary.aiReviewQuestions?.length) return summary.aiReviewQuestions;
  return summary.guestReviewQuestions?.length ? summary.guestReviewQuestions : DEFAULT_REVIEW_QUESTIONS;
}

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError && err.message ? err.message : fallback;
}

export const cardClass = 'min-w-0 rounded-xl border border-line bg-white';
export const sectionTitle = 'text-base/[23px] font-semibold text-ink';
export const caption = 'text-[13px]/[19px] text-muted';
export const textLink = 'cursor-pointer font-semibold text-brand hover:text-brand-dark hover:underline';

import type { AdminResume } from './impersonation';

const PREFIX = 'qr_impersonate_resume_';

export function stashImpersonateResume(ticket: string, resume: AdminResume): void {
  try {
    localStorage.setItem(`${PREFIX}${ticket}`, JSON.stringify(resume));
  } catch {
  }
}

export function peekImpersonateResume(ticket: string): AdminResume | null {
  try {
    const raw = localStorage.getItem(`${PREFIX}${ticket}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminResume;
    if (!parsed?.resumeToken || !parsed.actorEmail) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearImpersonateResume(ticket: string): void {
  try {
    localStorage.removeItem(`${PREFIX}${ticket}`);
  } catch {
  }
}

/** @deprecated Prefer peek + clear after successful login-as (StrictMode-safe). */
export function takeImpersonateResume(ticket: string): AdminResume | null {
  const resume = peekImpersonateResume(ticket);
  if (resume) clearImpersonateResume(ticket);
  return resume;
}

const LOCK_PREFIX = 'qr_impersonate_lock_';

export function tryImpersonateLock(ticket: string): boolean {
  const key = `${LOCK_PREFIX}${ticket}`;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
    return true;
  } catch {
    return true;
  }
}

export function releaseImpersonateLock(ticket: string): void {
  try {
    sessionStorage.removeItem(`${LOCK_PREFIX}${ticket}`);
  } catch {
  }
}
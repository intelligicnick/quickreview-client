import { fetchCrmState, importCrmOnce, loadLocalFallback, pushCrmState } from '../crm/server-sync';
import * as store from '../crm/store';
import type { CrmState, Customer, DealStage, FollowUp } from '../crm/types';
import { tomorrowAt11 } from '../crm/view';
import { normalizePhone } from '../crm/whatsapp';
import { ocrConfidenceBand, type OcrResult } from './ocr';
import { mergeQuickScanContacts, parseToQuickScanContact } from './parse-card-text';
import type { QuickScanContact } from './types';

/** The fields a CRM customer can store. */
export type ScanDraft = {
  name: string;
  company: string;
  /** National digits when `india` is set, otherwise the full number. */
  phone: string;
  india: boolean;
  email: string;
  stage: DealStage;
  note: string;
  remind: boolean;
};
export type CardField = 'name' | 'company' | 'phone' | 'email';
export type DraftErrors = Partial<Record<CardField, string>>;

const digits = (value: string) => value.replace(/\D/g, '');
const group = (d: string) => (d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);

function indianDigits(phone: string): string | null {
  const d = digits(phone);
  if (d.length === 12 && d.startsWith('91')) return d.slice(2);
  if (phone.trim().startsWith('+')) return null;
  if (d.length === 10) return d;
  if (d.length === 11 && d.startsWith('0')) return d.slice(1);
  return null;
}

export function formatPhone(phone: string): string {
  const d = indianDigits(phone);
  return d ? `+91 ${group(d)}` : phone.trim();
}

export function primaryPhone(c: QuickScanContact): string {
  return c.mobiles[0] ?? c.whatsapp ?? c.workPhones[0] ?? c.homePhones[0] ?? '';
}

export function draftPhone(draft: ScanDraft): string {
  const phone = draft.phone.trim();
  if (!phone || !draft.india) return phone;
  return digits(phone);
}

export function draftFromContact(c: QuickScanContact, note = ''): ScanDraft {
  const raw = primaryPhone(c);
  const local = indianDigits(raw);
  return {
    name: c.fullName ?? '',
    company: c.company ?? '',
    phone: local ? group(local) : raw,
    india: Boolean(local) || !raw,
    email: c.emails[0] ?? '',
    stage: 'new',
    note,
    remind: false,
  };
}

/** Keeps the +91 prefix for Indian numbers and drops it when another country code is typed. */
export function typePhone(value: string, india: boolean): Pick<ScanDraft, 'phone' | 'india'> {
  const local = indianDigits(value);
  if (local && (value.trim().startsWith('+') || digits(value).length > 10)) return { phone: group(local), india: true };
  if (india && value.trim().startsWith('+')) return { phone: value.trim(), india: false };
  if (!india && !value.trim()) return { phone: '', india: true };
  return { phone: value, india };
}

/** Writes the edited fields back so history, vCard and backup match the form. */
export function applyDraft(c: QuickScanContact, draft: ScanDraft): QuickScanContact {
  const next = { ...c, fullName: draft.name.trim() || null, company: draft.company.trim() || null };
  if (next.fullName !== c.fullName) {
    const [first = null, ...rest] = (next.fullName ?? '').split(/\s+/).filter(Boolean);
    Object.assign(next, { firstName: first, lastName: rest.join(' ') || null, namePrefix: null, nameSuffix: null });
  }
  const before = primaryPhone(c);
  const phone = formatPhone(draftPhone(draft));
  if (phone !== formatPhone(before)) {
    const swap = (list: string[]) => (phone ? [phone, ...list.slice(1)] : list.slice(1));
    if (c.mobiles.length || !before) next.mobiles = swap(c.mobiles);
    else if (c.whatsapp) next.whatsapp = phone || null;
    else if (c.workPhones.length) next.workPhones = swap(c.workPhones);
    else next.homePhones = swap(c.homePhones);
  }
  const email = draft.email.trim();
  next.emails = email ? [email, ...c.emails.slice(1)] : c.emails.slice(1);
  return next;
}

export function validateDraft(draft: ScanDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.name.trim()) errors.name = 'Enter a name.';
  const count = digits(draft.phone).length;
  if (!count) errors.phone = 'Enter a phone number.';
  else if (draft.india ? count !== 10 : count < 8 || count > 15) {
    errors.phone = draft.india ? 'Enter a 10-digit number, or start with + for another country.' : 'Check this phone number.';
  }
  if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) errors.email = 'Check this email address.';
  return errors;
}

const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Parses OCR output and flags only the fields read from unclear lines. Null when nothing usable was found. */
export function readCard(result: OcrResult): QuickScanContact | null {
  if (!result.text) return null;
  const contact = parseToQuickScanContact(result.text, ocrConfidenceBand(result.meanConfidence));
  const phone = primaryPhone(contact);
  const email = contact.emails[0];
  if (!phone && !email && (result.meanConfidence < 45 || (!contact.fullName && !contact.company))) return null;

  const rate = (value: string | null | undefined, isPhone = false) => {
    if (!value) return undefined;
    const key = isPhone ? digits(value).slice(-6) : plain(value);
    const line = result.lines.find((l) => (isPhone ? digits(l.text) : plain(l.text)).includes(key));
    return ocrConfidenceBand(line?.confidence ?? result.meanConfidence);
  };
  contact.fieldConfidence = {
    fullName: rate(contact.fullName),
    company: rate(contact.company),
    mobiles: rate(phone, true),
    emails: rate(email),
  };
  return contact;
}

export function unclearFields(c: QuickScanContact): CardField[] {
  const keys: [CardField, string][] = [['name', 'fullName'], ['company', 'company'], ['phone', 'mobiles'], ['email', 'emails']];
  return keys.filter(([, key]) => c.fieldConfidence[key] && c.fieldConfidence[key] !== 'high').map(([field]) => field);
}

/** Adds what the back of the card says without replacing anything already in the form. */
export function mergeBackSide(contact: QuickScanContact, draft: ScanDraft, back: QuickScanContact) {
  const merged = mergeQuickScanContacts(applyDraft(contact, draft), back);
  const found = draftFromContact(merged);
  const next = { ...draft };
  const added: CardField[] = [];
  for (const field of ['name', 'company', 'phone', 'email'] as const) {
    if (draft[field].trim() || !found[field]) continue;
    next[field] = found[field];
    if (field === 'phone') next.india = found.india;
    added.push(field);
  }
  return { contact: merged, draft: next, unclear: unclearFields(back).filter((f) => added.includes(f)) };
}

const isEmpty = (s: CrmState) => !s.profile && !s.customers.length && !s.followUps.length && !s.catalog.length;

/** Same source CrmProvider uses, including records not yet moved off this device. */
export async function loadCrm(businessId: string): Promise<CrmState> {
  const remote = await fetchCrmState(businessId);
  if (!isEmpty(remote)) return remote;
  const local = loadLocalFallback(businessId);
  if (isEmpty(local)) return remote;
  const imported = await importCrmOnce(businessId, local);
  if (!imported) throw new Error('CRM import failed');
  return { ...remote, ...imported };
}

/** Applies a change to the latest CRM state and waits for the server to accept it. */
export async function writeCrm<T>(businessId: string, change: (state: CrmState) => T): Promise<{ state: CrmState; result: T }> {
  const state = await loadCrm(businessId);
  const result = change(state);
  await pushCrmState(businessId, state);
  return { state, result };
}

export type Duplicate = { customer: Customer; reason: 'phone number' | 'email address' };

export function findDuplicate(customers: Customer[], phone: string, email = ''): Duplicate | null {
  const key = normalizePhone(phone);
  const byPhone = key.length >= 8 ? customers.find((c) => normalizePhone(c.mobile ?? '') === key) : undefined;
  if (byPhone) return { customer: byPhone, reason: 'phone number' };
  const mail = email.trim().toLowerCase();
  const byEmail = mail ? customers.find((c) => c.email?.trim().toLowerCase() === mail) : undefined;
  return byEmail ? { customer: byEmail, reason: 'email address' } : null;
}

/** Creates a customer, or fills in an existing one. Blank fields never erase saved details. */
export function saveCustomer(state: CrmState, draft: ScanDraft, existingId?: string): Customer {
  const fields = {
    name: draft.name.trim(),
    mobile: draftPhone(draft),
    company: draft.company.trim() || undefined,
    email: draft.email.trim() || undefined,
  };
  const note = draft.note.trim();
  const existing = existingId ? state.customers.find((c) => c.id === existingId) : undefined;
  if (!existing) return store.addCustomer(state, { ...fields, notes: note || undefined, status: draft.stage });

  const patch: Partial<Customer> = { name: fields.name, mobile: fields.mobile };
  if (fields.company) patch.company = fields.company;
  if (fields.email) patch.email = fields.email;
  // "New" is the form's default, so it never moves an existing customer backwards.
  if (draft.stage !== 'new') patch.status = draft.stage;
  if (note) {
    patch.notes = [existing.notes, note].filter(Boolean).join('\n');
    store.addNote(state, existing.id, note);
  }
  return store.updateCustomer(state, existing.id, patch)!;
}

export const reminderTime = () => tomorrowAt11().toISOString();

export type Reminder = { followUp: FollowUp; undo: (state: CrmState) => void };

export function addReminder(state: CrmState, customerId: string): Reminder {
  const before = structuredClone({
    status: state.customers.find((c) => c.id === customerId)?.status,
    sales: state.sales.filter((s) => s.customerId === customerId),
  });
  const known = new Set(state.activities.map((a) => a.id));
  const followUp = store.addFollowUp(state, { customerId, dueAt: reminderTime(), reason: 'Follow-up' });
  const added = new Set(state.activities.filter((a) => !known.has(a.id)).map((a) => a.id));
  const moved = state.customers.find((c) => c.id === customerId)?.status !== before.status;
  return {
    followUp,
    // Scheduling a follow-up can advance the customer's stage; take that back too.
    undo(next) {
      next.followUps = next.followUps.filter((f) => f.id !== followUp.id);
      next.activities = next.activities.filter((a) => !added.has(a.id));
      if (!moved || !before.status) return;
      store.updateCustomer(next, customerId, { status: before.status });
      next.sales = next.sales.flatMap((s) => (s.customerId !== customerId ? [s] : before.sales.filter((b) => b.id === s.id)));
    },
  };
}

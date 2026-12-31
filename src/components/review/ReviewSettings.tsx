import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { GripVertical, Plus, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { Alert, Button, ConfirmDialog, Field, FormSaveBar, IconButton, useIsMobile } from '../ui';
import { caption, cardClass, errorMessage, savedQuestions, sectionTitle, type ReviewSummary } from './review-data';

const MAX_QUESTIONS = 5;
const MAX_KEYWORDS = 12;

type Settings = { reviewQuestions: string[]; keywords: string[] };
const clean = (s: Settings): Settings => ({ reviewQuestions: s.reviewQuestions.map((q) => q.trim()).filter(Boolean), keywords: s.keywords });
const same = (a: Settings, b: Settings) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));

/** Lives in the page so edits survive switching tabs. */
export function useReviewSettings(locationId: string, summary: ReviewSummary) {
  const [saved, setSaved] = useState<Settings>(() => ({ reviewQuestions: savedQuestions(summary), keywords: summary.aiKeywords ?? [] }));
  const [draft, setDraft] = useState(saved);
  const [keyword, setKeyword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const pending = keyword.trim();
  const withKeyword = (s: Settings): Settings =>
    pending && s.keywords.length < MAX_KEYWORDS && !s.keywords.some((k) => k.toLowerCase() === pending.toLowerCase())
      ? { ...s, keywords: [...s.keywords, pending] }
      : s;
  const pristine = same(saved, withKeyword(draft));

  function update(next: Partial<Settings>) {
    setDraft((d) => ({ ...d, ...next }));
    setError(null);
    setDone(false);
  }

  function addKeyword() {
    if (!pending) return;
    if (draft.keywords.length >= MAX_KEYWORDS) return setError(`You can add up to ${MAX_KEYWORDS} keywords.`);
    update(withKeyword(draft));
    setKeyword('');
  }

  function discard() {
    update(saved);
    setKeyword('');
  }

  async function save() {
    const body = clean(withKeyword(draft));
    if (!body.reviewQuestions.length) return setError('Add at least one question.');
    setBusy(true);
    setError(null);
    try {
      const res = await api<Settings>(`/api/locations/${locationId}/quickreview/settings`, { method: 'PATCH', body });
      const next = { reviewQuestions: res.reviewQuestions, keywords: res.keywords };
      setSaved(next);
      setDraft(next);
      setKeyword('');
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, 'Couldn’t save your changes. Check your connection and try again.'));
    } finally {
      setBusy(false);
    }
  }

  return { draft, update, keyword, setKeyword, addKeyword, pristine, busy, error, done, discard, save };
}

export type ReviewSettingsState = ReturnType<typeof useReviewSettings>;

export function ReviewSettings({ settings }: { settings: ReviewSettingsState }) {
  const mobile = useIsMobile();
  const { draft, update, keyword, setKeyword, addKeyword, pristine, busy, error, done, discard, save } = settings;
  const questions = draft.reviewQuestions;
  const list = useRef<HTMLOListElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [removing, setRemoving] = useState<{ label: string; name: string; apply: () => void } | null>(null);

  const setQuestions = (reviewQuestions: string[]) => update({ reviewQuestions });
  function move(from: number, to: number) {
    if (to < 0 || to >= questions.length || from === to) return false;
    const next = [...questions];
    next.splice(to, 0, ...next.splice(from, 1));
    setQuestions(next);
    return true;
  }
  function onDrag(e: PointerEvent) {
    if (dragging === null || !list.current) return;
    const rows = [...list.current.children].map((row) => row.getBoundingClientRect());
    const to = rows.findIndex((r) => e.clientY < r.bottom);
    const target = to === -1 ? rows.length - 1 : to;
    if (move(dragging, target)) setDragging(target);
  }
  function onGripKey(e: KeyboardEvent, i: number) {
    const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : null;
    if (to === null) return;
    e.preventDefault();
    if (move(i, to)) requestAnimationFrame(() => list.current?.children[to]?.querySelector('button')?.focus());
  }
  function removeQuestion(i: number) {
    const apply = () => setQuestions(questions.filter((_, j) => j !== i));
    if (!questions[i].trim()) return apply();
    setRemoving({ label: 'question', name: questions[i], apply });
  }

  const questionSection = (
    <>
      <div>
        <h2 className={sectionTitle}>{mobile ? 'Draft questions' : 'Review draft questions'}</h2>
        <p className={caption}>{mobile ? 'For guests at any rating' : 'Guests at any rating can answer these to get a draft they edit and post themselves'}</p>
      </div>
      <ol ref={list} className="flex flex-col gap-2.5 md:gap-2">
        {questions.map((q, i) => {
          const field = {
            'aria-label': `Question ${i + 1}`,
            value: q,
            maxLength: 120,
            placeholder: 'Type a question',
            disabled: busy,
            onChange: (e: { target: { value: string } }) => setQuestions(questions.map((old, j) => (j === i ? e.target.value.replace(/\n/g, ' ') : old))),
          };
          return (
            <li key={i} className={cn('flex items-center gap-1 md:gap-2', dragging === i && 'rounded-lg bg-blue-50')}>
              <button
                type="button"
                aria-label={`Move question ${i + 1}. Use the up and down arrow keys`}
                title="Drag to reorder"
                disabled={busy || questions.length < 2}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging(i);
                }}
                onPointerMove={onDrag}
                onLostPointerCapture={() => setDragging(null)}
                onKeyDown={(e) => onGripKey(e, i)}
                className="-mr-2.5 -ml-4 grid h-11 w-11 shrink-0 cursor-grab! touch-none place-items-center rounded-lg text-muted disabled:opacity-40 md:mr-0 md:-ml-1 md:h-9 md:w-5"
              >
                <GripVertical aria-hidden size={16} />
              </button>
              {mobile ? (
                <textarea {...field} rows={2} className="field block min-h-[66px]! flex-1 resize-y py-2.5! leading-5" />
              ) : (
                <input {...field} className="field min-w-0 flex-1" />
              )}
              <IconButton variant="ghost" aria-label={`Delete question ${i + 1}`} disabled={busy || questions.length < 2} onClick={() => removeQuestion(i)}>
                <Trash2 aria-hidden />
              </IconButton>
            </li>
          );
        })}
      </ol>
      {questions.length < MAX_QUESTIONS ? (
        <Button
          variant="link"
          className="self-start"
          disabled={busy}
          onClick={() => {
            setQuestions([...questions, '']);
            requestAnimationFrame(() => list.current?.lastElementChild?.querySelector<HTMLElement>('input, textarea')?.focus());
          }}
        >
          <Plus aria-hidden /> Add question
        </Button>
      ) : (
        <p className={caption}>You can ask up to {MAX_QUESTIONS} questions.</p>
      )}
    </>
  );

  const keywordSection = (
    <>
      <div>
        <h2 className={sectionTitle}>Keywords AI may mention</h2>
        <p className={caption}>Only used when they match what the guest actually said</p>
      </div>
      {draft.keywords.length > 0 && (
        <ul aria-label="Keywords" className="flex flex-wrap gap-2">
          {draft.keywords.map((k) => (
            <li key={k} className="flex max-w-full items-center rounded-lg border border-(--color-control-border) pl-3 text-sm/5 font-medium text-body">
              <span className="min-w-0 [overflow-wrap:anywhere]">{k}</span>
              <button
                type="button"
                aria-label={`Remove ${k}`}
                disabled={busy}
                onClick={() => setRemoving({ label: 'keyword', name: k, apply: () => update({ keywords: draft.keywords.filter((other) => other !== k) }) })}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:text-ink md:size-8"
              >
                <X aria-hidden size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addKeyword();
        }}
      >
        <Field
          label="Keyword"
          hideLabel
          className="flex-1"
          inputClassName="max-md:min-h-11"
          maxLength={40}
          disabled={busy}
          placeholder={mobile ? 'Type a keyword' : 'Type a keyword, such as thali'}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <Button type="submit" variant="secondary" size="sm" className="px-3.5! md:min-h-10" disabled={busy}>Add</Button>
      </form>
    </>
  );

  return (
    <>
      {mobile ? (
        <>
          <section className={`${cardClass} flex flex-col gap-2.5 p-4`}>{questionSection}</section>
          <section className={`${cardClass} flex flex-col gap-4 p-4`}>{keywordSection}</section>
        </>
      ) : (
        <div className={`${cardClass} flex flex-col gap-5 p-5`}>
          <section className="flex flex-col gap-5">{questionSection}</section>
          <section className="flex flex-col gap-5 border-t border-line pt-5">{keywordSection}</section>
        </div>
      )}
      <div className={mobile ? 'save-bar' : 'contents'}>
        {done && pristine && <Alert variant="success">AI settings saved</Alert>}
        <FormSaveBar
          pristine={pristine}
          busy={busy}
          error={error}
          onDiscard={discard}
          onSave={() => void save()}
          saveLabel="Save changes"
          className={mobile ? 'static! border-0! bg-transparent! p-0! [&>div>div:first-child]:sr-only' : undefined}
        />
      </div>
      <ConfirmDialog
        open={Boolean(removing)}
        title={`Delete this ${removing?.label}?`}
        confirmLabel="Delete"
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          removing?.apply();
          setRemoving(null);
        }}
      >
        “{removing?.name}” will be removed when you save your changes.
      </ConfirmDialog>
    </>
  );
}

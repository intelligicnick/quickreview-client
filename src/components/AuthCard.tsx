import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandMark } from './BrandMark';

export function AuthCard({
  title,
  subtitle,
  children,
  onSubmit,
  submitLabel,
  busy,
  error,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  busy?: boolean;
  error?: string | null;
  footer?: ReactNode;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="auth-atmosphere flex min-h-dvh flex-col px-4 py-5 sm:py-10"
    >
      <div className="m-auto w-full min-w-0 max-w-[440px] rounded-[24px] border border-line bg-white px-5 py-6 shadow-[0_18px_52px_-22px_rgba(30,64,125,0.22)] min-[380px]:px-6 sm:p-9">
        <header className="text-center">
          <Link to="/" className="mx-auto block w-fit rounded-lg">
            <BrandMark className="!h-12" />
          </Link>
          <h1 className="mt-4 text-[26px] font-bold leading-tight tracking-tight text-ink sm:text-[30px]">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-5 text-body [overflow-wrap:anywhere]">{subtitle}</p>
        </header>
        <form className="mt-6 grid min-w-0 gap-4 sm:mt-7" onSubmit={onSubmit}>
          {children}
          {error ? (
            <p
              className="[overflow-wrap:anywhere] rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            className="mt-1 min-h-12 w-full cursor-pointer rounded-xl bg-brand px-4 py-3 text-base font-semibold shadow-sm text-white transition hover:bg-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Please wait…' : submitLabel}
          </button>
        </form>
        {footer ? (
          <div className="mt-6 border-t border-line pt-5 text-center text-sm leading-6 text-body">
            {footer}
          </div>
        ) : null}
      </div>
    </main>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0 text-sm font-semibold text-ink">
      {label}
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

export const inputClass =
  'min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-normal text-ink placeholder:text-slate-400 outline-none ring-brand/20 focus:border-brand focus:ring-4 sm:text-sm';

export const loginInputClass =
  'min-h-[52px] w-full min-w-0 rounded-xl border border-slate-300 bg-white py-3 pl-12 text-base font-normal text-ink placeholder:text-muted outline-none transition-shadow hover:border-slate-400 focus:border-brand focus:ring-4 focus:ring-brand/15';

export function PasswordField({ current = false }: { current?: boolean }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-semibold">
        <label htmlFor="auth-password">{current ? 'Password' : 'New password'}</label>
        {current && (
          <Link className="-my-2 py-2 text-brand hover:underline" to="/forgot-password">
            Forgot password?
          </Link>
        )}
      </div>
      <div className="relative mt-2">
        {current && <LockKeyhole size={19} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden />}
        <input
          id="auth-password"
          className={(current ? loginInputClass : inputClass) + ' pr-12'}
          name="password"
          type={visible ? 'text' : 'password'}
          placeholder={current ? 'Enter your password' : undefined}
          autoComplete={current ? 'current-password' : 'new-password'}
          required
          minLength={current ? undefined : 8}
          aria-describedby={current ? undefined : 'password-hint'}
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((value) => !value)}
          className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-xl text-muted hover:text-brand"
        >
          <Icon size={19} aria-hidden />
        </button>
      </div>
      {!current && (
        <p id="password-hint" className="mt-2 text-xs leading-5 text-body">
          Use at least 8 characters with a letter and a number.
        </p>
      )}
    </div>
  );
}

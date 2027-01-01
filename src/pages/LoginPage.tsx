import { useState, type FormEvent } from 'react';
import { ArrowRight, CircleAlert, CircleCheck, LoaderCircle, Mail } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Field, loginInputClass, PasswordField } from '../components/AuthCard';
import { MerchantPwaInstallBanner } from '../components/PwaInstallBanner';
import { BrandMark } from '../components/BrandMark';
import { api, ApiError } from '../lib/api';
import { homePath, useAuth } from '../lib/auth';
import type { PublicUser } from '../lib/types';

export function LoginPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ user: PublicUser; accessToken: string }>('/api/auth/login', {
        method: 'POST',
        auth: false,
        body: {
          email: String(form.get('email') ?? '').trim(),
          password: String(form.get('password') ?? ''),
        },
      });
      setSession(data.user, data.accessToken);
      const home = homePath(data.user);
      const from = state?.from;
      const resume = data.user.emailVerified && typeof from === 'string' &&
        (from === home || from.startsWith(home + '/') || from.startsWith(home + '?') || from.startsWith(home + '#'));
      navigate(resume ? from : home, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError && err.status < 500 && err.message
          ? err.message
          : 'We couldn’t connect to QuickReview. Please try again in a moment.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="grid min-h-dvh bg-white lg:grid-cols-2 lg:p-5">
      <div className="my-auto flex h-full max-h-[960px] min-w-0 flex-col px-6 sm:px-12">
        <header className="mx-auto flex w-full max-w-[410px] items-center justify-between py-4 lg:py-2">
          <Link to="/" className="-ml-2.5 rounded-lg" aria-label="QuickReview home">
            <BrandMark className="!h-14 sm:!h-16 sm:max-w-48" />
          </Link>
          <img src="/merchant-store.svg" alt="" className="w-[34%] lg:hidden [@media(max-height:500px)]:hidden" />
        </header>

        <section className="mx-auto my-auto w-full max-w-[410px] py-6 sm:py-10 [@media(max-height:500px)]:py-1">
          <h1 className="text-4xl font-semibold tracking-[-0.035em] sm:text-[42px] sm:leading-tight">Welcome back</h1>
          <p className="mt-2 text-base text-slate-600">Sign in to your merchant dashboard.</p>

          <div className="mt-6">
            <MerchantPwaInstallBanner />
          </div>

          <form className="mt-2 grid gap-5 sm:mt-8" onSubmit={onSubmit} onInput={() => setError(null)}>
            {state?.resetComplete && !error && (
              <p role="status" className="flex gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-700">
                <CircleCheck size={18} className="shrink-0" aria-hidden />
                Password updated. Sign in with your new password.
              </p>
            )}
            <Field label="Email address">
              <span className="relative block">
                <Mail size={19} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  className={loginInputClass + ' pr-4'}
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="you@example.com"
                  required
                />
              </span>
            </Field>
            <PasswordField current />
            {error && (
              <p role="alert" className="flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700 [overflow-wrap:anywhere]">
                <CircleAlert size={18} className="shrink-0" aria-hidden />
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              aria-busy={busy}
              className="mt-1 flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white shadow-[0_5px_12px_-4px_rgba(22,96,245,0.35)] transition-colors hover:bg-brand-dark active:bg-blue-900 disabled:cursor-wait disabled:bg-brand-dark"
            >
              {busy ? (
                <><LoaderCircle size={19} className="motion-safe:animate-spin" aria-hidden /> Signing in…</>
              ) : (
                <>Sign in <ArrowRight size={19} aria-hidden /></>
              )}
            </button>
          </form>
          <p className="mt-7 text-center text-[15px] text-slate-600">
            New to QuickReview?{' '}
            <Link className="inline-block py-2 font-semibold text-brand hover:underline" to="/register">Create an account</Link>
          </p>
        </section>

        <footer className="mx-auto flex w-full max-w-[410px] flex-wrap items-center justify-between gap-x-3 py-4 text-[13px] text-slate-600">
          <span>© {new Date().getFullYear()} QuickReview</span>
          <div className="flex gap-5">
            <Link className="py-3 hover:underline" to="/privacy-policy">Privacy</Link>
            <Link className="py-3 hover:underline" to="/terms">Terms</Link>
          </div>
        </footer>
      </div>

      <aside className="hidden flex-col items-center justify-center gap-[clamp(28px,5vh,72px)] rounded-[28px] bg-linear-to-b from-[#d7eaff] via-[#edf7ff] to-[#cce6ff] pt-10 lg:flex">
        <h2 className="px-5 text-center text-[clamp(36px,min(3.65vw,6.2vh),66px)] leading-[1.08] font-semibold tracking-[-0.04em] text-[#102c58]">
          Turn happy customers <br />
          <span className="relative text-brand">
            into regulars.
            <svg aria-hidden viewBox="0 0 260 15" className="absolute inset-x-0 top-full w-full fill-[#ffb529]">
              <path d="M2 12Q105 -9 245 6Q262 9 257 13Q125 3 4 15Z" />
            </svg>
          </span>
        </h2>
        <img src="/merchant-store.svg" alt="" className="w-full max-w-[79vh]" />
      </aside>
    </main>
  );
}

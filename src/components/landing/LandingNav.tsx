import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandMark } from '../BrandMark';

const LINKS = [
  { href: '#why-trust', label: 'Local trust' },
  { href: '#how-it-works', label: 'Guest journey' },
  { href: '#features', label: 'Toolkit' },
  { href: '#refer', label: 'Partner perk' },
  { href: '#products', label: 'Platform' },
  { href: '/guides', label: 'Playbooks', route: true },
] as const;

export function LandingNav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="shrink-0" onClick={() => setOpen(false)}>
          <BrandMark />
        </Link>

        <nav className="hidden items-center gap-4 lg:flex xl:gap-8">
          {LINKS.map((link) =>
            'route' in link && link.route ? (
              <Link
                key={link.href}
                to={link.href}
                className="text-sm font-semibold text-muted transition hover:text-ink"
              >
                {link.label}
              </Link>
            ) : (
              <a
                key={link.href}
                href={`/${link.href}`}
                className="text-sm font-semibold text-muted transition hover:text-ink"
              >
                {link.label}
              </a>
            ),
          )}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <Link
            to="/login"
            className="inline-flex min-h-10 items-center rounded-xl px-4 text-sm font-semibold text-ink hover:bg-paper"
          >
            Log in
          </Link>
          <Link
            to="/register"
            className="inline-flex min-h-10 items-center rounded-xl bg-ink px-4 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Open workspace
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line lg:hidden"
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <div className="border-t border-line bg-white px-4 py-4 lg:hidden">
          <nav className="flex max-h-[calc(100dvh-6rem)] flex-col gap-1 overflow-y-auto [&>a]:min-h-11 [&>a]:py-3">
            {LINKS.map((link) =>
              'route' in link && link.route ? (
                <Link
                  key={link.href}
                  to={link.href}
                  className="text-sm font-semibold text-ink"
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              ) : (
                <a
                  key={link.href}
                  href={`/${link.href}`}
                  className="text-sm font-semibold text-ink"
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </a>
              ),
            )}
            <Link
              to="/login"
              className="text-sm font-semibold text-brand sm:hidden"
              onClick={() => setOpen(false)}
            >
              Log in
            </Link>
            <Link
              to="/register"
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-ink text-sm font-semibold text-white sm:hidden"
              onClick={() => setOpen(false)}
            >
              Open workspace
            </Link>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

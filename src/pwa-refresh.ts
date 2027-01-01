/** Register the app service worker and optionally reload when a new version is ready. */

type InstallPwaRefreshOptions = {
  match: (pathname: string) => boolean;
  /** Counter Sale reloads when returning from background so field staff pick up updates. */
  reloadWhenVisible?: boolean;
};

function pathnameMatches(pathname: string, match: (pathname: string) => boolean): boolean {
  return match(pathname);
}

export function installPwaRefresh({ match, reloadWhenVisible = false }: InstallPwaRefreshOptions): void {
  if (!import.meta.env.PROD || !match(window.location.pathname)) return;

  let hiddenAt: number | null = null;
  let registering = false;

  const register = () => {
    if (registering) return;
    registering = true;
    void import('virtual:pwa-register')
      .then(({ registerSW }) => {
        registerSW({
          immediate: true,
          onNeedRefresh() {
            location.reload();
          },
          onRegisteredSW(_url, registration) {
            if (!registration) return;
            void registration.update();
          },
        });
      })
      .catch(() => {
        /* PWA plugin optional in some builds */
      });
  };

  register();

  if (!reloadWhenVisible) return;

  document.addEventListener('visibilitychange', () => {
    if (!pathnameMatches(window.location.pathname, match)) return;

    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      return;
    }

    if (document.visibilityState !== 'visible') return;

    void navigator.serviceWorker?.getRegistration().then((reg) => {
      void reg?.update();
    });

    if (hiddenAt !== null) {
      hiddenAt = null;
      location.reload();
    }
  });

  window.addEventListener('pageshow', (event) => {
    if (!pathnameMatches(window.location.pathname, match)) return;
    if (event.persisted) location.reload();
  });
}

export function installCounterSalePwaRefresh(): void {
  installPwaRefresh({
    match: (pathname) => pathname.startsWith('/counter-sale'),
    reloadWhenVisible: true,
  });
}

export function installMerchantCustomerPwaRefresh(): void {
  installPwaRefresh({
    match: (pathname) =>
      /^\/(login|register|forgot-password|reset-password|verify-email|app)(\/|$)/.test(pathname) ||
      /^\/(go|menu)\/[^/]+/.test(pathname),
    reloadWhenVisible: false,
  });
}
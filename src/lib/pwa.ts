const PWA_ICONS = [
  { src: '/pwa-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/pwa-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/pwa-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
] as const;

let customerManifestBlobUrl: string | null = null;

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isMerchantPwaPath(pathname: string): boolean {
  return /^\/(login|register|forgot-password|reset-password|verify-email|app)(\/|$)/.test(pathname);
}

export function isCustomerMenuPwaPath(pathname: string): boolean {
  return /^\/(go|menu)\/[^/]+/.test(pathname);
}

export function customerMenuSlug(pathname: string): string | null {
  const match = pathname.match(/^\/(?:go|menu)\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]).toLowerCase() : null;
}

function setManifestHref(href: string): void {
  let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'manifest';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function applyCustomerMenuManifest(slug: string, locationName?: string): void {
  const startUrl = `/go/${encodeURIComponent(slug)}`;
  const name = locationName?.trim() || 'Shop menu';
  const manifest = {
    name,
    short_name: locationName?.trim() ? locationName.trim().slice(0, 12) : 'Menu',
    description: `Browse and order from ${name}.`,
    start_url: startUrl,
    scope: '/',
    id: startUrl,
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1a6dff',
    icons: PWA_ICONS,
  };
  if (customerManifestBlobUrl) URL.revokeObjectURL(customerManifestBlobUrl);
  customerManifestBlobUrl = URL.createObjectURL(
    new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }),
  );
  setManifestHref(customerManifestBlobUrl);
  const title = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (title) title.setAttribute('content', manifest.short_name);
}

export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) && !(window as Window & { MSStream?: unknown }).MSStream;
}

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
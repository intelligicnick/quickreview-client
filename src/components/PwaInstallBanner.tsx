import { useEffect, useState } from 'react';
import { Download, Share } from 'lucide-react';
import { type BeforeInstallPromptEvent, isIosSafari, isStandaloneDisplay } from '../lib/pwa';

export function MerchantPwaInstallBanner() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (isStandaloneDisplay()) return;
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (hidden || isStandaloneDisplay()) return null;

  if (prompt) {
    return (
      <div className="mb-6 rounded-xl border border-line bg-paper px-4 py-3 text-sm">
        <p className="font-semibold text-ink">Install QuickReview on this device</p>
        <p className="mt-1 text-muted">Open your merchant dashboard from your home screen or desktop.</p>
        <button
          type="button"
          className="mt-3 flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-dark"
          onClick={async () => {
            await prompt.prompt();
            setPrompt(null);
            setHidden(true);
          }}
        >
          <Download size={18} aria-hidden />
          Install app
        </button>
      </div>
    );
  }

  if (!isIosSafari()) return null;

  return (
    <div className="mb-6 rounded-xl border border-line bg-paper px-4 py-3 text-sm text-body">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <Share size={18} aria-hidden className="shrink-0 text-brand" />
        Add QuickReview to your home screen
      </p>
      <p className="mt-1 text-muted">Tap Share, then <span className="font-medium text-ink">Add to Home Screen</span>.</p>
      <button type="button" className="mt-2 text-sm font-semibold text-brand" onClick={() => setHidden(true)}>
        Dismiss
      </button>
    </div>
  );
}

export function CustomerMenuInstallHint() {
  const [hidden, setHidden] = useState(false);

  if (hidden || isStandaloneDisplay() || !isIosSafari()) return null;

  return (
    <p className="mb-3 rounded-lg bg-paper px-3 py-2 text-center text-xs text-muted">
      <Share size={14} className="-mt-0.5 mr-1 inline" aria-hidden />
      Save this menu: Share → Add to Home Screen.
      <button type="button" className="ml-2 font-semibold text-brand" onClick={() => setHidden(true)}>
        Dismiss
      </button>
    </p>
  );
}
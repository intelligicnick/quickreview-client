import { useEffect, useRef } from 'react';
import { cn } from '../../lib/cn';
import { drawComposited, exportSize, loadImage, loadPosterFont, type ExportAspect } from '../../lib/design-export';
import { drawDraftBackdrop, drawPosterOverlay, type PosterOverlayText } from '../../lib/design-poster-overlay';
import { cssGradient, type PreviewTheme } from './options';

export type PosterArt = { ratio: ExportAspect; text: PosterOverlayText; theme: PreviewTheme; imageUrl?: string; lamp?: boolean };

/** Draws with the same renderer as the export, so the preview matches the download. */
export function PosterCanvas({ art, className }: { art: PosterArt; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { ratio, text, theme, imageUrl, lamp = false } = art;
  const key = JSON.stringify(text);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [img] = await Promise.all([imageUrl ? loadImage(imageUrl).catch(() => null) : null, loadPosterFont()]);
      const canvas = ref.current;
      if (cancelled || !canvas) return;
      if (img && imageUrl) return drawComposited(canvas, img, { imageUrl, ratio, text, theme }, 720);
      const [w, h] = exportSize(ratio, 720);
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      drawDraftBackdrop(ctx, w, h, theme.stops, theme, lamp);
      drawPosterOverlay(ctx, w, h, text, theme, { photoBackground: false });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` tracks the text
  }, [ratio, key, theme, imageUrl, lamp]);

  const label = [text.headline, text.subhead, text.badge, text.scope, text.extra, text.businessName, text.phone].filter(Boolean).join(', ');
  return (
    <canvas ref={ref} role="img" aria-label={`Poster: ${label}`} className={cn('block max-w-full shrink-0 rounded-[10px]', className)}
      style={{ aspectRatio: ratio.replace(':', '/'), background: cssGradient(theme) }} />
  );
}

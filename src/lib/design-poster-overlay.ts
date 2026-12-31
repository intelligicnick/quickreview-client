import type { ExportAspect } from './design-export';

export type PosterOverlayTheme = {
  headline: string;
  subhead: string;
  scope: string;
  footer: string;
  badgeBg: string;
  badgeText: string;
};

export type PosterOverlayText = {
  headline: string;
  subhead: string;
  badge: string;
  scope: string;
  extra?: string;
  businessName: string | null;
  phone: string | null;
};

const FONT = `'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`;

/** Readable text on top of a photo background, keeping the mood's badge colours. */
export function themeOnPhoto(theme: PosterOverlayTheme): PosterOverlayTheme {
  const ink = '#FAFAF9';
  return { headline: ink, subhead: ink, scope: ink, footer: ink, badgeBg: theme.badgeBg, badgeText: theme.badgeText };
}

function drawPhotoScrim(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
  gradient.addColorStop(0.38, 'rgba(0, 0, 0, 0.12)');
  gradient.addColorStop(0.55, 'rgba(0, 0, 0, 0.2)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.82)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0];
  for (const word of words.slice(1)) {
    const next = `${line} ${word}`;
    if (ctx.measureText(next).width <= maxWidth) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] += '…';
  }
  return lines;
}

/** Shrinks the font until the longest word fits. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number) {
  const set = (px: number) => { ctx.font = `${weight} ${px}px ${FONT}`; };
  set(size);
  const widest = Math.max(...text.split(/\s+/).map((word) => ctx.measureText(word).width));
  if (widest <= maxWidth) return size;
  const fitted = Math.floor((size * maxWidth) / widest);
  set(fitted);
  return fitted;
}

export function drawPosterOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: PosterOverlayText,
  theme: PosterOverlayTheme,
  options: { photoBackground: boolean },
): void {
  if (options.photoBackground) drawPhotoScrim(ctx, width, height);

  // One unit is 1% of the poster width; shorter formats scale the type down.
  const u = (width / 100) * Math.min(1, 0.5 + (height / width) * 0.3);
  const pad = width * 0.09;
  const maxText = width - pad * 2;
  ctx.textBaseline = 'middle';

  const block = (value: string, weight: number, size: number, leading: number, color: string, maxLines = 3) => {
    const font = `${weight} ${size}px ${FONT}`;
    ctx.font = font;
    const lines = wrapLines(ctx, value, maxText, maxLines);
    const step = size * leading;
    return {
      height: lines.length * step,
      draw: (top: number) => {
        ctx.font = font;
        ctx.fillStyle = color;
        lines.forEach((line, i) => ctx.fillText(line, pad, top + step * (i + 0.5), maxText));
      },
    };
  };

  const headSize = fitFont(ctx, text.headline, 700, (text.headline.length > 10 ? 11 : 14) * u, maxText);
  const head = block(text.headline, 700, headSize, 1.08, theme.headline);
  head.draw(pad);
  block(text.subhead, 400, 5.2 * u, 1.45, theme.subhead, 2).draw(pad + head.height + 2 * u);

  // Bottom stack, measured first so it can sit on the bottom padding.
  const badgePadX = 4.4 * u;
  const badgePadY = 2.2 * u;
  const badgeSize = fitFont(ctx, text.badge, 700, (text.badge.length > 12 ? 5.6 : 7.2) * u, maxText - badgePadX * 2);
  const badgeFont = ctx.font;
  const badgeLines = wrapLines(ctx, text.badge, maxText - badgePadX * 2);
  const badgeStep = badgeSize * 1.2;
  const badgeW = Math.min(maxText, Math.max(0, ...badgeLines.map((l) => ctx.measureText(l).width)) + badgePadX * 2);
  const badgeH = badgeLines.length * badgeStep + badgePadY * 2;

  const small = 4.5 * u;
  const rows = [
    text.scope && { gap: 3 * u, ...block(text.scope, 400, small, 1.5, theme.scope, 1) },
    text.extra && { gap: text.scope ? 0 : 3 * u, ...block(text.extra, 500, small, 1.5, theme.scope, 2) },
    text.businessName && { gap: 2.2 * u, ...block(text.businessName, 600, 5.6 * u, 1.4, theme.footer, 2) },
    text.phone && { gap: text.businessName ? 0 : 2.2 * u, ...block(text.phone, 400, small, 1.5, theme.subhead, 1) },
  ].filter((row) => !!row);

  let y = height - pad - badgeH - rows.reduce((sum, row) => sum + row.gap + row.height, 0);
  ctx.fillStyle = theme.badgeBg;
  roundRect(ctx, pad, y, badgeW, badgeH, 2.2 * u);
  ctx.fill();
  ctx.font = badgeFont;
  ctx.fillStyle = theme.badgeText;
  badgeLines.forEach((line, i) => ctx.fillText(line, pad + badgePadX, y + badgePadY + badgeStep * (i + 0.5), maxText - badgePadX * 2));
  y += badgeH;
  for (const row of rows) {
    y += row.gap;
    row.draw(y);
    y += row.height;
  }
}

/** Decorative backdrop for the draft preview only; generated posters bring their own image. */
export function drawDraftBackdrop(
  ctx: CanvasRenderingContext2D, width: number, height: number, stops: string[], theme: PosterOverlayTheme, lamp: boolean,
) {
  const gradient = ctx.createLinearGradient(width * 0.35, 0, width * 0.65, height);
  stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const tall = height / width > 1.5;
  const scale = (width / 270) * (tall ? 1 : 0.62);
  ctx.save();
  ctx.translate(tall ? width / 2 : width * 0.74, height * (tall ? 0.5 : 0.5));
  ctx.scale(scale, scale);
  ctx.globalAlpha = tall ? 0.32 : 0.2;
  ctx.strokeStyle = theme.headline;
  ctx.lineWidth = 1;
  for (const r of [44, 70, 98, 128]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -70, 11, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(Math.PI / 6);
  }
  if (lamp && tall) {
    ctx.globalAlpha = 1;
    ctx.translate(-135, -250);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill(new Path2D('M100 262h70c-3 20-17 30-35 30s-32-10-35-30z'));
    ctx.fillStyle = theme.headline;
    ctx.fill(new Path2D('M135 212c12 16 14 24 14 32a14 14 0 0 1-28 0c0-8 2-16 14-32z'));
  }
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export type CompositedExportInput = {
  imageUrl: string;
  ratio: ExportAspect;
  text: PosterOverlayText;
  theme: PosterOverlayTheme;
};

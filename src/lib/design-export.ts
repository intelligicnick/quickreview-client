import {
  drawPosterOverlay,
  themeOnPhoto,
  type CompositedExportInput,
  type PosterOverlayTheme,
} from './design-poster-overlay';

export type ExportAspect = '9:16' | '1:1' | '4:5';

export function exportSize(ratio: ExportAspect, longEdge = 1080): [number, number] {
  if (ratio === '1:1') return [longEdge, longEdge];
  if (ratio === '4:5') return [longEdge, Math.round((longEdge * 5) / 4)];
  return [longEdge, Math.round((longEdge * 16) / 9)];
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = url;
  });
}

let fontReady: Promise<unknown> | undefined;
/** Canvas text doesn't trigger web font loading by itself. Never hold up an export for long. */
export const loadPosterFont = () => (fontReady ??= Promise.race([
  Promise.all([400, 700].map((weight) => document.fonts?.load(`${weight} 40px 'Inter Variable'`, 'Aa₹'))).catch(() => undefined),
  new Promise((resolve) => window.setTimeout(resolve, 1500)),
]));

export function drawComposited(canvas: HTMLCanvasElement, img: HTMLImageElement, input: CompositedExportInput, edge = 1080) {
  const [width, height] = exportSize(input.ratio, edge);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);
  const scale = Math.max(width / img.width, height / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
  drawPosterOverlay(ctx, width, height, input.text, themeOnPhoto(input.theme), { photoBackground: true });
}

export async function compositedPosterBlob(input: CompositedExportInput): Promise<Blob> {
  const [img] = await Promise.all([loadImage(input.imageUrl), loadPosterFont()]);
  const canvas = document.createElement('canvas');
  drawComposited(canvas, img, input);
  // Synchronous encoding: toBlob waits for idle time, which can stall and outlast the click's user activation.
  const data = canvas.toDataURL('image/png').split(',')[1];
  if (!data) throw new Error('Export failed');
  const raw = atob(data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new Blob([bytes], { type: 'image/png' });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  // Safari needs the URL to outlive the click.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function downloadCompositedPoster(input: CompositedExportInput, filename: string): Promise<void> {
  downloadBlob(await compositedPosterBlob(input), filename);
}

export type { PosterOverlayTheme };

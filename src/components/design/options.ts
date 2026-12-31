import { formatInr } from '../../lib/crm/format';
import type { ExportAspect } from '../../lib/design-export';
import type { PosterOverlayText, PosterOverlayTheme } from '../../lib/design-poster-overlay';

export type PictureMode = 'photos' | 'design';
export type Template = 'sale' | 'festival' | 'cta' | 'hours' | 'new' | 'custom';
export type OfferKind = 'percent' | 'flat' | 'bogo' | 'addon';
export type AppliesTo = 'everything' | 'services';

export type Poster = {
  id: string;
  template: Template;
  pictureMode: PictureMode;
  prompt?: string | null;
  offerText: string | null;
  festival: string | null;
  aspectRatio: string;
  imageUrl: string;
  createdAt: string;
};

export type AspectOption = { id: ExportAspect; label: string; channel: string };

export type Hub = {
  designUnlocked: boolean;
  locationName: string;
  posters: Poster[];
  quota: { dailyUsed: number; dailyLimit: number; monthlyUsed: number; monthlyLimit: number };
  options: {
    pictureModes: Array<{ id: PictureMode; label: string; hint: string }>;
    aspectRatios: AspectOption[];
    imageProvider: string;
  };
};

export const DEFAULT_ASPECT_RATIOS: AspectOption[] = [
  { id: '9:16', label: 'Story 9:16', channel: 'WhatsApp Status · Instagram Stories' },
  { id: '1:1', label: 'Square 1:1', channel: 'Instagram · Facebook post' },
  { id: '4:5', label: 'Portrait 4:5', channel: 'Instagram feed' },
];

export const PURPOSES: { id: Template; label: string }[] = [
  { id: 'festival', label: 'Festival sale' },
  { id: 'sale', label: 'Everyday sale' },
  { id: 'new', label: 'New service' },
  { id: 'cta', label: 'Call now' },
  { id: 'hours', label: 'Hours / open now' },
  { id: 'custom', label: 'Custom' },
];

export const PICTURE_MODES: { id: PictureMode; label: string }[] = [
  { id: 'photos', label: 'Photo' },
  { id: 'design', label: 'Graphic' },
];

export const OFFERS: { id: OfferKind; label: string }[] = [
  { id: 'percent', label: '% off' },
  { id: 'flat', label: 'Flat ₹ off' },
  { id: 'bogo', label: 'Buy 1 get 1' },
  { id: 'addon', label: 'Free add-on' },
];

export const SCOPES: { id: AppliesTo; label: string }[] = [
  { id: 'everything', label: 'Everything' },
  { id: 'services', label: 'Select services' },
];

export const POSTER_TITLES: Record<Template, string> = {
  festival: 'Festival poster',
  sale: 'Sale poster',
  new: 'New service poster',
  cta: 'Call now poster',
  hours: 'Opening hours poster',
  custom: 'Custom poster',
};

export const DEFAULT_LINES: Partial<Record<Template, string>> = {
  cta: 'Call now to book',
  hours: 'Open today — walk in welcome',
  new: 'New service now available',
};

export const DEFAULT_LOOK: Record<Template, string> = {
  festival: 'festival-gold',
  sale: 'hot-sale',
  cta: 'night-glam',
  hours: 'clean',
  new: 'soft-spa',
  custom: 'clean',
};

export const hasOffer = (template: Template) => template === 'festival' || template === 'sale';

/* Poster artwork colours. These belong to the artwork, not the interface. */
export type PreviewTheme = PosterOverlayTheme & { stops: string[] };

function theme(stops: string[], ink: string, badgeBg: string, badgeText: string): PreviewTheme {
  return { stops, headline: ink, subhead: ink, scope: ink, footer: ink, badgeBg, badgeText };
}

export const cssGradient = ({ stops }: PreviewTheme) => `linear-gradient(165deg, ${stops.join(', ')})`;

const GOLD = theme(['#B98A18', '#7A5118', '#2A1808', '#120B04'], '#FFF6DC', '#F0BE3C', '#2A1808');

export const LOOKS: { id: string; label: string; hint: string; theme: PreviewTheme; swatch: string }[] = [
  { id: 'festival-gold', label: 'Festival gold', hint: 'Champagne, candlelight', theme: GOLD,
    swatch: 'linear-gradient(160deg,#C79A1E,#5B3A17 55%,#120B04)' },
  { id: 'hot-sale', label: 'Hot sale', hint: 'Burgundy, ivory',
    theme: theme(['#A82A3A', '#7A1424', '#4A0D17', '#2A070D'], '#FFF5F0', '#F5EBE3', '#7A1424'),
    swatch: 'linear-gradient(160deg,#7A1424,#A82A3A 45%,#E9DFD8)' },
  { id: 'night-glam', label: 'Night glam', hint: 'Midnight, silk',
    theme: theme(['#34308A', '#1F1D52', '#14132E', '#050509'], '#EEF2FF', '#C7D2FE', '#14132E'),
    swatch: 'linear-gradient(160deg,#34308A,#14132E 55%,#050509)' },
  { id: 'soft-spa', label: 'Soft spa', hint: 'Linen, blush',
    theme: theme(['#C9B8B2', '#E3D5D0', '#EFE6E3', '#F7F1EE'], '#292524', '#292524', '#FAF7F4'),
    swatch: 'linear-gradient(170deg,#C9B8B2,#EFE6E3)' },
  { id: 'clean', label: 'Clean', hint: 'Paper, ink',
    theme: theme(['#DAD6CB', '#ECE9E2', '#F7F6F2', '#FFFFFF'], '#1C1917', '#1C1917', '#FAFAF9'),
    swatch: 'linear-gradient(170deg,#DAD6CB,#F7F6F2)' },
  { id: 'royal', label: 'Royal', hint: 'Obsidian, gilt',
    theme: theme(['#6E5D36', '#2A261A', '#14140F', '#050505'], '#FEF9C3', '#D4B896', '#1C1917'),
    swatch: 'linear-gradient(150deg,#A08A54,#14140F 45%,#050505)' },
];

export const FESTIVALS = ['Diwali', 'Holi', 'Eid', 'Christmas', 'Ugadi', 'Onam', 'Pongal', 'Navratri', 'Ganesh Chaturthi'] as const;
export type FestivalName = (typeof FESTIVALS)[number];
export type FestivalChoice = FestivalName | 'Other';

const FESTIVAL_PACK: Record<FestivalName, { lookId: string; tagline: string; theme: PreviewTheme }> = {
  Diwali: { lookId: 'festival-gold', tagline: 'Glow up this diwali', theme: GOLD },
  Holi: { lookId: 'hot-sale', tagline: 'Celebrate in colour',
    theme: theme(['#F9A8D4', '#FEF3C7', '#BAE6FD', '#7DD3FC'], '#1C1917', '#1C1917', '#FAFAF9') },
  Eid: { lookId: 'royal', tagline: 'Warm wishes this Eid',
    theme: theme(['#0F8A63', '#065F46', '#064E3B', '#022C22'], '#ECFDF5', '#FCD34D', '#064E3B') },
  Christmas: { lookId: 'festival-gold', tagline: 'Season’s greetings',
    theme: theme(['#C62828', '#7F1D1D', '#14532D', '#0F172A'], '#FEF2F2', '#FFFFFF', '#B91C1C') },
  Ugadi: { lookId: 'festival-gold', tagline: 'Happy Ugadi',
    theme: theme(['#A3E635', '#D9F99D', '#FEF08A', '#FDE68A'], '#1A2E05', '#3F6212', '#FEF9C3') },
  Onam: { lookId: 'soft-spa', tagline: 'Happy Onam',
    theme: theme(['#FDE047', '#FEF9C3', '#ECFDF5', '#BBF7D0'], '#14532D', '#166534', '#FFFFFF') },
  Pongal: { lookId: 'festival-gold', tagline: 'Happy Pongal',
    theme: theme(['#FDBA74', '#FED7AA', '#FEF3C7', '#FCD34D'], '#431407', '#9A3412', '#FFF7ED') },
  Navratri: { lookId: 'festival-gold', tagline: 'Nine nights of joy',
    theme: theme(['#C2410C', '#7E22CE', '#3B1D6E', '#1E1B4B'], '#FFF7ED', '#FBBF24', '#1C1917') },
  'Ganesh Chaturthi': { lookId: 'festival-gold', tagline: 'Ganpati Bappa Morya',
    theme: theme(['#D9480F', '#C81E1E', '#991B1B', '#5C1F0E'], '#FFF7ED', '#FBBF24', '#7C2D12') },
};

const pack = (name: string) => (Object.hasOwn(FESTIVAL_PACK, name) ? FESTIVAL_PACK[name as FestivalName] : undefined);
const lookTheme = (id: string) => (LOOKS.find((item) => item.id === id) ?? LOOKS[0]).theme;

export const festivalLookId = (name: string) => pack(name)?.lookId ?? 'festival-gold';

export function resolveTheme(template: Template, festival: string, look?: string): PreviewTheme {
  if (look) return lookTheme(look);
  return (template === 'festival' && pack(festival)?.theme) || lookTheme(DEFAULT_LOOK[template] ?? 'clean');
}

const scopeText = (applies: AppliesTo) => (applies === 'everything' ? 'on everything' : 'on selected services');
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function offerCore(kind: OfferKind, value: number) {
  if (kind === 'percent') return `${value}% OFF`;
  if (kind === 'flat') return `${formatInr(value)} OFF`;
  return kind === 'bogo' ? 'Buy 1 Get 1' : 'Free add-on';
}

export function buildOfferLine(kind: OfferKind, value: number, applies: AppliesTo, extra?: string): string {
  return [offerCore(kind, value), scopeText(applies), extra?.trim()].filter(Boolean).join(' · ');
}

const HEADLINES: Record<Template, [string, string]> = {
  festival: ['YOUR STORY', 'Your custom poster'],
  sale: ['SALE', 'Limited-time deals'],
  new: ['NEW', 'Something new for you'],
  cta: ['CALL NOW', 'Book your slot today'],
  hours: ['OPEN NOW', 'We’re open — visit us'],
  custom: ['YOUR STORY', 'Your custom poster'],
};

/** Builds poster text from the saved offer line, so drafts and history render the same way. */
export function posterText(
  template: Template, festival: string, offer: string, businessName: string | null, phone: string | null,
): PosterOverlayText {
  const [headline, subhead] = template === 'festival' && festival
    ? [festival.toUpperCase(), pack(festival)?.tagline ?? `Special ${festival} offers`]
    : HEADLINES[template] ?? HEADLINES.custom;
  const base = { headline, subhead, businessName, phone };
  if (!hasOffer(template)) return { ...base, badge: (offer || 'Offer').toUpperCase(), scope: '' };
  const [core, scope = '', ...extra] = offer.split(' · ');
  return { ...base, badge: core.toUpperCase() || 'OFFER', scope: capitalize(scope), extra: extra.join(' · ') };
}

export const asAspect = (ratio: string): ExportAspect => (ratio === '1:1' || ratio === '4:5' ? ratio : '9:16');

export type Draft = {
  template: Template;
  look: string;
  moodOverride: boolean;
  picture: PictureMode;
  aspectRatio: ExportAspect;
  festival: FestivalChoice;
  customFestival: string;
  offerKind: OfferKind;
  offerValue: number;
  appliesTo: AppliesTo;
  customLine: string;
  prompt: string;
  includeBusinessName: boolean;
  includePhone: boolean;
  businessName: string;
  phoneNumber: string;
};

export const festivalOf = (d: Draft) => (d.festival === 'Other' ? d.customFestival.trim() : d.festival);

export function composeOffer(d: Draft): string {
  if (d.template === 'custom') return d.prompt.trim();
  if (hasOffer(d.template)) return buildOfferLine(d.offerKind, d.offerValue, d.appliesTo, d.customLine);
  return d.customLine.trim() || DEFAULT_LINES[d.template] || '';
}

export const draftTheme = (d: Draft) =>
  d.template === 'festival' && !d.moodOverride && d.festival !== 'Other' ? resolveTheme('festival', d.festival) : lookTheme(d.look);

/** Loads a saved poster's choices back into the form. */
export function draftFromPoster(d: Draft, p: Poster): Draft {
  const offer = p.offerText ?? '';
  const next: Draft = {
    ...d, template: p.template, picture: p.pictureMode, aspectRatio: asAspect(p.aspectRatio),
    look: DEFAULT_LOOK[p.template] ?? 'clean', moodOverride: false, customLine: '',
  };
  if (p.template === 'festival' && p.festival) {
    const known = FESTIVALS.find((f) => f === p.festival);
    Object.assign(next, { festival: known ?? 'Other', customFestival: known ? '' : p.festival, look: festivalLookId(p.festival) });
  }
  if (p.template === 'custom') return { ...next, prompt: p.prompt ?? offer };
  if (!hasOffer(p.template)) return { ...next, customLine: offer === DEFAULT_LINES[p.template] ? '' : offer };
  const [core, scope = '', ...extra] = offer.split(' · ');
  const value = Number(core.replace(/[^\d]/g, '')) || d.offerValue;
  const offerKind: OfferKind = core.includes('%') ? 'percent' : core.includes('₹') ? 'flat' : /buy 1/i.test(core) ? 'bogo' : 'addon';
  return { ...next, offerKind, offerValue: value, appliesTo: scope.includes('selected') ? 'services' : 'everything', customLine: extra.join(' · ') };
}

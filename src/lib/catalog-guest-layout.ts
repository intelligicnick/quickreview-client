export type CatalogGuestLayout = 'list' | 'tile';

/** Horizontal featured row in tile catalogue. */
export const featuredTileScrollerClass =
  'mt-2 flex gap-2 overflow-x-auto overscroll-x-contain pb-1 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export const featuredTileCardClass = 'w-40 shrink-0 snap-start';

export const guestListClass = (layout: CatalogGuestLayout) =>
  layout === 'tile' ? 'mt-2 grid grid-cols-2 gap-2' : 'divide-y divide-line';

import { Package } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { formatInr } from '../../lib/crm/format';
import { marketplaceDimensionBadge, marketplaceImageSrc } from '../../lib/marketplace-image';
import { Alert, Button, EmptyState, ErrorState, LoadingState, Segmented, StatusPill, useIsMobile } from '../ui';
import { CheckoutDialog } from './CheckoutDialog';
import { HardwareOrders } from './HardwareOrders';
import { ProductPhotoFrame } from './MarketplaceProductPhoto';
import { errorText, StateFrame } from './shared';
import type { Hub, Product } from './types';

function groupByCategory({ categories, products }: Hub) {
  const groups = [...categories, { id: '__other', name: 'Other' }].map((category) => ({
    ...category,
    products: products.filter((p) => (p.categoryId ?? '__other') === category.id),
  }));
  return groups.filter((group) => group.products.length > 0);
}

type ItemProps = { product: Product; onOrder: (product: Product) => void };

function ProductCard({ product, onOrder }: ItemProps) {
  const size = marketplaceDimensionBadge(product.dimensions);
  return (
    <li className="flex min-w-0 flex-col gap-3.5 rounded-xl border border-line bg-white p-4">
      <ProductPhotoFrame product={product} className="h-[220px]" />
      <div className="flex-1">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 text-[15px]/[22px] font-semibold">{product.name}</h3>
          {size && <StatusPill variant="neutral" label={size} className="max-w-[50%] whitespace-normal!" />}
        </div>
        {product.description && <p className="text-[13px]/[19px] text-muted">{product.description}</p>}
      </div>
      <div className="flex items-center gap-3">
        <p className="flex-1 text-lg/[26px] font-semibold tabular-nums">{formatInr(product.priceInr)}</p>
        <Button aria-label={`Order now: ${product.name}`} onClick={() => onOrder(product)}>Order now</Button>
      </div>
    </li>
  );
}

function ProductRow({ product, onOrder }: ItemProps) {
  const caption = marketplaceDimensionBadge(product.dimensions)
    ?? product.description
    ?? (marketplaceImageSrc(product.imageUrl, product.name) ? null : 'Photo coming soon');
  return (
    <li className="flex items-center gap-3 px-4 py-3.5">
      <ProductPhotoFrame product={product} thumb className="h-[84px] w-14" />
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">{product.name}</h3>
        {caption && <p className="line-clamp-2 text-[13px]/[19px] text-muted">{caption}</p>}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        <p className="text-right font-semibold tabular-nums">{formatInr(product.priceInr)}</p>
        <Button size="sm" className="px-4!" aria-label={`Order ${product.name}`} onClick={() => onOrder(product)}>Order</Button>
      </div>
    </li>
  );
}

export function MarketplaceHardware({ locationId }: { locationId: string }) {
  const mobile = useIsMobile();
  const [hub, setHub] = useState<Hub | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState('all');
  const [checkout, setCheckout] = useState<Product | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const path = `/api/locations/${locationId}/marketplace`;

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    api<Hub>(path)
      .then((data) => !cancelled && setHub(data))
      .catch((err) => !cancelled && setLoadError(errorText(err, 'Could not load marketplace')));
    return () => {
      cancelled = true;
    };
  }, [path, attempt]);

  const groups = useMemo(() => (hub ? groupByCategory(hub) : []), [hub]);

  if (!hub) {
    return (
      <StateFrame>
        {loadError
          ? <ErrorState title="Marketplace didn’t load" description={loadError} onRetry={() => setAttempt((n) => n + 1)} />
          : <LoadingState label="Loading marketplace" rows={4} />}
      </StateFrame>
    );
  }

  const all = groups.flatMap((group) => group.products);
  const visible = groups.find((group) => group.id === filter)?.products ?? all;
  const filters = groups.length > 0 && (
    <Segmented
      aria-label="Product category"
      variant={mobile ? 'chips' : 'track'}
      value={filter}
      onChange={setFilter}
      options={[{ id: 'all', label: `All ${all.length}` }, ...groups.map((g) => ({ id: g.id, label: `${g.name} ${g.products.length}` }))]}
    />
  );
  const startCheckout = (product: Product) => {
    setMessage(null);
    setCheckout(product);
  };

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {message && <Alert variant="success">{message}</Alert>}
      {refreshFailed && <Alert variant="warning">Your order was placed, but the order list couldn’t refresh. Reload the page to see it.</Alert>}

      <section className="flex flex-col gap-4 md:gap-6" aria-labelledby="catalogue-title">
        {mobile ? (
          <>
            <h2 id="catalogue-title" className="sr-only">Catalogue</h2>
            {filters}
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-[1_1_300px]">
              <h2 id="catalogue-title" className="text-base/[23px] font-semibold">Catalogue</h2>
              <p className="text-[13px]/[19px] text-muted">Every QR links to your live QuickReview, QuickPick or QuickConnect page</p>
            </div>
            {filters}
          </div>
        )}
        {visible.length === 0 ? (
          <EmptyState icon={<Package />} title="No products yet" description="Standees and NFC cards will show up here once they’re available." />
        ) : mobile ? (
          <ul role="list" className="ui-list overflow-hidden rounded-xl border border-line bg-white">
            {visible.map((product) => <ProductRow key={product.id} product={product} onOrder={startCheckout} />)}
          </ul>
        ) : (
          <ul role="list" className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-4 xl:grid-cols-[repeat(auto-fill,minmax(250px,1fr))]">
            {visible.map((product) => <ProductCard key={product.id} product={product} onOrder={startCheckout} />)}
          </ul>
        )}
      </section>

      <HardwareOrders orders={hub.orders} mobile={mobile} />

      {checkout && (
        <CheckoutDialog
          locationId={locationId}
          product={checkout}
          onClose={() => setCheckout(null)}
          onPlaced={(text) => {
            setCheckout(null);
            setMessage(text);
            window.scrollTo({ top: 0 });
            api<Hub>(path).then(
              (data) => { setHub(data); setRefreshFailed(false); },
              () => setRefreshFailed(true),
            );
          }}
        />
      )}
    </div>
  );
}

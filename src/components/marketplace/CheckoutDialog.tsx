import { useState } from 'react';
import { api } from '../../lib/api';
import { formatInr } from '../../lib/crm/format';
import { marketplaceDimensionBadge } from '../../lib/marketplace-image';
import { Alert, Button, Dialog, Field, useIsMobile } from '../ui';
import { ProductPhotoFrame } from './MarketplaceProductPhoto';
import { errorText, useDiscardGuard } from './shared';
import type { Product } from './types';

type Provider = 'UPI' | 'CASH';

export function CheckoutDialog({ locationId, product, onClose, onPlaced }: {
  locationId: string;
  product: Product;
  onClose: () => void;
  onPlaced: (message: string) => void;
}) {
  const mobile = useIsMobile();
  const [phone, setPhone] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [designName, setDesignName] = useState(product.name);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  const qty = Number(quantity);
  const phoneError = phone.trim().length < 6 ? 'Enter a phone number we can reach you on.' : undefined;
  const qtyError = Number.isInteger(qty) && qty >= 1 && qty <= 20 ? undefined : 'Choose between 1 and 20.';
  const dirty = phone.trim() !== '' || quantity !== '1' || designName !== product.name;
  const guard = useDiscardGuard(dirty, onClose);
  const size = marketplaceDimensionBadge(product.dimensions);

  async function placeOrder(provider: Provider) {
    setChecked(true);
    if (phoneError || qtyError || busy) return;
    setBusy(provider);
    setError(null);
    try {
      const result = await api<{ message: string }>(`/api/locations/${locationId}/marketplace/orders`, {
        method: 'POST',
        body: { productId: product.id, phoneNumber: phone.trim(), quantity: qty, designName: designName.trim() || undefined, provider },
      });
      onPlaced(result.message);
    } catch (err) {
      setError(errorText(err, 'Your order wasn’t placed. Try again.'));
      setBusy(null);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={guard.requestClose}
        busy={busy !== null}
        title="Place your order"
        footer={
          <>
            <Button variant="secondary" disabled={busy !== null} loading={busy === 'CASH'} onClick={() => void placeOrder('CASH')}>
              {busy === 'CASH' ? 'Placing…' : 'Pay in cash'}
            </Button>
            <Button disabled={busy !== null} loading={busy === 'UPI'} onClick={() => void placeOrder('UPI')}>
              {busy === 'UPI' ? 'Placing…' : 'Pay via UPI'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 pt-3">
          <div className="flex items-center gap-3">
            <ProductPhotoFrame product={product} thumb className="h-[84px] w-14" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{product.name}</p>
              <p className="text-[13px]/[19px] text-muted">{[size, `${formatInr(product.priceInr)} each`].filter(Boolean).join(' · ')}</p>
              {product.description && <p className="text-[13px]/[19px] text-muted">{product.description}</p>}
            </div>
          </div>
          <div className="grid grid-cols-[1fr_104px] items-start gap-3">
            <Field label="Contact phone" type="tel" autoComplete="tel" placeholder="+91" maxLength={32} required data-autofocus={mobile ? undefined : true}
              disabled={busy !== null} value={phone} onChange={(e) => setPhone(e.target.value)} error={checked ? phoneError : undefined} />
            <Field label="Quantity" type="number" inputMode="numeric" min={1} max={20} required
              disabled={busy !== null} value={quantity} onChange={(e) => setQuantity(e.target.value)} error={checked ? qtyError : undefined} />
          </div>
          <Field label="Name on print (optional)" maxLength={120} disabled={busy !== null}
            value={designName} onChange={(e) => setDesignName(e.target.value)} />
          <div className="rounded-lg bg-paper px-3.5 py-3">
            <p className="flex items-center justify-between font-semibold text-ink">
              <span>Total</span>
              <span className="text-lg/[26px] tabular-nums">{qtyError ? '–' : formatInr(product.priceInr * qty)}</span>
            </p>
            <p className="mt-1 text-[13px]/[19px] text-body">Pay by UPI or cash. We start production once our team confirms your payment.</p>
          </div>
          {error && <Alert variant="error">{error}</Alert>}
        </div>
      </Dialog>
      {guard.confirm}
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../../lib/api';
import { GuestPlanBlocked, guestPlanBlockFromApiError, type GuestPlanBlockReason } from '../../components/GuestPlanBlocked';
import { BrandMark } from '../../components/BrandMark';
import { MenuGuestPoweredBy } from '../../components/menu/MenuGuestPoweredBy';
import { Alert, ErrorState, LoadingState } from '../../components/ui';
import { MenuGuestPreview, type GuestCategory } from '../../components/menu/MenuGuestPreview';
import { MenuGuestRevisitCard } from '../../components/menu/MenuGuestRevisitCard';
import { MenuGuestVisitOverlay } from '../../components/menu/MenuGuestVisitOverlay';
import { MenuGuestAssistance } from '../../components/menu/MenuGuestAssistance';
import { categoriesWithGuestVisibleItems } from '../../lib/menu-pricing';
import type { CatalogGuestLayout } from '../../lib/catalog-guest-layout';
import type { MenuCombo } from '../../lib/menu-combos';
import type { MenuHours } from '../../lib/location-hours';
import { normalizeMobile } from '../../lib/normalize-mobile';
import { revisitGuestWallet, type RevisitCheckInResult } from '../../lib/revisit-check-in';
import { clearStoreGuestSession, readStoreGuestSession, type StoreGuestSession } from '../../lib/store-guest-session';
import { fetchPublicTableContext } from '../../lib/restaurant/api';
import { applyCustomerMenuManifest } from '../../lib/pwa';
import { CustomerMenuInstallHint } from '../../components/PwaInstallBanner';

type PublicMenu = {
  quickRevisitPath?: string | null;
  revisitCode?: string | null;
  revisitCustomerNameMode?: 'optional' | 'required' | null;
  catalogBannerUrl?: string | null;
  locationName: string;
  address: string | null;
  phone: string | null;
  hours?: MenuHours;
  copy: {
    pageTitle: string;
    showVegBadge: boolean;
    guestBrowse?: boolean;
    featuredTabLabel?: string;
    comboTabLabel?: string;
    unavailableSectionLabel?: string;
    unavailableItemLabel?: string;
  };
  priceVariantScope?: 'category' | 'product';
  menuCartEnabled?: boolean;
  catalogGuestLayout?: CatalogGuestLayout;
  combos?: MenuCombo[];
  categories: GuestCategory[];
  unavailableCategories?: GuestCategory[];
};

const loading = <div className="merchant-theme mx-auto min-h-dvh max-w-lg bg-white pt-8"><LoadingState label="Loading menu" rows={6} /></div>;

export function MenuPage() {
  const { slug = '' } = useParams();
  const [searchParams] = useSearchParams();
  const tableToken = searchParams.get('t');
  const [table, setTable] = useState<{ slug: string; token: string; label?: string; assistance?: boolean }>();
  const context = table?.slug === slug && table.token === tableToken ? table : undefined;
  const tableLabel = context?.label;
  const [menu, setMenu] = useState<PublicMenu | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planBlock, setPlanBlock] = useState<GuestPlanBlockReason | null>(null);
  const [guestSession, setGuestSession] = useState<StoreGuestSession | null>(null);
  const [revisitData, setRevisitData] = useState<RevisitCheckInResult | null>(null);
  const [visitOpen, setVisitOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!slug || !tableToken) {
      setTable(undefined);
      return;
    }
    let cancelled = false;
    void fetchPublicTableContext(slug, tableToken)
      .then((ctx) => {
        if (!cancelled) setTable({ slug, token: tableToken, label: ctx.table?.label, assistance: ctx.assistanceEnabled });
      })
      .catch(() => {
        if (!cancelled) setTable({ slug, token: tableToken });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, tableToken]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await api<PublicMenu>(`/api/public/menu/${encodeURIComponent(slug)}`, { auth: false });
        if (!cancelled) {
          setMenu(data);
          setError(null);
          setPlanBlock(null);
        }
      } catch (err) {
        if (!cancelled) {
          setPlanBlock(guestPlanBlockFromApiError(err));
          setError(err instanceof ApiError ? err.message : 'This menu is not available');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  useEffect(() => {
    if (!menu?.revisitCode) return;
    let cancelled = false;
    void (async () => {
      const saved = readStoreGuestSession(slug);
      if (!saved) return;
      const normalized = normalizeMobile(saved.mobile);
      if (!normalized.ok) {
        clearStoreGuestSession(slug);
        return;
      }
      try {
        const dashboard = await revisitGuestWallet(menu.revisitCode!, saved.mobile);
        if (!cancelled) {
          setGuestSession(saved);
          setRevisitData(dashboard);
        }
      } catch {
        if (!cancelled) clearStoreGuestSession(slug);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [menu?.revisitCode, slug]);

  const categories = useMemo(() => (menu ? categoriesWithGuestVisibleItems(menu.categories) : []), [menu]);
  const unavailable = useMemo(() => menu?.unavailableCategories ?? [], [menu]);
  const orderOpen = Boolean(menu?.hours?.openNow ?? true);

  useEffect(() => {
    if (!slug) return;
    applyCustomerMenuManifest(slug.toLowerCase(), menu?.locationName);
  }, [menu?.locationName, slug]);

  if (planBlock) return <GuestPlanBlocked reason={planBlock} detail={error} />;
  if (!menu && !error) return loading;
  if (!menu) {
    return (
      <div className="merchant-theme flex min-h-dvh flex-col items-center justify-center bg-white px-4">
        <BrandMark />
        <ErrorState title="This menu isn’t available" description={error} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />
      </div>
    );
  }

  return (
    <div className="merchant-theme min-h-dvh bg-white">
      <MenuGuestPreview
        locationName={menu.locationName} address={menu.address} phone={menu.phone} hours={menu.hours}
        copy={{ ...menu.copy, unavailableItem: menu.copy.unavailableItemLabel }}
        categories={categories} unavailableCategories={unavailable} unavailableSectionLabel={menu.copy.unavailableSectionLabel}
        priceVariantScope={menu.priceVariantScope} featuredTabLabel={menu.copy.featuredTabLabel} comboTabLabel={menu.copy.comboTabLabel}
        combos={menu.combos} catalogBannerUrl={menu.catalogBannerUrl} catalogGuestLayout={menu.catalogGuestLayout ?? 'list'}
        slug={slug}
        menuCartEnabled={Boolean(menu.menuCartEnabled && orderOpen && (!tableToken || tableLabel))}
        live={{
          tableToken, tableLabel, guestMobile: guestSession?.mobile, guestName: guestSession?.name,
          revisitData,
          top: <>
            <CustomerMenuInstallHint />
            {tableToken && !tableLabel && (
              <Alert variant="warning" className="mb-3">{context ? 'Couldn’t verify this table. Scan its current QR code or ask a staff member.' : 'Checking your table…'}</Alert>
            )}
            {tableLabel && <p className="mb-3 rounded-lg bg-paper px-3 py-2 text-center text-sm">Table <span className="font-semibold">{tableLabel}</span></p>}
            {menu.revisitCode && (
              <div className="mt-2 mb-4">
                <MenuGuestRevisitCard data={revisitData} onOpen={() => setVisitOpen(true)} />
              </div>
            )}
          </>,
          footer: <MenuGuestPoweredBy />,
        }} />
      {tableToken && tableLabel && context?.assistance ? <MenuGuestAssistance slug={slug} tableToken={tableToken} /> : null}
      {visitOpen && menu.revisitCode && (
        <MenuGuestVisitOverlay
          slug={slug}
          businessName={menu.locationName}
          bannerImageUrl={menu.catalogBannerUrl}
          revisitCode={menu.revisitCode}
          customerNameMode={menu.revisitCustomerNameMode ?? 'optional'}
          initialResult={revisitData}
          onClose={() => setVisitOpen(false)}
          onSession={(session, revisit) => { setGuestSession(session); setRevisitData(revisit); }}
        />
      )}
    </div>
  );
}
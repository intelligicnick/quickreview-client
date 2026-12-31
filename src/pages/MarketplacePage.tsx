import { MapPin, Package, Puzzle, Store } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { MarketplaceHardware } from '../components/marketplace/MarketplaceHardware';
import { MarketplaceMyPlugins } from '../components/marketplace/MarketplaceMyPlugins';
import { MarketplacePluginStore } from '../components/marketplace/MarketplacePluginStore';
import { StateFrame } from '../components/marketplace/shared';
import { PageHeader } from '../components/PageHeader';
import { EmptyState, LoadingState, Segmented, Tabs, useIsMobile } from '../components/ui';
import { useLocationContext } from '../lib/location-context';

type MarketplaceSection = 'hardware' | 'plugins' | 'my-plugins';

function parseSection(raw: string | null): MarketplaceSection {
  if (raw === 'plugins' || raw === 'my-plugins') return raw;
  return 'hardware';
}

export function MarketplacePage() {
  const { selected, loading } = useLocationContext();
  const mobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = parseSection(searchParams.get('section'));
  const goTo = (id: MarketplaceSection) => setSearchParams({ section: id }, { replace: true });

  return (
    <div>
      <PageHeader
        title="Marketplace"
        mobileTitle="Marketplace"
        description={`Standees, plugins and add-ons for ${selected ? selected.name : 'your location'}`}
      />
      <div className="flex flex-col gap-4 max-md:pt-1 md:mt-6 md:gap-6">
        {!selected ? (
          loading ? <StateFrame><LoadingState label="Loading marketplace" /></StateFrame> : (
            <EmptyState icon={<MapPin />} title="Select a location" description="Choose a location to browse the marketplace." />
          )
        ) : (
          <>
            {mobile ? (
              <Segmented
                aria-label="Marketplace sections"
                className="w-full [&>button]:flex-1"
                value={section}
                onChange={goTo}
                options={[
                  { id: 'hardware', label: 'Standees' },
                  { id: 'plugins', label: 'Plugins' },
                  { id: 'my-plugins', label: 'My plugins' },
                ]}
              />
            ) : (
              <Tabs
                aria-label="Marketplace sections"
                value={section}
                onChange={goTo}
                items={[
                  { id: 'hardware', label: 'Standees and hardware', icon: <Package /> },
                  { id: 'plugins', label: 'Plugin store', icon: <Store /> },
                  { id: 'my-plugins', label: 'My plugins', icon: <Puzzle /> },
                ]}
              />
            )}
            {section === 'hardware' && <MarketplaceHardware key={selected.id} locationId={selected.id} />}
            {section === 'plugins' && <MarketplacePluginStore key={selected.businessId} onManage={() => goTo('my-plugins')} />}
            {section === 'my-plugins' && <MarketplaceMyPlugins key={selected.id} onBrowseStore={() => goTo('plugins')} />}
          </>
        )}
      </div>
    </div>
  );
}

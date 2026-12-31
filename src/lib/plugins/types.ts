export type PluginConfigField = {
  key: string;
  label: string;
  type: 'string' | 'boolean' | 'color' | 'textarea';
  default?: string | boolean;
  maxLength?: number;
  scope?: 'business' | 'location';
  placeholder?: string;
};

export type PluginListing = {
  category: string;
  iconUrl?: string | null;
  screenshotUrls?: string[];
  developer?: string;
  version?: string;
  requiredPermissions?: string[];
  configSchema?: { fields: PluginConfigField[] };
  pricing?: { kind: 'free' | 'planCodes' | 'businessAllowList' };
  eligibleBusinessCategories?: string[];
  moduleCatalog?: { id: string; name: string; planCodes?: string[] }[];
};

export type PluginModuleCatalogEntry = { id: string; name: string; planCodes?: string[] };

export type StorePlugin = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  longDescription?: string | null;
  listing: PluginListing;
  installed: boolean;
  installationStatus: string | null;
  version: string | null;
  pricing: { kind: string };
};

export type MyPlugin = {
  slug: string;
  pluginId: string;
  name: string;
  shortDescription: string;
  iconUrl: string | null;
  status: string;
  config: Record<string, unknown>;
  configSchema: { fields: PluginConfigField[] };
  publicationStatus: string;
  globallyDisabled: boolean;
  version: string | null;
};

export type QrAppearanceContrib = {
  kind: 'qr-appearance';
  fgColor: string;
  bgColor: string;
  showCenterLogo: boolean;
  logoUrl: string | null;
};

export type WhatsappShareContrib = {
  kind: 'whatsapp-share';
  label: string;
  href: string;
  slug?: string;
};

export type PluginContribRow = (QrAppearanceContrib | WhatsappShareContrib) & { slug?: string };
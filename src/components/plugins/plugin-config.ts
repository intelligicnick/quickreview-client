import type { MyPlugin } from '../../lib/plugins/types';

export type Config = Record<string, unknown>;

const isObject = (v: unknown): v is Config => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Some plugins store `group.key` fields as nested objects. */
function nested(config: Config, key: string) {
  const dot = key.indexOf('.');
  if (dot < 0 || key in config) return null;
  const group = key.slice(0, dot);
  const inner = config[group];
  return isObject(inner) ? { group, inner, name: key.slice(dot + 1) } : null;
}

const byLocation = (config: Config) => (isObject(config.byLocation) ? (config.byLocation as Record<string, Config>) : {});

export function readConfig({ config, configSchema }: MyPlugin, locationId: string): Config {
  const merged = { ...config, ...byLocation(config)[locationId] };
  const values: Config = {};
  for (const { key, default: fallback } of configSchema.fields) {
    const path = nested(merged, key);
    const value = (path ? path.inner[path.name] : merged[key]) ?? fallback;
    if (value !== undefined) values[key] = value;
  }
  return values;
}

export function writeConfig({ config, configSchema }: MyPlugin, locationId: string, values: Config): Config {
  const { byLocation: _, ...business } = config;
  const local: Config = {};
  for (const { key, scope } of configSchema.fields) {
    if (values[key] === undefined) continue;
    const path = nested(config, key);
    if (scope === 'location') local[key] = values[key];
    else if (path) business[path.group] = { ...(business[path.group] as Config), [path.name]: values[key] };
    else business[key] = values[key];
  }
  if (!configSchema.fields.some((f) => f.scope === 'location')) return business;
  return { ...business, byLocation: { ...byLocation(config), [locationId]: local } };
}

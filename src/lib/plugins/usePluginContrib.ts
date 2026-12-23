import { useEffect, useState } from 'react';
import { api } from '../api';
import type { PluginContribRow } from './types';

/** Lazy contrib fetch for merchant surfaces only — no-op when businessId missing. */
export function usePluginContrib(
  businessId: string | null | undefined,
  surface: string,
  locationId: string | null | undefined,
): PluginContribRow[] {
  const [rows, setRows] = useState<PluginContribRow[]>([]);

  useEffect(() => {
    if (!businessId) {
      setRows([]);
      return;
    }
    let cancelled = false;
    const qs = new URLSearchParams({ surface });
    if (locationId) qs.set('locationId', locationId);
    void api<PluginContribRow[]>(`/api/businesses/${businessId}/plugins/contrib?${qs}`)
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, surface, locationId]);

  return rows;
}
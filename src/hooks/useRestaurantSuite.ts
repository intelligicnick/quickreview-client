import { useEffect, useState } from 'react';
import { fetchRestaurantStatus, type RestaurantSuiteStatus } from '../lib/restaurant/api';

export function useRestaurantSuite(locationId: string | null) {
  const [status, setStatus] = useState<RestaurantSuiteStatus | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailedId(null);
    setStatus(null);
    if (!locationId) return;
    let cancelled = false;
    void fetchRestaurantStatus(locationId)
      .then((s) => { if (!cancelled) setStatus(s); })
      .catch(() => { if (!cancelled) setFailedId(locationId); });
    return () => { cancelled = true; };
  }, [locationId, attempt]);

  const current = status?.locationId === locationId ? status : null;
  const failed = Boolean(locationId && failedId === locationId);
  return {
    status: current, active: Boolean(current?.active), failed,
    loading: Boolean(locationId && !current && !failed),
    retry: () => setAttempt((n) => n + 1),
  };
}

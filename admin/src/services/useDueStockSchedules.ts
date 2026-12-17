/**
 * Applies due scheduled stock changes while an admin product screen is open.
 * Runs on load/refresh and when the next schedule becomes due (the scheduled Cloud Function does the same server-side).
 * Returns the current clock tick so callers can derive effective values for display.
 */

import { useEffect, useRef, useState } from 'react';
import type { Product } from '../types';
import { getEffectiveStock, msUntilNextSchedule, nextScheduleAt } from './stockSchedule';
import { applyDueStockSchedules } from './stockScheduleService';

export function useDueStockSchedules(products: Product[]): Date {
  const [now, setNow] = useState(() => new Date());
  const applyingIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const p of products) {
      // Also run for a missing/stale scheduler index (e.g. schedules created before it existed); the transaction repairs it.
      const needsSync = (p.nextStockScheduleAt ?? null) !== nextScheduleAt(p.stockSchedules);
      if ((getEffectiveStock(p, now).due.length === 0 && !needsSync) || applyingIds.current.has(p.id)) continue;
      applyingIds.current.add(p.id);
      applyDueStockSchedules(p.id)
        .catch((err: unknown) => {
          console.error('Scheduled stock apply failed:', err instanceof Error ? err.message : err);
        })
        .finally(() => applyingIds.current.delete(p.id));
    }
  }, [products, now]);

  useEffect(() => {
    const wait = msUntilNextSchedule(products, new Date());
    if (wait === null) return;
    // setTimeout caps at ~24.8 days; the effect re-arms after each tick.
    const timer = setTimeout(() => setNow(new Date()), Math.min(wait + 500, 2_147_000_000));
    return () => clearTimeout(timer);
  }, [products, now]);

  return now;
}

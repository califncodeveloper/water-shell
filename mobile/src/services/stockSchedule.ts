/**
 * Water Shell — Scheduled stock changes (read-side derivation only).
 *
 * Admins schedule signed unit deltas on the product document (`stockSchedules`).
 * A due delta may not yet be written to `stock`/`stockStatus` (the admin screens and the
 * scheduled function write it, up to ~15 minutes late); readers derive the effective values here so the catalog,
 * cart and checkout agree with the admin panel and the payment backend.
 *
 * Keep in sync with admin/src/services/stockSchedule.ts and
 * functions/services/stockSchedule.js (parity: tests/stock_schedule.test.mjs).
 */

import type { Product, StockSchedule } from '@/types';

type StockStatus = Product['stockStatus'];

interface StockFields {
  stock?: number;
  stockStatus: StockStatus;
  stockSchedules?: StockSchedule[];
}

/** Same thresholds as the admin Inventory screen: 0 → out, 1–15 → limited, else in stock. */
export const LIMITED_STOCK_THRESHOLD = 15;

export function stockStatusForUnits(units: number): StockStatus {
  if (units <= 0) return 'out_of_stock';
  if (units <= LIMITED_STOCK_THRESHOLD) return 'limited';
  return 'in_stock';
}

export function withEffectiveStock<T extends StockFields>(product: T, now: Date = new Date()): T {
  const schedules = Array.isArray(product.stockSchedules) ? product.stockSchedules : [];
  const due = schedules.filter((s) => {
    const at = Date.parse(s.effectiveAt);
    return Number.isFinite(at) && at <= now.getTime();
  });
  if (due.length === 0 || typeof product.stock !== 'number') return product;
  const units = Math.max(0, product.stock + due.reduce((sum, s) => sum + s.delta, 0));
  return { ...product, stock: units, stockStatus: stockStatusForUnits(units) };
}

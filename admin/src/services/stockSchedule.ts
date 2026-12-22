/**
 * Water Shell Admin — Scheduled stock changes (pure logic, no Firestore).
 *
 * Schedules live on the product document as `stockSchedules` (pending only).
 * Each schedule is a signed unit delta that becomes effective at `effectiveAt`.
 * Due deltas are derived on read, and materialised by the admin screens (open/refresh/timer)
 * and, once deployed, by the scheduled Cloud Function (functions/services/scheduledJobs.js).
 * `nextStockScheduleAt` (earliest pending time) lets that function query only products with due work.
 *
 * Keep in sync with mobile/src/services/stockSchedule.ts and
 * functions/services/stockSchedule.js (parity is covered by tests/stock_schedule.test.mjs).
 */

export type StockStatus = 'in_stock' | 'out_of_stock' | 'limited';

export interface StockSchedule {
  id: string;
  /** Signed whole units added to `stock` when the schedule becomes effective. */
  delta: number;
  /** ISO-8601 timestamp when the change takes effect. */
  effectiveAt: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockFields {
  stock?: number;
  stockStatus: StockStatus;
  stockSchedules?: StockSchedule[];
  nextStockScheduleAt?: string | null;
}

/** Existing Inventory thresholds: 0 → out of stock, 1–15 → limited, otherwise in stock. */
export const LIMITED_STOCK_THRESHOLD = 15;

export function stockStatusForUnits(units: number): StockStatus {
  if (units <= 0) return 'out_of_stock';
  if (units <= LIMITED_STOCK_THRESHOLD) return 'limited';
  return 'in_stock';
}

function isDue(schedule: StockSchedule, now: Date): boolean {
  const at = Date.parse(schedule.effectiveAt);
  return Number.isFinite(at) && at <= now.getTime();
}

export interface EffectiveStock {
  stock: number | undefined;
  stockStatus: StockStatus;
  due: StockSchedule[];
  pending: StockSchedule[];
}

/**
 * Derive the stock a reader should see at `now`.
 * Without due schedules, the stored values are returned unchanged (preserves manual status overrides).
 * Products without a recorded unit count are never adjusted (no invented baseline).
 */
export function getEffectiveStock(product: StockFields, now: Date = new Date()): EffectiveStock {
  const schedules = Array.isArray(product.stockSchedules) ? product.stockSchedules : [];
  const due = schedules.filter((s) => isDue(s, now));
  const pending = schedules.filter((s) => !isDue(s, now));
  if (due.length === 0 || typeof product.stock !== 'number') {
    return { stock: product.stock, stockStatus: product.stockStatus, due: [], pending: schedules };
  }
  const units = Math.max(0, product.stock + due.reduce((sum, s) => sum + s.delta, 0));
  return { stock: units, stockStatus: stockStatusForUnits(units), due, pending };
}

/** Product as a reader should see it at `now` (same shape, stock fields adjusted). */
export function withEffectiveStock<T extends StockFields>(product: T, now: Date = new Date()): T {
  const eff = getEffectiveStock(product, now);
  if (eff.due.length === 0) return product;
  return { ...product, stock: eff.stock, stockStatus: eff.stockStatus };
}

/** Earliest pending effective time (ISO), or null. Stored as `nextStockScheduleAt`. */
export function nextScheduleAt(schedules: StockSchedule[] | undefined): string | null {
  let best: number | null = null;
  for (const s of schedules ?? []) {
    const at = Date.parse(s.effectiveAt);
    if (Number.isFinite(at) && (best === null || at < best)) best = at;
  }
  return best === null ? null : new Date(best).toISOString();
}

export function validateScheduleInput(
  input: { delta: number; effectiveAt: string },
  now: Date = new Date()
): string | null {
  if (!Number.isInteger(input.delta) || input.delta === 0) return 'Units must be a whole number other than 0.';
  if (Math.abs(input.delta) > 100000) return 'Units change is too large.';
  const at = Date.parse(input.effectiveAt);
  if (!Number.isFinite(at)) return 'Choose a valid effective date and time.';
  if (at <= now.getTime()) return 'Effective time must be in the future. Use the immediate stock edit for changes now.';
  return null;
}

export function addSchedule(list: StockSchedule[] | undefined, schedule: StockSchedule): StockSchedule[] {
  const current = list ?? [];
  if (current.some((s) => s.id === schedule.id)) throw new Error('Schedule already exists.');
  return [...current, schedule];
}

/** Reschedule/edit a still-pending schedule. Throws if it was already applied, cancelled or became due. */
export function updateSchedule(
  list: StockSchedule[] | undefined,
  id: string,
  patch: { delta: number; effectiveAt: string; note?: string },
  now: Date = new Date()
): StockSchedule[] {
  const current = list ?? [];
  const existing = current.find((s) => s.id === id);
  if (!existing) throw new Error('This schedule was already applied or cancelled.');
  if (isDue(existing, now)) throw new Error('This schedule is already due and will be applied; it can no longer be edited.');
  return current.map((s) => {
    if (s.id !== id) return s;
    const note = patch.note || s.note;
    // Firestore rejects `undefined`, so only include note when present.
    return { id: s.id, createdAt: s.createdAt, delta: patch.delta, effectiveAt: patch.effectiveAt, updatedAt: now.toISOString(), ...(note ? { note } : {}) };
  });
}

export function cancelSchedule(list: StockSchedule[] | undefined, id: string, now: Date = new Date()): StockSchedule[] {
  const current = list ?? [];
  const existing = current.find((s) => s.id === id);
  if (!existing) throw new Error('This schedule was already applied or cancelled.');
  if (isDue(existing, now)) throw new Error('This schedule is already due and will be applied; it can no longer be cancelled.');
  return current.filter((s) => s.id !== id);
}

/** Materialise due schedules: returns the stored fields to write, or null when nothing is due. */
export function applyDueSchedules(
  product: StockFields,
  now: Date = new Date()
): { stock: number; stockStatus: StockStatus; stockSchedules: StockSchedule[]; appliedCount: number } | null {
  const eff = getEffectiveStock(product, now);
  if (eff.due.length === 0 || typeof eff.stock !== 'number') return null;
  return { stock: eff.stock, stockStatus: eff.stockStatus, stockSchedules: eff.pending, appliedCount: eff.due.length };
}

/**
 * Immediate admin edit. The admin saw (and typed over) the effective stock, which already
 * included any due-but-unmaterialised schedules, so those are superseded rather than re-applied.
 * Future schedules stay pending and add on top when they become due.
 */
export function applyImmediateStock(
  product: StockFields,
  units: number,
  now: Date = new Date()
): { stock: number; stockStatus: StockStatus; stockSchedules: StockSchedule[]; supersededCount: number } {
  if (!Number.isInteger(units) || units < 0) throw new Error('Stock must be a whole number of 0 or more.');
  const eff = getEffectiveStock({ ...product, stock: product.stock ?? 0 }, now);
  return { stock: units, stockStatus: stockStatusForUnits(units), stockSchedules: eff.pending, supersededCount: eff.due.length };
}

/** Milliseconds until the next pending schedule becomes due, or null if none. */
export function msUntilNextSchedule(products: StockFields[], now: Date = new Date()): number | null {
  let next: number | null = null;
  for (const p of products) {
    for (const s of p.stockSchedules ?? []) {
      const at = Date.parse(s.effectiveAt);
      if (Number.isFinite(at) && at > now.getTime() && (next === null || at < next)) next = at;
    }
  }
  return next === null ? null : next - now.getTime();
}

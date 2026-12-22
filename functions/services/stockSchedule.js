/**
 * Water Shell Functions — Scheduled stock derivation (read-side only).
 *
 * Mirrors admin/src/services/stockSchedule.ts and mobile/src/services/stockSchedule.ts
 * (parity: tests/stock_schedule.test.mjs). Cart validation derives effective stock on every call;
 * scheduledJobs.js writes due schedules into the product on the scheduled run.
 */

const LIMITED_STOCK_THRESHOLD = 15;

function stockStatusForUnits(units) {
  if (units <= 0) return 'out_of_stock';
  if (units <= LIMITED_STOCK_THRESHOLD) return 'limited';
  return 'in_stock';
}

function withEffectiveStock(product, now = new Date()) {
  const schedules = Array.isArray(product.stockSchedules) ? product.stockSchedules : [];
  const due = schedules.filter((s) => {
    const at = Date.parse(s.effectiveAt);
    return Number.isFinite(at) && at <= now.getTime();
  });
  if (due.length === 0 || typeof product.stock !== 'number') return product;
  const units = Math.max(0, product.stock + due.reduce((sum, s) => sum + s.delta, 0));
  return { ...product, stock: units, stockStatus: stockStatusForUnits(units) };
}

/** Earliest pending effective time (ISO) or null. Stored as products.nextStockScheduleAt so the scheduler can query due work. */
function nextScheduleAt(schedules) {
  let best = null;
  for (const s of Array.isArray(schedules) ? schedules : []) {
    const at = Date.parse(s.effectiveAt);
    if (Number.isFinite(at) && (best === null || at < best)) best = at;
  }
  return best === null ? null : new Date(best).toISOString();
}

/**
 * Materialise due schedules (same rules as admin/src/services/stockSchedule.ts applyDueSchedules).
 * Returns null when nothing is due or the product has no recorded unit count (no invented baseline).
 */
function applyDueSchedules(product, now = new Date()) {
  const schedules = Array.isArray(product.stockSchedules) ? product.stockSchedules : [];
  const isDue = (s) => {
    const at = Date.parse(s.effectiveAt);
    return Number.isFinite(at) && at <= now.getTime();
  };
  const due = schedules.filter(isDue);
  if (due.length === 0 || typeof product.stock !== 'number') return null;
  const stock = Math.max(0, product.stock + due.reduce((sum, s) => sum + s.delta, 0));
  return { stock, stockStatus: stockStatusForUnits(stock), stockSchedules: schedules.filter((s) => !isDue(s)), appliedCount: due.length };
}

module.exports = { LIMITED_STOCK_THRESHOLD, stockStatusForUnits, withEffectiveStock, nextScheduleAt, applyDueSchedules };

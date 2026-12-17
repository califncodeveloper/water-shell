/**
 * Water Shell Functions — the single scheduled job's work (Firestore glue).
 *
 * Runs from the `processScheduledWork` scheduled function every 15 minutes (Asia/Kolkata), so work can be
 * delayed by up to roughly one interval. Every step is bounded, claimed in transactions, and safe if two
 * runs overlap or one is repeated. A failing step is recorded and the others still run.
 */

const smsJobs = require('./smsJobs');
const { applyDueSchedules, nextScheduleAt } = require('./stockSchedule');

const errorCodeOf = (err) => (err && err.code ? String(err.code) : 'error');

/**
 * Write due stock schedules into stock/stockStatus. Finds work through products.nextStockScheduleAt
 * (earliest pending time, kept in sync by every admin write), so it never scans the catalogue.
 * The transaction re-reads the product, so a schedule cancelled/rescheduled or an immediate admin edit that
 * landed first is respected, and a stale index is corrected instead of applied.
 */
async function applyDueStockSchedules(db, { now = () => new Date(), limit = 100 } = {}) {
  const snap = await db.collection('products').where('nextStockScheduleAt', '<=', now().toISOString()).limit(limit).get();
  const counts = { applied: 0, unchanged: 0, errors: 0 };

  for (const doc of snap.docs) {
    try {
      const applied = await db.runTransaction(async (tx) => {
        const fresh = await tx.get(doc.ref);
        if (!fresh.exists) return false;
        const product = fresh.data();
        const t = now();
        const result = applyDueSchedules(product, t);
        if (result) {
          const { appliedCount, ...fields } = result;
          void appliedCount;
          tx.update(doc.ref, { ...fields, nextStockScheduleAt: nextScheduleAt(fields.stockSchedules), updatedAt: t.toISOString() });
          return true;
        }
        const next = nextScheduleAt(product.stockSchedules);
        if ((product.nextStockScheduleAt ?? null) !== next) tx.update(doc.ref, { nextStockScheduleAt: next });
        return false;
      });
      counts[applied ? 'applied' : 'unchanged'] += 1;
    } catch (err) {
      console.warn(`[Scheduler] Stock schedule failed to apply (${errorCodeOf(err)})`);
      counts.errors += 1;
    }
  }
  return counts;
}

async function runScheduledWork(db, opts = {}) {
  const steps = [
    ['reminders', () => smsJobs.processDueReminders(db, opts)],
    ['outbox', () => smsJobs.processOutbox(db, opts)], // after reminders so newly queued messages go out in the same run
    ['stock', () => applyDueStockSchedules(db, opts)],
  ];
  const summary = {};
  for (const [name, step] of steps) {
    try {
      summary[name] = await step();
    } catch (err) {
      console.error(`[Scheduler] ${name} step failed (${errorCodeOf(err)})`);
      summary[name] = { error: errorCodeOf(err) };
    }
  }
  return summary;
}

module.exports = { applyDueStockSchedules, runScheduledWork };

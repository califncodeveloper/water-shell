/**
 * Scheduled stock changes: effective-date behaviour, reschedule/cancel, multiple schedules,
 * immediate-edit supersession, and admin/mobile/backend parity.
 * Run: node --test tests/stock_schedule.test.mjs   (Node ≥ 22.18 strips TS types natively)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as adminLogic from '../admin/src/services/stockSchedule.ts';
import * as mobileLogic from '../mobile/src/services/stockSchedule.ts';

const require = createRequire(import.meta.url);
const backendLogic = require('../functions/services/stockSchedule.js');

const T0 = new Date('2026-12-09T10:00:00.000Z');
const at = (hours) => new Date(T0.getTime() + hours * 3600_000).toISOString();
const schedule = (id, delta, hoursFromT0) => ({ id, delta, effectiveAt: at(hoursFromT0), createdAt: T0.toISOString(), updatedAt: T0.toISOString() });
const product = (stock, schedules, stockStatus = adminLogic.stockStatusForUnits(stock)) => ({ id: 'p1', stock, stockStatus, stockSchedules: schedules });

describe('effective stock', () => {
  it('does not count incoming units before the effective time', () => {
    const p = product(0, [schedule('a', 40, 24)]);
    const eff = adminLogic.getEffectiveStock(p, T0);
    assert.equal(eff.stock, 0);
    assert.equal(eff.stockStatus, 'out_of_stock');
    assert.equal(eff.pending.length, 1);
  });

  it('counts them once the effective time has passed and recomputes status with existing thresholds', () => {
    const p = product(0, [schedule('a', 40, 24)]);
    const eff = adminLogic.getEffectiveStock(p, new Date(at(24)));
    assert.equal(eff.stock, 40);
    assert.equal(eff.stockStatus, 'in_stock');
    assert.equal(adminLogic.getEffectiveStock(product(0, [schedule('a', 15, 1)]), new Date(at(2))).stockStatus, 'limited');
  });

  it('applies only the due subset when several schedules exist, and never goes negative', () => {
    const p = product(10, [schedule('a', 5, 1), schedule('b', -30, 2), schedule('c', 100, 48)]);
    assert.equal(adminLogic.getEffectiveStock(p, new Date(at(1.5))).stock, 15);
    const later = adminLogic.getEffectiveStock(p, new Date(at(3)));
    assert.equal(later.stock, 0);
    assert.equal(later.stockStatus, 'out_of_stock');
    assert.deepEqual(later.pending.map((s) => s.id), ['c']);
  });

  it('keeps a manual stockStatus override when nothing is due', () => {
    const p = product(50, [schedule('a', 5, 24)], 'limited');
    assert.equal(adminLogic.withEffectiveStock(p, T0), p);
  });

  it('never invents a baseline for products without a recorded unit count', () => {
    const p = { id: 'p1', stockStatus: 'in_stock', stockSchedules: [schedule('a', 5, -1)] };
    assert.equal(adminLogic.getEffectiveStock(p, T0).stock, undefined);
    assert.equal(adminLogic.getEffectiveStock(p, T0).stockStatus, 'in_stock');
  });
});

describe('reschedule / cancel / apply', () => {
  it('rejects schedules in the past and zero deltas', () => {
    assert.match(adminLogic.validateScheduleInput({ delta: 5, effectiveAt: at(-1) }, T0), /future/);
    assert.match(adminLogic.validateScheduleInput({ delta: 0, effectiveAt: at(1) }, T0), /whole number/);
    assert.equal(adminLogic.validateScheduleInput({ delta: 5, effectiveAt: at(1) }, T0), null);
  });

  it('reschedules a pending schedule and moves its effect', () => {
    const list = adminLogic.updateSchedule([schedule('a', 20, 24)], 'a', { delta: 25, effectiveAt: at(72) }, T0);
    const p = product(0, list);
    assert.equal(adminLogic.getEffectiveStock(p, new Date(at(25))).stock, 0);
    assert.equal(adminLogic.getEffectiveStock(p, new Date(at(72))).stock, 25);
    assert.equal('note' in list[0], false, 'no undefined note field (Firestore rejects undefined)');
  });

  it('cancels a pending schedule so it never applies', () => {
    const list = adminLogic.cancelSchedule([schedule('a', 20, 24), schedule('b', 5, 24)], 'a', T0);
    assert.equal(adminLogic.getEffectiveStock(product(0, list), new Date(at(30))).stock, 5);
  });

  it('refuses to edit or cancel a schedule that is already due or gone', () => {
    const due = [schedule('a', 20, -1)];
    assert.throws(() => adminLogic.cancelSchedule(due, 'a', T0), /already due/);
    assert.throws(() => adminLogic.updateSchedule(due, 'a', { delta: 1, effectiveAt: at(5) }, T0), /already due/);
    assert.throws(() => adminLogic.cancelSchedule([], 'a', T0), /already applied or cancelled/);
  });

  it('materialising due schedules is idempotent (second run finds nothing)', () => {
    const p = product(10, [schedule('a', 20, -1), schedule('b', 5, 24)]);
    const first = adminLogic.applyDueSchedules(p, T0);
    assert.deepEqual({ stock: first.stock, applied: first.appliedCount, remaining: first.stockSchedules.map((s) => s.id) }, { stock: 30, applied: 1, remaining: ['b'] });
    assert.equal(adminLogic.applyDueSchedules({ ...p, ...first }, T0), null);
  });

  it('an immediate edit supersedes due-but-unapplied schedules (no stale double count)', () => {
    const p = product(10, [schedule('a', 20, -1), schedule('b', 5, 24)]);
    // Admin saw effective 30, physically counted 28 and saved it.
    const result = adminLogic.applyImmediateStock(p, 28, T0);
    assert.equal(result.supersededCount, 1);
    assert.equal(result.stock, 28);
    // Future schedule still adds on top later.
    assert.equal(adminLogic.getEffectiveStock({ ...p, ...result }, new Date(at(24))).stock, 33);
  });

  it('reports time until the next pending schedule', () => {
    assert.equal(adminLogic.msUntilNextSchedule([product(1, [schedule('a', 1, 2), schedule('b', 1, 1)])], T0), 3600_000);
    assert.equal(adminLogic.msUntilNextSchedule([product(1, [])], T0), null);
  });
});

describe('admin / mobile / backend parity', () => {
  const cases = [
    product(0, [schedule('a', 40, 24)]),
    product(10, [schedule('a', 5, -1), schedule('b', -30, -0.5), schedule('c', 100, 48)]),
    product(16, [schedule('a', -1, -1)]),
    product(50, [], 'limited'),
    { id: 'x', stockStatus: 'in_stock', stockSchedules: [schedule('a', 3, -1)] },
  ];
  for (const [i, p] of cases.entries()) {
    it(`case ${i} matches across implementations`, () => {
      for (const now of [T0, new Date(at(30)), new Date(at(60))]) {
        const expected = adminLogic.withEffectiveStock(p, now);
        const pick = (x) => ({ stock: x.stock, stockStatus: x.stockStatus });
        assert.deepEqual(pick(mobileLogic.withEffectiveStock(p, now)), pick(expected));
        assert.deepEqual(pick(backendLogic.withEffectiveStock(p, now)), pick(expected));
      }
    });
  }

  it('uses the same limited threshold everywhere', () => {
    assert.equal(adminLogic.LIMITED_STOCK_THRESHOLD, 15);
    assert.equal(mobileLogic.LIMITED_STOCK_THRESHOLD, 15);
    assert.equal(backendLogic.LIMITED_STOCK_THRESHOLD, 15);
  });
});

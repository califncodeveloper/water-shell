/**
 * The single scheduled job: due reminders, outbox retries and due stock schedules.
 * Covers idempotency/overlap safety, bounds, no-credential safety, step isolation, stock
 * conflicts (cancel / reschedule / immediate edit / overlap) and the deployed function wiring.
 * Offline: in-memory Firestore (tests/helpers/fakeFirestore.mjs, transactions serialised) and mocked senders.
 * Run: node --test tests/scheduled_work.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { FakeFirestore } from './helpers/fakeFirestore.mjs';
import * as adminStock from '../admin/src/services/stockSchedule.ts';
import * as mobileStock from '../mobile/src/services/stockSchedule.ts';

const require = createRequire(import.meta.url);
const { getSmsConfig } = require('../functions/services/smsProvider.js');
const smsJobs = require('../functions/services/smsJobs.js');
const scheduledJobs = require('../functions/services/scheduledJobs.js');

const NOW = new Date('2026-12-10T06:00:00.000Z'); // 11:30 IST, 2026-12-10
const clock = () => NOW;
const at = (hours) => new Date(NOW.getTime() + hours * 3600_000).toISOString();
const UNCONFIGURED = getSmsConfig({});
const CONFIGURED = getSmsConfig({ SMS_PROVIDER: 'textbee', TEXTBEE_API_KEY: 'k', TEXTBEE_DEVICE_ID: 'd' });

// ─── reminders + outbox ────────────────────────────────────────────

const reminderSeed = () => ({
  'legacy_customers/lc_1': { name: 'A', phone: '+919876543210', smsConsent: true, smsOptOut: false },
  'legacy_customers/lc_2': { name: 'B', phone: '+919876543211', smsConsent: false, smsOptOut: false },
  'sms_reminders/legacy_customer_lc_1_filter_change': {
    subjectType: 'legacy_customer', subjectId: 'lc_1', type: 'filter_change', status: 'active', anchorDate: '2026-06-01', nextDueDate: '2026-09-01',
  },
  'sms_reminders/legacy_customer_lc_2_filter_change': {
    subjectType: 'legacy_customer', subjectId: 'lc_2', type: 'filter_change', status: 'active', anchorDate: '2026-06-01', nextDueDate: '2026-09-01',
  },
});

const countingSender = (reply = { ok: true, providerMessageId: 'b1' }) => {
  const sent = [];
  const fn = async (m) => { sent.push(m); return typeof reply === 'function' ? reply(m) : reply; };
  fn.sent = sent;
  return fn;
};

describe('scheduled run: reminders and outbox', () => {
  it('without credentials: queues the reminder, keeps it as not_configured, loses nothing, sends nothing', async () => {
    const db = new FakeFirestore(reminderSeed());
    const sendFn = countingSender();
    const summary = await scheduledJobs.runScheduledWork(db, { now: clock, config: UNCONFIGURED, sendFn });

    assert.equal(summary.reminders.queued, 1);
    assert.deepEqual(summary.outbox, { not_configured: 1 });
    assert.equal(sendFn.sent.length, 0);
    const [key] = db.keys('sms_outbox/');
    assert.equal(db.data(key).status, 'not_configured');
    assert.equal(db.data(key).attempts, 0);

    // A later run with still no credentials changes nothing and does not duplicate the message.
    await scheduledJobs.runScheduledWork(db, { now: clock, config: UNCONFIGURED, sendFn });
    assert.equal(db.keys('sms_outbox/').length, 1);
    assert.equal(db.data(key).status, 'not_configured');
  });

  it('once configured, the same message is delivered by a later run', async () => {
    const db = new FakeFirestore(reminderSeed());
    await scheduledJobs.runScheduledWork(db, { now: clock, config: UNCONFIGURED });
    const sendFn = countingSender();
    const summary = await scheduledJobs.runScheduledWork(db, { now: clock, config: CONFIGURED, sendFn });
    assert.deepEqual(summary.outbox, { sent: 1 });
    assert.equal(sendFn.sent.length, 1);
    assert.equal(sendFn.sent[0].kind, 'filter_change_reminder');
    assert.deepEqual(sendFn.sent[0].vars, ['2026-09-01']);
  });

  it('sends each message exactly once when runs repeat or overlap', async () => {
    const db = new FakeFirestore(reminderSeed());
    const sendFn = countingSender();
    const opts = { now: clock, config: CONFIGURED, sendFn };
    await Promise.all([scheduledJobs.runScheduledWork(db, opts), scheduledJobs.runScheduledWork(db, opts), scheduledJobs.runScheduledWork(db, opts)]);
    await scheduledJobs.runScheduledWork(db, opts);
    assert.equal(sendFn.sent.length, 1);
    assert.equal(db.keys('sms_outbox/').length, 1);
    assert.equal(db.data('sms_reminders/legacy_customer_lc_1_filter_change').nextDueDate, '2027-03-01');
  });

  it('retries a retryable failure on later runs and stops at the attempt limit', async () => {
    const db = new FakeFirestore(reminderSeed());
    const sendFn = countingSender({ ok: false, errorCode: 'http_503', retryable: true });
    for (let i = 0; i < 6; i += 1) await scheduledJobs.runScheduledWork(db, { now: clock, config: CONFIGURED, sendFn });
    assert.equal(sendFn.sent.length, 3);
    const msg = db.data(db.keys('sms_outbox/')[0]);
    assert.equal(msg.status, 'failed');
    assert.equal(msg.retryable, false);
  });

  it('does not retry a non-retryable failure or re-send a message left "sending"', async () => {
    const db = new FakeFirestore({
      'sms_outbox/permanent': { kind: 'filter_change_reminder', to: '+919876543210', message: 'm', status: 'failed', retryable: false, attempts: 1 },
      'sms_outbox/inflight': { kind: 'filter_change_reminder', to: '+919876543210', message: 'm', status: 'sending', attempts: 1 },
      'sms_outbox/sent': { kind: 'filter_change_reminder', to: '+919876543210', message: 'm', status: 'sent', attempts: 1 },
    });
    const sendFn = countingSender();
    await scheduledJobs.runScheduledWork(db, { now: clock, config: CONFIGURED, sendFn });
    assert.equal(sendFn.sent.length, 0);
  });

  it('only reads work that can progress, so permanently failed messages never starve retries', async () => {
    const seed = {};
    for (let i = 0; i < 30; i += 1) {
      seed[`sms_outbox/dead${String(i).padStart(2, '0')}`] = { kind: 'filter_change_reminder', to: '+919876543210', message: 'm', status: 'failed', retryable: false, attempts: 3 };
    }
    seed['sms_outbox/zz-fresh'] = { kind: 'filter_change_reminder', to: '+919876543210', message: 'm', status: 'queued', attempts: 0 };
    const db = new FakeFirestore(seed);
    const sendFn = countingSender();
    const counts = await smsJobs.processOutbox(db, { limit: 3, now: clock, config: CONFIGURED, sendFn });
    assert.deepEqual(counts, { sent: 1 });
    assert.equal(db.data('sms_outbox/zz-fresh').status, 'sent');
  });

  it('parks unfixable reminders as blocked so later runs stop re-reading them', async () => {
    const db = new FakeFirestore(reminderSeed());
    const first = await scheduledJobs.runScheduledWork(db, { now: clock, config: UNCONFIGURED });
    assert.deepEqual(first.reminders.skipReasons, { no_consent: 1 });
    assert.equal(db.data('sms_reminders/legacy_customer_lc_2_filter_change').status, 'blocked');
    const second = await scheduledJobs.runScheduledWork(db, { now: clock, config: UNCONFIGURED });
    assert.equal(second.reminders.skipped, 0, 'blocked reminder is no longer scanned');
    assert.equal(second.reminders.queued, 0);
  });

  it('respects the per-run message limit and the time budget', async () => {
    const seed = {};
    for (let i = 0; i < 5; i += 1) seed[`sms_outbox/q${i}`] = { kind: 'filter_change_reminder', to: '+919876543210', message: 'm', status: 'queued', attempts: 0 };
    const limited = new FakeFirestore(seed);
    assert.deepEqual(await smsJobs.processOutbox(limited, { limit: 2, now: clock, config: CONFIGURED, sendFn: countingSender() }), { sent: 2 });

    const expired = new FakeFirestore(seed);
    const sendFn = countingSender();
    assert.deepEqual(await smsJobs.processOutbox(expired, { budgetMs: -1, now: clock, config: CONFIGURED, sendFn }), {});
    assert.equal(sendFn.sent.length, 0);
  });

  it('one failing step or item does not stop the rest of the run', async () => {
    class BrokenOutboxDb extends FakeFirestore {
      collection(name) {
        if (name === 'sms_outbox') throw Object.assign(new Error('boom: sensitive detail'), { code: 'unavailable' });
        return super.collection(name);
      }
    }
    const db = new BrokenOutboxDb({
      ...reminderSeed(),
      'products/p1': { stock: 5, stockStatus: 'limited', stockSchedules: [{ id: 's', delta: 20, effectiveAt: at(-1) }], nextStockScheduleAt: at(-1) },
    });
    const summary = await scheduledJobs.runScheduledWork(db, { now: clock, config: CONFIGURED, sendFn: countingSender() });
    assert.deepEqual(summary.outbox, { error: 'unavailable' });
    assert.equal(summary.stock.applied, 1);
    assert.equal(db.data('products/p1').stock, 25);
  });
});

// ─── stock schedules ───────────────────────────────────────────────

const sched = (id, delta, hours) => ({ id, delta, effectiveAt: at(hours), createdAt: at(-48), updatedAt: at(-48) });
const product = (stock, schedules, extra = {}) => ({
  stock,
  stockStatus: adminStock.stockStatusForUnits(stock),
  stockSchedules: schedules,
  nextStockScheduleAt: adminStock.nextScheduleAt(schedules),
  active: true,
  ...extra,
});
const stockOf = (db, id) => (({ stock, stockStatus }) => ({ stock, stockStatus }))(db.data(`products/${id}`));

describe('scheduled run: stock schedules', () => {
  it('applies due schedules, keeps future ones pending, and matches what catalog/cart/checkout derive', async () => {
    const before = product(10, [sched('a', 20, -2), sched('b', -5, -1), sched('c', 100, 48)]);
    const db = new FakeFirestore({ 'products/p1': before });

    const derived = mobileStock.withEffectiveStock(before, NOW); // what the app showed before the server wrote anything
    const counts = await scheduledJobs.applyDueStockSchedules(db, { now: clock });

    assert.deepEqual(counts, { applied: 1, unchanged: 0, errors: 0 });
    const after = db.data('products/p1');
    assert.deepEqual({ stock: after.stock, stockStatus: after.stockStatus }, { stock: derived.stock, stockStatus: derived.stockStatus });
    assert.deepEqual({ stock: after.stock, stockStatus: after.stockStatus }, { stock: 25, stockStatus: 'in_stock' });
    assert.deepEqual(after.stockSchedules.map((s) => s.id), ['c']);
    assert.equal(after.nextStockScheduleAt, at(48));
    // The app derives the same value after the write (no double counting).
    assert.equal(mobileStock.withEffectiveStock(after, NOW).stock, 25);
  });

  it('never applies a schedule before its effective time and only queries products with due work', async () => {
    const db = new FakeFirestore({
      'products/future': product(0, [sched('a', 40, 24)]),
      'products/none': product(7, []),
      'products/legacy': { stock: 3, stockStatus: 'limited' }, // no schedules, no index
    });
    const counts = await scheduledJobs.applyDueStockSchedules(db, { now: clock });
    assert.deepEqual(counts, { applied: 0, unchanged: 0, errors: 0 });
    assert.deepEqual(stockOf(db, 'future'), { stock: 0, stockStatus: 'out_of_stock' });
  });

  it('clamps at zero and recomputes the status with the shared thresholds', async () => {
    const db = new FakeFirestore({
      'products/drop': product(10, [sched('a', -50, -1)]),
      'products/limited': product(0, [sched('a', 15, -1)]),
      'products/full': product(0, [sched('a', 16, -1)]),
    });
    await scheduledJobs.applyDueStockSchedules(db, { now: clock });
    assert.deepEqual(stockOf(db, 'drop'), { stock: 0, stockStatus: 'out_of_stock' });
    assert.deepEqual(stockOf(db, 'limited'), { stock: 15, stockStatus: 'limited' });
    assert.deepEqual(stockOf(db, 'full'), { stock: 16, stockStatus: 'in_stock' });
  });

  it('is idempotent across repeated and overlapping runs (no double application)', async () => {
    const db = new FakeFirestore({ 'products/p1': product(10, [sched('a', 20, -1)]) });
    const results = await Promise.all([
      scheduledJobs.applyDueStockSchedules(db, { now: clock }),
      scheduledJobs.applyDueStockSchedules(db, { now: clock }),
      scheduledJobs.applyDueStockSchedules(db, { now: clock }),
    ]);
    assert.equal(results.reduce((n, r) => n + r.applied, 0), 1);
    await scheduledJobs.applyDueStockSchedules(db, { now: clock });
    assert.equal(db.data('products/p1').stock, 30);
    assert.equal(db.data('products/p1').nextStockScheduleAt, null);
  });

  it('a cancelled schedule is never applied; the stale index is corrected', async () => {
    const original = product(10, [sched('a', 20, -1)]);
    // Admin cancelled it: schedules emptied via the admin logic, but suppose the index write lagged (stale past value).
    const cancelled = { ...original, stockSchedules: adminStock.cancelSchedule([sched('a', 20, 1)], 'a', NOW) };
    const db = new FakeFirestore({ 'products/p1': { ...cancelled, nextStockScheduleAt: at(-1) } });
    const counts = await scheduledJobs.applyDueStockSchedules(db, { now: clock });
    assert.deepEqual(counts, { applied: 0, unchanged: 1, errors: 0 });
    assert.equal(db.data('products/p1').stock, 10);
    assert.equal(db.data('products/p1').nextStockScheduleAt, null);
  });

  it('a rescheduled-to-later schedule is not applied early; the stale index is corrected', async () => {
    const list = adminStock.updateSchedule([sched('a', 20, 1)], 'a', { delta: 20, effectiveAt: at(72) }, NOW);
    const db = new FakeFirestore({ 'products/p1': { stock: 10, stockStatus: 'limited', stockSchedules: list, nextStockScheduleAt: at(-1) } });
    await scheduledJobs.applyDueStockSchedules(db, { now: clock });
    assert.equal(db.data('products/p1').stock, 10);
    assert.equal(db.data('products/p1').nextStockScheduleAt, at(72));
  });

  it('an immediate admin edit that lands first is not overwritten by the stale due schedule', async () => {
    const stored = product(10, [sched('due', 20, -1), sched('later', 5, 24)]); // effective stock is 30, "due" not yet written
    // Admin typed 28 over the displayed effective value; the admin transaction supersedes the due schedule.
    const edit = adminStock.applyImmediateStock(stored, 28, NOW);
    const afterEdit = { ...stored, stock: edit.stock, stockStatus: edit.stockStatus, stockSchedules: edit.stockSchedules };
    afterEdit.nextStockScheduleAt = adminStock.nextScheduleAt(afterEdit.stockSchedules);
    const db = new FakeFirestore({ 'products/p1': afterEdit });

    await scheduledJobs.applyDueStockSchedules(db, { now: clock });
    assert.equal(db.data('products/p1').stock, 28, 'the due +20 must not be added on top of the newer manual count');
    assert.deepEqual(db.data('products/p1').stockSchedules.map((s) => s.id), ['later']);
  });

  it('the server applying first leaves the later admin edit as the final value', async () => {
    const stored = product(10, [sched('due', 20, -1)]);
    const db = new FakeFirestore({ 'products/p1': stored });
    await scheduledJobs.applyDueStockSchedules(db, { now: clock });
    const current = db.data('products/p1');
    const edit = adminStock.applyImmediateStock(current, 28, NOW); // admin saw 30 (now stored) and counted 28
    assert.equal(edit.supersededCount, 0);
    assert.equal(edit.stock, 28);
  });

  it('admin and server agree on the scheduler index and on applying due schedules', () => {
    const { nextScheduleAt, applyDueSchedules } = require('../functions/services/stockSchedule.js');
    const cases = [
      [], [sched('a', 1, 5)], [sched('a', 1, 5), sched('b', 1, 2)], [sched('a', 1, -1), sched('b', 1, 9)], [{ id: 'x', delta: 1, effectiveAt: 'not-a-date' }],
    ];
    for (const list of cases) {
      assert.equal(nextScheduleAt(list), adminStock.nextScheduleAt(list));
      const p = { stock: 10, stockStatus: 'limited', stockSchedules: list };
      const server = applyDueSchedules(p, NOW);
      const admin = adminStock.applyDueSchedules(p, NOW);
      assert.deepEqual(server, admin);
    }
    assert.equal(nextScheduleAt(undefined), null);
    assert.equal(applyDueSchedules({ stockStatus: 'in_stock', stockSchedules: [sched('a', 1, -1)] }, NOW), null, 'no invented baseline');
  });

  it('does not fail the run for a product with due schedules but no recorded unit count', async () => {
    const db = new FakeFirestore({ 'products/p1': { stockStatus: 'in_stock', stockSchedules: [sched('a', 5, -1)], nextStockScheduleAt: at(-1) } });
    const counts = await scheduledJobs.applyDueStockSchedules(db, { now: clock });
    assert.deepEqual(counts, { applied: 0, unchanged: 1, errors: 0 });
    assert.equal(db.data('products/p1').stock, undefined);
  });
});

// ─── deployed function wiring ──────────────────────────────────────

const FUNCTIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'functions');
const hasDeps = existsSync(path.join(FUNCTIONS_DIR, 'node_modules', 'firebase-functions'));

function endpointsFor(smsProvider) {
  const script = `
    const f = require('./index.js');
    const out = {};
    for (const n of ['processScheduledWork','processSmsQueue','onServiceBookingCreated','onServiceBookingUpdated']) {
      const e = f[n].__endpoint;
      out[n] = { schedule: e.scheduleTrigger && e.scheduleTrigger.schedule, timeZone: e.scheduleTrigger && e.scheduleTrigger.timeZone,
                 maxInstances: e.maxInstances, secrets: (e.secretEnvironmentVariables || []).map((s) => s.key).sort() };
    }
    console.log('@@' + JSON.stringify(out));`;
  const stdout = execFileSync(process.execPath, ['-e', script], {
    cwd: FUNCTIONS_DIR,
    env: { ...process.env, GCLOUD_PROJECT: 'demo-test', SMS_PROVIDER: smsProvider },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  return JSON.parse(stdout.split('\n').find((l) => l.startsWith('@@')).slice(2));
}

describe('deployed function wiring', { skip: !hasDeps && 'functions/node_modules not installed' }, () => {
  it('one scheduled job: every 15 minutes in Asia/Kolkata, single instance', () => {
    const e = endpointsFor('msg91').processScheduledWork;
    assert.equal(e.schedule, '*/15 * * * *');
    assert.equal(e.timeZone, 'Asia/Kolkata');
    assert.equal(e.maxInstances, 1);
  });

  it('binds only the selected provider’s secrets to every function that sends', () => {
    const cases = { msg91: ['MSG91_AUTHKEY'], textbee: ['TEXTBEE_API_KEY', 'TEXTBEE_DEVICE_ID'], '': [] };
    for (const [provider, secrets] of Object.entries(cases)) {
      const eps = endpointsFor(provider);
      for (const fn of ['processScheduledWork', 'processSmsQueue', 'onServiceBookingCreated']) {
        assert.deepEqual(eps[fn].secrets, secrets, `${fn} with SMS_PROVIDER='${provider}'`);
      }
      assert.deepEqual(eps.onServiceBookingUpdated.secrets, [], 'the re-anchor trigger sends nothing and needs no secrets');
    }
  });
});

/**
 * SMS reminders & outbox: date handling, anchors (no guessing), consent/opt-out, idempotency,
 * bounded retries, never-"sent"-without-provider-confirmation, and admin/backend date parity.
 * Offline: the provider is a fake fetch and Firestore is tests/helpers/fakeFirestore.mjs.
 * Run: node --test tests/sms_reminders.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as adminDates from '../admin/src/services/smsReminderDates.ts';
import { FakeFirestore } from './helpers/fakeFirestore.mjs';

const require = createRequire(import.meta.url);
const logic = require('../functions/services/smsLogic.js');
const { getSmsConfig, sendSms } = require('../functions/services/smsProvider.js');
const smsJobs = require('../functions/services/smsJobs.js');

const NOW = new Date('2026-12-09T06:00:00.000Z'); // 11:30 IST
const TODAY = '2026-12-09';
const CONFIGURED = { provider: 'textbee', configured: true, apiKey: 'k', deviceId: 'd' };
const UNCONFIGURED = getSmsConfig({});

describe('date handling', () => {
  it('adds months with month-end clamping and leap years', () => {
    assert.equal(logic.addMonths('2026-01-31', 1), '2026-02-28');
    assert.equal(logic.addMonths('2028-01-31', 1), '2028-02-29');
    assert.equal(logic.addMonths('2026-11-30', 3), '2027-02-28');
    assert.equal(logic.addMonths('2024-02-29', 12), '2025-02-28');
  });

  it('computes the next occurrence from the anchor without drift', () => {
    // Jan 31 anchor, 3-monthly: Apr 30, Jul 31, Oct 31 (not Apr 30 → Jul 30 drift)
    assert.equal(logic.nextDueAfter('2026-01-31', 3, '2026-05-01'), '2026-07-31');
  });

  it('uses the IST calendar date for "today"', () => {
    assert.equal(logic.todayInIndia(new Date('2026-12-08T19:00:00Z')), '2026-12-09');
  });

  it('rejects impossible dates', () => {
    assert.equal(logic.isIsoDate('2026-02-30'), false);
    assert.equal(logic.isIsoDate('2026-2-3'), false);
  });

  it('admin TS date rules match the backend', () => {
    for (const [d, m] of [['2026-01-31', 1], ['2028-01-31', 1], ['2026-11-30', 3], ['2024-02-29', 12], ['2025-12-15', 3]]) {
      assert.equal(adminDates.addMonths(d, m), logic.addMonths(d, m));
    }
    for (const phone of ['98765 43210', '+91-98765-43210', '09876543210', '919876543210', '12345', '5876543210']) {
      assert.equal(adminDates.normalizeIndianMobile(phone), logic.normalizeIndianMobile(phone));
    }
    const dates = { installationDate: '2024-01-10', lastFilterChangeDate: '2026-10-01', lastServiceDate: '2027-01-01' };
    for (const type of ['filter_change', 'annual_service']) {
      assert.deepEqual(adminDates.pickReminderAnchor(type, dates, TODAY), logic.pickReminderAnchor(type, dates, TODAY));
    }
    assert.equal(adminDates.todayInIndia(NOW), logic.todayInIndia(NOW));
  });
});

describe('reminder anchors are never guessed', () => {
  it('uses the latest recorded date per reminder type', () => {
    const dates = { installationDate: '2024-01-10', lastFilterChangeDate: '2026-10-01', lastServiceDate: '2025-06-01' };
    assert.deepEqual(logic.pickReminderAnchor('filter_change', dates, TODAY), { anchorDate: '2026-10-01', anchorSource: 'last_filter_change' });
    assert.deepEqual(logic.pickReminderAnchor('annual_service', dates, TODAY), { anchorDate: '2025-06-01', anchorSource: 'last_service_completed' });
  });

  it('returns null with no reliable date, ignoring future/malformed values', () => {
    assert.equal(logic.pickReminderAnchor('filter_change', {}, TODAY), null);
    assert.equal(logic.pickReminderAnchor('annual_service', { installationDate: '2027-01-01', lastServiceDate: 'last year' }, TODAY), null);
  });

  it('import planner: creates only with anchor AND consent; keeps existing; re-anchors on change', () => {
    const dates = { installationDate: '2026-06-01' };
    assert.deepEqual(adminDates.planImportedReminder('filter_change', null, {}, true, TODAY), { action: 'none', reason: 'no_anchor' });
    assert.deepEqual(adminDates.planImportedReminder('filter_change', null, dates, false, TODAY), { action: 'none', reason: 'no_consent' });
    assert.deepEqual(adminDates.planImportedReminder('filter_change', null, dates, true, TODAY), {
      action: 'create', anchorDate: '2026-06-01', anchorSource: 'installation_date', nextDueDate: '2026-09-01',
    });
    assert.deepEqual(adminDates.planImportedReminder('annual_service', { anchorDate: '2026-06-01' }, dates, true, TODAY), { action: 'none', reason: 'unchanged' });
    assert.equal(adminDates.planImportedReminder('annual_service', { anchorDate: '2025-06-01' }, dates, false, TODAY).action, 'reanchor');
  });
});

describe('planReminderRun', () => {
  const reminder = { type: 'filter_change', status: 'active', anchorDate: '2026-06-01', nextDueDate: '2026-09-01' };
  const subject = { phone: '9876543210', smsConsent: true, smsOptOut: false };

  it('enqueues an overdue reminder once and advances past today (no burst)', () => {
    const plan = logic.planReminderRun('r1', reminder, subject, TODAY);
    assert.equal(plan.action, 'enqueue');
    assert.equal(plan.outboxId, 'rem_r1_2026-09-01');
    assert.equal(plan.to, '+919876543210');
    assert.match(plan.message, /^Water Shell: .*filter change is due \(2026-09-01\)/);
    assert.equal(plan.nextDueDate, '2027-03-01');
  });

  it('skips without consent, after opt-out, with bad phone, when paused, or when not due', () => {
    assert.equal(logic.planReminderRun('r1', reminder, { ...subject, smsConsent: undefined }, TODAY).reason, 'no_consent');
    assert.equal(logic.planReminderRun('r1', reminder, { ...subject, smsOptOut: true }, TODAY).reason, 'opted_out');
    assert.equal(logic.planReminderRun('r1', reminder, { ...subject, phone: '12345' }, TODAY).reason, 'invalid_phone');
    assert.equal(logic.planReminderRun('r1', { ...reminder, status: 'paused' }, subject, TODAY).reason, 'not_active');
    assert.equal(logic.planReminderRun('r1', { ...reminder, nextDueDate: '2027-01-01' }, subject, TODAY).reason, 'not_due');
    assert.equal(logic.planReminderRun('r1', reminder, null, TODAY).reason, 'subject_missing');
  });

  it('a completed service re-anchors only when newer (idempotent on retries)', () => {
    assert.deepEqual(logic.reanchorReminder(null, 'annual_service', TODAY), {
      type: 'annual_service', intervalMonths: 12, anchorDate: TODAY, anchorSource: 'last_service_completed', nextDueDate: '2027-12-09',
    });
    assert.equal(logic.reanchorReminder({ anchorDate: TODAY }, 'annual_service', TODAY), null);
  });
});

describe('outbox state machine', () => {
  it('marks not_configured without credentials and never sends', () => {
    assert.deepEqual(logic.planOutboxAttempt({ status: 'queued', attempts: 0 }, UNCONFIGURED), { action: 'mark_not_configured' });
    assert.equal(logic.planOutboxAttempt({ status: 'not_configured', attempts: 0 }, UNCONFIGURED).action, 'skip');
    assert.equal(logic.planOutboxAttempt({ status: 'not_configured', attempts: 0 }, CONFIGURED).action, 'send');
  });

  it('bounds retries and never re-sends sent or in-flight messages', () => {
    assert.equal(logic.planOutboxAttempt({ status: 'sent' }, CONFIGURED).action, 'skip');
    assert.equal(logic.planOutboxAttempt({ status: 'sending', attempts: 1 }, CONFIGURED).reason, 'in_flight_needs_review');
    assert.equal(logic.planOutboxAttempt({ status: 'failed', attempts: 3, retryable: true }, CONFIGURED).reason, 'max_attempts');
    assert.equal(logic.planOutboxAttempt({ status: 'failed', attempts: 1, retryable: false }, CONFIGURED).reason, 'permanent_failure');
    assert.equal(logic.outcomePatch(3, { ok: false, errorCode: 'http_500', retryable: true }, 'x').retryable, false);
    assert.equal(logic.outcomePatch(1, { ok: false, errorCode: 'http_500', retryable: true }, 'x').retryable, true);
  });

  it('is "sent" only on explicit provider success', () => {
    assert.equal(logic.outcomePatch(1, { ok: true, providerMessageId: 'b1' }, 'x').status, 'sent');
    assert.equal(logic.outcomePatch(1, undefined, 'x').status, 'failed');
    assert.equal(logic.outcomePatch(1, { ok: 'yes' }, 'x').status, 'failed');
  });
});

describe('TextBee adapter (fake fetch, no network)', () => {
  const okFetch = async () => ({ ok: true, status: 201, json: async () => ({ data: { success: true, smsBatchId: 'batch-1' } }) });

  it('reads credentials only from the server env and reports unconfigured', () => {
    assert.equal(getSmsConfig({}).configured, false);
    assert.equal(getSmsConfig({ SMS_PROVIDER: 'textbee', TEXTBEE_API_KEY: 'k' }).configured, false);
    assert.equal(getSmsConfig({ SMS_PROVIDER: 'textbee', TEXTBEE_API_KEY: 'k', TEXTBEE_DEVICE_ID: 'd' }).configured, true);
    // Credentials alone no longer select a provider: SMS_PROVIDER must be explicit.
    assert.equal(getSmsConfig({ TEXTBEE_API_KEY: 'k', TEXTBEE_DEVICE_ID: 'd' }).configured, false);
  });

  it('does not call the provider when unconfigured', async () => {
    let called = false;
    const res = await sendSms({ to: '+919876543210', message: 'x' }, UNCONFIGURED, async () => { called = true; });
    assert.equal(called, false);
    assert.deepEqual(res, { ok: false, errorCode: 'not_configured', retryable: true });
  });

  it('sends the documented request shape and accepts an explicit success', async () => {
    let request;
    const res = await sendSms({ to: '+919876543210', message: 'hello' }, CONFIGURED, async (url, init) => {
      request = { url, init };
      return okFetch();
    });
    assert.deepEqual(res, { ok: true, providerMessageId: 'batch-1' });
    assert.equal(request.url, 'https://api.textbee.dev/api/v1/gateway/devices/d/send-sms');
    assert.equal(request.init.headers['x-api-key'], 'k');
    assert.deepEqual(JSON.parse(request.init.body), { recipients: ['+919876543210'], message: 'hello' });
  });

  it('treats ambiguous or error responses as failures with generic codes', async () => {
    const unconfirmed = await sendSms({ to: 't', message: 'm' }, CONFIGURED, async () => ({ ok: true, status: 200, json: async () => ({}) }));
    assert.deepEqual(unconfirmed, { ok: false, errorCode: 'unconfirmed_response', retryable: false });
    const rateLimited = await sendSms({ to: 't', message: 'm' }, CONFIGURED, async () => ({ ok: false, status: 429, json: async () => ({ secret: 'x' }) }));
    assert.deepEqual(rateLimited, { ok: false, errorCode: 'http_429', retryable: true });
    const network = await sendSms({ to: 't', message: 'm' }, CONFIGURED, async () => { throw new TypeError('fetch failed'); });
    assert.deepEqual(network, { ok: false, errorCode: 'network_error', retryable: true });
  });
});

describe('processDueReminders + outbox (fake Firestore)', () => {
  const seed = () =>
    new FakeFirestore({
      'legacy_customers/lc_1': { name: 'A', phone: '+919876543210', smsConsent: true, smsOptOut: false },
      'legacy_customers/lc_2': { name: 'B', phone: '+919876543211', smsConsent: false, smsOptOut: false },
      'sms_reminders/legacy_customer_lc_1_filter_change': {
        subjectType: 'legacy_customer', subjectId: 'lc_1', type: 'filter_change', status: 'active',
        anchorDate: '2026-06-01', nextDueDate: '2026-09-01',
      },
      'sms_reminders/legacy_customer_lc_2_filter_change': {
        subjectType: 'legacy_customer', subjectId: 'lc_2', type: 'filter_change', status: 'active',
        anchorDate: '2026-06-01', nextDueDate: '2026-09-01',
      },
    });

  it('queues each due occurrence exactly once across repeated runs', async () => {
    const db = seed();
    const first = await smsJobs.processDueReminders(db, { now: () => NOW });
    const second = await smsJobs.processDueReminders(db, { now: () => NOW });
    assert.equal(first.queued, 1);
    assert.deepEqual(first.skipReasons, { no_consent: 1 });
    assert.equal(second.queued, 0);
    assert.deepEqual(db.keys('sms_outbox/'), ['sms_outbox/rem_legacy_customer_lc_1_filter_change_2026-09-01']);
    assert.equal(db.data('sms_reminders/legacy_customer_lc_1_filter_change').nextDueDate, '2027-03-01');
    const parked = db.data('sms_reminders/legacy_customer_lc_2_filter_change');
    assert.equal(parked.lastSkipReason, 'no_consent');
    assert.equal(parked.status, 'blocked', 'unfixable skips are parked so scheduled runs stop re-reading them');
  });

  it('keeps messages as not_configured without credentials, then sends once configured', async () => {
    const db = seed();
    await smsJobs.processDueReminders(db, { now: () => NOW });
    let sends = 0;
    const sendFn = async () => { sends += 1; return { ok: true, providerMessageId: 'b1' }; };

    assert.deepEqual(await smsJobs.processOutbox(db, { config: UNCONFIGURED, sendFn, now: () => NOW }), { not_configured: 1 });
    assert.equal(sends, 0);
    assert.deepEqual(await smsJobs.processOutbox(db, { config: CONFIGURED, sendFn, now: () => NOW }), { sent: 1 });
    assert.deepEqual(await smsJobs.processOutbox(db, { config: CONFIGURED, sendFn, now: () => NOW }), {});
    assert.equal(sends, 1);
    const msg = db.data('sms_outbox/rem_legacy_customer_lc_1_filter_change_2026-09-01');
    assert.equal(msg.status, 'sent');
    assert.equal(msg.attempts, 1);
  });

  it('stops retrying after the attempt limit', async () => {
    const db = seed();
    await smsJobs.processDueReminders(db, { now: () => NOW });
    const sendFn = async () => ({ ok: false, errorCode: 'http_503', retryable: true });
    for (let i = 0; i < 5; i += 1) await smsJobs.processOutbox(db, { config: CONFIGURED, sendFn, now: () => NOW });
    const msg = db.data('sms_outbox/rem_legacy_customer_lc_1_filter_change_2026-09-01');
    assert.equal(msg.attempts, logic.MAX_SMS_ATTEMPTS);
    assert.equal(msg.status, 'failed');
    assert.equal(msg.retryable, false);
  });

  it('booking completion creates a reminder only for consenting app users', async () => {
    const db = new FakeFirestore({
      'users/u1': { role: 'customer', phone: '9876543210', smsConsent: true },
      'users/u2': { role: 'customer', phone: '9876543211' },
    });
    const before = { status: 'in_progress', userId: 'u1', serviceType: 'filter_change' };
    await smsJobs.handleBookingCompleted(db, 'b1', before, { ...before, status: 'completed' }, { now: () => NOW });
    await smsJobs.handleBookingCompleted(db, 'b2', { ...before, userId: 'u2' }, { ...before, userId: 'u2', status: 'completed' }, { now: () => NOW });
    assert.deepEqual(db.keys('sms_reminders/').sort(), ['sms_reminders/user_u1_annual_service', 'sms_reminders/user_u1_filter_change']);
    assert.equal(db.data('sms_reminders/user_u1_filter_change').nextDueDate, '2027-03-09');
    assert.equal(db.data('sms_reminders/user_u1_annual_service').nextDueDate, '2027-12-09');
  });
});

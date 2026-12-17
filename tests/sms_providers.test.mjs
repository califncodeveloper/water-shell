/**
 * SMS provider selection and adapters: SMS_PROVIDER picks exactly one provider, missing config sends
 * nothing, no automatic fallback, and both adapters against MOCKED HTTP (no network, no real credentials).
 * Run: node --test tests/sms_providers.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { FakeFirestore } from './helpers/fakeFirestore.mjs';

const require = createRequire(import.meta.url);
const { getSmsConfig, sendSms, secretNamesFor } = require('../functions/services/smsProvider.js');
const smsJobs = require('../functions/services/smsJobs.js');

const FAKE_AUTHKEY = 'FAKE-AUTHKEY-123';
const MSG91_ENV = {
  SMS_PROVIDER: 'msg91',
  MSG91_AUTHKEY: FAKE_AUTHKEY,
  MSG91_FLOW_ID_FILTER_REMINDER: 'flow-filter',
  MSG91_FLOW_ID_ANNUAL_SERVICE: 'flow-annual',
  MSG91_FLOW_ID_DEALER_ALERT: 'flow-dealer',
};
const TEXTBEE_ENV = { SMS_PROVIDER: 'textbee', TEXTBEE_API_KEY: 'tb-key', TEXTBEE_DEVICE_ID: 'tb-device' };
const NOW = () => new Date('2026-12-10T06:00:00.000Z');

/** Records every call and replies with `reply`. */
function mockFetch(reply) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init, body: init && init.body ? JSON.parse(init.body) : null });
    return typeof reply === 'function' ? reply(url, init) : reply;
  };
  fn.calls = calls;
  return fn;
}
const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('provider selection', () => {
  it('sends nothing when SMS_PROVIDER is unset, blank or unknown (even with credentials present)', () => {
    for (const env of [{}, { SMS_PROVIDER: '' }, { ...TEXTBEE_ENV, ...MSG91_ENV, SMS_PROVIDER: 'twilio' }, { ...TEXTBEE_ENV, SMS_PROVIDER: undefined }]) {
      const config = getSmsConfig(env);
      assert.equal(config.configured, false);
      assert.equal(config.provider, null);
    }
  });

  it('selects exactly the named provider, ignoring case and spaces, and never reads the other one', () => {
    const both = { ...TEXTBEE_ENV, ...MSG91_ENV };
    const textbee = getSmsConfig({ ...both, SMS_PROVIDER: ' TextBee ' });
    assert.equal(textbee.provider, 'textbee');
    assert.equal(textbee.configured, true);
    assert.equal('authkey' in textbee, false);

    const msg91 = getSmsConfig({ ...both, SMS_PROVIDER: 'MSG91' });
    assert.equal(msg91.provider, 'msg91');
    assert.equal(msg91.configured, true);
    assert.equal('apiKey' in msg91, false);
  });

  it('does not require the unused provider’s credentials', () => {
    assert.equal(getSmsConfig(MSG91_ENV).configured, true); // no TextBee settings at all
    assert.equal(getSmsConfig(TEXTBEE_ENV).configured, true); // no MSG91 settings at all
  });

  it('stays unconfigured when the selected provider lacks any required setting', () => {
    assert.equal(getSmsConfig({ ...TEXTBEE_ENV, TEXTBEE_DEVICE_ID: '' }).configured, false);
    assert.equal(getSmsConfig({ ...TEXTBEE_ENV, TEXTBEE_API_KEY: ' ' }).configured, false);
    for (const missing of ['MSG91_AUTHKEY', 'MSG91_FLOW_ID_FILTER_REMINDER', 'MSG91_FLOW_ID_ANNUAL_SERVICE', 'MSG91_FLOW_ID_DEALER_ALERT']) {
      assert.equal(getSmsConfig({ ...MSG91_ENV, [missing]: '' }).configured, false, missing);
    }
    // The sender ID is optional (the flow may carry one).
    assert.equal(getSmsConfig({ ...MSG91_ENV, MSG91_SENDER_ID: '' }).configured, true);
  });

  it('binds only the selected provider’s secrets', () => {
    assert.deepEqual(secretNamesFor('textbee'), ['TEXTBEE_API_KEY', 'TEXTBEE_DEVICE_ID']);
    assert.deepEqual(secretNamesFor(' MSG91 '), ['MSG91_AUTHKEY']);
    assert.deepEqual(secretNamesFor(undefined), []);
    assert.deepEqual(secretNamesFor('twilio'), []);
  });
});

describe('no provider, no call', () => {
  it('does not touch the network when unconfigured', async () => {
    const fetchMock = mockFetch(json(200, {}));
    for (const config of [getSmsConfig({}), getSmsConfig({ ...MSG91_ENV, MSG91_AUTHKEY: '' }), getSmsConfig({ ...TEXTBEE_ENV, TEXTBEE_API_KEY: '' })]) {
      const res = await sendSms({ to: '+919876543210', message: 'x', kind: 'filter_change_reminder', vars: ['d'] }, config, fetchMock);
      assert.deepEqual(res, { ok: false, errorCode: 'not_configured', retryable: true });
    }
    assert.equal(fetchMock.calls.length, 0);
  });
});

describe('MSG91 adapter (mocked HTTP)', () => {
  const config = getSmsConfig({ ...MSG91_ENV, MSG91_SENDER_ID: 'WSHELL', ...TEXTBEE_ENV, SMS_PROVIDER: 'msg91' });
  const reminder = { to: '+919876543210', message: 'free text', kind: 'filter_change_reminder', vars: ['2026-12-10'] };

  it('sends the documented Flow request: authkey header, flow_id, sender, recipients with 91-prefixed mobiles and VARn', async () => {
    const fetchMock = mockFetch(json(200, { type: 'success', message: 'req-id-1' }));
    const res = await sendSms(reminder, config, fetchMock);
    assert.deepEqual(res, { ok: true, providerMessageId: 'req-id-1' });

    const [call] = fetchMock.calls;
    assert.equal(call.url, 'https://api.msg91.com/api/v5/flow/');
    assert.equal(call.init.method, 'POST');
    assert.equal(call.init.headers.authkey, FAKE_AUTHKEY);
    assert.equal(call.init.headers['Content-Type'], 'application/json');
    assert.deepEqual(call.body, {
      flow_id: 'flow-filter',
      sender: 'WSHELL',
      recipients: [{ mobiles: '919876543210', VAR1: '2026-12-10' }],
    });
    assert.equal(JSON.stringify(call.body).includes('free text'), false, 'approved templates carry variables, not free text');
  });

  it('uses the flow for each message kind and omits sender when none is configured', async () => {
    const noSender = getSmsConfig(MSG91_ENV);
    const fetchMock = mockFetch(json(200, { type: 'success', message: 'id' }));
    await sendSms({ ...reminder, kind: 'annual_service_reminder' }, noSender, fetchMock);
    await sendSms({ ...reminder, kind: 'dealer_booking_alert', vars: ['ABC123 Leakage', '600045, 2026-12-12 10:00 AM'] }, noSender, fetchMock);
    assert.equal(fetchMock.calls[0].body.flow_id, 'flow-annual');
    assert.equal('sender' in fetchMock.calls[0].body, false);
    assert.equal(fetchMock.calls[1].body.flow_id, 'flow-dealer');
    assert.deepEqual(fetchMock.calls[1].body.recipients[0], { mobiles: '919876543210', VAR1: 'ABC123 Leakage', VAR2: '600045, 2026-12-12 10:00 AM' });
  });

  it('caps each variable at the 40 characters MSG91 documents', async () => {
    const fetchMock = mockFetch(json(200, { type: 'success', message: 'id' }));
    await sendSms({ ...reminder, vars: ['x'.repeat(80)] }, config, fetchMock);
    assert.equal(fetchMock.calls[0].body.recipients[0].VAR1.length, 40);
  });

  it('refuses to send without a usable template or with more than the 2 variables DLT allows', async () => {
    const fetchMock = mockFetch(json(200, { type: 'success', message: 'id' }));
    assert.equal((await sendSms({ ...reminder, kind: 'unknown_kind' }, config, fetchMock)).errorCode, 'missing_template');
    assert.equal((await sendSms({ ...reminder, kind: undefined }, config, fetchMock)).errorCode, 'missing_template');
    assert.equal((await sendSms({ ...reminder, vars: undefined }, config, fetchMock)).errorCode, 'invalid_template_vars');
    assert.equal((await sendSms({ ...reminder, vars: ['a', 'b', 'c'] }, config, fetchMock)).errorCode, 'invalid_template_vars');
    assert.equal(fetchMock.calls.length, 0);
  });

  it('is "ok" only on an explicit success body', async () => {
    assert.equal((await sendSms(reminder, config, mockFetch(json(200, {})))).errorCode, 'unconfirmed_response');
    assert.equal((await sendSms(reminder, config, mockFetch(json(200, null)))).errorCode, 'unconfirmed_response');
    const notJson = { ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } };
    assert.equal((await sendSms(reminder, config, mockFetch(notJson))).ok, false);
    // A success-looking type on a non-2xx status is not trusted.
    assert.equal((await sendSms(reminder, config, mockFetch(json(500, { type: 'success', message: 'id' })))).ok, false);
  });

  it('treats provider rejections as non-retryable configuration problems with a generic code', async () => {
    for (const status of [200, 400, 401]) {
      const res = await sendSms(reminder, config, mockFetch(json(status, { type: 'error', message: 'flow id missing — secret detail' })));
      assert.deepEqual(res, { ok: false, errorCode: 'msg91_rejected', retryable: false });
    }
  });

  it('retries only rate limits and server errors, and network failures', async () => {
    assert.deepEqual(await sendSms(reminder, config, mockFetch(json(429, null))), { ok: false, errorCode: 'http_429', retryable: true });
    assert.deepEqual(await sendSms(reminder, config, mockFetch(json(503, null))), { ok: false, errorCode: 'http_503', retryable: true });
    assert.deepEqual(await sendSms(reminder, config, mockFetch(json(404, null))), { ok: false, errorCode: 'http_404', retryable: false });
    const network = await sendSms(reminder, config, async () => { throw new TypeError('fetch failed'); });
    assert.deepEqual(network, { ok: false, errorCode: 'network_error', retryable: true });
  });

  it('does not auto-retry a timeout (the provider may already have accepted it)', async () => {
    const abort = await sendSms(reminder, config, async () => { throw Object.assign(new Error('aborted'), { name: 'AbortError' }); });
    assert.deepEqual(abort, { ok: false, errorCode: 'timeout', retryable: false });
  });

  it('never leaks the authkey or phone number into results', async () => {
    const results = [
      await sendSms(reminder, config, mockFetch(json(200, { type: 'error', message: `bad key ${FAKE_AUTHKEY} for 919876543210` }))),
      await sendSms(reminder, config, mockFetch(json(500, { message: FAKE_AUTHKEY }))),
      await sendSms(reminder, config, async () => { throw new Error(`failed ${FAKE_AUTHKEY}`); }),
    ];
    for (const r of results) {
      const text = JSON.stringify(r);
      assert.equal(text.includes(FAKE_AUTHKEY) || text.includes('9876543210'), false);
    }
  });
});

describe('no automatic fallback', () => {
  const textbeeAlsoAvailable = { ...MSG91_ENV, ...TEXTBEE_ENV, SMS_PROVIDER: 'msg91' };
  const msg = { to: '+919876543210', message: 'free text', kind: 'filter_change_reminder', vars: ['2026-12-10'] };

  it('MSG91 selected: a failure or timeout makes exactly one MSG91 call and never contacts TextBee', async () => {
    for (const reply of [json(500, null), json(200, { type: 'error', message: 'x' })]) {
      const fetchMock = mockFetch(reply);
      const res = await sendSms(msg, getSmsConfig(textbeeAlsoAvailable), fetchMock);
      assert.equal(res.ok, false);
      assert.equal(fetchMock.calls.length, 1);
      assert.match(fetchMock.calls[0].url, /^https:\/\/api\.msg91\.com\//);
    }
    const timeoutMock = mockFetch(() => { throw Object.assign(new Error('aborted'), { name: 'AbortError' }); });
    await sendSms(msg, getSmsConfig(textbeeAlsoAvailable), timeoutMock);
    assert.equal(timeoutMock.calls.length, 1);
    assert.match(timeoutMock.calls[0].url, /msg91/);
  });

  it('TextBee selected: a failure never contacts MSG91', async () => {
    const fetchMock = mockFetch(json(500, null));
    const res = await sendSms(msg, getSmsConfig({ ...textbeeAlsoAvailable, SMS_PROVIDER: 'textbee' }), fetchMock);
    assert.equal(res.ok, false);
    assert.equal(fetchMock.calls.length, 1);
    assert.match(fetchMock.calls[0].url, /^https:\/\/api\.textbee\.dev\//);
  });

  it('TextBee still sends the free-text body exactly as before', async () => {
    const fetchMock = mockFetch(json(201, { data: { success: true, smsBatchId: 'batch-9' } }));
    const res = await sendSms(msg, getSmsConfig(TEXTBEE_ENV), fetchMock);
    assert.deepEqual(res, { ok: true, providerMessageId: 'batch-9' });
    const [call] = fetchMock.calls;
    assert.equal(call.url, 'https://api.textbee.dev/api/v1/gateway/devices/tb-device/send-sms');
    assert.equal(call.init.headers['x-api-key'], 'tb-key');
    assert.deepEqual(call.body, { recipients: ['+919876543210'], message: 'free text' });
  });
});

describe('outbox delivery through a provider', () => {
  const queued = (extra = {}) => ({
    'sms_outbox/m1': { kind: 'filter_change_reminder', to: '+919876543210', message: 'free text', templateVars: ['2026-12-10'], status: 'queued', attempts: 0, ...extra },
  });

  it('passes the template kind and variables to the sender', async () => {
    const db = new FakeFirestore(queued());
    let seen;
    await smsJobs.deliverOutboxItem(db, 'm1', {
      config: getSmsConfig(MSG91_ENV),
      sendFn: async (m) => { seen = m; return { ok: true, providerMessageId: 'x' }; },
      now: NOW,
    });
    assert.deepEqual(seen, { to: '+919876543210', message: 'free text', kind: 'filter_change_reminder', vars: ['2026-12-10'] });
  });

  it('records "sent" only on MSG91 acceptance, and keeps a failed message for a later bounded retry', async () => {
    const config = getSmsConfig(MSG91_ENV);
    const okDb = new FakeFirestore(queued());
    await smsJobs.deliverOutboxItem(okDb, 'm1', { config, sendFn: (m, c) => sendSms(m, c, mockFetch(json(200, { type: 'success', message: 'req-7' }))), now: NOW });
    assert.deepEqual(
      (({ status, providerMessageId, attempts }) => ({ status, providerMessageId, attempts }))(okDb.data('sms_outbox/m1')),
      { status: 'sent', providerMessageId: 'req-7', attempts: 1 }
    );

    const failDb = new FakeFirestore(queued());
    await smsJobs.deliverOutboxItem(failDb, 'm1', { config, sendFn: (m, c) => sendSms(m, c, mockFetch(json(503, null))), now: NOW });
    const failed = failDb.data('sms_outbox/m1');
    assert.equal(failed.status, 'failed');
    assert.equal(failed.retryable, true);
    assert.equal(failed.lastErrorCode, 'http_503');
  });

  it('keeps the message queued as not_configured when the selected provider is incomplete', async () => {
    const db = new FakeFirestore(queued());
    let calls = 0;
    const res = await smsJobs.deliverOutboxItem(db, 'm1', {
      config: getSmsConfig({ ...MSG91_ENV, MSG91_FLOW_ID_DEALER_ALERT: '' }),
      sendFn: async () => { calls += 1; return { ok: true }; },
      now: NOW,
    });
    assert.equal(res.status, 'not_configured');
    assert.equal(calls, 0);
    assert.equal(db.data('sms_outbox/m1').attempts, 0);
  });
});

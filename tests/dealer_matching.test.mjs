/**
 * Dealer SMS after service booking: only real approved/active dealers, PIN → zone matching,
 * coordinates only for ranking, minimal SMS content, and a booking that never depends on SMS.
 * Run: node --test tests/dealer_matching.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { FakeFirestore } from './helpers/fakeFirestore.mjs';

const require = createRequire(import.meta.url);
const logic = require('../functions/services/smsLogic.js');
const smsJobs = require('../functions/services/smsJobs.js');

const NOW = () => new Date('2026-12-09T06:00:00.000Z');
const CONFIGURED = { configured: true, apiKey: 'k', deviceId: 'd' };
const UNCONFIGURED = { configured: false };

const dealer = (overrides = {}) => ({
  role: 'dealer', dealerStatus: 'approved', isActive: true, phone: '9876500001', pincode: '600045', zoneId: 'chennai', ...overrides,
});
const booking = (overrides = {}) => ({
  userId: 'cust-1',
  serviceType: 'leakage',
  status: 'requested',
  preferredDate: '2026-12-12',
  preferredTime: '10:00 AM',
  deliveryZone: 'Chennai Zone',
  address: { fullName: 'Priya Customer', phone: '9123456789', addressLine1: '7 Lake View Street', city: 'Chennai', pincode: '600045' },
  ...overrides,
});

describe('toDealerCandidate', () => {
  it('accepts only approved, active dealers', () => {
    assert.ok(logic.toDealerCandidate('d1', dealer()));
    assert.equal(logic.toDealerCandidate('d1', dealer({ dealerStatus: 'pending' })), null);
    assert.equal(logic.toDealerCandidate('d1', dealer({ dealerStatus: 'rejected' })), null);
    assert.equal(logic.toDealerCandidate('d1', dealer({ isActive: false })), null);
    assert.equal(logic.toDealerCandidate('d1', dealer({ role: 'customer' })), null);
  });
});

describe('matchDealerForBooking', () => {
  const cands = (entries) => entries.map(([id, data]) => logic.toDealerCandidate(id, data)).filter(Boolean);

  it('prefers an exact PIN match over a zone match', () => {
    const dealers = cands([['zone-dealer', dealer({ pincode: '600001' })], ['pin-dealer', dealer({ pincode: '600045' })]]);
    assert.deepEqual(logic.matchDealerForBooking(booking(), dealers), {
      status: 'assigned', dealerId: 'pin-dealer', dealerPhone: '+919876500001', matchedBy: 'pincode',
    });
  });

  it('falls back to the booking service zone', () => {
    const dealers = cands([['z', dealer({ pincode: '600001', zoneId: 'chennai' })], ['other', dealer({ pincode: '605001', zoneId: 'pondicherry' })]]);
    const res = logic.matchDealerForBooking(booking(), dealers);
    assert.equal(res.dealerId, 'z');
    assert.equal(res.matchedBy, 'zone');
  });

  it('reports no match clearly', () => {
    const dealers = cands([['p', dealer({ pincode: '605001', zoneId: 'pondicherry' })]]);
    assert.deepEqual(logic.matchDealerForBooking(booking(), dealers), { status: 'no_match', reason: 'no_approved_dealer_in_area' });
    assert.deepEqual(logic.matchDealerForBooking(booking({ address: {}, deliveryZone: undefined }), dealers), { status: 'no_match', reason: 'booking_has_no_service_area' });
  });

  it('never matches pending/inactive dealers even in the same PIN', () => {
    const dealers = cands([['pending', dealer({ dealerStatus: 'pending' })], ['inactive', dealer({ isActive: false })]]);
    assert.equal(logic.matchDealerForBooking(booking(), dealers).status, 'no_match');
  });

  it('uses distance only when booking and dealer both have reliable coordinates', () => {
    const dealers = cands([
      ['a-far', dealer({ latitude: 13.2, longitude: 80.3 })],
      ['b-near', dealer({ latitude: 12.925, longitude: 80.118 })],
      ['c-nocoords', dealer()],
    ]);
    const withCoords = logic.matchDealerForBooking(booking({ address: { ...booking().address, latitude: 12.92, longitude: 80.12 } }), dealers);
    assert.equal(withCoords.dealerId, 'b-near');
    assert.equal(typeof withCoords.distanceKm, 'number');
    // Booking without coordinates: deterministic by id, no distance claimed.
    const withoutCoords = logic.matchDealerForBooking(booking(), dealers);
    assert.equal(withoutCoords.dealerId, 'a-far');
    assert.equal('distanceKm' in withoutCoords, false);
  });

  it('prefers dealers with a valid phone number', () => {
    const dealers = cands([['a-nophone', dealer({ phone: '' })], ['b-phone', dealer()]]);
    assert.equal(logic.matchDealerForBooking(booking(), dealers).dealerId, 'b-phone');
  });
});

describe('dealer SMS content', () => {
  it('contains no customer name, phone or street address', () => {
    const sms = logic.buildDealerBookingSms('abcDEF123456', booking());
    assert.match(sms, /^Water Shell: /);
    assert.match(sms, /123456/);
    assert.match(sms, /Leakage/);
    assert.match(sms, /600045/);
    for (const pii of ['Priya', '9123456789', 'Lake View']) assert.equal(sms.includes(pii), false, pii);
  });
});

describe('handleBookingCreated (fake Firestore)', () => {
  const seed = (dealers) =>
    new FakeFirestore({ 'service_bookings/bk1': booking(), ...Object.fromEntries(dealers.map(([id, d]) => [`users/${id}`, d])) });

  it('assigns a dealer and records not_configured without SMS credentials', async () => {
    const db = seed([['d1', dealer()]]);
    let sends = 0;
    await smsJobs.handleBookingCreated(db, 'bk1', { config: UNCONFIGURED, sendFn: async () => { sends += 1; return { ok: true }; }, now: NOW });
    const b = db.data('service_bookings/bk1');
    assert.equal(b.status, 'requested', 'booking untouched');
    assert.equal(b.dealerAssignment.status, 'assigned');
    assert.equal(b.dealerAssignment.dealerId, 'd1');
    assert.equal(b.dealerSms.status, 'not_configured');
    assert.equal(sends, 0);
    assert.equal(db.data('sms_outbox/dealer_booking_bk1').status, 'not_configured');
  });

  it('records sent only after provider success, and is idempotent on trigger retry', async () => {
    const db = seed([['d1', dealer()]]);
    let sends = 0;
    const opts = { config: CONFIGURED, sendFn: async () => { sends += 1; return { ok: true, providerMessageId: 'b1' }; }, now: NOW };
    await smsJobs.handleBookingCreated(db, 'bk1', opts);
    await smsJobs.handleBookingCreated(db, 'bk1', opts);
    assert.equal(sends, 1);
    assert.equal(db.data('service_bookings/bk1').dealerSms.status, 'sent');
  });

  it('records a failed SMS without affecting the booking', async () => {
    const db = seed([['d1', dealer()]]);
    await smsJobs.handleBookingCreated(db, 'bk1', { config: CONFIGURED, sendFn: async () => ({ ok: false, errorCode: 'http_500', retryable: true }), now: NOW });
    const b = db.data('service_bookings/bk1');
    assert.equal(b.status, 'requested');
    assert.equal(b.dealerSms.status, 'failed');
  });

  it('records no_match when only pending dealers exist (no fixtures used)', async () => {
    const db = seed([['pending', dealer({ dealerStatus: 'pending' })]]);
    await smsJobs.handleBookingCreated(db, 'bk1', { config: CONFIGURED, sendFn: async () => ({ ok: true }), now: NOW });
    const b = db.data('service_bookings/bk1');
    assert.equal(b.dealerAssignment.status, 'no_match');
    assert.equal(b.dealerSms.status, 'skipped');
    assert.deepEqual(db.keys('sms_outbox/'), []);
  });
});

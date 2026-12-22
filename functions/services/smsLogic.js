/**
 * Water Shell Functions — SMS reminders, outbox state machine and dealer matching (pure logic).
 *
 * No Firestore or network access here so every rule is unit-testable
 * (tests/sms_reminders.test.mjs, tests/dealer_matching.test.mjs).
 * Reminder date helpers are mirrored in admin/src/services/smsReminderDates.ts (parity tested).
 */

const MAX_SMS_ATTEMPTS = 3;

const REMINDER_TYPES = {
  // `kind` is the outbox kind and doubles as the MSG91 template key.
  filter_change: { intervalMonths: 3, label: 'sponge/filter change', kind: 'filter_change_reminder' },
  annual_service: { intervalMonths: 12, label: 'annual service', kind: 'annual_service_reminder' },
};

// Skips that will not fix themselves: the reminder is parked as 'blocked' so scheduled runs stop re-reading it.
// An admin resumes it after fixing consent/phone/dates.
const BLOCKING_SKIP_REASONS = ['unknown_type', 'invalid_dates', 'subject_missing', 'opted_out', 'no_consent', 'invalid_phone'];

const SERVICE_TYPE_LABELS = {
  leakage: 'Leakage',
  low_flow: 'Low Flow',
  filter_change: 'Filter Change',
  general_service: 'General Service',
  installation: 'Installation',
  maintenance: 'Maintenance',
  repair: 'Repair',
  filter_replacement: 'Filter Replacement',
  general_inquiry: 'General Inquiry',
};

// ─── Phone numbers ───────────────────────────────────────────

/** Returns +91XXXXXXXXXX for a valid Indian mobile number, else null. */
function normalizeIndianMobile(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  let d = String(raw).replace(/[\s\-().]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.startsWith('0091')) d = d.slice(4);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

// ─── Calendar dates (YYYY-MM-DD, no time zone drift) ─────────

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Adds calendar months, clamping to month end (2024-01-31 + 1 → 2024-02-29). */
function addMonths(isoDate, months) {
  if (!isIsoDate(isoDate)) throw new Error('Invalid date');
  const [y, m, d] = isoDate.split('-').map(Number);
  const total = m - 1 + months;
  const ny = y + Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${String(ny).padStart(4, '0')}-${String(nm + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Today's calendar date in India (IST, UTC+5:30). */
function todayInIndia(now = new Date()) {
  return new Date(now.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

/** First anchor + k·interval (k ≥ 1) strictly after `after`. Always measured from the anchor (no drift). */
function nextDueAfter(anchorDate, intervalMonths, after) {
  for (let k = 1; k <= 2400; k += 1) {
    const due = addMonths(anchorDate, k * intervalMonths);
    if (due > after) return due;
  }
  throw new Error('Could not compute next due date');
}

/**
 * Picks the reminder anchor from recorded dates only (never guessed).
 * filter_change: latest of last filter change / installation.
 * annual_service: latest of last completed service / installation.
 * Dates in the future or malformed are ignored. Returns null when no reliable anchor exists.
 */
function pickReminderAnchor(type, dates, today) {
  const sources =
    type === 'filter_change'
      ? [['last_filter_change', dates.lastFilterChangeDate], ['installation_date', dates.installationDate]]
      : type === 'annual_service'
        ? [['last_service_completed', dates.lastServiceDate], ['installation_date', dates.installationDate]]
        : [];
  let best = null;
  for (const [source, value] of sources) {
    if (!isIsoDate(value) || value > today) continue;
    if (!best || value > best.anchorDate) best = { anchorDate: value, anchorSource: source };
  }
  return best;
}

function reminderId(subjectType, subjectId, type) {
  return `${subjectType}_${subjectId}_${type}`;
}

/** Outbox id per reminder occurrence: the idempotency key that prevents duplicate reminders. */
function reminderOutboxId(id, dueDate) {
  return `rem_${id}_${dueDate}`;
}

function buildReminderSms(type, dueDate) {
  const label = REMINDER_TYPES[type]?.label || 'service';
  return `Water Shell: Your water purifier ${label} is due (${dueDate}). Book a technician in the Water Shell app. To stop these reminders, contact Water Shell support.`;
}

/**
 * Decide what to do with one reminder at `today`.
 * Consent/opt-out/phone are read from the subject at send time, so a withdrawn consent always wins.
 */
function planReminderRun(id, reminder, subject, today) {
  const type = REMINDER_TYPES[reminder.type];
  if (!type) return { action: 'skip', reason: 'unknown_type' };
  if (reminder.status !== 'active') return { action: 'skip', reason: 'not_active' };
  if (!isIsoDate(reminder.anchorDate) || !isIsoDate(reminder.nextDueDate)) return { action: 'skip', reason: 'invalid_dates' };
  if (reminder.nextDueDate > today) return { action: 'skip', reason: 'not_due' };
  if (!subject) return { action: 'skip', reason: 'subject_missing' };
  if (subject.smsOptOut === true) return { action: 'skip', reason: 'opted_out' };
  if (subject.smsConsent !== true) return { action: 'skip', reason: 'no_consent' };
  const to = normalizeIndianMobile(subject.phone);
  if (!to) return { action: 'skip', reason: 'invalid_phone' };

  const dueDate = reminder.nextDueDate;
  return {
    action: 'enqueue',
    dueDate,
    outboxId: reminderOutboxId(id, dueDate),
    to,
    message: buildReminderSms(reminder.type, dueDate),
    kind: type.kind,
    vars: [dueDate],
    // Advance past both the sent occurrence and today so an overdue reminder sends once, not in a burst.
    nextDueDate: nextDueAfter(reminder.anchorDate, type.intervalMonths, dueDate > today ? dueDate : today),
  };
}

/**
 * Reminder fields after a service completion re-anchors it.
 * Returns null when the new anchor is not newer than the current one (idempotent on trigger retries).
 */
function reanchorReminder(existing, type, completedDate) {
  const interval = REMINDER_TYPES[type].intervalMonths;
  if (existing && isIsoDate(existing.anchorDate) && existing.anchorDate >= completedDate) return null;
  return {
    type,
    intervalMonths: interval,
    anchorDate: completedDate,
    anchorSource: type === 'filter_change' ? 'last_filter_change' : 'last_service_completed',
    nextDueDate: addMonths(completedDate, interval),
  };
}

// ─── Outbox state machine ───────────────────────────────────
// queued → sending → sent | failed(retryable) → … → failed(retryable:false)
// not_configured: provider credentials absent; stays deliverable once configured.

function planOutboxAttempt(item, { configured }) {
  if (!item) return { action: 'skip', reason: 'missing' };
  if (item.status === 'sent') return { action: 'skip', reason: 'already_sent' };
  // A crash mid-send leaves 'sending'; the provider may have accepted it, so never auto-retry (avoid duplicates).
  if (item.status === 'sending') return { action: 'skip', reason: 'in_flight_needs_review' };
  if (item.status === 'failed' && item.retryable === false) return { action: 'skip', reason: 'permanent_failure' };
  if ((item.attempts || 0) >= MAX_SMS_ATTEMPTS) return { action: 'skip', reason: 'max_attempts' };
  if (!configured) return item.status === 'not_configured' ? { action: 'skip', reason: 'not_configured' } : { action: 'mark_not_configured' };
  return { action: 'send' };
}

function claimPatch(item, nowIso) {
  return { status: 'sending', attempts: (item.attempts || 0) + 1, lastAttemptAt: nowIso, updatedAt: nowIso };
}

/** `attempts` is the already-incremented count from claimPatch. */
function outcomePatch(attempts, result, nowIso) {
  if (result && result.ok === true) {
    return { status: 'sent', providerMessageId: result.providerMessageId || null, sentAt: nowIso, lastErrorCode: null, updatedAt: nowIso };
  }
  const retryable = Boolean(result && result.retryable !== false) && attempts < MAX_SMS_ATTEMPTS;
  return { status: 'failed', retryable, lastErrorCode: (result && result.errorCode) || 'unknown_error', updatedAt: nowIso };
}

// ─── Dealer matching ────────────────────────────────────────

function normalizeZone(value) {
  if (typeof value !== 'string') return '';
  return value.toLowerCase().replace(/\bzone\b/g, '').replace(/\s+/g, ' ').trim();
}

function validCoord(lat, lng) {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !(lat === 0 && lng === 0);
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

/** Only real approved, active dealer profiles qualify. */
function toDealerCandidate(id, data) {
  if (!data || data.role !== 'dealer' || data.dealerStatus !== 'approved' || data.isActive === false) return null;
  const firstAddress = Array.isArray(data.addresses) ? data.addresses[0] : undefined;
  const pincode = String(data.pincode || firstAddress?.pincode || '').trim();
  const lat = typeof data.latitude === 'number' ? data.latitude : firstAddress?.latitude;
  const lng = typeof data.longitude === 'number' ? data.longitude : firstAddress?.longitude;
  return {
    id,
    pincode: /^\d{6}$/.test(pincode) ? pincode : '',
    zoneKeys: [normalizeZone(data.zoneId), normalizeZone(data.zone)].filter(Boolean),
    phone: normalizeIndianMobile(data.phone || data.whatsapp),
    coords: validCoord(lat, lng) ? { lat, lng } : null,
  };
}

/**
 * Match by the booking's PIN first, then its service zone. Coordinates only rank
 * candidates when both booking and dealer already have reliable coordinates.
 */
function matchDealerForBooking(booking, dealers) {
  const pin = String(booking?.address?.pincode || '').trim();
  const zone = normalizeZone(booking?.deliveryZone);
  const bLat = booking?.address?.latitude;
  const bLng = booking?.address?.longitude;
  const bookingCoords = validCoord(bLat, bLng) ? { lat: bLat, lng: bLng } : null;

  let matchedBy = null;
  let candidates = [];
  if (/^\d{6}$/.test(pin)) {
    candidates = dealers.filter((d) => d.pincode === pin);
    if (candidates.length) matchedBy = 'pincode';
  }
  if (!candidates.length && zone) {
    candidates = dealers.filter((d) => d.zoneKeys.includes(zone));
    if (candidates.length) matchedBy = 'zone';
  }
  if (!candidates.length) {
    return { status: 'no_match', reason: /^\d{6}$/.test(pin) || zone ? 'no_approved_dealer_in_area' : 'booking_has_no_service_area' };
  }

  const ranked = candidates
    .map((d) => ({
      dealer: d,
      distanceKm: bookingCoords && d.coords ? haversineKm(bookingCoords.lat, bookingCoords.lng, d.coords.lat, d.coords.lng) : null,
    }))
    .sort((a, b) => {
      if (Boolean(a.dealer.phone) !== Boolean(b.dealer.phone)) return a.dealer.phone ? -1 : 1;
      if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
      if ((a.distanceKm === null) !== (b.distanceKm === null)) return a.distanceKm === null ? 1 : -1;
      return a.dealer.id.localeCompare(b.dealer.id);
    });

  const best = ranked[0];
  return {
    status: 'assigned',
    dealerId: best.dealer.id,
    dealerPhone: best.dealer.phone,
    matchedBy,
    ...(best.distanceKm !== null ? { distanceKm: best.distanceKm } : {}),
  };
}

/** Minimal dealer-alert facts: reference, service type, PIN, slot. No customer name, phone or street address. */
function dealerAlertParts(bookingId, booking) {
  const rawPin = String(booking?.address?.pincode || '').trim();
  return {
    ref: String(bookingId).slice(-6).toUpperCase(),
    service: SERVICE_TYPE_LABELS[booking?.serviceType] || 'Service',
    pin: /^\d{6}$/.test(rawPin) ? rawPin : 'N/A',
    slot: [booking?.preferredDate, booking?.preferredTime].filter((v) => typeof v === 'string' && v.trim()).join(' '),
  };
}

/** Free-text form (TextBee). */
function buildDealerBookingSms(bookingId, booking) {
  const { ref, service, pin, slot } = dealerAlertParts(bookingId, booking);
  return `Water Shell: New service request ${ref} (${service}) in PIN ${pin}${slot ? `, preferred ${slot}` : ''}. Water Shell will share customer contact details when the job is confirmed.`;
}

/** Approved-template form (MSG91): DLT templates allow only 1-2 variables, so the facts are packed into two. */
function buildDealerBookingVars(bookingId, booking) {
  const { ref, service, pin, slot } = dealerAlertParts(bookingId, booking);
  return [`${ref} ${service}`, slot ? `${pin}, ${slot}` : pin];
}

module.exports = {
  MAX_SMS_ATTEMPTS,
  REMINDER_TYPES,
  BLOCKING_SKIP_REASONS,
  normalizeIndianMobile,
  isIsoDate,
  addMonths,
  todayInIndia,
  nextDueAfter,
  pickReminderAnchor,
  reminderId,
  reminderOutboxId,
  buildReminderSms,
  planReminderRun,
  reanchorReminder,
  planOutboxAttempt,
  claimPatch,
  outcomePatch,
  normalizeZone,
  toDealerCandidate,
  matchDealerForBooking,
  buildDealerBookingSms,
  buildDealerBookingVars,
};

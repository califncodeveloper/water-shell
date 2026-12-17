/**
 * Water Shell Functions — SMS jobs (Firestore glue around smsLogic + smsProvider).
 *
 * Collections (server-written; admin read via Security Rules):
 *   sms_outbox/{idempotencyKey}  one document per message; the id prevents duplicates
 *   sms_reminders/{reminderId}   recurring reminder state (admin may pause/resume/cancel)
 *
 * Invoked by: the scheduled function (every 15 minutes, once deployed on a billing-enabled project),
 * the admin "Run due reminders & retry SMS" callable, and the service booking triggers.
 * Every step is safe to run twice or concurrently: work is claimed in transactions and each outbox
 * document id is its idempotency key.
 */

const logic = require('./smsLogic');
const { getSmsConfig, sendSms } = require('./smsProvider');

const OUTBOX = 'sms_outbox';
const REMINDERS = 'sms_reminders';
const SUBJECT_COLLECTIONS = { legacy_customer: 'legacy_customers', user: 'users' };

/** Mirrors isTrustedAdmin() in firestore.rules. */
async function isTrustedAdminRequest(db, auth) {
  if (!auth || !auth.uid) return false;
  const token = auth.token || {};
  if (token.role === 'admin') return true;
  if (token.email_verified === true && typeof token.email === 'string' && /^[a-zA-Z0-9._%+-]+@aquapure\.com$/.test(token.email)) {
    return true;
  }
  const userSnap = await db.collection('users').doc(auth.uid).get();
  return userSnap.exists && userSnap.get('role') === 'admin';
}

/**
 * Attempt delivery of one outbox message. Claiming happens in a transaction so two
 * concurrent runs cannot both send it. Returns the resulting status (or the skip reason).
 */
async function deliverOutboxItem(db, id, { config = getSmsConfig(), sendFn = sendSms, now = () => new Date() } = {}) {
  const ref = db.collection(OUTBOX).doc(id);
  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const item = snap.exists ? snap.data() : null;
    const plan = logic.planOutboxAttempt(item, { configured: config.configured });
    const nowIso = now().toISOString();
    if (plan.action === 'mark_not_configured') {
      tx.update(ref, { status: 'not_configured', updatedAt: nowIso });
      return { action: 'done', status: 'not_configured', item };
    }
    if (plan.action !== 'send') return { action: 'done', status: item ? item.status : 'missing', reason: plan.reason, item };
    const patch = logic.claimPatch(item, nowIso);
    tx.update(ref, patch);
    return { action: 'send', item, attempts: patch.attempts };
  });

  let status = claim.status;
  if (claim.action === 'send') {
    const { to, message, kind, templateVars } = claim.item;
    const result = await sendFn({ to, message, kind, vars: templateVars }, config);
    const outcome = logic.outcomePatch(claim.attempts, result, now().toISOString());
    await ref.update(outcome);
    status = outcome.status;
  }

  const bookingId = claim.item && claim.item.refs && claim.item.refs.bookingId;
  if (bookingId && status && status !== 'missing') {
    await db.collection('service_bookings').doc(bookingId).update({ 'dealerSms.status': status, 'dealerSms.updatedAt': now().toISOString() });
  }
  return { status, reason: claim.reason };
}

// Only work that can still make progress is queried, so permanently failed messages never crowd out retries.
const OUTBOX_DUE_QUERIES = [
  { status: 'queued', build: (c) => c.where('status', '==', 'queued') },
  // Only worth reading once credentials exist; otherwise they would just be skipped again.
  { status: 'not_configured', needsConfig: true, build: (c) => c.where('status', '==', 'not_configured') },
  { status: 'failed', build: (c) => c.where('status', '==', 'failed').where('retryable', '==', true) },
];

const errorCodeOf = (err) => (err && err.code ? String(err.code) : 'error');

/** Bounded by message count and wall-clock budget; one bad document never stops the run. */
async function processOutbox(db, { limit = 100, budgetMs = 300000, ...opts } = {}) {
  const config = opts.config || getSmsConfig();
  const stopAt = Date.now() + budgetMs;
  const counts = {};
  let handled = 0;

  for (const q of OUTBOX_DUE_QUERIES) {
    if (q.needsConfig && !config.configured) continue;
    if (handled >= limit) break;
    const snap = await q.build(db.collection(OUTBOX)).limit(limit - handled).get();
    for (const doc of snap.docs) {
      if (Date.now() > stopAt) return counts;
      handled += 1;
      try {
        const { status } = await deliverOutboxItem(db, doc.id, { ...opts, config });
        counts[status] = (counts[status] || 0) + 1;
      } catch (err) {
        console.warn(`[SMS] Outbox item failed to process (${errorCodeOf(err)})`);
        counts.error = (counts.error || 0) + 1;
      }
    }
  }
  return counts;
}

/** Queue every due, consented reminder exactly once per occurrence. */
async function processDueReminders(db, { now = () => new Date(), limit = 100 } = {}) {
  const today = logic.todayInIndia(now());
  const snap = await db.collection(REMINDERS).where('status', '==', 'active').where('nextDueDate', '<=', today).limit(limit).get();
  const counts = { queued: 0, skipped: 0 };
  const skipReasons = {};

  for (const doc of snap.docs) {
    let result;
    try {
      result = await db.runTransaction(async (tx) => {
        const reminderSnap = await tx.get(doc.ref);
        if (!reminderSnap.exists) return { action: 'skip', reason: 'missing' };
        const reminder = reminderSnap.data();
        const subjectCollection = SUBJECT_COLLECTIONS[reminder.subjectType];
        const subjectSnap = subjectCollection ? await tx.get(db.collection(subjectCollection).doc(String(reminder.subjectId))) : null;
        const subject = subjectSnap && subjectSnap.exists ? subjectSnap.data() : null;

        const plan = logic.planReminderRun(doc.id, reminder, subject, today);
        const nowIso = now().toISOString();
        if (plan.action !== 'enqueue') {
          // Unfixable-by-waiting problems park the reminder so later runs stop re-reading it.
          if (logic.BLOCKING_SKIP_REASONS.includes(plan.reason)) {
            tx.update(doc.ref, { status: 'blocked', lastSkipReason: plan.reason, updatedAt: nowIso });
          }
          return plan;
        }

        const outboxRef = db.collection(OUTBOX).doc(plan.outboxId);
        const outboxSnap = await tx.get(outboxRef);
        if (!outboxSnap.exists) {
          tx.create(outboxRef, {
            kind: plan.kind,
            to: plan.to,
            message: plan.message,
            templateVars: plan.vars,
            status: 'queued',
            attempts: 0,
            refs: { reminderId: doc.id, subjectType: reminder.subjectType, subjectId: String(reminder.subjectId), dueDate: plan.dueDate },
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
        tx.update(doc.ref, { nextDueDate: plan.nextDueDate, lastQueuedDueDate: plan.dueDate, lastSkipReason: null, updatedAt: nowIso });
        return plan;
      });
    } catch (err) {
      console.warn(`[SMS] Reminder failed to process (${errorCodeOf(err)})`);
      counts.errors = (counts.errors || 0) + 1;
      continue;
    }

    if (result.action === 'enqueue') counts.queued += 1;
    else {
      counts.skipped += 1;
      skipReasons[result.reason] = (skipReasons[result.reason] || 0) + 1;
    }
  }
  return { ...counts, skipReasons };
}

/**
 * Service booking created: match a real approved dealer, record the assignment and queue
 * a minimal dealer SMS. Never throws back into the booking; the booking already exists.
 */
async function handleBookingCreated(db, bookingId, { config = getSmsConfig(), sendFn = sendSms, now = () => new Date() } = {}) {
  const bookingRef = db.collection('service_bookings').doc(bookingId);
  const dealersSnap = await db.collection('users').where('role', '==', 'dealer').where('dealerStatus', '==', 'approved').get();
  const dealers = dealersSnap.docs.map((d) => logic.toDealerCandidate(d.id, d.data())).filter(Boolean);
  const outboxId = `dealer_booking_${bookingId}`;

  const queued = await db.runTransaction(async (tx) => {
    const bookingSnap = await tx.get(bookingRef);
    if (!bookingSnap.exists) return false;
    const booking = bookingSnap.data();
    if (booking.dealerAssignment) return false; // trigger retry: already handled

    const nowIso = now().toISOString();
    const match = logic.matchDealerForBooking(booking, dealers);
    if (match.status !== 'assigned') {
      tx.update(bookingRef, {
        dealerAssignment: { status: 'no_match', reason: match.reason, evaluatedAt: nowIso },
        dealerSms: { status: 'skipped', reason: 'no_dealer', updatedAt: nowIso },
      });
      return false;
    }

    const assignment = { status: 'assigned', dealerId: match.dealerId, matchedBy: match.matchedBy, evaluatedAt: nowIso };
    if (typeof match.distanceKm === 'number') assignment.distanceKm = match.distanceKm;

    if (!match.dealerPhone) {
      tx.update(bookingRef, { dealerAssignment: assignment, dealerSms: { status: 'skipped', reason: 'dealer_phone_missing', updatedAt: nowIso } });
      return false;
    }

    const outboxRef = db.collection(OUTBOX).doc(outboxId);
    const outboxSnap = await tx.get(outboxRef);
    if (!outboxSnap.exists) {
      tx.create(outboxRef, {
        kind: 'dealer_booking_alert',
        to: match.dealerPhone,
        message: logic.buildDealerBookingSms(bookingId, booking),
        templateVars: logic.buildDealerBookingVars(bookingId, booking),
        status: 'queued',
        attempts: 0,
        refs: { bookingId, dealerId: match.dealerId },
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    tx.update(bookingRef, { dealerAssignment: assignment, dealerSms: { status: 'queued', outboxId, updatedAt: nowIso } });
    return true;
  });

  if (queued) await deliverOutboxItem(db, outboxId, { config, sendFn, now });
}

const COMPLETION_REMINDER_TYPES = {
  filter_change: ['annual_service', 'filter_change'],
  filter_replacement: ['annual_service', 'filter_change'],
  installation: ['annual_service', 'filter_change'],
};

/**
 * Service booking moved to 'completed': the completion date becomes the new anchor.
 * Reminders are only created for users who recorded SMS consent; existing ones are re-anchored.
 */
async function handleBookingCompleted(db, bookingId, before, after, { now = () => new Date() } = {}) {
  if (!after || after.status !== 'completed' || (before && before.status === 'completed')) return;
  if (!after.userId) return;
  const completedDate = logic.todayInIndia(now());
  const types = COMPLETION_REMINDER_TYPES[after.serviceType] || ['annual_service'];
  const userRef = db.collection('users').doc(String(after.userId));

  for (const type of types) {
    const reminderRef = db.collection(REMINDERS).doc(logic.reminderId('user', String(after.userId), type));
    await db.runTransaction(async (tx) => {
      const [userSnap, reminderSnap] = await Promise.all([tx.get(userRef), tx.get(reminderRef)]);
      const user = userSnap.exists ? userSnap.data() : null;
      const consented = Boolean(user && user.smsConsent === true && user.smsOptOut !== true);
      if (!reminderSnap.exists && !consented) return;

      const patch = logic.reanchorReminder(reminderSnap.exists ? reminderSnap.data() : null, type, completedDate);
      if (!patch) return;
      const nowIso = now().toISOString();
      tx.set(
        reminderRef,
        {
          ...patch,
          subjectType: 'user',
          subjectId: String(after.userId),
          status: reminderSnap.exists ? reminderSnap.get('status') : 'active',
          lastCompletedBookingId: bookingId,
          updatedAt: nowIso,
          ...(reminderSnap.exists ? {} : { createdAt: nowIso }),
        },
        { merge: true }
      );
    });
  }
}

module.exports = {
  isTrustedAdminRequest,
  deliverOutboxItem,
  processOutbox,
  processDueReminders,
  handleBookingCreated,
  handleBookingCompleted,
};

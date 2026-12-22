/**
 * Water Shell Admin — SMS reminders & outbox (read/manage). Sending happens only server-side.
 */

import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from './firebase';
import type { SmsOutboxMessage, SmsReminder } from '../types';

export function subscribeReminders(onData: (items: SmsReminder[]) => void, onError: (message: string) => void): () => void {
  return onSnapshot(
    query(collection(db, 'sms_reminders'), orderBy('nextDueDate'), limit(500)),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SmsReminder)),
    (err) => onError(err.code === 'permission-denied' ? 'Permission denied for SMS reminders.' : 'Could not load SMS reminders.')
  );
}

export function subscribeOutbox(onData: (items: SmsOutboxMessage[]) => void, onError: (message: string) => void): () => void {
  return onSnapshot(
    query(collection(db, 'sms_outbox'), orderBy('createdAt', 'desc'), limit(200)),
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SmsOutboxMessage)),
    (err) => onError(err.code === 'permission-denied' ? 'Permission denied for the SMS outbox.' : 'Could not load the SMS outbox.')
  );
}

export function setReminderStatus(id: string, status: SmsReminder['status']): Promise<void> {
  return updateDoc(doc(db, 'sms_reminders', id), { status, updatedAt: new Date().toISOString() });
}

/** Records a customer's SMS opt-out on the subject and cancels all of their reminders. */
export async function optOutSubject(subjectType: SmsReminder['subjectType'], subjectId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);
  batch.update(doc(db, subjectType === 'legacy_customer' ? 'legacy_customers' : 'users', subjectId), {
    smsOptOut: true,
    updatedAt: nowIso,
  });
  const reminders = await getDocs(
    query(collection(db, 'sms_reminders'), where('subjectType', '==', subjectType), where('subjectId', '==', subjectId))
  );
  reminders.forEach((r) => batch.update(r.ref, { status: 'cancelled', updatedAt: nowIso }));
  await batch.commit();
}

export interface SmsQueueRunResult {
  success: boolean;
  reminders: { queued: number; skipped: number; skipReasons: Record<string, number> };
  outbox: Record<string, number>;
  /** Selected server-side provider and whether it is fully configured (never the credentials). */
  sms: { provider: 'textbee' | 'msg91' | null; configured: boolean };
}

/** Admin-only callable; also verified server-side. Fails if Cloud Functions are not deployed. */
export async function runSmsQueue(): Promise<SmsQueueRunResult> {
  const fn = httpsCallable<Record<string, never>, SmsQueueRunResult>(functions, 'processSmsQueue');
  const res = await fn({});
  return res.data;
}

export function maskPhone(phone: string): string {
  return phone.length > 4 ? `${'•'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}` : '••••';
}

/**
 * Water Shell Admin — Legacy customer import (Firestore writes).
 *
 * - Customers go to `legacy_customers` (never Firebase Auth); id = hash of the normalised phone,
 *   so re-importing the same person updates rather than duplicates, without putting the phone in the id.
 * - SMS consent comes only from the CSV's explicit column; an existing opt-out is never cleared.
 * - Reminders are created only with a recorded anchor date and consent (planImportedReminder).
 * Authorization is enforced by firestore.rules (isTrustedAdmin), not by this screen.
 */

import { doc, getDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { LegacyCustomerRow } from '../features/customers/legacyCsv';
import type { LegacyCustomer, SmsReminder } from '../types';
import {
  REMINDER_INTERVAL_MONTHS,
  planImportedReminder,
  reminderId,
  todayInIndia,
  type ReminderType,
} from './smsReminderDates';

const ROWS_PER_BATCH = 100; // ≤ 3 writes per row keeps each batch under Firestore's 500-write limit
const REMINDER_TYPES: ReminderType[] = ['filter_change', 'annual_service'];

export interface ImportSummary {
  imported: number;
  updated: number;
  skippedDuplicates: number;
  invalid: number;
  remindersCreated: number;
  remindersReanchored: number;
  /** Rows not written because a batch failed (import stops at the first failed batch). */
  notProcessed: number;
  error?: string;
}

export async function legacyCustomerId(phone: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(phone));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `lc_${hex.slice(0, 24)}`;
}

export async function importLegacyCustomers(
  rows: LegacyCustomerRow[],
  counts: { skippedDuplicates: number; invalid: number },
  onProgress?: (done: number, total: number) => void
): Promise<ImportSummary> {
  const summary: ImportSummary = {
    imported: 0,
    updated: 0,
    skippedDuplicates: counts.skippedDuplicates,
    invalid: counts.invalid,
    remindersCreated: 0,
    remindersReanchored: 0,
    notProcessed: 0,
  };
  const importBatchId = `imp_${Date.now().toString(36)}`;
  const today = todayInIndia();

  for (let start = 0; start < rows.length; start += ROWS_PER_BATCH) {
    const chunk = rows.slice(start, start + ROWS_PER_BATCH);
    const batch = writeBatch(db);
    const pending = { imported: 0, updated: 0, created: 0, reanchored: 0 };

    try {
      const prepared = await Promise.all(
        chunk.map(async (row) => {
          const id = await legacyCustomerId(row.phone);
          const [customerSnap, ...reminderSnaps] = await Promise.all([
            getDoc(doc(db, 'legacy_customers', id)),
            ...REMINDER_TYPES.map((t) => getDoc(doc(db, 'sms_reminders', reminderId('legacy_customer', id, t)))),
          ]);
          return { row, id, customerSnap, reminderSnaps };
        })
      );

      const nowIso = new Date().toISOString();
      for (const { row, id, customerSnap, reminderSnaps } of prepared) {
        const existing = customerSnap.exists() ? (customerSnap.data() as LegacyCustomer) : null;
        const smsOptOut = existing?.smsOptOut === true;
        const { line: _line, ...fields } = row;
        void _line;

        const customer: Omit<LegacyCustomer, 'id'> = {
          ...fields,
          smsConsent: row.smsConsent,
          smsOptOut,
          source: 'csv_import',
          importBatchId,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        };
        // merge: dates/fields absent from this CSV keep their previously recorded values
        batch.set(doc(db, 'legacy_customers', id), customer, { merge: true });
        if (existing) pending.updated += 1;
        else pending.imported += 1;

        const dates = {
          installationDate: row.installationDate ?? existing?.installationDate,
          lastFilterChangeDate: row.lastFilterChangeDate ?? existing?.lastFilterChangeDate,
          lastServiceDate: row.lastServiceDate ?? existing?.lastServiceDate,
        };
        REMINDER_TYPES.forEach((type, i) => {
          const snap = reminderSnaps[i];
          const current = snap.exists() ? (snap.data() as SmsReminder) : null;
          const plan = planImportedReminder(type, current, dates, row.smsConsent && !smsOptOut, today);
          if (plan.action === 'none') return;
          const ref = doc(db, 'sms_reminders', reminderId('legacy_customer', id, type));
          if (plan.action === 'create') {
            const reminder: Omit<SmsReminder, 'id'> = {
              subjectType: 'legacy_customer',
              subjectId: id,
              subjectName: row.name,
              type,
              intervalMonths: REMINDER_INTERVAL_MONTHS[type],
              anchorDate: plan.anchorDate,
              anchorSource: plan.anchorSource,
              nextDueDate: plan.nextDueDate,
              status: 'active',
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            batch.set(ref, reminder);
            pending.created += 1;
          } else {
            batch.update(ref, {
              anchorDate: plan.anchorDate,
              anchorSource: plan.anchorSource,
              nextDueDate: plan.nextDueDate,
              subjectName: row.name,
              updatedAt: nowIso,
            });
            pending.reanchored += 1;
          }
        });
      }

      await batch.commit();
    } catch (err: unknown) {
      summary.notProcessed = rows.length - start;
      // Firestore errors carry codes/messages, not row data; keep it generic anyway.
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : 'unknown';
      summary.error = `Import stopped at rows ${start + 1}–${start + chunk.length} (Firestore error: ${code}). Earlier rows were saved; re-importing the file is safe.`;
      return summary;
    }

    summary.imported += pending.imported;
    summary.updated += pending.updated;
    summary.remindersCreated += pending.created;
    summary.remindersReanchored += pending.reanchored;
    onProgress?.(Math.min(start + ROWS_PER_BATCH, rows.length), rows.length);
  }

  return summary;
}

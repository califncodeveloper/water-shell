/**
 * Water Shell Admin — SMS reminder date rules (pure).
 * Mirrors functions/services/smsLogic.js; parity is covered by tests/sms_reminders.test.mjs.
 */

export type ReminderType = 'filter_change' | 'annual_service';
export type ReminderAnchorSource = 'installation_date' | 'last_filter_change' | 'last_service_completed';

export const REMINDER_INTERVAL_MONTHS: Record<ReminderType, number> = {
  filter_change: 3,
  annual_service: 12,
};

export function normalizeIndianMobile(raw: string): string | null {
  let d = raw.replace(/[\s\-().]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.startsWith('0091')) d = d.slice(4);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function addMonths(isoDate: string, months: number): string {
  if (!isIsoDate(isoDate)) throw new Error('Invalid date');
  const [y, m, d] = isoDate.split('-').map(Number);
  const total = m - 1 + months;
  const ny = y + Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${String(ny).padStart(4, '0')}-${String(nm + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function todayInIndia(now: Date = new Date()): string {
  return new Date(now.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

export interface ReminderDates {
  installationDate?: string;
  lastFilterChangeDate?: string;
  lastServiceDate?: string;
}

export function pickReminderAnchor(
  type: ReminderType,
  dates: ReminderDates,
  today: string
): { anchorDate: string; anchorSource: ReminderAnchorSource } | null {
  const sources: [ReminderAnchorSource, string | undefined][] =
    type === 'filter_change'
      ? [['last_filter_change', dates.lastFilterChangeDate], ['installation_date', dates.installationDate]]
      : [['last_service_completed', dates.lastServiceDate], ['installation_date', dates.installationDate]];
  let best: { anchorDate: string; anchorSource: ReminderAnchorSource } | null = null;
  for (const [source, value] of sources) {
    if (!isIsoDate(value) || value > today) continue;
    if (!best || value > best.anchorDate) best = { anchorDate: value, anchorSource: source };
  }
  return best;
}

export function reminderId(subjectType: 'legacy_customer' | 'user', subjectId: string, type: ReminderType): string {
  return `${subjectType}_${subjectId}_${type}`;
}

export type ImportedReminderPlan =
  | { action: 'none'; reason: 'no_anchor' | 'no_consent' | 'unchanged' }
  | { action: 'create' | 'reanchor'; anchorDate: string; anchorSource: ReminderAnchorSource; nextDueDate: string };

/**
 * Reminder outcome for one imported customer and type. New reminders need a recorded
 * anchor AND explicit, non-withdrawn SMS consent. Existing reminders keep their
 * admin-set status (paused/cancelled stay so) and are only re-anchored when the date changed.
 */
export function planImportedReminder(
  type: ReminderType,
  existing: { anchorDate: string } | null,
  dates: ReminderDates,
  canSend: boolean,
  today: string
): ImportedReminderPlan {
  const anchor = pickReminderAnchor(type, dates, today);
  if (!anchor) return { action: 'none', reason: 'no_anchor' };
  if (existing && existing.anchorDate === anchor.anchorDate) return { action: 'none', reason: 'unchanged' };
  if (!existing && !canSend) return { action: 'none', reason: 'no_consent' };
  return {
    action: existing ? 'reanchor' : 'create',
    ...anchor,
    nextDueDate: addMonths(anchor.anchorDate, REMINDER_INTERVAL_MONTHS[type]),
  };
}

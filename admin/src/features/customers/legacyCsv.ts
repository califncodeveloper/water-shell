/**
 * Water Shell Admin — Legacy customer CSV parsing & validation (pure, no Firestore).
 *
 * Error messages name the row and column only; they never echo cell values (PII).
 */

import { isIsoDate, normalizeIndianMobile } from '../../services/smsReminderDates.ts';

export const MAX_CSV_BYTES = 2 * 1024 * 1024;
export const MAX_CSV_ROWS = 5000;

export const CSV_COLUMNS = [
  'name',
  'phone',
  'email',
  'address',
  'city',
  'pincode',
  'installation_date',
  'last_filter_change_date',
  'last_service_date',
  'sms_consent',
] as const;

type CsvColumn = (typeof CSV_COLUMNS)[number];
const REQUIRED_COLUMNS: CsvColumn[] = ['name', 'phone'];

export interface LegacyCustomerRow {
  /** 1-based line number in the file (header is line 1). */
  line: number;
  name: string;
  phone: string; // normalised +91XXXXXXXXXX
  email?: string;
  address?: string;
  city?: string;
  pincode?: string;
  installationDate?: string; // YYYY-MM-DD
  lastFilterChangeDate?: string;
  lastServiceDate?: string;
  smsConsent: boolean;
}

export interface CsvRowError {
  line: number;
  column?: string;
  message: string;
}

export interface CsvValidationResult {
  valid: LegacyCustomerRow[];
  errors: CsvRowError[];
  /** Rows skipped because an earlier row in the same file has the same phone number. */
  duplicates: { line: number; firstLine: number }[];
  fatal?: string;
}

/** RFC 4180-style parser: quoted fields, escaped quotes, commas/newlines inside quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Accepts YYYY-MM-DD, DD-MM-YYYY or DD/MM/YYYY. Returns YYYY-MM-DD or null. */
export function parseCsvDate(raw: string): string | null {
  const v = raw.trim();
  let iso: string | null = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) iso = v;
  const dmy = v.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) iso = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return iso && isIsoDate(iso) ? iso : null;
}

/** Explicit yes only. Blank means no consent. Returns null for unrecognised values. */
export function parseConsent(raw: string): boolean | null {
  const v = raw.trim().toLowerCase();
  if (v === '') return false;
  if (['yes', 'y', 'true', '1'].includes(v)) return true;
  if (['no', 'n', 'false', '0'].includes(v)) return false;
  return null;
}

function normaliseHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

export function validateLegacyCsv(text: string, today: string): CsvValidationResult {
  const result: CsvValidationResult = { valid: [], errors: [], duplicates: [] };
  const rows = parseCsv(text).filter((r) => r.some((c) => c.trim() !== ''));
  if (rows.length === 0) return { ...result, fatal: 'The file is empty.' };

  const header = rows[0].map(normaliseHeader);
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length > 0) return { ...result, fatal: `Missing required column(s): ${missing.join(', ')}.` };
  if (rows.length - 1 > MAX_CSV_ROWS) return { ...result, fatal: `Too many rows (max ${MAX_CSV_ROWS} per import).` };

  const index = new Map<string, number>();
  header.forEach((h, i) => {
    if ((CSV_COLUMNS as readonly string[]).includes(h) && !index.has(h)) index.set(h, i);
  });
  const firstLineByPhone = new Map<string, number>();

  // Physical line numbers are approximate when quoted cells contain newlines; data row N is reported as line N+1.
  rows.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (c: CsvColumn) => (index.has(c) ? (cells[index.get(c)!] ?? '').trim() : '');
    const rowErrors: CsvRowError[] = [];

    const name = get('name');
    if (!name) rowErrors.push({ line, column: 'name', message: 'Name is required.' });
    else if (name.length > 120) rowErrors.push({ line, column: 'name', message: 'Name is longer than 120 characters.' });

    const rawPhone = get('phone');
    const phone = rawPhone ? normalizeIndianMobile(rawPhone) : null;
    if (!rawPhone) rowErrors.push({ line, column: 'phone', message: 'Phone is required.' });
    else if (!phone) rowErrors.push({ line, column: 'phone', message: 'Phone is not a valid 10-digit Indian mobile number.' });

    const email = get('email');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) rowErrors.push({ line, column: 'email', message: 'Email format is invalid.' });

    const pincode = get('pincode');
    if (pincode && !/^\d{6}$/.test(pincode)) rowErrors.push({ line, column: 'pincode', message: 'PIN code must be 6 digits.' });

    const dates: Partial<Record<'installationDate' | 'lastFilterChangeDate' | 'lastServiceDate', string>> = {};
    const dateColumns: [CsvColumn, keyof typeof dates][] = [
      ['installation_date', 'installationDate'],
      ['last_filter_change_date', 'lastFilterChangeDate'],
      ['last_service_date', 'lastServiceDate'],
    ];
    for (const [column, key] of dateColumns) {
      const raw = get(column);
      if (!raw) continue;
      const iso = parseCsvDate(raw);
      if (!iso) rowErrors.push({ line, column, message: 'Date must be YYYY-MM-DD, DD-MM-YYYY or DD/MM/YYYY.' });
      else if (iso > today) rowErrors.push({ line, column, message: 'Date cannot be in the future.' });
      else dates[key] = iso;
    }
    if (dates.installationDate) {
      for (const key of ['lastFilterChangeDate', 'lastServiceDate'] as const) {
        if (dates[key] && dates[key]! < dates.installationDate) {
          rowErrors.push({ line, column: key === 'lastFilterChangeDate' ? 'last_filter_change_date' : 'last_service_date', message: 'Date is before the installation date.' });
        }
      }
    }

    const consent = parseConsent(get('sms_consent'));
    if (consent === null) rowErrors.push({ line, column: 'sms_consent', message: 'SMS consent must be yes/no (blank = no).' });

    if (rowErrors.length > 0) {
      result.errors.push(...rowErrors);
      return;
    }

    const firstLine = firstLineByPhone.get(phone!);
    if (firstLine !== undefined) {
      result.duplicates.push({ line, firstLine });
      return;
    }
    firstLineByPhone.set(phone!, line);

    const address = get('address').slice(0, 300);
    const city = get('city').slice(0, 80);
    result.valid.push({
      line,
      name,
      phone: phone!,
      smsConsent: consent === true,
      ...(email ? { email } : {}),
      ...(address ? { address } : {}),
      ...(city ? { city } : {}),
      ...(pincode ? { pincode } : {}),
      ...dates,
    });
  });

  return result;
}

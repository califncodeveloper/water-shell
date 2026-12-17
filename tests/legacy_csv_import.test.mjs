/**
 * Legacy customer CSV import: parsing, row-level validation, duplicate handling,
 * consent parsing, and PII-free error messages.
 * Run: node --test tests/legacy_csv_import.test.mjs
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, parseCsvDate, parseConsent, validateLegacyCsv, MAX_CSV_ROWS } from '../admin/src/features/customers/legacyCsv.ts';

const TODAY = '2026-12-09';
const HEADER = 'name,phone,email,address,city,pincode,installation_date,last_filter_change_date,last_service_date,sms_consent';

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, embedded commas/newlines, CRLF and BOM', () => {
    const rows = parseCsv('﻿a,b\r\n"x, y","say ""hi"""\r\n"multi\nline",z');
    assert.deepEqual(rows, [['a', 'b'], ['x, y', 'say "hi"'], ['multi\nline', 'z']]);
  });
});

describe('field parsers', () => {
  it('accepts ISO and Indian day-first dates, rejects impossible ones', () => {
    assert.equal(parseCsvDate('2025-03-01'), '2025-03-01');
    assert.equal(parseCsvDate('01/03/2025'), '2025-03-01');
    assert.equal(parseCsvDate('1-3-2025'), '2025-03-01');
    assert.equal(parseCsvDate('31/02/2025'), null);
    assert.equal(parseCsvDate('03/2025'), null);
  });

  it('requires explicit consent; blank means no', () => {
    assert.equal(parseConsent('Yes'), true);
    assert.equal(parseConsent(''), false);
    assert.equal(parseConsent('no'), false);
    assert.equal(parseConsent('maybe'), null);
  });
});

describe('validateLegacyCsv', () => {
  it('validates and normalises a good row', () => {
    const res = validateLegacyCsv(`${HEADER}\nAsha,98765 43210,asha@example.com,"12 Main Rd, Tambaram",Chennai,600045,15/03/2024,2024-09-10,,yes\n`, TODAY);
    assert.deepEqual(res.errors, []);
    assert.deepEqual(res.valid, [{
      line: 2, name: 'Asha', phone: '+919876543210', smsConsent: true, email: 'asha@example.com',
      address: '12 Main Rd, Tambaram', city: 'Chennai', pincode: '600045', installationDate: '2024-03-15', lastFilterChangeDate: '2024-09-10',
    }]);
  });

  it('reports row-level errors without echoing cell values', () => {
    const csv = `${HEADER}\n,12345,bad-email,,,60004,2030-01-01,31/02/2024,,perhaps\n`;
    const res = validateLegacyCsv(csv, TODAY);
    assert.equal(res.valid.length, 0);
    const byColumn = Object.fromEntries(res.errors.map((e) => [e.column, e.message]));
    assert.deepEqual(Object.keys(byColumn).sort(), ['email', 'installation_date', 'last_filter_change_date', 'name', 'phone', 'pincode', 'sms_consent']);
    assert.ok(res.errors.every((e) => e.line === 2));
    const allMessages = res.errors.map((e) => e.message).join(' ');
    for (const value of ['12345', 'bad-email', '60004', '2030-01-01', 'perhaps']) assert.equal(allMessages.includes(value), false, value);
  });

  it('rejects service/filter dates earlier than installation', () => {
    const res = validateLegacyCsv(`${HEADER}\nA,9876543210,,,,,2024-05-01,2024-04-01,,no\n`, TODAY);
    assert.equal(res.errors[0].column, 'last_filter_change_date');
  });

  it('skips duplicate phone numbers within the file (different formatting, same number)', () => {
    const csv = `${HEADER}\nA,9876543210,,,,,,,,yes\nB,+91 98765-43210,,,,,,,,no\nC,9876543211,,,,,,,,\n`;
    const res = validateLegacyCsv(csv, TODAY);
    assert.deepEqual(res.valid.map((r) => r.name), ['A', 'C']);
    assert.deepEqual(res.duplicates, [{ line: 3, firstLine: 2 }]);
  });

  it('fails fast on missing required columns, empty files and oversized files', () => {
    assert.match(validateLegacyCsv('name,email\nA,a@b.co\n', TODAY).fatal, /phone/);
    assert.match(validateLegacyCsv('', TODAY).fatal, /empty/);
    const big = `name,phone\n${'A,9876543210\n'.repeat(MAX_CSV_ROWS + 1)}`;
    assert.match(validateLegacyCsv(big, TODAY).fatal, /Too many rows/);
  });

  it('accepts header variations and ignores unknown columns and blank lines', () => {
    const res = validateLegacyCsv('Name, Phone ,Notes,SMS Consent\nA,9876543210,ignored,Y\n\n', TODAY);
    assert.equal(res.valid.length, 1);
    assert.equal(res.valid[0].smsConsent, true);
  });
});

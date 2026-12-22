/**
 * Water Shell Admin — Previous-customer CSV import.
 * Preview + row-level validation before anything is written. Admin-only access is enforced
 * by firestore.rules (legacy_customers / sms_reminders require isTrustedAdmin), not by this route.
 */

import { useState, type ChangeEvent } from 'react';
import { Upload, FileDown, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { CSV_COLUMNS, MAX_CSV_BYTES, MAX_CSV_ROWS, validateLegacyCsv, type CsvValidationResult } from './legacyCsv';
import { importLegacyCustomers, type ImportSummary } from '../../services/legacyCustomerService';
import { maskPhone } from '../../services/smsAdminService';
import { pickReminderAnchor, todayInIndia } from '../../services/smsReminderDates';

const PREVIEW_ROWS = 50;
const ERROR_ROWS = 200;

const TEMPLATE =
  `${CSV_COLUMNS.join(',')}\n` +
  'Sample Customer,9876543210,sample@example.com,"12 Main Road, Tambaram",Chennai,600045,2024-03-15,2024-09-10,2025-03-01,yes\n';

export function CustomerImportPage() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [validation, setValidation] = useState<CsvValidationResult | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const today = todayInIndia();

  const reset = () => {
    setFileName(null);
    setValidation(null);
    setReadError(null);
    setSummary(null);
    setProgress(null);
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    reset();
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      setReadError('Please choose a .csv file (export from Excel/Sheets as CSV).');
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      setReadError('File is larger than 2 MB. Split it into smaller files.');
      return;
    }
    setFileName(file.name);
    try {
      setValidation(validateLegacyCsv(await file.text(), today));
    } catch {
      setReadError('Could not read the file. Make sure it is a UTF-8 CSV.');
    }
  };

  const handleImport = async () => {
    if (!validation || validation.valid.length === 0) return;
    const invalidLines = new Set(validation.errors.map((err) => err.line)).size;
    setImporting(true);
    setProgress({ done: 0, total: validation.valid.length });
    const result = await importLegacyCustomers(
      validation.valid,
      { skippedDuplicates: validation.duplicates.length, invalid: invalidLines },
      (done, total) => setProgress({ done, total })
    );
    setSummary(result);
    setImporting(false);
  };

  const invalidLineCount = validation ? new Set(validation.errors.map((err) => err.line)).size : 0;

  return (
    <div style={{ width: '100%', maxWidth: 1400 }}>
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>Import Previous Customers</h1>
        <p className="text-secondary" style={{ marginTop: 4 }}>
          Upload a CSV of customers from before the app. They are stored separately from app accounts; no logins are
          created. SMS reminders are created only when a recorded date and explicit SMS consent (<code>sms_consent=yes</code>) are present.
        </p>
      </header>

      <section className="card" style={{ padding: 20, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <label className="btn btn-primary" style={{ cursor: importing ? 'not-allowed' : 'pointer' }}>
            <Upload size={16} style={{ marginRight: 6 }} />
            Choose CSV file
            <input type="file" accept=".csv,text/csv" onChange={handleFile} disabled={importing} style={{ display: 'none' }} />
          </label>
          <a
            className="btn btn-secondary"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`}
            download="water-shell-customer-import-template.csv"
          >
            <FileDown size={16} style={{ marginRight: 6 }} />
            Download template
          </a>
          {fileName && <span className="text-secondary" style={{ fontSize: 13 }}>{fileName}</span>}
          {(validation || readError) && !importing && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={reset}>
              Clear
            </button>
          )}
        </div>
        <p className="text-secondary" style={{ fontSize: 12, marginTop: 12, marginBottom: 0 }}>
          Columns: {CSV_COLUMNS.join(', ')}. Required: name, phone. Dates: YYYY-MM-DD, DD-MM-YYYY or DD/MM/YYYY, not in
          the future. Max {MAX_CSV_ROWS} rows / 2 MB. The same phone number twice in one file is skipped; a phone already
          imported is updated (an existing SMS opt-out is kept).
        </p>
      </section>

      {readError && (
        <div role="alert" className="card" style={{ padding: 16, marginBottom: 20, background: 'var(--color-error-bg)', color: 'var(--color-error)' }}>
          {readError}
        </div>
      )}

      {validation?.fatal && (
        <div role="alert" className="card" style={{ padding: 16, marginBottom: 20, background: 'var(--color-error-bg)', color: 'var(--color-error)' }}>
          {validation.fatal}
        </div>
      )}

      {validation && !validation.fatal && !summary && (
        <>
          <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 20 }}>
            <div className="card" style={{ padding: 16, borderLeft: '4px solid var(--color-success)' }}>
              <div className="text-secondary" style={{ fontSize: 13 }}>Ready to import</div>
              <div style={{ fontSize: 24, fontWeight: 700 }}>{validation.valid.length}</div>
            </div>
            <div className="card" style={{ padding: 16, borderLeft: '4px solid var(--color-error)' }}>
              <div className="text-secondary" style={{ fontSize: 13 }}>Invalid rows</div>
              <div style={{ fontSize: 24, fontWeight: 700 }}>{invalidLineCount}</div>
            </div>
            <div className="card" style={{ padding: 16, borderLeft: '4px solid var(--color-warning)' }}>
              <div className="text-secondary" style={{ fontSize: 13 }}>Duplicate rows (skipped)</div>
              <div style={{ fontSize: 24, fontWeight: 700 }}>{validation.duplicates.length}</div>
            </div>
            <div className="card" style={{ padding: 16, borderLeft: '4px solid var(--color-primary)' }}>
              <div className="text-secondary" style={{ fontSize: 13 }}>With SMS consent</div>
              <div style={{ fontSize: 24, fontWeight: 700 }}>{validation.valid.filter((r) => r.smsConsent).length}</div>
            </div>
          </section>

          {validation.errors.length > 0 && (
            <section className="card" style={{ padding: 0, marginBottom: 20, overflow: 'hidden' }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={16} color="var(--color-error)" /> Row errors (these rows will not be imported)
              </h2>
              <div style={{ overflowX: 'auto', maxHeight: 320 }}>
                <table className="table" style={{ width: '100%', fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th style={{ padding: '8px 16px' }}>Line</th>
                      <th style={{ padding: '8px 16px' }}>Column</th>
                      <th style={{ padding: '8px 16px' }}>Problem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validation.errors.slice(0, ERROR_ROWS).map((err, i) => (
                      <tr key={`${err.line}-${err.column}-${i}`}>
                        <td style={{ padding: '8px 16px' }}>{err.line}</td>
                        <td style={{ padding: '8px 16px' }}>{err.column ?? '—'}</td>
                        <td style={{ padding: '8px 16px' }}>{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {validation.errors.length > ERROR_ROWS && (
                <p className="text-secondary" style={{ fontSize: 12, padding: '8px 16px' }}>
                  Showing the first {ERROR_ROWS} of {validation.errors.length} errors.
                </p>
              )}
            </section>
          )}

          {validation.duplicates.length > 0 && (
            <p className="text-secondary" style={{ fontSize: 13, marginBottom: 20 }}>
              Duplicate phone numbers skipped on line(s):{' '}
              {validation.duplicates.slice(0, 50).map((d) => `${d.line} (same as ${d.firstLine})`).join(', ')}
              {validation.duplicates.length > 50 ? '…' : ''}
            </p>
          )}

          {validation.valid.length > 0 && (
            <section className="card" style={{ padding: 0, marginBottom: 20, overflow: 'hidden' }}>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, padding: '14px 16px' }}>Preview</h2>
              <div style={{ overflowX: 'auto' }}>
                <table className="table" style={{ width: '100%', fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th style={{ padding: '8px 16px' }}>Line</th>
                      <th style={{ padding: '8px 16px' }}>Name</th>
                      <th style={{ padding: '8px 16px' }}>Phone</th>
                      <th style={{ padding: '8px 16px' }}>Installed</th>
                      <th style={{ padding: '8px 16px' }}>Last filter change</th>
                      <th style={{ padding: '8px 16px' }}>Last service</th>
                      <th style={{ padding: '8px 16px' }}>SMS consent</th>
                      <th style={{ padding: '8px 16px' }}>Reminders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validation.valid.slice(0, PREVIEW_ROWS).map((r) => {
                      const filter = r.smsConsent && pickReminderAnchor('filter_change', r, today);
                      const service = r.smsConsent && pickReminderAnchor('annual_service', r, today);
                      const reminders = [filter ? '3-month filter' : null, service ? 'Annual service' : null].filter(Boolean);
                      return (
                        <tr key={r.line}>
                          <td style={{ padding: '8px 16px' }}>{r.line}</td>
                          <td style={{ padding: '8px 16px' }}>{r.name}</td>
                          <td style={{ padding: '8px 16px', fontFamily: 'var(--font-mono)' }}>{maskPhone(r.phone)}</td>
                          <td style={{ padding: '8px 16px' }}>{r.installationDate ?? '—'}</td>
                          <td style={{ padding: '8px 16px' }}>{r.lastFilterChangeDate ?? '—'}</td>
                          <td style={{ padding: '8px 16px' }}>{r.lastServiceDate ?? '—'}</td>
                          <td style={{ padding: '8px 16px' }}>
                            <span className={`badge ${r.smsConsent ? 'badge-success' : 'badge-neutral'}`}>{r.smsConsent ? 'Yes' : 'No'}</span>
                          </td>
                          <td style={{ padding: '8px 16px' }}>
                            {reminders.length > 0 ? reminders.join(', ') : <span className="text-secondary">{r.smsConsent ? 'No recorded date' : 'No consent'}</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {validation.valid.length > PREVIEW_ROWS && (
                <p className="text-secondary" style={{ fontSize: 12, padding: '8px 16px' }}>
                  Showing {PREVIEW_ROWS} of {validation.valid.length} valid rows.
                </p>
              )}
            </section>
          )}

          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button type="button" className="btn btn-primary" disabled={importing || validation.valid.length === 0} onClick={handleImport}>
              {importing ? 'Importing…' : `Import ${validation.valid.length} customer(s)`}
            </button>
            {progress && importing && (
              <span className="text-secondary" style={{ fontSize: 13 }} aria-live="polite">
                {progress.done} / {progress.total}
              </span>
            )}
          </div>
        </>
      )}

      {summary && (
        <section className="card" style={{ padding: 20 }} aria-live="polite">
          <h2 style={{ fontSize: 18, fontWeight: 700, marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            {summary.error ? <AlertTriangle size={18} color="var(--color-error)" /> : <CheckCircle2 size={18} color="var(--color-success)" />}
            Import {summary.error ? 'incomplete' : 'complete'}
          </h2>
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
            <li>Imported (new): {summary.imported}</li>
            <li>Updated (existing phone): {summary.updated}</li>
            <li>Skipped (duplicate in file): {summary.skippedDuplicates}</li>
            <li>Invalid (not imported): {summary.invalid}</li>
            <li>Reminders created: {summary.remindersCreated}; re-anchored: {summary.remindersReanchored}</li>
            {summary.notProcessed > 0 && <li>Not processed: {summary.notProcessed}</li>}
          </ul>
          {summary.error && (
            <p role="alert" style={{ color: 'var(--color-error)', marginBottom: 0 }}>
              {summary.error}
            </p>
          )}
          <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 16 }} onClick={reset}>
            Import another file
          </button>
        </section>
      )}
    </div>
  );
}

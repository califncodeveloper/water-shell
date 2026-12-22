/**
 * Water Shell Admin — SMS reminders & delivery log.
 * Shows real Firestore state only; a message is "sent" only when the backend recorded provider acceptance.
 */

import { useEffect, useState } from 'react';
import { MessageSquare, Play, Info } from 'lucide-react';
import type { SmsOutboxMessage, SmsReminder, SmsStatus } from '../../types';
import {
  maskPhone,
  optOutSubject,
  runSmsQueue,
  setReminderStatus,
  subscribeOutbox,
  subscribeReminders,
  type SmsQueueRunResult,
} from '../../services/smsAdminService';

const STATUS_BADGE: Record<SmsStatus, string> = {
  queued: 'badge-info',
  not_configured: 'badge-warning',
  sending: 'badge-info',
  sent: 'badge-success',
  failed: 'badge-error',
};

const STATUS_LABEL: Record<SmsStatus, string> = {
  queued: 'Queued',
  not_configured: 'Not configured',
  sending: 'Sending (check)',
  sent: 'Sent (provider accepted)',
  failed: 'Failed',
};

const KIND_LABEL: Record<SmsOutboxMessage['kind'], string> = {
  filter_change_reminder: 'Filter change reminder',
  annual_service_reminder: 'Annual service reminder',
  dealer_booking_alert: 'Dealer booking alert',
};

const PROVIDER_LABEL = { textbee: 'TextBee', msg91: 'MSG91' } as const;

const SKIP_REASON_LABEL: Record<string, string> = {
  no_consent: 'No SMS consent',
  opted_out: 'Opted out',
  invalid_phone: 'Invalid phone',
  subject_missing: 'Customer record missing',
  invalid_dates: 'Invalid dates',
};

export function SmsRemindersPage() {
  const [reminders, setReminders] = useState<SmsReminder[]>([]);
  const [outbox, setOutbox] = useState<SmsOutboxMessage[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<SmsQueueRunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsubReminders = subscribeReminders(setReminders, setLoadError);
    const unsubOutbox = subscribeOutbox(setOutbox, setLoadError);
    return () => {
      unsubReminders();
      unsubOutbox();
    };
  }, []);

  const handleRun = async () => {
    setRunning(true);
    setRunError(null);
    setRunResult(null);
    try {
      setRunResult(await runSmsQueue());
    } catch (err: unknown) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
      setRunError(
        code.includes('not-found') || code.includes('unavailable')
          ? 'The SMS backend function is not reachable. It must be deployed (Cloud Functions) before reminders can be queued or sent.'
          : code.includes('internal')
            ? 'SMS processing failed on the server or the function is not deployed. Check the Cloud Functions logs.'
            : code.includes('permission-denied')
            ? 'Your account is not a trusted administrator for SMS processing.'
            : 'Could not run the SMS queue.'
      );
    } finally {
      setRunning(false);
    }
  };

  const changeStatus = async (r: SmsReminder, status: SmsReminder['status']) => {
    if (status === 'cancelled' && !window.confirm('Cancel this reminder? It will not send again unless re-activated.')) return;
    setBusyId(r.id);
    try {
      await setReminderStatus(r.id, status);
    } catch {
      alert('Could not update the reminder.');
    } finally {
      setBusyId(null);
    }
  };

  const handleOptOut = async (r: SmsReminder) => {
    if (!window.confirm('Record an SMS opt-out for this customer and cancel all of their reminders?')) return;
    setBusyId(r.id);
    try {
      await optOutSubject(r.subjectType, r.subjectId);
    } catch {
      alert('Could not record the opt-out.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ width: '100%', maxWidth: 1600 }}>
      <header style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
            <MessageSquare size={26} /> SMS Reminders
          </h1>
          <p className="text-secondary" style={{ marginTop: 4 }}>
            3-month sponge/filter change and annual service reminders, plus dealer alerts for new service bookings.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleRun} disabled={running}>
          <Play size={16} style={{ marginRight: 6 }} />
          {running ? 'Running…' : 'Run due reminders & retry SMS'}
        </button>
      </header>

      <div className="card" style={{ padding: 14, marginBottom: 20, display: 'flex', gap: 10, background: 'var(--color-info-bg)', fontSize: 13 }}>
        <Info size={18} style={{ flexShrink: 0 }} />
        <div>
          Once the scheduled function is deployed it checks every 15 minutes, so reminders and retries can be delayed by
          up to about 15 minutes (not exact-time). <strong>Run</strong> does the same check now. Exactly one provider
          (TextBee or MSG91) is selected on the server; if it is not fully configured, messages stay{' '}
          <em>Not configured</em> and are delivered later. “Sent” means the provider accepted the message, not that the
          handset received it.
        </div>
      </div>

      {loadError && (
        <div role="alert" className="card" style={{ padding: 14, marginBottom: 20, background: 'var(--color-error-bg)', color: 'var(--color-error)' }}>
          {loadError}
        </div>
      )}
      {runError && (
        <div role="alert" className="card" style={{ padding: 14, marginBottom: 20, background: 'var(--color-error-bg)', color: 'var(--color-error)' }}>
          {runError}
        </div>
      )}
      {runResult && (
        <div className="card" style={{ padding: 14, marginBottom: 20, background: 'var(--color-success-bg)', fontSize: 13 }} aria-live="polite">
          SMS provider:{' '}
          {runResult.sms.provider ? `${PROVIDER_LABEL[runResult.sms.provider]} (${runResult.sms.configured ? 'configured' : 'missing settings, nothing is sent'})` : 'not selected (nothing is sent)'}
          . Reminders queued: {runResult.reminders.queued}, skipped: {runResult.reminders.skipped}
          {Object.keys(runResult.reminders.skipReasons).length > 0 &&
            ` (${Object.entries(runResult.reminders.skipReasons).map(([k, v]) => `${SKIP_REASON_LABEL[k] ?? k}: ${v}`).join(', ')})`}
          . Outbox:{' '}
          {Object.keys(runResult.outbox).length === 0
            ? 'nothing pending'
            : Object.entries(runResult.outbox).map(([k, v]) => `${STATUS_LABEL[k as SmsStatus] ?? k}: ${v}`).join(', ')}
          .
        </div>
      )}

      <section className="card" style={{ padding: 0, marginBottom: 24, overflow: 'hidden' }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, padding: '14px 16px' }}>Reminders ({reminders.length})</h2>
        {reminders.length === 0 ? (
          <p className="text-secondary" style={{ padding: '0 16px 16px', margin: 0 }}>
            No reminders yet. They are created from imported customers with consent and a recorded date, or when an app
            customer with recorded SMS consent has a service completed.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table" style={{ width: '100%', fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={{ padding: '8px 16px' }}>Customer</th>
                  <th style={{ padding: '8px 16px' }}>Type</th>
                  <th style={{ padding: '8px 16px' }}>Anchor</th>
                  <th style={{ padding: '8px 16px' }}>Next due</th>
                  <th style={{ padding: '8px 16px' }}>Status</th>
                  <th style={{ padding: '8px 16px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reminders.map((r) => (
                  <tr key={r.id}>
                    <td style={{ padding: '8px 16px' }}>
                      <div style={{ fontWeight: 600 }}>{r.subjectName ?? r.subjectId}</div>
                      <div className="text-secondary" style={{ fontSize: 11 }}>{r.subjectType === 'user' ? 'App customer' : 'Imported customer'}</div>
                    </td>
                    <td style={{ padding: '8px 16px' }}>{r.type === 'filter_change' ? 'Filter (every 3 months)' : 'Service (yearly)'}</td>
                    <td style={{ padding: '8px 16px' }}>
                      {r.anchorDate}
                      <div className="text-secondary" style={{ fontSize: 11 }}>{r.anchorSource.replace(/_/g, ' ')}</div>
                    </td>
                    <td style={{ padding: '8px 16px' }}>
                      {r.nextDueDate}
                      {r.lastSkipReason && (
                        <div style={{ fontSize: 11, color: 'var(--color-warning)' }}>{SKIP_REASON_LABEL[r.lastSkipReason] ?? r.lastSkipReason}</div>
                      )}
                    </td>
                    <td style={{ padding: '8px 16px' }}>
                      <span className={`badge ${r.status === 'active' ? 'badge-success' : r.status === 'paused' || r.status === 'blocked' ? 'badge-warning' : 'badge-neutral'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td style={{ padding: '8px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {r.status === 'active' && (
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === r.id} onClick={() => changeStatus(r, 'paused')}>
                          Pause
                        </button>
                      )}
                      {r.status !== 'active' && (
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === r.id} onClick={() => changeStatus(r, 'active')}>
                          Resume
                        </button>
                      )}
                      {r.status !== 'cancelled' && (
                        <button type="button" className="btn btn-secondary btn-sm" style={{ marginLeft: 6 }} disabled={busyId === r.id} onClick={() => changeStatus(r, 'cancelled')}>
                          Cancel
                        </button>
                      )}
                      <button type="button" className="btn btn-destructive btn-sm" style={{ marginLeft: 6 }} disabled={busyId === r.id} onClick={() => handleOptOut(r)}>
                        Opt out
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, padding: '14px 16px' }}>Delivery log (latest {outbox.length})</h2>
        {outbox.length === 0 ? (
          <p className="text-secondary" style={{ padding: '0 16px 16px', margin: 0 }}>No SMS messages have been queued.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table" style={{ width: '100%', fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={{ padding: '8px 16px' }}>Created</th>
                  <th style={{ padding: '8px 16px' }}>Type</th>
                  <th style={{ padding: '8px 16px' }}>To</th>
                  <th style={{ padding: '8px 16px' }}>Status</th>
                  <th style={{ padding: '8px 16px' }}>Attempts</th>
                  <th style={{ padding: '8px 16px' }}>Reference</th>
                </tr>
              </thead>
              <tbody>
                {outbox.map((m) => (
                  <tr key={m.id}>
                    <td style={{ padding: '8px 16px' }}>{new Date(m.createdAt).toLocaleString('en-IN')}</td>
                    <td style={{ padding: '8px 16px' }}>{KIND_LABEL[m.kind] ?? m.kind}</td>
                    <td style={{ padding: '8px 16px', fontFamily: 'var(--font-mono)' }}>{maskPhone(m.to)}</td>
                    <td style={{ padding: '8px 16px' }}>
                      <span className={`badge ${STATUS_BADGE[m.status] ?? 'badge-neutral'}`}>{STATUS_LABEL[m.status] ?? m.status}</span>
                      {m.status === 'failed' && (
                        <div className="text-secondary" style={{ fontSize: 11 }}>
                          {m.lastErrorCode ?? 'error'}
                          {m.retryable === false ? ' · no more retries' : ' · will retry on next run'}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '8px 16px' }}>{m.attempts}</td>
                    <td style={{ padding: '8px 16px', fontSize: 12 }}>
                      {m.refs?.bookingId ? `Booking ${m.refs.bookingId}` : m.refs?.dueDate ? `Due ${m.refs.dueDate}` : '—'}
                      {m.refs?.dealerId && <div className="text-secondary" style={{ fontSize: 11 }}>Dealer {m.refs.dealerId}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

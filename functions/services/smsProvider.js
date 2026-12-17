/**
 * Water Shell Functions — SMS provider selection and adapters (server-side only).
 *
 * Exactly ONE provider is used, chosen by SMS_PROVIDER=textbee|msg91. If it is unset, unknown, or the
 * selected provider lacks required settings, nothing is sent and callers keep messages as `not_configured`.
 * There is NEVER an automatic fallback to the other provider: after an error or timeout that could
 * double-send or incur an unapproved charge.
 *
 * Credentials come only from the Functions runtime (Secret Manager secrets bound to the function, or
 * functions/.secret.local in the emulator). They are never returned, logged or stored.
 * "ok" means the provider explicitly ACCEPTED the message; it is not a handset delivery receipt.
 *
 * TextBee: POST {base}/gateway/devices/{deviceId}/send-sms, header x-api-key.
 * MSG91 (Flow API, per MSG91's SMS Flow reference at api.msg91.com/apidoc/textsms/send-sms-flow.php —
 * the only page that publishes the request body; verify with MSG91 before enabling in production):
 *   POST https://api.msg91.com/api/v5/flow/  header `authkey`
 *   { flow_id, sender?, recipients: [{ mobiles: "91XXXXXXXXXX", VAR1, VAR2 }] }
 *   success { type: "success", message: "<request id>" }; failure { type: "error", message: "..." }
 */

const TEXTBEE_API_BASE = 'https://api.textbee.dev/api/v1';
// The reference page prints http://; the key must never travel in cleartext, so https is used.
const MSG91_FLOW_URL = 'https://api.msg91.com/api/v5/flow/';
const REQUEST_TIMEOUT_MS = 15000;
const MSG91_VAR_MAX_CHARS = 40; // DLT variable value limit documented by MSG91

// Outbox `kind` doubles as the MSG91 template key; each needs its own approved flow.
const MSG91_FLOW_ENV = {
  filter_change_reminder: 'MSG91_FLOW_ID_FILTER_REMINDER',
  annual_service_reminder: 'MSG91_FLOW_ID_ANNUAL_SERVICE',
  dealer_booking_alert: 'MSG91_FLOW_ID_DEALER_ALERT',
};

const SECRET_NAMES = {
  textbee: ['TEXTBEE_API_KEY', 'TEXTBEE_DEVICE_ID'],
  msg91: ['MSG91_AUTHKEY'],
};

/** Secret names to bind for the selected provider only (so the unused provider's secrets are not needed to deploy). */
function secretNamesFor(provider) {
  return SECRET_NAMES[String(provider || '').trim().toLowerCase()] || [];
}

function getSmsConfig(env = process.env) {
  const provider = String(env.SMS_PROVIDER || '').trim().toLowerCase();

  if (provider === 'textbee') {
    const apiKey = String(env.TEXTBEE_API_KEY || '').trim();
    const deviceId = String(env.TEXTBEE_DEVICE_ID || '').trim();
    return { provider, configured: Boolean(apiKey && deviceId), apiKey, deviceId };
  }

  if (provider === 'msg91') {
    const authkey = String(env.MSG91_AUTHKEY || '').trim();
    const senderId = String(env.MSG91_SENDER_ID || '').trim();
    const flows = {};
    for (const [kind, name] of Object.entries(MSG91_FLOW_ENV)) flows[kind] = String(env[name] || '').trim();
    const configured = Boolean(authkey) && Object.values(flows).every(Boolean);
    return { provider, configured, authkey, senderId, flows };
  }

  // Unset or unrecognised: send nothing.
  return { provider: null, configured: false };
}

/** POST JSON with a timeout. Never throws: returns { res, body } or { errorCode, retryable }. */
async function postJson(url, headers, payload, fetchImpl) {
  if (typeof fetchImpl !== 'function') return { errorCode: 'fetch_unavailable', retryable: false };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { res, body };
  } catch (err) {
    // A timeout is ambiguous (the provider may have accepted it), so it is not auto-retried to avoid duplicates.
    if (err && err.name === 'AbortError') return { errorCode: 'timeout', retryable: false };
    return { errorCode: 'network_error', retryable: true };
  } finally {
    clearTimeout(timer);
  }
}

const isRetryableStatus = (status) => status === 429 || status >= 500;

async function sendViaTextbee({ to, message }, config, fetchImpl) {
  const out = await postJson(
    `${TEXTBEE_API_BASE}/gateway/devices/${encodeURIComponent(config.deviceId)}/send-sms`,
    { 'x-api-key': config.apiKey },
    { recipients: [to], message },
    fetchImpl
  );
  if (!out.res) return { ok: false, errorCode: out.errorCode, retryable: out.retryable };
  if (!out.res.ok) return { ok: false, errorCode: `http_${out.res.status}`, retryable: isRetryableStatus(out.res.status) };

  const data = out.body && typeof out.body === 'object' ? out.body.data : null;
  // Only an explicit provider acknowledgement counts as sent.
  if (!data || data.success !== true) return { ok: false, errorCode: 'unconfirmed_response', retryable: false };
  return { ok: true, providerMessageId: typeof data.smsBatchId === 'string' ? data.smsBatchId : null };
}

async function sendViaMsg91({ to, kind, vars }, config, fetchImpl) {
  const flowId = config.flows[kind];
  if (!flowId) return { ok: false, errorCode: 'missing_template', retryable: false };
  if (!Array.isArray(vars) || vars.length === 0 || vars.length > 2) return { ok: false, errorCode: 'invalid_template_vars', retryable: false };

  const recipient = { mobiles: String(to).replace(/^\+/, '') }; // MSG91 wants "91XXXXXXXXXX", no "+"
  vars.forEach((value, i) => {
    recipient[`VAR${i + 1}`] = String(value).slice(0, MSG91_VAR_MAX_CHARS);
  });

  const out = await postJson(
    MSG91_FLOW_URL,
    { authkey: config.authkey },
    { flow_id: flowId, ...(config.senderId ? { sender: config.senderId } : {}), recipients: [recipient] },
    fetchImpl
  );
  if (!out.res) return { ok: false, errorCode: out.errorCode, retryable: out.retryable };

  const body = out.body && typeof out.body === 'object' ? out.body : null;
  if (out.res.ok && body && body.type === 'success') {
    return { ok: true, providerMessageId: typeof body.message === 'string' ? body.message : null };
  }
  // Rejections (bad authkey, flow/DLT/template problems) need a configuration fix, so retrying unchanged is pointless.
  if (body && body.type === 'error') return { ok: false, errorCode: 'msg91_rejected', retryable: false };
  if (!out.res.ok) return { ok: false, errorCode: `http_${out.res.status}`, retryable: isRetryableStatus(out.res.status) };
  return { ok: false, errorCode: 'unconfirmed_response', retryable: false };
}

/**
 * Send one SMS through the selected provider. Never throws; returns { ok, providerMessageId?, errorCode?, retryable? }.
 * `message` is the free text (TextBee); `kind` + `vars` identify the approved template and its variables (MSG91).
 * Error codes are generic so no provider payload or phone number reaches logs/UI.
 */
async function sendSms(msg, config, fetchImpl = globalThis.fetch) {
  if (!config || !config.configured) return { ok: false, errorCode: 'not_configured', retryable: true };
  if (config.provider === 'textbee') return sendViaTextbee(msg, config, fetchImpl);
  if (config.provider === 'msg91') return sendViaMsg91(msg, config, fetchImpl);
  return { ok: false, errorCode: 'not_configured', retryable: true };
}

module.exports = { getSmsConfig, sendSms, secretNamesFor, MSG91_FLOW_ENV, MSG91_VAR_MAX_CHARS };

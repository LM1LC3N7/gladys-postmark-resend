// -----------------------------------------------------------------------------
// The two clients: one POST to the provider chosen, its answer read within
// 64 KB and classified. Never retried here: an e-mail that may have left is
// never sent twice (the caller decides nothing more is sent).
//
// Postmark (https://postmarkapp.com/developer/api/overview, read on 2026-12-04):
//   200 ErrorCode 0                 accepted (MessageID)
//   401 ErrorCode 10                the server token is refused
//   422 + a numeric ErrorCode       "Unprocessable Entity": not processed
//       300, 402, 403, 11           the e-mail is invalid
//       400, 401, 412               the sender (signature, domain) is not
//                                   confirmed (400/401 seen in practice, 412
//                                   documented): nothing sent
//       406                         an inactive (suppressed) recipient
//       413, 422, 1480              the account or server may not send: pause
//       any other code              invalid (the 422 itself says "not processed")
//   404, 413, 415                   refused: nothing sent
//   429                             slow down: pause (may have left)
//   5xx                             failing: pause (may have left)
// Resend (https://resend.com/docs/api-reference/errors, read on 2026-12-04);
// the body is { statusCode, name, message }:
//   200 { id }                      accepted
//   401 missing_api_key, validation_error     the key is refused
//   403 restricted_api_key, suspended_api_key the key is inactive or suspended: refused
//   401 restricted_api_key, 403 invalid_permission   the key may not send: pause
//   403 validation_error            the sender domain is not verified, or the
//                                   testing mode: nothing sent
//   400 validation_error, invalid_idempotency_key; 404 not_found;
//   405 method_not_allowed; 422 missing_required_field, invalid_parameter,
//   invalid_attachment, missing_required_parameter   refused: nothing sent
//   429 daily_quota_exceeded, monthly_quota_exceeded   the quota: pause (counted)
//   429 rate_limit_exceeded (or any 429)        slow down: pause (may have left)
//   5xx                             failing: pause (may have left)
// Only the refusals above, at their documented status, prove that nothing was
// sent. A throttling, a quota, a 5xx, a timeout, a redirect, a 409, any other
// 4xx or a 4xx without a readable body (a proxy page, a cut answer) may have
// let the e-mail leave: counted, never sent again. The bodies are read for the
// classification only: their texts are never logged nor shown (they may quote
// an address).
// -----------------------------------------------------------------------------

import { MAX_RESPONSE_BYTES, PROVIDERS } from './constants.js';

/** Connection errors that prove nothing reached the provider. */
const NOT_SENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH']);
const NAME = /^[a-z][a-z0-9_]{0,63}$/;

/** Postmark: the kind of a 422 per ErrorCode (any other numeric code: invalid). */
const POSTMARK_422 = {
  300: 'invalid',
  402: 'invalid',
  403: 'invalid',
  11: 'invalid',
  400: 'unverified',
  401: 'unverified',
  412: 'unverified',
  406: 'inactive',
  413: 'suspended',
  422: 'denied',
  1480: 'denied',
};
/** Postmark: statuses that refuse the request as a whole (nothing sent). */
const POSTMARK_REFUSED_STATUS = new Set([404, 413, 415]);

/** Resend: the documented refusals, per status and name (nothing sent). */
const RESEND = {
  400: { validation_error: 'invalid', invalid_idempotency_key: 'invalid' },
  401: { missing_api_key: 'refused', validation_error: 'refused', restricted_api_key: 'denied' },
  403: {
    restricted_api_key: 'refused',
    suspended_api_key: 'refused',
    invalid_permission: 'denied',
    validation_error: 'unverified',
  },
  404: { not_found: 'invalid' },
  405: { method_not_allowed: 'invalid' },
  422: {
    missing_required_field: 'invalid',
    missing_required_parameter: 'invalid',
    invalid_parameter: 'invalid',
    invalid_attachment: 'invalid',
  },
};
const RESEND_BAD_KEY = 'API key is invalid';
const RESEND_QUOTAS = new Set(['daily_quota_exceeded', 'monthly_quota_exceeded']);

export class ProviderError extends Error {
  /**
   * @param {string} kind refused | denied | unverified | inactive | suspended | quota |
   *   invalid | throttled | unavailable | unexpected | timeout | network
   * @param {object} info sent: false (nothing left) or 'maybe'
   */
  constructor(kind, { status, sent = 'maybe', retryAfterMs, detail = '' } = {}) {
    super(`provider: ${kind}${status ? ` (HTTP ${status})` : ''}`);
    this.name = 'ProviderError';
    Object.assign(this, { kind, status, sent, retryAfterMs, detail });
  }
}

/** The wait asked by a Retry-After (seconds, or an HTTP date compared to the Date of the answer). */
export function retryAfterMs(headers) {
  const get = (name) => {
    const v = headers?.get?.(name);
    return typeof v === 'string' ? v.trim() : '';
  };
  const retry = get('retry-after');
  if (/^\d{1,9}$/.test(retry)) return Number(retry) * 1000;
  const at = Date.parse(get('date'));
  // Without a readable Date, the server time is unknown: no deadline from it.
  if (!Number.isFinite(at)) return undefined;
  const until = Date.parse(retry);
  if (Number.isFinite(until)) return Math.max(0, until - at);
  return undefined;
}

/** The body, at most `max` bytes; null beyond (the rest is never read). */
async function readBounded(response, max) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** The JSON body as an object, or null. */
function jsonOf(text) {
  if (typeof text !== 'string') return null;
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

/** An id the provider gave, or '' (only safe characters, bounded). */
function idOf(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_.@-]{1,200}$/.test(value) ? value : '';
}

/** The Postmark ErrorCode of a body: a whole number, or null. */
function postmarkCodeOf(data) {
  const code = data?.ErrorCode;
  return Number.isInteger(code) && code >= 0 && code < 100_000 ? code : null;
}

function fail(kind, status, detail, sent = false, retry) {
  throw new ProviderError(kind, { status, sent, detail, retryAfterMs: retry });
}

/** Classifies a Postmark answer (`text` null: too large to read) or throws. */
export function classifyPostmark(status, text, headers = new Headers()) {
  const data = jsonOf(text);
  const code = postmarkCodeOf(data);
  if (status === 200) {
    // An accepted e-mail says ErrorCode 0; anything else is not understood (it may have left).
    if (code === 0) return { messageId: idOf(data.MessageID), status };
    fail('unexpected', status, '', 'maybe');
  }
  if (status === 429) fail('throttled', status, '', 'maybe', retryAfterMs(headers));
  if (status >= 500) fail('unavailable', status, '', 'maybe', retryAfterMs(headers));
  if (status === 401 && code === 10) fail('refused', status, 'HTTP 401 ErrorCode 10');
  if (status === 422 && code !== null) {
    const kind = Object.hasOwn(POSTMARK_422, code) ? POSTMARK_422[code] : 'invalid';
    fail(kind, status, `HTTP 422 ErrorCode ${code}`);
  }
  // These statuses refuse the request only with a Postmark body (an ErrorCode):
  // without one, a proxy may have answered, so the e-mail may have left.
  if (POSTMARK_REFUSED_STATUS.has(status) && code !== null) {
    fail('invalid', status, `HTTP ${status} ErrorCode ${code}`);
  }
  // A redirect (never followed: the token would go with it), a 401, 404, 413,
  // 415 or 422 without a Postmark body, any other status: not a certain refusal.
  fail('unexpected', status, code === null ? '' : `ErrorCode ${code}`, 'maybe');
}

/** Classifies a Resend answer (`text` null: too large to read) or throws. */
export function classifyResend(status, text, headers = new Headers()) {
  const data = jsonOf(text);
  if (status === 200) {
    // Accepted: the id of the e-mail (a 200 without one is still accepted).
    return { messageId: idOf(data?.id), status };
  }
  const name = typeof data?.name === 'string' && NAME.test(data.name) ? data.name : '';
  if (status === 429) {
    // A quota or the rate: either way not documented as "not processed".
    fail(
      RESEND_QUOTAS.has(name) ? 'quota' : 'throttled',
      status,
      name,
      'maybe',
      retryAfterMs(headers),
    );
  }
  if (status >= 500) fail('unavailable', status, name, 'maybe', retryAfterMs(headers));
  // "API key is invalid" is documented as a 400 and a 401 `validation_error`
  // (a 403 is read alike): the key itself is refused. The message is compared,
  // never kept or logged.
  if (
    name === 'validation_error' &&
    [400, 401, 403].includes(status) &&
    data?.message === RESEND_BAD_KEY
  ) {
    fail('refused', status, `HTTP ${status} ${name}`);
  }
  // Own keys only: a name such as "constructor" is not a documented refusal.
  const table = Object.hasOwn(RESEND, status) ? RESEND[status] : null;
  const kind = table && Object.hasOwn(table, name) ? table[name] : '';
  if (kind) fail(kind, status, `HTTP ${status} ${name}`);
  // A redirect, a 409 (an idempotent request in progress), a 4xx without a
  // Resend name or with one undocumented at that status: may have left.
  fail('unexpected', status, name, 'maybe');
}

const CLASSIFY = { postmark: classifyPostmark, resend: classifyResend };

/** The request of a provider: its URL, headers (the credential) and body. */
export function requestOf(provider, token, mail) {
  const { from, to, subject, text } = mail;
  if (provider === 'postmark') {
    return {
      headers: { 'X-Postmark-Server-Token': token },
      body: { From: from, To: to.join(', '), Subject: subject, TextBody: text },
    };
  }
  return {
    headers: { Authorization: `Bearer ${token}` },
    body: { from, to: [...to], subject, text },
  };
}

/**
 * @param {object} options
 * @param {string} options.userAgent
 * @param {(provider: string) => string} [options.urlOf] the URL of a provider
 *   (a local server in the tests)
 * @param {typeof fetch} [options.fetch]
 */
export function createMailer({
  userAgent,
  urlOf = (provider) => PROVIDERS[provider]?.url,
  fetch = globalThis.fetch,
} = {}) {
  return {
    /**
     * POST one e-mail; resolves `{ messageId, status }`, or throws a ProviderError.
     * @param {{ provider: string, token: string, mail: object, signal: AbortSignal }} request
     */
    async send({ provider, token, mail, signal }) {
      // Defence in depth: the host is never typed, whatever the caller passes.
      const classify = Object.hasOwn(CLASSIFY, provider) ? CLASSIFY[provider] : null;
      const target = classify ? urlOf(provider) : null;
      if (!target) throw new ProviderError('unexpected', { sent: false });
      // A credential with a control character would split a header: never sent.
      // eslint-disable-next-line no-control-regex -- control characters are what it refuses
      if (typeof token !== 'string' || !token || /[\u0000-\u001f\u007f]/.test(token)) {
        throw new ProviderError('unexpected', { sent: false });
      }
      const { headers, body } = requestOf(provider, token, mail);
      let response;
      try {
        response = await fetch(target, {
          method: 'POST',
          redirect: 'manual',
          signal,
          headers: {
            ...headers,
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'User-Agent': userAgent,
          },
          body: JSON.stringify(body),
        });
      } catch (err) {
        if (signal?.aborted) throw new ProviderError('timeout', { sent: 'maybe' });
        const errCode = err?.cause?.code ?? err?.code;
        throw new ProviderError('network', {
          sent: NOT_SENT.has(errCode) ? false : 'maybe',
          detail: typeof errCode === 'string' && /^[A-Z_]{2,32}$/.test(errCode) ? errCode : '',
        });
      }
      let text;
      try {
        text = await readBounded(response, MAX_RESPONSE_BYTES);
      } catch {
        // Cut while reading: the status line still says what happened.
        text = null;
      }
      return classify(response.status, text, response.headers);
    },
  };
}

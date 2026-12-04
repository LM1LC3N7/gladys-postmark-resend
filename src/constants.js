// -----------------------------------------------------------------------------
// Fixed values: the two providers (Postmark, Resend), their endpoints and the
// limits the integration holds itself to (sizes, delays, the daily limit, the
// recipients).
// -----------------------------------------------------------------------------

/**
 * The providers. Only one is active, chosen in the configuration; only its own
 * credential is read.
 *   - Postmark: POST https://api.postmarkapp.com/email, header
 *     `X-Postmark-Server-Token` (https://postmarkapp.com/developer/api/email-api,
 *     read on 2026-12-04);
 *   - Resend: POST https://api.resend.com/emails, header `Authorization: Bearer`
 *     (https://resend.com/docs/api-reference/emails/send-email, read on 2026-12-04).
 * `test` is the address of the provider that accepts and drops an e-mail
 * (Postmark's black hole, Resend's "delivered" test address): both count it
 * as a sent e-mail, so the integration counts it too.
 */
export const PROVIDERS = {
  postmark: {
    name: 'Postmark',
    url: 'https://api.postmarkapp.com/email',
    test: 'test@blackhole.postmarkapp.com',
  },
  resend: {
    name: 'Resend',
    url: 'https://api.resend.com/emails',
    test: 'delivered@resend.dev',
  },
};
export const PROVIDER_KEYS = Object.keys(PROVIDERS);
export const DEFAULT_PROVIDER = 'postmark';

export const ACTIONS = { TEST: 'test_connection' };
export const SCENE_ACTIONS = { SEND: 'send_email' };

// The daily limit of e-mails (one per recipient), a sliding 24 hours.
export const DEFAULT_DAILY_LIMIT = 20;
export const MIN_DAILY_LIMIT = 1;
export const MAX_DAILY_LIMIT = 500;
export const DAY_MS = 24 * 60 * 60 * 1000;

// The recipients fixed in the configuration (both providers take 50 per e-mail).
export const MAX_RECIPIENTS = 10;

// Sizes.
export const MAX_TEXT = 10_000; // characters of the body
export const MAX_SUBJECT = 200; // characters of the subject
export const MAX_NAME = 100; // characters of the sender name
export const MAX_EMAIL = 254; // characters of an address (RFC 5321)
export const MAX_TOKEN = 128; // characters of a token or key (36 and about 36 today)
export const MAX_RESPONSE_BYTES = 64 * 1024;

// Delays.
export const SCENE_DEADLINE_MS = 25_000; // the scene action declares 30 s
export const TEST_DEADLINE_MS = 25_000; // the Test button declares 30 s
export const REQUEST_TIMEOUT_MS = 20_000; // one HTTP request, at most
export const CONFIG_WAIT_MS = 3_000;
export const CONFIG_RETRY_MIN_MS = 5_000;
export const CONFIG_RETRY_MAX_MS = 60_000;
export const STORE_LOAD_BUDGET_MS = 1_000;
export const STORE_RETRY_MS = 10_000;
export const SAVE_BUDGET_MS = 1_000;
// While /data is unread, unreadable, too slow or a save fails, the count cannot
// survive a restart: only this many e-mails (one per recipient) may leave per
// rolling 24 hours, counted in memory; the next one is refused (`data_unsafe`).
export const SPARE_EMAILS = 2;

// Resend allows 10 requests per second per team (shared with the team's other
// senders), Postmark publishes no figure: a request starts at least this long
// after the previous one, whatever the provider.
export const SPACING_MS = 1_000;

// Pauses after a throttling (429), a server error (5xx) or a denial.
export const PAUSE_MIN_MS = 60_000;
export const PAUSE_MAX_MS = 60 * 60 * 1000;
export const RETRY_AFTER_MAX_MS = 6 * 60 * 60 * 1000;

// One request in flight, at most 10 waiting.
export const MAX_IN_FLIGHT = 1;
export const MAX_WAITING = 10;

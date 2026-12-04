// -----------------------------------------------------------------------------
// The app against the SDK's fake Gladys, a scripted provider (no network) and
// the virtual clock: nothing fires by itself, `clock.advance(ms)` moves the
// time and runs the timers due on the way.
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { MailApp } from '../../src/app.js';
import { ProviderError } from '../../src/providers.js';
import { createMemoryStore } from '../../src/store.js';
import { settle, testClock } from './clock.js';

export const SELECTOR = 'postmark-resend';
// Made-up credentials, built at run time: never real ones, never written in
// the source in the format of a real token or key.
const uuid = (n) => ['0000aaaa', 'bbbb', 'cccc', 'dddd', String(n).padStart(12, '0')].join('-');
export const TOKEN = uuid(1);
export const TOKEN_2 = uuid(2);
export const RESEND_KEY = ['re', 'TestOnly', 'Key1'].join('_');
export const RESEND_KEY_2 = ['re', 'TestOnly', 'Key2'].join('_');
export const SENDER = 'home@example.com';
export const TO = 'alice.martin@example.org';
export const TO_2 = 'bob.durand@example.net';
export const CONFIG = {
  provider: 'postmark',
  postmark_server_token: TOKEN,
  sender_email: SENDER,
  recipients: `${TO}, ${TO_2}`,
};
export const RESEND_CONFIG = { ...CONFIG, provider: 'resend', resend_api_key: RESEND_KEY };
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
// 2026-11-14 10:00 UTC.
export const START = Date.UTC(2026, 10, 14, 10, 0, 0);

export function memoryLogger() {
  const lines = [];
  const log = (level) => (msg) => lines.push(`${level} ${msg}`);
  return { lines, info: log('info'), warn: log('warn'), error: log('error'), debug: log('debug') };
}

let ids = 0;
/** A 200 of the provider (its message id). */
export const success = () => ({ messageId: `msg-${(ids += 1)}`, status: 200 });

/**
 * A scripted provider: `answer(call)` -> `{ messageId, status }` or a promise
 * of it, or throws (a ProviderError). `calls` records every request.
 */
export function fakeMailer(answer = success) {
  const mailer = {
    answer,
    calls: [],
    async send(request) {
      mailer.calls.push(request);
      return mailer.answer(request);
    },
  };
  return mailer;
}

/** A promise that never settles unless the signal aborts it. */
export function hangUntilAbort(call) {
  return new Promise((_, reject) => {
    call.signal.addEventListener('abort', () =>
      reject(new ProviderError('timeout', { sent: 'maybe' })),
    );
  });
}

/** A request that waits for `release()` (or the abort). */
export function gate() {
  const waiting = [];
  return {
    waiting,
    answer: (call) =>
      new Promise((resolve, reject) => {
        waiting.push({ call, resolve, reject });
        call.signal.addEventListener('abort', () =>
          reject(new ProviderError('timeout', { sent: 'maybe' })),
        );
      }),
    release(result = success()) {
      waiting.shift()?.resolve(result);
    },
    fail(err) {
      waiting.shift()?.reject(err);
    },
  };
}

export async function makeApp({
  config = CONFIG,
  store = createMemoryStore(),
  mailer = fakeMailer(),
  clock = testClock({ start: START }),
  gladys = createFakeGladys({ selector: SELECTOR, config }),
  connect = true,
  spacingMs = 0, // the sending rate is tested on its own
} = {}) {
  const logger = memoryLogger();
  const app = new MailApp({
    gladys,
    store,
    mailer,
    logger,
    now: clock.monotonic,
    wallNow: clock.now,
    timers: clock.timers,
    spacingMs,
  });
  if (connect) {
    await app.start();
    await settle();
  }
  return { app, gladys, store, mailer, clock, logger };
}

/** The last connection status: [connected, english message]. */
export function lastStatus(gladys) {
  const s = gladys.fake.connectionStatus;
  return s ? [s.connected, s.message?.en ?? ''] : undefined;
}

/** Runs the scene action (to the first recipient unless `to` is given). */
export const sceneSend = (gladys, fields) =>
  gladys.fake.sceneAction('send_email', { to: TO, text: 'The garage door is open', ...fields });

export { settle };

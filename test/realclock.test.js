// -----------------------------------------------------------------------------
// The app on a REAL moving clock (sped up 20 times): an unreadable /data read
// again every 10 s (never early, a little late under load at most), a scene
// request aborted at 20 s, nothing left running after stop; the sending rate
// (one second between two requests) measured.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { MailApp } from '../src/app.js';
import { createMemoryStore } from '../src/store.js';
import { realClock, waitFor } from './helpers/clock.js';
import {
  CONFIG,
  SELECTOR,
  TO,
  fakeMailer,
  hangUntilAbort,
  memoryLogger,
  success,
} from './helpers/app.js';

const SPEED = 20;

test('real clock: /data every 10 s; request aborted at 20 s; nothing after stop', async (t) => {
  const clock = realClock({ speed: SPEED });
  const store = createMemoryStore();
  store.unreadable = true;
  const reads = [];
  const load = store.load;
  store.load = () => {
    reads.push(clock.monotonic());
    return load();
  };
  const mailer = fakeMailer(hangUntilAbort);
  const gladys = createFakeGladys({ selector: SELECTOR, config: CONFIG });
  const app = new MailApp({
    gladys,
    store,
    mailer,
    logger: memoryLogger(),
    now: clock.monotonic,
    wallNow: clock.now,
    timers: clock.timers,
  });
  t.after(async () => {
    await Promise.race([app.stop(), new Promise((resolve) => setTimeout(resolve, 500))]);
    clock.close();
  });
  await app.start();
  const started = clock.monotonic();
  const at = {};
  const ackScene = gladys.fake
    .sceneAction('send_email', { to: TO, text: 'Hello' })
    .then((r) => ((at.scene = clock.monotonic()), r));
  await waitFor(() => reads.length >= 4, '4 reads of /data', 10_000);
  const gaps = reads.slice(1).map((r, i) => r - reads[i]);
  for (const gap of gaps) assert.ok(gap >= 9_900 && gap <= 15_000, `gap ${gap}`);
  const scene = await ackScene;
  assert.equal(scene.success, false);
  assert.match(scene.error, /did not answer in time/);
  const tookScene = at.scene - started;
  assert.ok(tookScene >= 19_900 && tookScene <= 25_000, `scene ack after ${tookScene}`);
  assert.equal(mailer.calls.length, 1);
  assert.ok(mailer.calls[0].signal.aborted);

  await app.stop();
  const count = reads.length;
  await new Promise((resolve) => setTimeout(resolve, 1500)); // 30 s simulated
  assert.equal(reads.length, count, 'no read after stop');
  assert.equal(mailer.calls.length, 1, 'never sent again');
  assert.equal(clock.live, 0, 'no timer left');
});

test('real clock: one second between two requests', async (t) => {
  const clock = realClock({ speed: SPEED });
  const starts = [];
  const mailer = fakeMailer(() => {
    starts.push(clock.monotonic());
    return success();
  });
  const gladys = createFakeGladys({
    selector: SELECTOR,
    config: { ...CONFIG, daily_limit: 50 },
  });
  const app = new MailApp({
    gladys,
    store: createMemoryStore(),
    mailer,
    logger: memoryLogger(),
    now: clock.monotonic,
    wallNow: clock.now,
    timers: clock.timers,
  });
  t.after(async () => {
    await Promise.race([app.stop(), new Promise((resolve) => setTimeout(resolve, 500))]);
    clock.close();
  });
  await app.start();
  const send = (to) => gladys.fake.sceneAction('send_email', { to, text: 'Hello' });
  // Two recipients, then one, then one: the reservations 1 s apart each.
  const acks = await Promise.all([send(''), send(TO), send(TO)]);
  assert.deepEqual(
    acks.map((a) => a.success),
    [true, true, true],
  );
  assert.equal(starts.length, 3);
  const gaps = starts.slice(1).map((s, i) => s - starts[i]);
  assert.ok(gaps[0] >= 900 && gaps[0] <= 5_000, `gap ${gaps[0]}`);
  assert.ok(gaps[1] >= 900 && gaps[1] <= 5_000, `gap ${gaps[1]}`);
});

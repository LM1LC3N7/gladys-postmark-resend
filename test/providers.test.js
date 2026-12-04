// -----------------------------------------------------------------------------
// The Postmark and Resend clients against a real local HTTP server
// (127.0.0.1): the request each writes, and how each answer of their
// documentation is read. Never the network.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { PROVIDERS } from '../src/constants.js';
import {
  classifyPostmark,
  classifyResend,
  createMailer,
  requestOf,
  retryAfterMs,
} from '../src/providers.js';

// Made-up credentials, built at run time (never written in the format of a real one).
const TOKEN = ['0000aaaa', 'bbbb', 'cccc', 'dddd', '000000000009'].join('-');
const KEY = ['re', 'TestOnly', 'Key9'].join('_');
const MAIL = { from: '"Home" <a@example.com>', to: ['b@example.com'], subject: 'x', text: 'y' };

/** A local server: `handler(req, res, body)`; `requests` keeps what came in. */
async function server(t, handler) {
  const requests = [];
  const srv = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      requests.push({ method: req.method, url: req.url, headers: req.headers, body });
      handler(req, res, body);
    });
  });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    srv.closeAllConnections();
    return new Promise((resolve) => srv.close(resolve));
  });
  const url = `http://127.0.0.1:${srv.address().port}/send`;
  return { url, requests, srv };
}

const reply =
  (status, body = '', headers = {}) =>
  (req, res) => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
const postmark = (status, code, extra = {}) =>
  reply(status, { ErrorCode: code, Message: 'secret text a@example.com', ...extra });
const resend = (status, name) =>
  reply(status, { statusCode: status, name, message: 'secret text a@example.com' });

async function send(t, handler, { provider = 'postmark', timeout = 5000 } = {}) {
  const srv = await server(t, handler);
  const asked = [];
  const client = createMailer({
    userAgent: 'gladys-postmark-resend/test',
    urlOf: (p) => (asked.push(p), srv.url),
  });
  try {
    const result = await client.send({
      provider,
      token: provider === 'postmark' ? TOKEN : KEY,
      mail: MAIL,
      signal: AbortSignal.timeout(timeout),
    });
    return { result, srv, asked };
  } catch (error) {
    return { error, srv, asked };
  }
}

test('the endpoints and test addresses: https hosts of the providers', () => {
  assert.equal(PROVIDERS.postmark.url, 'https://api.postmarkapp.com/email');
  assert.equal(PROVIDERS.resend.url, 'https://api.resend.com/emails');
  assert.equal(PROVIDERS.postmark.test, 'test@blackhole.postmarkapp.com');
  assert.equal(PROVIDERS.resend.test, 'delivered@resend.dev');
});

test('Postmark: POST JSON with the server token header; 200 ErrorCode 0 with its MessageID', async (t) => {
  const { result, srv, asked } = await send(
    t,
    reply(200, { To: 'b@example.com', ErrorCode: 0, Message: 'OK', MessageID: 'b7bc2f4a-e38e' }),
  );
  assert.deepEqual(result, { messageId: 'b7bc2f4a-e38e', status: 200 });
  assert.deepEqual(asked, ['postmark']);
  const [req] = srv.requests;
  assert.equal(req.method, 'POST');
  assert.equal(req.headers['x-postmark-server-token'], TOKEN);
  assert.equal(req.headers.authorization, undefined);
  assert.equal(req.headers['content-type'], 'application/json');
  assert.equal(req.headers.accept, 'application/json');
  assert.equal(req.headers['user-agent'], 'gladys-postmark-resend/test');
  assert.deepEqual(JSON.parse(req.body), {
    From: MAIL.from,
    To: 'b@example.com',
    Subject: 'x',
    TextBody: 'y',
  });
  // Several recipients: one "To", comma-separated; no other field (no header, no tracking).
  const many = requestOf('postmark', TOKEN, { ...MAIL, to: ['b@example.com', 'c@example.com'] });
  assert.equal(many.body.To, 'b@example.com, c@example.com');
  assert.deepEqual(Object.keys(many.body).sort(), ['From', 'Subject', 'TextBody', 'To']);
});

test('Resend: POST JSON with the bearer key; 200 with its id', async (t) => {
  const { result, srv } = await send(t, reply(200, { id: '49a3999c-0ce1' }), {
    provider: 'resend',
  });
  assert.deepEqual(result, { messageId: '49a3999c-0ce1', status: 200 });
  const [req] = srv.requests;
  assert.equal(req.headers.authorization, `Bearer ${KEY}`);
  assert.equal(req.headers['x-postmark-server-token'], undefined);
  assert.deepEqual(JSON.parse(req.body), {
    from: MAIL.from,
    to: ['b@example.com'],
    subject: 'x',
    text: 'y',
  });
  // A 200 without a readable id is accepted all the same.
  const noId = await send(t, reply(200, 'not json'), { provider: 'resend' });
  assert.deepEqual(noId.result, { messageId: '', status: 200 });
});

test('Postmark: a 200 that does not say ErrorCode 0 is not understood: it may have left', async (t) => {
  for (const body of [{ ErrorCode: 300 }, {}, 'x']) {
    const { error } = await send(t, reply(200, body));
    assert.equal(error.kind, 'unexpected', JSON.stringify(body));
    assert.equal(error.sent, 'maybe');
  }
});

test('Postmark: 401 ErrorCode 10 is a refused token; 422 per ErrorCode; nothing sent; no text kept', async (t) => {
  const cases = [
    [401, 10, 'refused'],
    [422, 300, 'invalid'],
    [422, 402, 'invalid'],
    [422, 403, 'invalid'],
    [422, 11, 'invalid'],
    [422, 400, 'unverified'],
    [422, 401, 'unverified'],
    [422, 412, 'unverified'],
    [422, 406, 'inactive'],
    [422, 413, 'suspended'],
    [422, 422, 'denied'],
    [422, 1480, 'denied'],
    [422, 1235, 'invalid'],
  ];
  for (const [status, code, kind] of cases) {
    const { error } = await send(t, postmark(status, code));
    assert.equal(error.kind, kind, `${status} ${code}`);
    assert.equal(error.sent, false, `${status} ${code}`);
    assert.equal(error.status, status);
    assert.equal(error.detail, `HTTP ${status} ErrorCode ${code}`);
    assert.ok(!JSON.stringify(error).includes('secret text'));
  }
  for (const status of [404, 413, 415]) {
    const { error } = await send(t, postmark(status, 300));
    assert.equal(error.kind, 'invalid', `${status}`);
    assert.equal(error.sent, false);
    // Without a Postmark body (a proxy page, an empty answer): it may have left.
    for (const body of ['nope', '', { Message: 'x' }, { ErrorCode: '300' }]) {
      const other = await send(t, reply(status, body));
      assert.equal(other.error.kind, 'unexpected', `${status} ${JSON.stringify(body)}`);
      assert.equal(other.error.sent, 'maybe');
    }
  }
});

test('Postmark: a 401 or 422 without its ErrorCode, or 401 with another code, may have left', async (t) => {
  for (const handler of [
    reply(401, '<html>proxy</html>'),
    reply(401, { ErrorCode: 300 }),
    reply(422, '<html>proxy</html>'),
    reply(422, { ErrorCode: '300' }),
    reply(422, { ErrorCode: 1.5 }),
    reply(403, { ErrorCode: 10 }),
    reply(409, ''),
    reply(400, { ErrorCode: 300 }),
  ]) {
    const { error } = await send(t, handler);
    assert.equal(error.kind, 'unexpected');
    assert.equal(error.sent, 'maybe');
  }
});

test('Resend: the documented refusals, per status and name; nothing sent; no text kept', async (t) => {
  const cases = [
    [401, 'missing_api_key', 'refused'],
    [401, 'validation_error', 'refused'],
    [403, 'restricted_api_key', 'refused'],
    [403, 'suspended_api_key', 'refused'],
    [401, 'restricted_api_key', 'denied'],
    [403, 'invalid_permission', 'denied'],
    [403, 'validation_error', 'unverified'],
    [400, 'validation_error', 'invalid'],
    [400, 'invalid_idempotency_key', 'invalid'],
    [404, 'not_found', 'invalid'],
    [405, 'method_not_allowed', 'invalid'],
    [422, 'missing_required_field', 'invalid'],
    [422, 'invalid_parameter', 'invalid'],
    [422, 'invalid_attachment', 'invalid'],
    [422, 'missing_required_parameter', 'invalid'],
  ];
  for (const [status, name, kind] of cases) {
    const { error } = await send(t, resend(status, name), { provider: 'resend' });
    assert.equal(error.kind, kind, `${status} ${name}`);
    assert.equal(error.sent, false, `${status} ${name}`);
    assert.equal(error.detail, `HTTP ${status} ${name}`);
    assert.ok(!JSON.stringify(error).includes('secret text'));
  }
});

test('Resend: "API key is invalid" (400, 401 or 403) refuses the key; another validation message does not', async (t) => {
  const body = (status, message) =>
    reply(status, { statusCode: status, name: 'validation_error', message });
  for (const status of [400, 401, 403]) {
    const { error } = await send(t, body(status, 'API key is invalid'), { provider: 'resend' });
    assert.equal(error.kind, 'refused', `${status}`);
    assert.equal(error.sent, false);
    assert.ok(!JSON.stringify(error).includes('API key'));
  }
  assert.equal(
    (await send(t, body(400, 'Invalid `to` field'), { provider: 'resend' })).error.kind,
    'invalid',
  );
  assert.equal(
    (await send(t, body(403, 'The domain is not verified'), { provider: 'resend' })).error.kind,
    'unverified',
  );
  assert.equal(
    (await send(t, body(400, 'API key is invalid.'), { provider: 'resend' })).error.kind,
    'invalid',
  );
});

test('Resend: a name at the wrong status, no name, a 409 or a proxy page may have left', async (t) => {
  for (const handler of [
    resend(401, 'invalid_permission'),
    resend(403, 'missing_api_key'),
    resend(400, 'not_found'),
    resend(409, 'concurrent_idempotent_requests'),
    resend(409, 'invalid_idempotent_request'),
    resend(422, '__proto__'),
    resend(422, 'toString'),
    resend(422, 'constructor'),
    resend(403, 'hasownproperty'),
    reply(401, '<html>proxy</html>'),
    reply(403, { name: 'Validation_Error' }),
  ]) {
    const { error } = await send(t, handler, { provider: 'resend' });
    assert.equal(error.kind, 'unexpected');
    assert.equal(error.sent, 'maybe');
  }
});

test('a throttling, a quota or a 5xx may have left: counted; Retry-After read', async (t) => {
  const rate = await send(t, resend(429, 'rate_limit_exceeded'), { provider: 'resend' });
  assert.equal(rate.error.kind, 'throttled');
  assert.equal(rate.error.sent, 'maybe');
  for (const name of ['daily_quota_exceeded', 'monthly_quota_exceeded']) {
    const quota = await send(
      t,
      (req, res) => {
        res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '3600' });
        res.end(JSON.stringify({ statusCode: 429, name, message: 'm' }));
      },
      { provider: 'resend' },
    );
    assert.equal(quota.error.kind, 'quota');
    assert.equal(quota.error.sent, 'maybe', 'a 429 is never "not processed"');
    assert.equal(quota.error.retryAfterMs, 3_600_000);
  }
  const pm429 = await send(t, reply(429, '', { 'Retry-After': '120' }));
  assert.equal(pm429.error.kind, 'throttled');
  assert.equal(pm429.error.sent, 'maybe');
  assert.equal(pm429.error.retryAfterMs, 120_000);
  for (const [provider, status] of [
    ['postmark', 500],
    ['postmark', 503],
    ['resend', 500],
    ['resend', 503],
  ]) {
    const { error } = await send(t, postmark(status, 100), { provider });
    assert.equal(error.kind, 'unavailable');
    assert.equal(error.sent, 'maybe');
  }
  const headers = new Headers({
    'retry-after': 'Sat, 14 Nov 2026 10:05:00 GMT',
    date: 'Sat, 14 Nov 2026 10:00:00 GMT',
  });
  assert.equal(retryAfterMs(headers), 5 * 60_000);
  assert.equal(
    retryAfterMs(new Headers({ 'retry-after': 'Sat, 14 Nov 2026 10:05:00 GMT' })),
    undefined,
  );
  assert.equal(retryAfterMs(new Headers()), undefined);
});

test('the classifiers alone: a body too large to read (null)', () => {
  assert.throws(() => classifyPostmark(200, null), { kind: 'unexpected', sent: 'maybe' });
  assert.throws(() => classifyPostmark(422, null), { kind: 'unexpected', sent: 'maybe' });
  assert.throws(() => classifyResend(401, null), { kind: 'unexpected', sent: 'maybe' });
  assert.deepEqual(classifyResend(200, null), { messageId: '', status: 200 });
});

test('a redirect is not followed (the credential would go with it)', async (t) => {
  for (const provider of ['postmark', 'resend']) {
    const { error, srv } = await send(t, reply(302, '', { Location: 'http://127.0.0.1:9/x' }), {
      provider,
    });
    assert.equal(error.kind, 'unexpected');
    assert.equal(error.sent, 'maybe');
    assert.equal(error.status, 302);
    assert.equal(srv.requests.length, 1);
  }
});

test('no answer: a timeout, it may have left; a refused connection: nothing left', async (t) => {
  const { error } = await send(t, () => {}, { timeout: 300 });
  assert.equal(error.kind, 'timeout');
  assert.equal(error.sent, 'maybe');
  const closed = await server(t, () => {});
  const url = closed.url;
  closed.srv.closeAllConnections();
  await new Promise((resolve) => closed.srv.close(resolve));
  const client = createMailer({ userAgent: 'x', urlOf: () => url });
  const refused = await client
    .send({ provider: 'postmark', token: TOKEN, mail: MAIL, signal: AbortSignal.timeout(3000) })
    .catch((e) => e);
  assert.equal(refused.kind, 'network');
  assert.equal(refused.sent, false);
  assert.equal(refused.detail, 'ECONNREFUSED');
});

test('a provider outside the list, or a credential that would split a header: refused before sending', async () => {
  let hits = 0;
  const client = createMailer({
    userAgent: 'x',
    urlOf: () => {
      hits += 1;
      return 'http://127.0.0.1:9/';
    },
  });
  for (const provider of ['sendgrid', '', undefined, '__proto__', 'constructor', 'toString']) {
    const refused = await client.send({ provider, token: TOKEN, mail: MAIL }).catch((e) => e);
    assert.equal(refused.kind, 'unexpected', `${provider}`);
    assert.equal(refused.sent, false);
  }
  assert.equal(hits, 0);
  let fetched = 0;
  const guarded = createMailer({
    userAgent: 'x',
    urlOf: () => 'http://127.0.0.1:9/',
    fetch: async () => {
      fetched += 1;
      throw new Error('never');
    },
  });
  for (const token of [`${KEY}\r\nX-Evil: 1`, '', undefined, 42]) {
    const refused = await guarded.send({ provider: 'resend', token, mail: MAIL }).catch((e) => e);
    assert.equal(refused.kind, 'unexpected');
    assert.equal(refused.sent, false);
  }
  assert.equal(fetched, 0);
});

test('a 429 or 5xx whose body is too large or cut is still a 429 or 5xx', async (t) => {
  const big429 = await send(t, reply(429, 'z'.repeat(70_000), { 'Retry-After': '90' }));
  assert.equal(big429.error.kind, 'throttled');
  assert.equal(big429.error.retryAfterMs, 90_000);
  const cut = await send(t, (req, res) => {
    res.writeHead(503, { 'Content-Type': 'application/json', 'Content-Length': '500' });
    res.write('{"error');
    setTimeout(() => res.destroy(), 20);
  });
  assert.equal(cut.error.kind, 'unavailable');
  // A refusal body too large to read is not a documented refusal.
  const big401 = await send(t, reply(401, `{"ErrorCode":10,"x":"${'z'.repeat(70_000)}"}`));
  assert.equal(big401.error.kind, 'unexpected');
  assert.equal(big401.error.sent, 'maybe');
});

test('a connection reset after the request was written: it may have left', async (t) => {
  const { error, srv } = await send(t, (req) => req.socket.destroy());
  assert.equal(srv.requests.length, 1);
  assert.equal(error.kind, 'network');
  assert.equal(error.sent, 'maybe');
});

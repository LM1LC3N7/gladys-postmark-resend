# TODO

## Before announcing

- [ ] Test on a real Gladys 5.1+ with a real Postmark account and a real Resend
      account: the Test button (test addresses), the scene action to one and to
      all recipients and its `message_id` output, a sender not confirmed, a
      wrong token or key, a Resend key with "Sending access" only, the switch
      from one provider to the other.
- [ ] Turn on "Private vulnerability reporting" (SECURITY.md points there).
- [ ] Add the `gladys-assistant-integration` topic to publish in the store
      (after the first release: the store validator needs the GHCR image).
- [ ] Store fields left out of the manifest on purpose (Louis' rule):
      keywords `Postmark`, `Resend`, `e-mail`, `email`, `notification`,
      `courriel`; no `countries` (both send worldwide).

## To confirm on a real account (built without one)

- [ ] Postmark: a sender not confirmed answers 422 with `ErrorCode` 400 or
      401 (seen in practice and in older versions of the error table; not in
      the table read on 2026-12-04, which lists 412 for the pending approval).
      Any 422 with a numeric `ErrorCode` is read as "not processed" (the HTTP
      422 itself is documented as such).
- [ ] Postmark: a 429 carries a `Retry-After` (not documented; read when present).
- [ ] Resend: the error body is `{ statusCode, name, message }` (seen on the
      401 `missing_api_key` answered without a key on 2026-12-04; the errors
      page shows no body).
- [ ] Both: a quoted UTF-8 sender name (`"Élise" <a@example.com>`) is
      accepted and encoded by the provider.
- [ ] Both count the e-mail to their test address in the plan (Postmark: its
      testing article; Resend: "Test emails count against your account's
      sending quota").

## Next patch

- `FileStore.load()`: `stat` before `readFile` so a file over 1 MB is never read whole.
- A scene recipient list of one e-mail per recipient (hidden addresses), for a 0.2.

- Review r2 minors (`_lots/lot28/reviews/postmark-resend-r2.md`): M1, corruption then `.bad` created then writes impossible then restart (file absent) gives the full cap again (10 sends seen): copy to `.bad` and write the marker before returning `corrupt`; M2, rounding at the window edge can leave out a restored spare send (one email too many at most): use `at >= since - 1000`.

## Later

- An HTML part, attachments (a camera image), templates, Postmark message
  streams, Resend tags; a separate e-mail per recipient (hidden addresses).

## Decisions

- Logo/trademark (2026-12-08): no logo on the cover: two providers share the module and the cover script places one logo only (Resend's brand kit https://resend.com/brand allows its wordmark unaltered; Postmark states no rules in https://postmarkapp.com/terms-of-service, which reserves its logos as AC PM content); owners read: ActiveCampaign, LLC (footer of postmarkapp.com) and Plus Five Five, Inc. (https://resend.com/legal/terms-of-service, section 14). The previous notice said 'Resend, Inc.': replaced by the name read.
- **0.1.0 set by hand** in package.json, package-lock.json and the manifest
  (`docker_image` `ghcr.io/lm1lc3n7/gladys-postmark-resend:0.1.0`); the Release
  workflow takes over afterwards. The tests never pin the version; the
  User-Agent reads package.json.
- **Built on gladys-amazon-ses** (same guards, same /data format with another
  file name and the provider of the pause): type `provider`, scene action
  only, `gladys_version: ">=5.1.0"`, no `countries`, no `keywords`. One
  provider at a time as in gladys-plivo-telnyx: a `provider` select (default
  `postmark`), one secret field per provider, both `required: false`; only the
  one of the provider chosen is read, the other is ignored.
- **APIs checked before coding** (2026-12-04): `POST
https://api.postmarkapp.com/email` without a token answers 401 `ErrorCode`
  10 "Request does not contain a valid Server token"; `POST
https://api.resend.com/emails` without a key answers 401 `missing_api_key`.
  Both documentation pages answer 200, nothing marked deprecated. No SDK of
  either provider: plain `fetch`, redirects not followed, answers read within
  64 KB, request bounded by 20 s.
- **Credentials**: Postmark server token = a UUID (8-4-4-4-12 hexadecimal);
  `POSTMARK_API_TEST` refused (it delivers nothing and would show a false
  success). Resend key = `re_` then 8 to 125 letters, digits, `_` or `-`. A
  control character never reaches a header (checked again in the client).
  The credentials for the refusal prints are provider + token.
- **Classification** (`src/providers.js`), only these give the e-mail back:
  Postmark 401 + `ErrorCode` 10 (refused), 422 + numeric `ErrorCode` (300,
  402, 403, 11 and unknown codes invalid; 400, 401, 412 unverified; 406
  inactive recipient; 413 suspended; 422, 1480 denied), 404, 413, 415
  with a numeric `ErrorCode` in the body (invalid; without one a proxy may have
  answered: may have left). Resend per status and name: 401 `missing_api_key` /
  `validation_error`, 403 `restricted_api_key` / `suspended_api_key`
  (refused), and a `validation_error` whose message is exactly "API key is
  invalid" at 400, 401 or 403 (refused: the key itself); 401 `restricted_api_key`, 403 `invalid_permission` (denied); 403
  `validation_error` (unverified: domain or testing mode); 400, 404, 405, 422
  with their documented names (invalid). Everything else, 409 and every 429
  included (also Resend's `daily_quota_exceeded` / `monthly_quota_exceeded`,
  read as a `quota` pause), is "may have been sent": counted, never sent again
  (lesson of lot 27).
- **Pauses** (60 s doubled up to 1 h, `Retry-After` up to 6 h, in /data with
  the provider that set it): throttling, 5xx, `denied`, `suspended`, `quota`.
  Another provider chosen lifts any pause (running or read from /data);
  denied, suspended and quota are also lifted by a change of credential or
  sender (two 8-bit prints of credential + sender in /data).
- **Refusal of the credential**: two 8-bit prints (labels `a`/`b`) under a
  random salt in /data, the exact value in memory; a new credential is always
  tried (test with a colliding made-up token found by a bounded search).
- **Test button** = one e-mail to `test@blackhole.postmarkapp.com` (Postmark)
  or `delivered@resend.dev` (Resend): checks the credential and the sender,
  delivers nothing, but both providers count it: counted in the daily limit
  (1) and refused beyond it; it lifts a refusal of the credential when it
  succeeds.
- **Several recipients = one request with all of them in "To"**: both
  providers require a "To", so the SES "Bcc only" choice is not possible
  without sending a copy elsewhere; said in the manifest and the docs (one
  action per recipient hides the addresses). Each recipient counts one e-mail.
- **No header injection**: subject on one line (controls removed), sender
  name as an RFC 5322 quoted string with `"`, `\`, `<`, `>` and controls
  removed, no custom header, no reply-to, no cc/bcc field sent.
- **One request at a time** (`MAX_IN_FLIGHT = 1`, 10 waiting), the next one
  at least 1 s after the previous one started (Resend: 10 requests/s per
  team; Postmark: no figure), on the monotonic clock; a wait leaving less than
  2 s before the deadline refuses at once ("busy"). No Resend
  `Idempotency-Key`: nothing is ever sent again, so it would protect nothing.
- **A torn or foreign /data** is set aside as `.bad` and read as a lost
  counter, never as zero: `load()` returns `{ corrupt: true }`, only the
  spare budget (2) leaves for 24 h, the end of that window kept in /data
  (`unsafe.until`) so a restart does not give the budget again.
- **`stop()`** waits for the write queue of /data 1 s at most.
- **Pause prints**: a denial, suspended or quota pause keeps two 8-bit prints
  of a salted HMAC of provider + credential + sender in /data (needed to lift
  the pause on a new credential; 16 bits of a key that did authenticate).
- **Pause and provider switch**: A (429), then B, then A forgets A's pause
  (a pause is about the provider that set it); bounded by the 1 s spacing,
  the limit and the pause B's own answers would set.
- **/data unread, unreadable, slow or not writable = spare budget** of 2
  e-mails per rolling 24 hours (as gladys-amazon-ses).

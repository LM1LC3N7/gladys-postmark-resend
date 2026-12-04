# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** of type `provider` (scene action
only, Gladys 5.1.0+): a Node.js service (Node 22+, ESM, no build step) in its
own sandboxed Docker container, talking to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js)
and to **Postmark** (`POST /email`, server token) or **Resend** (`POST
/emails`, API key) with plain `fetch`: one provider at a time, chosen in the
configuration; only its own credential is read. E-mails leave on two paths
only: the `send_email` scene action, to the recipients fixed in the
configuration, and the `test_connection` button (one e-mail to the test
address of the provider, counted). Unofficial: not affiliated with Postmark
nor Resend.

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
node --test --test-name-pattern "limit"   # tests whose name matches
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npm run mutants                           # mutation check (scripts/mutants.json), use memcap
npx github:GladysAssistant/integration-store .   # store admission checks
```

The CI (`.github/workflows/ci.yml`) runs `format:check`, `lint` and `test` on
Node 22 and 24, and builds the Docker image: run the three commands before
pushing.

## Architecture

```
index.js                          SDK wiring only: MailApp, FileStore, createMailer
src/app.js                        MailApp: handlers, configuration, daily limit, queue,
                                  sending rate, pause (per provider), refusal, status, Test
src/providers.js                  the only network access: one POST to the provider chosen,
                                  bounded read, classification per provider's documentation
src/config.js                     the form, checked (never throws, never shows a bad value);
                                  provider, token formats, address and recipient checks, masking
src/store.js                      /data/postmark-resend.json (send times of the last 24 h, pause, refusal)
src/constants.js                  providers (URL, test address), bounds, delays, manifest keys
src/i18n.js                       runtime texts (en/fr)
gladys-assistant-integration.json manifest: type provider, Test, scene action
docs/en.md, docs/fr.md            user documentation, re-hosted by Gladys (mandatory)
test/                             node --test: fake Gladys, scripted provider, virtual clock;
                                  test/providers.test.js: the clients on a local HTTP server
scripts/                          cover.png generator, mutation runner and list
```

## Rules

- **Never sent twice.** No retry, in the client or the app (200 = accepted).
  An e-mail is counted in the daily limit (one per recipient, the Test e-mail
  included) BEFORE it leaves, given back only when the provider answered one
  of the refusals it documents (status and error code or name,
  `src/providers.js`) or the connection never opened. A throttling, a quota
  (429), a 5xx, a 409, a 4xx without the provider's error body: counted.
- **Only the configured recipients and sender.** A scene names one of the
  recipients or none (all, in "To"); anything else is refused before counting.
  Nothing of a scene becomes a header: subject on one line, sender name quoted
  and cleaned, no custom header.
- **Nothing leaves without a person**: a scene action or the Test button. No
  call at start-up, on a schedule or on a reconnection.
- **Never a token, a key, a full address, a subject, a text or a provider error
  text** in a log, the status, an error, `/data` or a test fixture (the test
  credentials are made up and built at run time). Addresses go through
  `maskEmail`.
- **Only Postmark's 401 ErrorCode 10, Resend's 401 `missing_api_key` /
  `validation_error` and 403 `restricted_api_key` / `suspended_api_key` are a
  refusal of the credential.** A refused credential is never sent again by
  itself; a new credential or provider is always tried; the Test button always
  tries.
- **Throttling, quota, 5xx, denial, suspended account**: a pause on the
  monotonic clock (60 s doubled up to 1 h, Retry-After up to 6 h), its wall end
  and its provider in `/data`; another provider chosen lifts it. The wall clock
  serves only `/data` and the times shown.
- **One request at a time**, the next one at least 1 s later.
- **/data unreadable is not empty**: read again every 10 s, one read at a time,
  never written before it was read; never blocks a send.
- **Config keys, the action key and the scene action key are forever**
  (`provider`, `postmark_server_token`, `resend_api_key`, `sender_email`,
  `sender_name`, `recipients`, `default_subject`, `daily_limit`,
  `test_connection`, `send_email` and its fields `to`, `subject`, `text`,
  output `message_id`).
- **The container rootfs is read-only.** Write only under `/data`.
- **Versions belong to the Release workflow** (Actions → Release). Never edit
  `version` in `package.json` or in the manifest, nor the `docker_image` tag,
  by hand — except on the hand-pushed tag path, which bumps all three
  together before tagging. `test/manifest.test.js` checks they agree.
- **Changelog.** Every user-visible change adds a line under `## [Unreleased]`
  in `CHANGELOG.md` (`### Added`, `Changed`, `Fixed`, `Removed`, `Security`).
  Never write a version heading: the Release workflow moves the section.
- **Manifest.** Texts are multi-language objects `{ "en": ..., "fr": ... }`.
  The catalog `description` holds 10 to 100 characters per language.
  `test/manifest.test.js` ties the manifest to the code: change both sides
  together.
- **User-facing text** is bilingual (English and French): action messages,
  manifest texts, and `docs/en.md` / `docs/fr.md`, kept in sync.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network (the client tests talk to a local
  server on 127.0.0.1).

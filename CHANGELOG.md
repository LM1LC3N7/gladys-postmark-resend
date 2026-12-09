# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [0.1.2] - 2026-12-09

### Changed

- Trademark notice completed: Postmark and Resend and their logos (no logo on the cover: two providers, one logo cannot stand for both)

## [0.1.1] - 2026-12-04

### Added

- The “Send an e-mail (Postmark / Resend)” scene action: a plain-text e-mail
  through the provider chosen in the configuration (one at a time), to the
  recipients fixed there (all, or the one named), with the provider's message
  id as output.
- The Test button: one e-mail to the test address of the provider (Postmark's
  black hole, Resend's `delivered@resend.dev`), counted in the daily limit.
- A daily limit (one e-mail per recipient, sliding 24 hours, shared by both
  providers) kept in `/data` (2 e-mails per 24 hours at most while `/data` is
  unread, unreadable, slow or not writable); only the refusals each provider
  documents give an e-mail back; never an e-mail sent twice; one request at a
  time, 1 s between two; a pause after a throttling, a quota, a 5xx, a denial
  or a suspended account, about the provider that set it; a credential refused
  by the provider never sent again by itself.
- A cut or foreign `/data` file is set aside and never read as an empty count:
  for 24 hours only the 2 e-mails of the spare budget leave, also after a
  restart.
- Stopping waits for `/data` 1 second at most.
- Resend: “API key is invalid” (400, 401 or 403) refuses the key; Postmark 404,
  413 and 415 give the e-mail back only with a Postmark error code in the body.
- The scene action says that several recipients see each other's addresses.

[Unreleased]: https://github.com/LM1LC3N7/gladys-postmark-resend/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/LM1LC3N7/gladys-postmark-resend/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/LM1LC3N7/gladys-postmark-resend/releases/tag/v0.1.1

# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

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

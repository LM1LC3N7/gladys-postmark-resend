# Postmark / Resend for Gladys Assistant

Unofficial [Gladys Assistant](https://gladysassistant.com) integration, not
affiliated with Postmark (ActiveCampaign) nor Resend: **e-mails from your
scenes** through your own [Postmark](https://postmarkapp.com/developer/api/email-api)
or [Resend](https://resend.com/docs/api-reference/emails/send-email) account,
one provider at a time, chosen in the configuration.

- a “Send an e-mail (Postmark / Resend)” scene action (plain text), only to
  the recipients fixed in the configuration (1 to 10), from a sender fixed
  there too; nothing a scene writes becomes a header;
- a Test button that sends one e-mail to the test address of the provider
  (nothing delivered, counted);
- a daily limit (one e-mail per recipient, sliding 24 hours) kept in `/data`
  (2 e-mails per 24 hours at most while `/data` cannot keep the count), never
  an e-mail sent twice, one request at a time (1 s between two), a pause after
  a throttling, a quota, a server error or a denial, a refused credential
  never sent again by itself.

Needs Gladys 5.1.0 or later. Never tested with a real Postmark or Resend
account yet: built from the official documentation and tested against local
fake servers.

Documentation: [English](docs/en.md) · [Français](docs/fr.md).

Postmark and its logo are trademarks of ActiveCampaign, LLC; Resend and its logo are trademarks of Plus Five Five, Inc. This integration is unofficial and is not affiliated with, endorsed or sponsored by ActiveCampaign, LLC, Postmark, Plus Five Five, Inc. or Resend.

## Development

```bash
npm install
npm test            # node --test
npm run lint
npm run format:check
npm run mutants     # mutation check of the guards (scripts/mutants.json), with memcap
npm run cover       # regenerates cover.png
```

Rules for contributors and coding assistants: [CLAUDE.md](CLAUDE.md).
Open points and decisions: [TODO.md](TODO.md).

## Credits and license

Apache-2.0 ([LICENSE](LICENSE)). No third-party code besides the Gladys SDK:
see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

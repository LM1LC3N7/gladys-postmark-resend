# Third-party notices

## Gladys integration SDK

`@gladysassistant/integration-sdk` (Apache-2.0) is installed from npm and
shipped in the Docker image under `node_modules/` with its own license file.
No code of it is copied into this repository.

## Postmark and Resend

Postmark and its logo are trademarks of ActiveCampaign, LLC; Resend and its logo are trademarks of Plus Five Five, Inc. This integration is unofficial and is not affiliated with, endorsed or sponsored by ActiveCampaign, LLC, Postmark, Plus Five Five, Inc. or Resend. The
integration calls their public HTTP APIs (Postmark `POST /email`, Resend
`POST /emails`) with plain `fetch`, written from their official documentation
(https://postmarkapp.com/developer/api/overview,
https://postmarkapp.com/developer/api/email-api,
https://resend.com/docs/api-reference/emails/send-email,
https://resend.com/docs/api-reference/errors,
https://resend.com/docs/api-reference/rate-limit, read on 2026-12-04): no SDK
of theirs and no code of theirs is used or copied.

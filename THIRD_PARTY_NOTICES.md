# Third-party notices

## Gladys integration SDK

`@gladysassistant/integration-sdk` (Apache-2.0) is installed from npm and
shipped in the Docker image under `node_modules/` with its own license file.
No code of it is copied into this repository.

## Postmark and Resend

"Postmark" is a trademark of ActiveCampaign, LLC and "Resend" a trademark of
Resend, Inc., used only to name the services this integration talks to. The
integration calls their public HTTP APIs (Postmark `POST /email`, Resend
`POST /emails`) with plain `fetch`, written from their official documentation
(https://postmarkapp.com/developer/api/overview,
https://postmarkapp.com/developer/api/email-api,
https://resend.com/docs/api-reference/emails/send-email,
https://resend.com/docs/api-reference/errors,
https://resend.com/docs/api-reference/rate-limit, read on 2026-12-04): no SDK
of theirs and no code of theirs is used or copied.

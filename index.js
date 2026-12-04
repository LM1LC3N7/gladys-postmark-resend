// -----------------------------------------------------------------------------
// Entry point: SDK wiring only. MailApp (src/app.js) registers its handlers
// BEFORE connect(); /data holds the daily count, the pause and the refused
// credential (src/store.js); Postmark or Resend is reached through src/providers.js.
//
// Environment variables provided by the Gladys supervisor, read by the SDK:
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { MailApp } from './src/app.js';
import { createMailer } from './src/providers.js';
import { FileStore } from './src/store.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const gladys = new GladysIntegration();
const app = new MailApp({
  gladys,
  logger,
  store: new FileStore(),
  mailer: createMailer({
    userAgent: `gladys-postmark-resend/${version} (+https://github.com/LM1LC3N7/gladys-postmark-resend)`,
  }),
});

gladys.handleShutdown(() => app.stop());

logger.info('Starting the Postmark / Resend integration...');
app.start().catch((err) => {
  logger.error(`Initial connection failed (${err?.name ?? 'Error'})`);
  process.exit(1);
});

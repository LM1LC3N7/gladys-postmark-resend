// -----------------------------------------------------------------------------
// Every text shown to the user, in English and French. `{name}` placeholders
// are filled by `t`. No text carries a token, a key, an address, a subject or a body.
// -----------------------------------------------------------------------------

export const ALL_TEXTS = {
  // Status (Configuration screen).
  not_configured: {
    en: 'Choose Postmark or Resend, enter its server token or API key, a sender address confirmed there and the recipients.',
    fr: 'Choisissez Postmark ou Resend, saisissez son jeton de serveur ou sa clé d’API, une adresse d’expéditeur confirmée chez lui et les destinataires.',
  },
  provider_invalid: {
    en: 'The provider is not one of the list (Postmark, Resend).',
    fr: 'Le fournisseur n’est pas un de la liste (Postmark, Resend).',
  },
  postmark_token_missing: {
    en: 'The Postmark server token is missing.',
    fr: 'Le jeton de serveur Postmark manque.',
  },
  postmark_token_invalid: {
    en: 'The Postmark server token is not valid (36 characters: hexadecimal digits and hyphens, from the “API Tokens” tab of the server).',
    fr: 'Le jeton de serveur Postmark n’est pas valide (36 caractères : chiffres hexadécimaux et tirets, depuis l’onglet « API Tokens » du serveur).',
  },
  resend_token_missing: {
    en: 'The Resend API key is missing.',
    fr: 'La clé d’API Resend manque.',
  },
  resend_token_invalid: {
    en: 'The Resend API key is not valid (it starts with “re_”, without spaces).',
    fr: 'La clé d’API Resend n’est pas valide (elle commence par « re_ », sans espace).',
  },
  sender_missing: {
    en: 'The sender address is missing.',
    fr: 'L’adresse de l’expéditeur manque.',
  },
  sender_invalid: {
    en: 'The sender address is not a valid e-mail address.',
    fr: 'L’adresse de l’expéditeur n’est pas une adresse e-mail valide.',
  },
  recipients_missing: {
    en: 'Enter at least one recipient address: the scenes only write to the recipients of the configuration.',
    fr: 'Saisissez au moins une adresse de destinataire : les scènes n’écrivent qu’aux destinataires de la configuration.',
  },
  recipients_invalid: {
    en: 'One of the recipients is not a valid e-mail address (separate them with commas).',
    fr: 'Un des destinataires n’est pas une adresse e-mail valide (séparez-les par des virgules).',
  },
  recipients_too_many: {
    en: 'At most 10 recipients.',
    fr: 'Au plus 10 destinataires.',
  },
  limit_invalid: {
    en: 'The daily limit must be a whole number between 1 and 500 e-mails.',
    fr: 'Le plafond journalier doit être un nombre entier de 1 à 500 e-mails.',
  },
  config_unread: {
    en: 'The configuration could not be read from Gladys yet; trying again.',
    fr: 'La configuration n’a pas encore pu être lue depuis Gladys ; nouvel essai en cours.',
  },
  config_changed: {
    en: 'The provider, its credential or the sender changed while this e-mail was waiting: nothing was sent.',
    fr: 'Le fournisseur, son identifiant ou l’expéditeur a changé pendant que cet e-mail attendait : rien n’a été envoyé.',
  },
  ready: {
    en: 'Ready with {provider} ({count} recipients). The credential is checked by {provider} at the first e-mail or with the Test button.',
    fr: 'Prêt avec {provider} ({count} destinataires). L’identifiant est vérifié par {provider} au premier e-mail ou avec le bouton Tester.',
  },
  not_persisted: {
    en: 'Ready, but the daily counter is not saved (/data unread, read-only or slow): until it is, 2 e-mails per 24 hours at most leave.',
    fr: 'Prêt, mais le compteur journalier n’est pas enregistré (/data non lu, en lecture seule ou lent) : tant qu’il ne l’est pas, 2 e-mails par 24 heures au plus partent.',
  },
  data_unsafe: {
    en: '/data is unread, unreadable or cannot be written, so the daily counter would not survive a restart: only 2 e-mails per 24 hours leave until it works, and nothing was sent.',
    fr: '/data n’est pas lu, est illisible ou ne peut pas être écrit, le compteur journalier ne survivrait donc pas à un redémarrage : seuls 2 e-mails par 24 heures partent tant qu’il ne fonctionne pas, et rien n’a été envoyé.',
  },
  working: {
    en: '{provider} accepted the last e-mail ({count} sent in the last 24 hours, limit {limit}).',
    fr: '{provider} a accepté le dernier e-mail ({count} envoyés dans les dernières 24 heures, plafond {limit}).',
  },
  tested: {
    en: '{provider} accepted the credential, the sender and a test e-mail to its test address.',
    fr: '{provider} a accepté l’identifiant, l’expéditeur et un e-mail de test vers son adresse de test.',
  },
  refused: {
    en: '{provider} refused this credential (unknown, deleted, inactive or suspended). Nothing is sent with it until it changes or the Test button succeeds.',
    fr: '{provider} a refusé cet identifiant (inconnu, supprimé, inactif ou suspendu). Plus rien n’est envoyé avec lui tant qu’il ne change pas ou que le bouton Tester ne réussit pas.',
  },
  denied: {
    en: '{provider} denied the sending ({detail}): this credential, server or sending address may not send e-mails. Nothing is sent before {time} (UTC) or a change of the settings.',
    fr: '{provider} a refusé l’envoi ({detail}) : cet identifiant, ce serveur ou cette adresse d’envoi ne peut pas envoyer d’e-mails. Rien n’est envoyé avant {time} (UTC) ou un changement des réglages.',
  },
  unverified: {
    en: '{provider} refused the e-mail ({detail}): the sender (its address or domain) is not confirmed, or the account is still restricted to its own addresses. Nothing was sent.',
    fr: '{provider} a refusé l’e-mail ({detail}) : l’expéditeur (son adresse ou son domaine) n’est pas confirmé, ou le compte est encore limité à ses propres adresses. Rien n’a été envoyé.',
  },
  inactive: {
    en: '{provider} refused the e-mail ({detail}): a recipient is inactive (an earlier bounce or spam complaint). Nothing was sent.',
    fr: '{provider} a refusé l’e-mail ({detail}) : un destinataire est inactif (rebond ou plainte pour spam précédent). Rien n’a été envoyé.',
  },
  suspended: {
    en: '{provider} says this account may not send ({detail}): see its dashboard. Nothing is sent before {time} (UTC) or a change of the settings.',
    fr: '{provider} indique que ce compte ne peut pas envoyer ({detail}) : voyez son tableau de bord. Rien n’est envoyé avant {time} (UTC) ou un changement des réglages.',
  },
  quota: {
    en: '{provider} says a sending quota of the account is reached ({detail}; the e-mail may have been sent, it is not sent again). Nothing is sent before {time} (UTC) or a change of the settings.',
    fr: '{provider} indique qu’un quota d’envoi du compte est atteint ({detail} ; l’e-mail a pu être envoyé, il n’est pas renvoyé). Rien n’est envoyé avant {time} (UTC) ou un changement des réglages.',
  },
  invalid: {
    en: '{provider} refused the e-mail ({detail}): nothing was sent.',
    fr: '{provider} a refusé l’e-mail ({detail}) : rien n’a été envoyé.',
  },
  paused: {
    en: '{provider} asked to slow down or failed (the e-mail may have been sent, it is not sent again): nothing is sent before {time} (UTC).',
    fr: '{provider} a demandé de ralentir ou a échoué (l’e-mail a pu être envoyé, il n’est pas renvoyé) : rien n’est envoyé avant {time} (UTC).',
  },
  timeout: {
    en: '{provider} did not answer in time: the e-mail may have been sent, so it is not sent again.',
    fr: '{provider} n’a pas répondu à temps : l’e-mail a pu être envoyé, il n’est donc pas renvoyé.',
  },
  network: {
    en: '{provider} could not be reached, or the connection was cut (network): the e-mail may have been sent, so it is not sent again.',
    fr: '{provider} est injoignable, ou la connexion a été coupée (réseau) : l’e-mail a pu être envoyé, il n’est donc pas renvoyé.',
  },
  network_not_sent: {
    en: '{provider} could not be reached (network): nothing was sent.',
    fr: '{provider} est injoignable (réseau) : rien n’a été envoyé.',
  },
  unexpected: {
    en: '{provider} sent an unexpected answer (HTTP {status}): the e-mail may have been sent, so it is counted and not sent again.',
    fr: '{provider} a envoyé une réponse inattendue (HTTP {status}) : l’e-mail a pu être envoyé, il est donc compté et pas renvoyé.',
  },
  limit_reached: {
    en: 'The daily limit of {limit} e-mails is reached (one per recipient, last 24 hours): nothing more is sent before {time} (UTC) or a higher limit.',
    fr: 'Le plafond journalier de {limit} e-mails est atteint (un par destinataire, dernières 24 heures) : plus rien n’est envoyé avant {time} (UTC) ou un plafond plus haut.',
  },
  limit_too_low: {
    en: 'This e-mail goes to {count} recipients, more than the daily limit of {limit}: nothing was sent.',
    fr: 'Cet e-mail va à {count} destinataires, plus que le plafond journalier de {limit} : rien n’a été envoyé.',
  },
  busy: {
    en: 'Too many e-mails at once: this one was not sent.',
    fr: 'Trop d’e-mails à la fois : celui-ci n’a pas été envoyé.',
  },
  recipient_not_listed: {
    en: 'The recipient is not one of the recipients of the configuration: nothing was sent.',
    fr: 'Le destinataire n’est pas un des destinataires de la configuration : rien n’a été envoyé.',
  },
  empty_text: {
    en: 'Nothing to send: the text is empty.',
    fr: 'Rien à envoyer : le texte est vide.',
  },
  stopped: {
    en: 'The integration is stopping: nothing was sent.',
    fr: 'L’intégration s’arrête : rien n’a été envoyé.',
  },
  // The Test button.
  test_ok: {
    en: '{provider} accepted the credential, the sender {sender} and a test e-mail to its test address, in {ms} ms. That address delivers nothing; {provider} counts this e-mail like any other, and so does the daily limit.',
    fr: '{provider} a accepté l’identifiant, l’expéditeur {sender} et un e-mail de test vers son adresse de test, en {ms} ms. Cette adresse ne distribue rien ; {provider} compte cet e-mail comme un autre, le plafond journalier aussi.',
  },
  test_subject: {
    en: 'Gladys: {provider} test',
    fr: 'Gladys : test de {provider}',
  },
  test_text: {
    en: 'Test of the Postmark / Resend integration of Gladys, sent to the test address of {provider} (never delivered).',
    fr: 'Test de l’intégration Postmark / Resend de Gladys, envoyé à l’adresse de test de {provider} (jamais distribué).',
  },
};

/** The text of `key` in `lang` ('fr' or English), placeholders filled. */
export function t(key, lang = 'en', vars = {}) {
  const entry = ALL_TEXTS[key] ?? ALL_TEXTS.unexpected;
  const text = lang === 'fr' ? entry.fr : entry.en;
  return text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

/** Both languages, for setConnectionStatus and the action results. */
export function both(key, vars = {}) {
  return { en: t(key, 'en', vars), fr: t(key, 'fr', vars) };
}

/** One error message for a scene: English, then French. */
export function bilingual(key, vars = {}) {
  return `${t(key, 'en', vars)} / ${t(key, 'fr', vars)}`;
}

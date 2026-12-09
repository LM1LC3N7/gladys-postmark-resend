# Postmark / Resend pour Gladys

Intégration non officielle, sans lien avec Postmark (ActiveCampaign) ni Resend. Elle **envoie** des e-mails
depuis vos scènes par votre propre compte Postmark ou Resend, un seul fournisseur à la fois, choisi dans la
configuration ; elle n’en lit jamais. Cette intégration n’a jamais été testée avec un vrai compte Postmark ou
Resend : elle a été construite d’après la documentation officielle des deux fournisseurs et testée contre des
faux serveurs locaux. Les retours sont bienvenus.

Postmark et son logo sont des marques d'ActiveCampaign, LLC ; Resend et son logo sont des marques de Plus Five Five, Inc. Cette intégration est non officielle, sans lien avec ActiveCampaign, LLC, Postmark, Plus Five Five, Inc. ni Resend, et non approuvée par eux.

## Ce qui part, et quand

Un e-mail ne part que par l’un de ces deux chemins :

1. **L’action de scène « Envoyer un e-mail (Postmark / Resend) »** : un e-mail en texte brut, avec un objet
   facultatif (l’objet par défaut sinon), aux **destinataires de la configuration** : tous quand le champ
   « Destinataire » est vide, ou celui qu’il nomme. Une adresse absente de la liste est refusée et rien ne
   part : une scène ne peut écrire à personne d’autre. Plusieurs destinataires reçoivent le même e-mail
   ensemble, en « À », et voient les adresses des autres (les deux fournisseurs exigent un « À ») ; pour
   l’éviter, une action par destinataire. Sa sortie `message_id` est l’identifiant que le fournisseur donne à
   l’e-mail.
2. **Le bouton Tester** : un e-mail de votre expéditeur vers l’**adresse de test** du fournisseur choisi, qui
   l’accepte et le jette : `test@blackhole.postmarkapp.com` (Postmark) ou `delivered@resend.dev` (Resend). Il
   vérifie l’identifiant et l’expéditeur. Les deux fournisseurs le comptent dans votre forfait comme tout
   e-mail, il est donc **compté dans le plafond journalier** aussi.

Rien n’est envoyé au démarrage, selon un horaire, à une reconnexion ou à l’enregistrement de la configuration.
Les messages de Gladys (action « Envoyer un message », messages système) ne sont pas relayés : cette
intégration ne sert que les scènes.

## Mise en place

- **Postmark** : confirmez l’adresse de l’expéditeur (une signature d’expéditeur) ou son domaine dans votre
  compte Postmark, puis ouvrez le serveur à utiliser, onglet **API Tokens**, et copiez le **Server API token**
  (36 caractères). Tant que le compte attend son approbation, Postmark ne distribue qu’aux adresses du domaine
  de l’expéditeur.
- **Resend** : vérifiez votre domaine d’envoi (**Domains**), puis créez une clé d’API (**API Keys**) ; la
  permission **Sending access** suffit (elle commence par `re_`). Sans domaine vérifié, Resend n’envoie qu’à
  votre propre adresse.

Dans Gladys, choisissez le fournisseur, saisissez son jeton ou sa clé (le champ de l’autre fournisseur est
ignoré), l’adresse de l’expéditeur, éventuellement le nom de l’expéditeur, les destinataires (1 à 10 adresses
séparées par des virgules), l’objet par défaut et le plafond journalier ; enregistrez, puis cliquez sur
**Tester**.

Le jeton et la clé sont gardés par Gladys dans sa base, jamais réaffichés, et envoyés seulement à leur
fournisseur (`api.postmarkapp.com` ou `api.resend.com`, en HTTPS).

## Ce qui protège votre compte et votre facture

- **Destinataires et expéditeur fixés** : seul l’administrateur les choisit, dans la configuration. Rien de
  ce qu’écrit une scène ne devient un en-tête : l’objet tient sur une ligne (sauts de ligne retirés), le nom de
  l’expéditeur est mis entre guillemets, sans ses guillemets, chevrons ni sauts de ligne, et aucun en-tête
  personnalisé n’est jamais envoyé.
- **Plafond journalier** (20 par défaut, 1 à 500) : au plus ce nombre d’e-mails sur 24 heures glissantes,
  **un par destinataire** (un e-mail à 3 destinataires compte 3 ; l’e-mail de Tester compte 1), commun aux deux
  fournisseurs. Au-delà rien n’est envoyé (un e-mail qui ne tient pas pour tous ses destinataires est refusé
  en entier) et l’action échoue avec l’heure du prochain e-mail possible. Le compte est gardé dans `/data` aux
  redémarrages. Un e-mail est compté avant de partir. Il n’est rendu que si rien n’est parti : le fournisseur
  a répondu un des refus que sa documentation liste (ci-dessous), ou la connexion ne s’est jamais ouverte
  (connexion refusée, nom inconnu, réseau injoignable). Pas de réponse, une connexion coupée, un
  ralentissement ou un quota (429), un 5xx, une redirection, un 409, un 4xx sans le corps d’erreur du
  fournisseur (une page de proxy) ou avec une erreur qu’il ne documente pas à cet endroit le laissent compté :
  il a pu partir.
- **/data abîmé** : un fichier coupé ou étranger est mis de côté en `postmark-resend.json.bad` ; le compte qu’il
  contenait est inconnu, jamais nul : pendant 24 heures, seuls les 2 e-mails du budget de secours partent (même
  après un redémarrage).
- **/data pas sûr** : tant que `/data` n’est pas encore lu, est illisible, trop lent (plus d’une seconde) ou
  qu’une écriture échoue, le compte ne survivrait pas à un redémarrage. Seuls **2 e-mails par 24 heures
  glissantes** partent alors (comptés en mémoire, un par destinataire) ; le suivant est refusé (« /data n’est
  pas lu, est illisible ou ne peut pas être écrit… ») et le statut le dit. Un `/data` qui n’existe pas encore
  (premier démarrage) est normal : le plafond journalier s’applique.
- **Jamais envoyé deux fois** : le fournisseur accepte un e-mail par un `200` et son identifiant ;
  l’intégration ne renvoie jamais un e-mail, quoi qu’il arrive. Quand le fournisseur n’a pas confirmé, l’action
  échoue avec « il a pu être envoyé, il n’est donc pas renvoyé ».
- **Textes bornés** : objet de 200 caractères au plus ; texte de 10 000 caractères au plus ; texte brut
  seulement, UTF-8.
- **Une requête à la fois**, 10 en attente ; au-delà, ou quand l’attente laisserait trop peu de temps, « trop
  d’e-mails à la fois » et rien n’est envoyé. Deux requêtes partent à au moins **1 seconde** d’écart (Resend
  permet 10 requêtes par seconde par équipe ; Postmark ne publie pas de chiffre). Un e-mail en attente pendant
  que le fournisseur, son identifiant ou l’expéditeur change, ou dont le destinataire est retiré de la liste,
  n’est pas envoyé.
- **Pauses** : après un ralentissement (429), une erreur du serveur (5xx), un refus (le serveur ou la clé ne
  peut pas envoyer), un compte suspendu ou un quota atteint, rien n’est envoyé pendant 60 secondes, doublées à
  chaque nouvel échec jusqu’à 1 heure (un `Retry-After` est suivi jusqu’à 6 heures), Tester compris. La pause
  est gardée dans `/data`. Elle concerne le fournisseur qui a répondu : choisir l’autre fournisseur la lève
  aussitôt. Enregistrer un autre identifiant ou expéditeur lève aussitôt une pause due à un refus, un compte
  suspendu ou un quota (une pause de ralentissement ou de 5xx reste).
- **Identifiant refusé** : seulement le `401` de Postmark avec `ErrorCode` 10, ou les `401`
  `missing_api_key` / `validation_error`, `403` `restricted_api_key` / `suspended_api_key` et `400` ou `403`
  `validation_error` de message « API key is invalid » de Resend. Plus
  rien n’est alors envoyé avec lui tant qu’il ne change pas, que le fournisseur ne change pas ou que le bouton
  Tester ne réussit pas (le bouton Tester essaie aussi un identifiant refusé, hors pause). Seules deux
  empreintes de 8 bits d’un HMAC salé sont gardées dans `/data`, jamais l’identifiant ; un nouveau saisi
  pendant que l’intégration tourne est essayé même si ses empreintes coïncident (un saisi pendant qu’elle était
  arrêtée est bloqué par une telle coïncidence, 1 chance sur 65 536 : le bouton Tester la lève alors).
- **Expéditeur non confirmé** (Postmark `422` avec `ErrorCode` 400, 401 ou 412 ; Resend `403`
  `validation_error`), **destinataire inactif** (Postmark `ErrorCode` 406), **e-mail invalide** (Postmark
  `422` avec un autre `ErrorCode`, `404`, `413`, `415` avec un `ErrorCode` de Postmark dans le corps ; Resend `400`, `404`, `405`, `422` avec leurs noms
  documentés) : rien n’est parti ; l’action échoue avec la raison. Pas de pause.

## Statut

| Statut                                                          | Signification                                                                                                  |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Prêt avec Postmark / Resend                                     | Réglages remplis ; l’identifiant est vérifié au premier e-mail ou avec le bouton Tester.                       |
| … a accepté le dernier e-mail                                   | Avec le compte des dernières 24 heures et le plafond.                                                          |
| … a accepté l’identifiant, l’expéditeur et un e-mail de test    | Le dernier Tester a réussi (l’adresse de test ne distribue rien).                                              |
| Refusé / refus d’envoi / non confirmé / pause / plafond atteint | Rien n’est envoyé ; le texte dit jusqu’à quand ou quoi changer.                                                |
| Compteur journalier non enregistré                              | `/data` non lu, en lecture seule ou lent : seuls 2 e-mails par 24 heures partent tant qu’il ne fonctionne pas. |

## Vie privée

Les journaux montrent les adresses masquées (`j***@e***.com`) ; le jeton, la clé, les objets et les textes
ne sont jamais journalisés, mis dans le statut ni écrits dans `/data`, pas plus que les textes des réponses
d’erreur des fournisseurs (ils peuvent citer une adresse). `/data/postmark-resend.json` contient les heures
des e-mails des dernières 24 heures, la pause (avec le nom du fournisseur qui l’a posée), les empreintes
d’un identifiant refusé ou de l’identifiant derrière une pause de refus, et, après un fichier abîmé, la fin
des 24 heures où 2 e-mails seulement peuvent partir.

## Limites

- Texte brut seulement ; pas de pièce jointe, de modèle, de HTML, ni d’autre flux de messages que le flux
  transactionnel par défaut de Postmark.
- Les e-mails ne sont pas reçus ; rebonds et plaintes ne sont pas lus.
- Les limites de votre forfait chez le fournisseur s’appliquent en plus du plafond journalier.
- Le jeton `POSTMARK_API_TEST` de Postmark est refusé (il ne distribue rien) : utilisez le bouton Tester.

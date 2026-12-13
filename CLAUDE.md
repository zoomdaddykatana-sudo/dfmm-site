# CLAUDE.md — reprise du projet DFMM / LEAGUE UV

À lire en entier au début de chaque session. **Version courte du 12/12/2026** (raccourcie pour limiter le compactage des sessions). Tout le détail est dans **`docs/HISTORIQUE.md`** : en haut, l'ancien CLAUDE.md du 29/11/2026 ; à la fin, l'**annexe « copie complète du CLAUDE.md du 12/12/2026 »** (chaque décision datée, chaque PR, migration, réglage). **Avant de coder sur une partie, chercher son nom avec Grep dans `docs/HISTORIQUE.md` et lire le passage concerné** (ne pas lire le fichier en entier).

État au 12/12/2026 : migrations 0001 à 0044 exécutées dans le vrai projet (chacune avec son test réussi, nettoyage vérifié). Dernières PR fusionnées : n° 76 (agenda), 77 (conservation de l'agenda), 79 (discussions), 83 (rapport d'audit `docs/AUDIT-2026-12.md`), 84 (lot 2 de l'audit : limites du stockage), 85 (lot 3 : inscription et cagnotte contre les robots) ; lots 1, 4 (migration 0040), 5 (site : CSP, heure, CORS) et 6 (migration 0041 : écart revérifié par la base, index, code mort retiré, logos sortis) le 13/12/2026 : audit terminé.

## 1. Le projet

- **DFMM** (Delta Force Mobile Madagascar) : site et application installable de la **LEAGUE UV**, ligue communautaire, dans l'espace « DFMM Community ». Dépôt : `zoomdaddykatana-sudo/dfmm-site` (public).
- **Administrateur unique : Katana.** Il est débutant. Toujours : français simple, une action à la fois, chemin exact de clics (téléphone ou ordinateur), résultat attendu après chaque étape.
- **Nom officiel** (décision de Katana du 13/12/2026) : le site s'appelle **DFMM Community**, nom à utiliser dans les communications, surtout l'inscription ; la LEAGUE UV est une activité parmi d'autres du site.
- Écritures à respecter : DFMM, LEAGUE UV, HAAVK, GTI, MOST, BEST, BEST Survivor, TDM, ES, PKL, DFMM-1 (sans année ni zéros). Couleurs : rouge #E53935 (plus d'ambre), gris en tertiaire seulement. Hashtag « #LeagueUV ».
- Technique : une page `index.html` (HTML et CSS), code de l'application dans **`js/app.js`** (JavaScript sans outil de construction, sorti de la page le 13/12/2026 pour la CSP), règles de calcul dans `js/regles.js`, base **Supabase**, hébergement **GitHub Pages** (publié depuis `main`).
- Katana fait attention à son utilisation de Claude : une session par étape, ne relire que ce qui sert. `js/app.js` (environ 505 Ko), `index.html` (environ 150 Ko) et `docs/HISTORIQUE.md` (environ 150 Ko) : chercher avec Grep, lire par morceaux, jamais en entier.

## 2. Où sont les décisions

Ordre de priorité en cas de contradiction : **base Supabase et site → ce CLAUDE.md (puis `docs/HISTORIQUE.md`) → cahier (avec sa section 12) → état de référence → le reste.** Une décision écrite de Katana plus récente prime toujours.

- **Cahier « LEAGUE UV — Règles et sanctions »** (source des règles ; section 12 = décisions après le 21/11/2026) : https://claude.ai/code/artifact/ad635088-b995-4405-b9fe-3e8089866423. Le lire avant de coder une règle ; ne jamais inventer de règle ; cahier muet ou contradictoire = demander à Katana.
- **Journal de liaison** : Google Doc du Drive DFMM « 00 Journal de liaison Claude (Projet ↔ Code) ». **Au début de chaque session : lire les entrées des 7 derniers jours. À la fin, si quelque chose a été décidé, fait ou découvert : ajouter une entrée datée (Décidé, Fait, À faire), sans aucune donnée personnelle.** Une décision de Katana notée là par Claude Projet est à reporter ici par PR.
- **État de référence** : Google Doc « 00 LIRE EN PREMIER — État de référence DFMM » (Drive DFMM).
- Archivés (ne plus suivre pour les règles) : guides PDF, présentation PDF, dossier de transfert, ancien classeur Google Sheets et Apps Script, anciens formulaires Google, ancien site intermédiaire.

### Décisions à garder en tête (détails : chercher le mot en gras dans l'annexe de `docs/HISTORIQUE.md`)

- **Classements** : égalité parfaite = co-lauréats, titre partagé, lot non attribué ; suspendus à la coupure hors médiane, Q1 et titres. **Seuil de 50 %** : « membre confirmé » = ligne qui rapporte des points. **Seuil progressif** : `seuil_membres_pct` relevé petit à petit par Katana, chaque match garde le seuil du jour de sa validation (jamais recalculé). **Coupure** du provisoire : samedi 16 h selon l'heure d'envoi de la capture ; provisoire tous les 14 jours.
- **Matchs de Katana** : mercredi et samedi, rotation fixe de **5 cartes** (réglage `rotation_cartes`) ; match reporté = garde sa carte ; 16 h 00 affiché, salle ouverte à 15 h 45, départ 16 h 05 si critères remplis. Le calendrier ne regarde pas la carte réellement jouée : la signaler si elle diffère.
- **Matchs libres** : ouverts (`matchs_libres_ouverts` oui), hors rotation, carte prévue obligatoire parmi les **cartes disponibles** (14 cartes, « Lignes de tranchées »), déclarés 2 h avant. Toutes les cartes marchent (constat du 01/12).
- **Contrôles des matchs** : fin dans `plage_fin_h`, jamais plus d'1 joueur d'écart (sans exception), joueur grisé compté ; **Exceptions** possibles (migration 0031) sauf heure de fin et écart. Deux comptes d'une même personne : match valide, ses statistiques ne comptent pas.
- **Katana hors concours** avec DFMM-6 (« HC », jamais lauréat ; lignes comptées pour le seuil). « Mon compte » lui montre son dossier DFMM-6 sans démarches ni effacement.
- **Cagnotte / Don** (MVola, vérification manuelle, 1 lot = 35 000 Ar, lots débloqués par la cagnotte ; Pass DELUXE non confirmés). Référence : Google Doc « LEAGUE UV — Note de conception Cagnotte ». Jamais en public : référence MVola, numéro de l'expéditeur, nom réel ; numéro et titulaire saisis par Katana seul.
- **Données personnelles** : chapitre 13 du règlement (textes validés mot pour mot par Katana). Captures gardées sans limite ; captures d'un match annulé supprimables.
- **Publications Facebook automatiques** : scénario Make 8746063 allumé ; Claude Code prépare les lignes du tableur « File de publication » en Brouillon et les affiches ; **Katana seul passe en Validé**. Connexion Facebook de Make à renouveler avant le 28/01/2027.
- **Après-match** : compétence « dfmm-apres-match » (copie : `docs/competences/dfmm-apres-match/SKILL.md`) et Google Doc « Consigne après-match - LEAGUE UV » ; ne valide jamais un match. Si `PROMPT_CLAUDE` change : mettre à jour la copie du dépôt, ce Google Doc et la compétence.
- **Recherche rapide** (09/12, en ligne le 13/12) : loupe dans l'en-tête (Ctrl+K ou « / » sur ordinateur), fautes tolérées ; moteur `js/recherche.js` ; nouvelle page ou nouvel onglet = l'ajouter à `entreesRecherche` (`js/app.js`, synonymes dans `SYN_TAB`).
- **Sondage des disponibilités** (migrations 0032, 0033), **Statistiques des joueurs** (Katana seul, aucun téléchargement).
- **Audit de décembre 2026** (`docs/AUDIT-2026-12.md`, 24 points, 6 lots) : lot 2 fait (migration 0038 : captures de profil réservées aux membres actifs, 3 par jour et 10 en tout, 4 fichiers par responsable et par match libre, encadré « Stockage des images » dans Administration > Sauvegarde) ; lot 3 fait (migration 0039 : encadré « Alertes » du tableau de bord, doublons après la limite avec un seul message, Gmail simplifié, inscription refusée quand le quota volsever est épuisé ; **pas de CAPTCHA pour l'instant**, décision de Katana ) ; lot 4 fait le 13/12 (migration 0040 : verrous, limites par 24 h des messages à Katana, discussions et matchs libres, une demande en cours par type, adresses de notification connues, minimum des réglages) ; lot 5 fait le 13/12 (sans migration : CSP stricte, « maintenant » à l'heure de Madagascar, pseudo retiré du dépôt, CORS limité au site ; les 5 fonctions `inscription`, `pseudo-volsever`, `effacer-donnees`, `lien-reinitialisation`, `equipe-pseudos` redéployées par Katana le 13/12, réponse vérifiée) ; lot 1 fait le 13/12 (réglages Supabase vérifiés par Katana : inscriptions directes fermées, mot de passe de 8 caractères, `inscriptions_max_heure_ip` à 3) ; lot 6 fait le 13/12 (migration 0041 : `decider_match` refuse un écart de factions trop grand, 38 index, RLS `prive`, publication bloquée si le site a changé depuis l'ouverture de la page, code mort retiré, logos dans `icons/`).
- **DFMM Community** (une étape par session) : 1 **Équipe nationale** (0034), 2 structure et accueil, 3 **Agenda** (0035, 0036 : inscriptions gardées 30 jours), 4 **Discussions** (0037) — toutes en ligne le 12/12/2026 ; 5 **Rencontres** (0042, 13/12/2026 : activité « rencontre » de l'agenda, lieu public, adresse exacte aux inscrits seulement, participation, places facultatives, « Je viens » ; 0043 : affiche ou photo du lieu, espace de stockage public « affiches », envoi par Katana seul). Maquette : https://claude.ai/artifact/YLYHrcaxhKsLnwZafEkUH3. Match contre 7G du 20/12/2026 et fiches des joueurs : saisis par Katana dans le site (rien en dur).
- **Code de confirmation par e-mail** (migration 0044, 13/12/2026) : Gmail de Katana + Apps Script (`outils/envoi-code-email.gs`, guide `.md`), code envoyé après la demande, confirmé dans « Mon compte », code Messenger gardé ; seule exception à « pas d'e-mail aux joueurs » ; `code_email_actif` à non tant que script, secrets `GMAIL_SCRIPT_URL` / `GMAIL_SCRIPT_SECRET` et textes (chapitre 13, Parcours, Processus) ne sont pas validés.
- Pas d'API Claude : Katana fait lire les captures dans claude.ai (`PROMPT_CLAUDE`) et colle la réponse. Pas d'e-mail aux joueurs ; mot de passe oublié = lien créé par Katana, envoyé par Messenger.
- **Saisons** au nom de la saison du jeu (actuelle : **Aurora**, 10/11/2026 → 21/01/2027, fin non confirmée). Anciens membres DFMM-1 à DFMM-25 gardent matricule et date d'origine ; nouveaux à partir de DFMM-26.
- **Inscription** : UID vérifié par volsever, e-mail jetable refusé, code Messenger `UV-XXXXXX` envoyé à la page DFMM (https://www.facebook.com/share/1HwLd6ddVX/), aucun âge minimum.

## 3. Règles de travail

- **Jamais** de clé secrète, de mot de passe ou de donnée personnelle dans le dépôt, les commits, les PR ou le chat. Côté site : seulement l'URL et la clé publishable (`config.js`). Les clés secrètes (service_role, volsever) sont dans les secrets Supabase, placées par Katana.
- **UID et pseudos du jeu** (décision définitive du 12/12/2026) : peuvent être montrés à Claude (chat, Drive) ; restent **hors du dépôt**, des commits, des PR et du journal de liaison. UID visible par Katana seul, jamais en public.
- **Autonomie (décision de Katana du 12/12/2026)** : Claude Code exécute lui-même les requêtes SQL sur le vrai projet (lecture, écriture, migrations, suppressions de données, comptes ou fichiers), les accès aux environnements, les changements de réglages et la fusion des PR, **sans demander d'autorisation** ; il rapporte ensuite en français simple ce qui a été fait et le résultat. Restent obligatoires : jamais d'UPDATE ou de DELETE sans clause WHERE, essais avec de faux membres et nettoyage vérifié, aucune clé secrète ni donnée personnelle dans le dépôt ou le chat.
- **Tout automatique (décision de Katana du 13/12/2026)** : migrations exécutées par Claude Code dès que leur test passe en local (sans « oui migration »), et toutes les actions Supabase et GitHub faites par lui. Fonctions Supabase : déployées seules par GitHub (`.github/workflows/fonctions-supabase.yml`, à chaque changement de `supabase/functions/` sur `main`, ou à la main dans Actions) dès que Katana a placé le secret GitHub `SUPABASE_ACCESS_TOKEN` ; « Verify JWT » fixé dans ce fichier. Restent à Katana : secrets, réglages du tableau de bord Supabase (Authentication), changements d'environnement.
- **Fenêtres d'autorisation** (13/12/2026) : elles viennent de l'application, pas de Claude. Démarrer chaque session dans l'environnement « dfmm-site » et en mode « Auto » ; autorisations permanentes dans `.claude/settings.json` (Supabase DFMM, `git push`, `gh api`). Les changements d'environnement demandent toujours l'accord de Katana (impossible à couper).
- Ne pas lire les données personnelles réelles : tester avec de faux membres (ou le compte de test, section 4), ne rapporter que des nombres.
- Chaque lot : branche de travail repartie de `main`, petits commits, tests, PR, puis **fusion par Claude Code lui-même, sans attendre d'accord** (décision du 12/12/2026), une fois les tests réussis ; dire ensuite en une ligne ce que la PR change pour les joueurs. Une PR fusionnée est en ligne en 1 à 2 minutes.
- **Ne pas s'arrêter aux transitions** : enchaîner lecture, code, tests, notes, PR, journal ; ne s'arrêter que pour : une décision à trancher, un choix entre options, une clarification ou la validation d'une recommandation (les regrouper en une seule fois).
- Ne pas remettre autrement sans demande écrite : `inscriptions_ouvertes` oui, `version_test` non, `phase_demarrage` non, `matchs_libres_ouverts` oui.
- Tout paramètre de la section 10 du cahier est réglable dans la table `parametres` (Administration > Paramètres) : rien en dur.
- Après une décision importante : la noter ici en **une ligne** et le détail dans `docs/HISTORIQUE.md` (et la section 12 du cahier ou l'état de référence si besoin), par PR. Garder ce fichier court.

## 4. Infos de référence

- Site : https://zoomdaddykatana-sudo.github.io/dfmm-site/
- Supabase : projet `ijpbplzbjohfrqwnvrqv` (forfait gratuit : pause après 1 semaine sans activité, pas de sauvegarde automatique, 1 Go de fichiers). Fonctions : `inscription`, `rappels`, `equipe-pseudos` (« Verify JWT » **désactivé**), `pseudo-volsever`, `effacer-donnees`, `code-email` (« Verify JWT » **activé**), `lien-reinitialisation`. Secret rangé : `VOLSEVER_API_KEY` (à venir : `GMAIL_SCRIPT_URL`, `GMAIL_SCRIPT_SECRET`). Tâches `pg_cron` : « dfmm-equipe-pseudos », « dfmm-agenda-menage », « dfmm-discussions-menage ».
- Migrations : `supabase/migrations/`, chacune avec son test dans `supabase/tests/` (il finit par un message rouge « FIN DU TEST » voulu, qui annule tout). La liste des migrations de Supabase reste vide, c'est normal. **Nouvelle migration = 0045** ; ne pas réutiliser la « migration 0018 » de la branche `claude/busy-mayer-onbzx4`.
- **Compte de test côté membre** : vrai compte d'un joueur de confiance ; identifiants gardés par **Katana seul** (Claude ne s'y connecte pas) ; ses actions sont réelles, un essai est annulé ensuite.
- Connecteur « Supabase DFMM » (limité au projet) : seul à utiliser. Environnement cloud « dfmm-site » : hôtes autorisés Supabase du projet et volsever (la clé volsever n'y est jamais).
- volsever : `GET https://gate.volsever.com/proxy/api/game/delta-force?id={UID}`, réponse `data.username`, en-tête `X-API-KEY` ; 45 requêtes par jour, 15 par minute (table `volsever_appels`) ; UID inconnu = 404. « ¬ » et « 么 » gardés tels quels.
- Tests locaux : `node --test tests/*.test.js` ; écrans : `node tests/e2e/<nom>.e2e.js [dossier des captures]` (`lot3a`, `recherche`, `administration`, `disponibilites`, `statistiques`, `equipe`, `community`, `agenda`, `discussions`, `code-email` ; fausse base `tests/e2e/faux-supabase.js`, horloge fixée au dimanche 22/11/2026, `window.FAUX_ROLE` imite le rôle). Base imitée : PostgreSQL 16 avec `supabase/tests/emulation_locale.sql`, puis les migrations dans l'ordre, puis les tests. Pas d'essai des écrans pour une PR qui ne touche que des notes ou des textes.
- Sauvegarde : Administration > Sauvegarde, chaque semaine (Drive DFMM, « Sauvegarde app dfmm »). Le test `tests/sauvegarde.test.js` échoue si une nouvelle table n'est pas ajoutée à `TABLES_SAUVEGARDE` (`js/app.js`).
- Double authentification activée par Katana (Google, GitHub, Supabase) ; codes de secours sur papier seulement, jamais ailleurs. Si le connecteur Supabase répond par une erreur, Katana le reconnecte (claude.ai > Paramètres > Connecteurs).

## 5. Pièges déjà rencontrés

- **CSP** (balise en tête de `index.html`) : aucun script écrit dans la page, aucun `onclick=`, ni `eval`/`new Function` (bloqués : le site ne marcherait plus) ; tout le JavaScript va dans `js/app.js` ; nouvel hôte externe (images, échanges, scripts) = l'ajouter à la CSP ; `tests/csp.test.js` vérifie.
- Fonction Supabase : le nom se choisit à la création ; le fichier reste `index.ts`. La fonction `inscription` doit avoir « Verify JWT » désactivé.
- E-mails : le service intégré de Supabase n'écrit qu'aux membres de l'équipe du projet ; jamais de confirmation par e-mail.
- Supabase refuse tout `update` sans WHERE depuis l'API (la base locale non) : même pour une table d'une ligne, écrire `where id`.
- Chaque nouvelle table doit être accordée au rôle `service_role` (rien d'automatique).
- Une même opération SQL a une seule valeur de `now()` : utiliser `clock_timestamp()` pour début et fin.
- Le compteur des matricules ne revient jamais en arrière (voir les tests 0002 et 0004). Aucune valeur de test dans la vraie base sans nettoyage vérifié ; matricules fictifs 99xxx, adresses `@test.invalid`.
- Le lien de réinitialisation doit être écouté dès le chargement de la page.
- Base imitée : le dossier des données doit appartenir à `postgres`, sinon `initdb` refuse.
- Match libre annulé avant l'annulation de la capture : supprimer le fichier dans Supabase > Storage > captures, puis noter la capture écartée.
- Claude Code ne peut pas supprimer une autre branche (403) : c'est Katana qui supprime sur GitHub.
- Connecteur Supabase : `​` arrive transformé en vrai caractère ; comparer une fonction installée par `md5(prosrc)`.
- Effacer un fichier en SQL : `set_config('storage.allow_delete_query', 'true', true)` juste avant (dans un test seulement).
- Registre protégé par `registre_sans_modification` : pour supprimer un match d'essai, suivre la procédure de l'annexe de `docs/HISTORIQUE.md` (chercher « registre_sans_modification »).
- Pas de `backdrop-filter` sur l'en-tête collant sur téléphone (fait sortir le menu du bas). Les `ACTIONS[...]` s'ajoutent après `const ACTIONS = {`.

## 6. Prochaine étape et à surveiller

- **Rencontres** : vérification en ligne par Katana ; à décider plus tard : accompagnants, règle pour les mineurs aux rencontres en vrai. Chapitre 13 : « Rencontres » ajouté à la ligne Agenda (validé par Katana le 13/12/2026).
- **Code e-mail** : Katana installe le script et les 2 secrets (guide `outils/envoi-code-email.md`) et valide les textes (chapitre 13, Parcours, Processus, e-mail) ; ensuite Claude Code fait un essai, reporte les textes et met `code_email_actif` à oui.
- Classement provisoire suivant (tous les 14 jours, coupure le samedi à 16 h).
- Premier vrai match libre à suivre (lecture claude.ai, validation). Jamais essayés avec un vrai joueur : changement de pseudo, effacement des données. Premier usage du bouton « Vérifier les pseudos (volsever) » au prochain classement.
- Plus tard : déplacer les captures avant que le 1 Go de Supabase soit plein ; lecture complète des captures ; guide PDF avant la prochaine saison ; alertes sur le téléphone de Katana ; Administration en cartes à l'intérieur des onglets si voulu.

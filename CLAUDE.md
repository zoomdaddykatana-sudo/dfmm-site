# CLAUDE.md — reprise du projet DFMM / LEAGUE UV

À lire en entier au début de chaque session, puis **`docs/A-FAIRE.md`** (registre des tâches noté et classé, partagé avec Codex : y ajouter toute nouvelle tâche, tout problème ou toute envie de Katana, avec sa note). **Version courte du 24/12/2026** : seulement ce qui est en vigueur, rangé par sujet. Le détail daté est dans **`docs/HISTORIQUE.md`** et la version longue d'avant dans [`docs/ARCHIVE-CLAUDE-20261224.md`](docs/ARCHIVE-CLAUDE-20261224.md). **Avant de coder sur une partie, chercher son nom avec Grep dans ces deux fichiers** (ne jamais les lire en entier).

Nouvelle décision : une ligne dans la section 2, sous son sujet (remplacer la ligne qu'elle change), le détail dans `docs/HISTORIQUE.md`.

## 1. Le projet

- **DFMM** (Delta Force Mobile Madagascar) : site et application installable de la **LEAGUE UV**, ligue communautaire, dans l'espace « DFMM Community ». Dépôt : `zoomdaddykatana-sudo/dfmm-site` (public).
- **Administrateur unique : Katana.** Il est débutant. Toujours : français simple, une action à la fois, chemin exact de clics (téléphone ou ordinateur), résultat attendu après chaque étape.
- **Nom officiel** : **DFMM Community**, à utiliser dans les communications ; la LEAGUE UV est une activité parmi d'autres du site. Propriétaire : DFMM Community, tous droits réservés ([fiche](docs/PROPRIETE-DFMM.md)).
- Écritures à respecter : DFMM, LEAGUE UV, HAAVK, GTI, MOST, BEST, BEST Survivor, TDM, ES, PKL, DFMM-1 (sans année ni zéros). Hashtag « #LeagueUV ».
- **Design** : rouge #E53935 (ni ambre ni rose), gris en tertiaire seulement, un seul bleu dans l'agenda, couleurs avec parcimonie ; présentation compacte, dégradés et transitions discrets. **Logo** : le même maki sans texte, fond transparent sur le site, fond noir pur dans les raccourcis et au lancement de l'application installée.
- Technique : `index.html` (HTML et CSS), **`js/app.js`**, `js/regles.js` (calculs), `js/recherche.js`, base **Supabase**, **GitHub Pages** depuis `main`. Modifier les sources lisibles : seule la copie publiée est compactée (`outils/compacter.sh`), jamais `js/vendor/`.
- Katana fait attention à son utilisation de Claude : une session par étape, ne relire que ce qui sert. `js/app.js` (environ 900 Ko), `index.html` (environ 245 Ko) et `docs/HISTORIQUE.md` (environ 290 Ko) : chercher avec Grep, lire par morceaux, jamais en entier.

## 2. Où sont les décisions

Ordre de priorité en cas de contradiction : **base Supabase et site → ce CLAUDE.md (puis `docs/HISTORIQUE.md`) → cahier (avec sa section 12) → état de référence → le reste.** Une décision écrite de Katana plus récente prime toujours.

- **Cahier « LEAGUE UV — Règles et sanctions »** (source des règles ; section 12 = décisions après le 21/11/2026) : https://claude.ai/code/artifact/ad635088-b995-4405-b9fe-3e8089866423. Le lire avant de coder une règle ; ne jamais inventer de règle ; cahier muet ou contradictoire = demander à Katana.
- **Journal de liaison** : Google Doc du Drive DFMM « 00 Journal de liaison Claude (Projet ↔ Code) ». **Au début de chaque session : lire les entrées des 7 derniers jours. À la fin, si quelque chose a été décidé, fait ou découvert : ajouter une entrée datée (Décidé, Fait, À faire), sans aucune donnée personnelle.** Une décision de Katana notée là par Claude Projet est à reporter ici par PR.
- **État de référence** : Google Doc « 00 LIRE EN PREMIER — État de référence DFMM » (Drive DFMM).
- **Codex** suit `AGENTS.md`, tient à jour `docs/RELAIS.md` et fusionne ses propres PR après réussite des tests (accord permanent de Katana).
- Archivés (ne plus suivre pour les règles) : guides PDF, présentation PDF, dossier de transfert, ancien classeur Google Sheets et Apps Script, anciens formulaires Google, ancien site intermédiaire.

### Textes, publications et données personnelles
- **Tutoyer partout, sauf dans le règlement** (« vous »). Chapitre 13 du règlement (données personnelles) : tout texte validé mot pour mot par Katana avant la mise en ligne.
- **Publications : seuls les joueurs inscrits sont mis en avant** (affiches, performances, présentations) ; exception : l'équipe nationale, tous les participants montrés. Jouer reste ouvert à tous, les résultats ne cachent jamais la présence de non-inscrits ([détail](docs/HISTORIQUE.md#publications-inscrits)).
- **Chiffres de chaque joueur publics, score compris ; jamais « qui est le meilleur »** (ni MVP, ni tri par valeur, ni médaille) dans les rencontres. « Victoire » sans « 2-0 », avec le total des manches. Case « Publier cette manche » ; publication par Katana.
- **Facebook** : [page officielle et contact Messenger](https://www.facebook.com/share/1HwLd6ddVX/) · [groupe de la communauté](https://www.facebook.com/share/g/18yZyifZL9/). Scénario Make 8746063 allumé : Claude Code prépare les lignes de « File de publication » en Brouillon et les affiches ; **Katana seul passe en Validé**. Connexion Facebook de Make à refaire vers le 15/02/2027. Donner toujours un prompt d'affiche dans un bloc à copier (`docs/prompts/`).
- **Effacement des données** : alias et notifications compris ; un effacement non fini reste dans Administration > Demandes, à relancer (0113). Captures gardées sans limite ; captures d'un match annulé supprimables. Empreintes de connexion effacées chaque nuit.
- **Pas d'e-mail aux joueurs**, sauf le code de confirmation (0044, bouton 0052) et le mot de passe oublié (0056 ; 3 demandes par adresse en 24 h, 10 par connexion, 30 pour le site). Script Gmail modifié : Deploy > Manage deployments > Edit > New version, accès « Me » et « Anyone » inchangés. Le jeton `?mdp=` n'est utilisé qu'au clic sur « Enregistrer ».

### LEAGUE UV
- **Classements** : égalité parfaite = co-lauréats, titre partagé, lot non attribué ; suspendus à la coupure hors médiane, Q1 et titres. Seuil de 50 % : « membre confirmé » = ligne qui rapporte des points ; `seuil_membres_pct` relevé petit à petit par Katana, chaque match garde le seuil du jour de sa validation. Provisoire tous les 14 jours, coupure le samedi à 16 h selon l'heure d'envoi de la capture.
- **Matchs de Katana** : mercredi 20 h 30 et dimanche 15 h 00, salle ouverte 15 min avant ; rotation de 5 cartes (`rotation_cartes`) ; match reporté = garde sa carte ; aucune date hors saison. Signaler une carte jouée différente de la carte prévue.
- **Matchs libres** : ouverts, hors rotation, carte prévue obligatoire parmi 14, déclarés 2 h avant.
- **Contrôles des matchs** : fin dans `plage_fin_h`, jamais plus d'1 joueur d'écart (sans exception), joueur grisé compté ; exceptions possibles (0031) sauf heure de fin et écart. Deux comptes d'une même personne : match valide, ses statistiques ne comptent pas.
- **Katana hors concours** avec DFMM-6 (« HC », jamais lauréat ; lignes comptées pour le seuil).
- **Saison actuelle : Aurora**, 10/11/2026 → 21/01/2027 (fin non confirmée). DFMM-1 à DFMM-25 gardent matricule et date d'origine ; nouveaux à partir de DFMM-26.
- **Deux dons séparés** (0092, [détail](docs/HISTORIQUE.md#deux-dons-20261222)) : LEAGUE UV (lots, 1 lot = 35 000 Ar, vérification manuelle MVola) et communauté (jamais compté pour les lots). Jamais en public : référence MVola, numéro de l'expéditeur, nom réel ; numéro et titulaire saisis par Katana seul.
- **Après-match** : compétence « dfmm-apres-match » (copie : `docs/competences/dfmm-apres-match/SKILL.md`) et Google Doc « Consigne après-match - LEAGUE UV » ; ne valide jamais un match. Si `PROMPT_CLAUDE` change : mettre à jour les trois. Pas d'API Claude : Katana fait lire les captures dans claude.ai et colle la réponse.

### Joueurs et comptes
- **Pseudo affiché partout** (0097, 0098) : `membres.nom_gamer` est recopié seul du pseudo du compte actif, ne jamais l'écrire à la main ; tout nouvel endroit qui affiche un pseudo lit `comptes_jeu`, jamais une copie figée. Le pseudo d'une capture reste dans la fiche du match (preuve).
- **Alias stable et 1 ticket** (0099, 0100, [détail](docs/HISTORIQUE.md#alias-stable-20261222)) : `membres.alias`, changé une fois par le joueur, ensuite sur demande ; pris ou ressemblant = refusé.
- **Pseudos vérifiés chaque jour** (0063, 0091) : 10 par jour, 20 appels volsever gardés pour inscriptions et classements ; bouton « Vérifier le pseudo ».
- **Inscription** : UID vérifié par volsever, e-mail jetable refusé, code Messenger `UV-XXXXXX` envoyé à la page DFMM, aucun âge minimum, **pas de CAPTCHA**. Mot de passe : 8 caractères au moins, 72 octets au plus.
- **Liste des joueurs** réservée aux membres connectés ; UID seulement si le joueur coche la case. **Photo de profil** : remplacée, jamais retirée ; icône Commandant = nomination par l'administration.
- **Connexion** : « Se souvenir de moi » cochée par défaut, « Se déconnecter » en bas de Mon compte ; dans l'application, le membre reste connecté jusqu'à « Se déconnecter ».
- **Mon compte** rangé par activité (`#compte-…`), **Administration** en six rubriques : tout outil d'administration des clans va dans la rubrique « Clans ».

### Clans, équipe nationale, agenda, discussions
- **Clans** : lancés et refondus ([plan](docs/CLAN-PLAN.md), [refonte](docs/REFONTE-CLAN.md), [corrections](docs/CLAN-CORRECTIONS.md)). Un joueur retiré ou exclu de DFMM **reste dans son clan** (ne plus le reproposer) ; messages d'un litige non supprimables par leur auteur ; 20 invitations par responsable en 24 h ; chef et vice-chefs changent logo et couleur. L'annonce Facebook attend les fiches des chefs.
- **Équipe nationale et rencontres** : 0034, 0069, 0070, 0081 ; rien en dur, fiches et matchs saisis par Katana. Agenda (0035, 0036), rencontres en vrai (0042, 0043 : adresse exacte aux inscrits seulement), vignettes de partage (0047).
- **Discussions** : une alerte à chaque nouveau message (0078, 0095), réactions (0059), messages supprimés retirés des écrans (0096). Notifications : cases dans « Réglage notifications ».
- **[Pastilles rouges « nouveau »](docs/PASTILLES-PLAN.md)** : nouvel élément à signaler = `nouvRecu`, `estNouveau`, `nouvVu` (`js/app.js`).

### Salle de briefing
- **[Refonte terminée](docs/REFONTE-BRIEFING.md)** (8 sessions, migrations 0102 à 0106 ; détail : ancres `briefing-refonte-1` à `-8` de `docs/HISTORIQUE.md`). Katana seul hôte ; invités « parle » ou « écoute », visiteurs extérieurs en écoute seule ; voix LiveKit (`outils/salle-briefing-livekit.md`), micro à 12 kb/s par défaut.
- **Mobile et Warfare seulement** : ne plus jamais proposer PC.
- Droits : `brPeutParler` ≠ `brPeutDessiner`. Ne jamais mettre un plan privé dans `LECTURES`. Phase ajoutée ou renommée = changer `TFH_PHASES` (`js/app.js`) **et** `briefing_phases_fournies` (base).
- **[Cartes et icônes officielles](docs/CARTES-OFFICIELLES-PLAN.md)** : données dans `cartes/officiel/`, corrections de Katana en base (`briefing_icones`) ; nouvelle version du jeu = section 8 du plan. Fonds et zones TacForce Hub autorisés avec crédit et lien visibles ([notes](docs/tagforce/NOTES.md)). Toute autre source externe exige un accord écrit.

### Application Android et hors connexion
- [Fiche](docs/appdroid-dfmm.md) et [audit](docs/AUDIT-APPLI.md) : APK signé par lien, pas de Google Play ni de compte Google, contenu identique au site ; **test pilote avec l'APK signé** ; `apk_annonce` reste **à non** jusqu'à la publication (ordre : fiche, section 20). Nouveau module natif = relever `app-android/version-minimale.txt`. Le raccourci d'écran d'accueil reste proposé tant que l'APK n'est pas publié.
- **[Bulle](docs/BULLE-ANDROID-PLAN.md)** : carrée, logo actuel, sonnerie validée par Katana, rien sur l'écran verrouillé.
- Outil « Mon téléphone » (`#telephone`) : dans l'application seulement, ouvert à tous.
- **Tout lisible hors connexion** : nouvelle page = ajouter sa lecture à `LECTURES` ; toute lecture attendue avant d'afficher passe par `avecDelai` ou `LECTURES`. Jamais gardés : l'administration, le code d'une salle, le briefing. À l'ouverture, une même lecture est partagée (`lireAuDepart`).

### Audits
- [Audit de décembre 2026](docs/AUDIT-2026-12.md) terminé (13/12/2026). [Audit du site](docs/AUDIT-SITE.md) : lots 1 à 6 terminés le 24/12/2026 ([décisions et détail](docs/HISTORIQUE.md#audit-site-decisions)) ; reste l'allègement de `js/app.js`, dans une session à part.
- **Recherche rapide** : nouvelle page ou nouvel onglet = l'ajouter à `entreesRecherche` (`js/app.js`, synonymes dans `SYN_TAB`).

## 3. Règles de travail

- **Jamais** de clé secrète, de mot de passe ou de donnée personnelle dans le dépôt, les commits, les PR ou le chat. Côté site : seulement l'URL et la clé publishable (`config.js`). Les clés secrètes (service_role, volsever) sont dans les secrets Supabase, placées par Katana.
- **UID et pseudos du jeu** (décision définitive du 12/12/2026) : peuvent être montrés à Claude (chat, Drive) ; restent **hors du dépôt**, des commits, des PR et du journal de liaison. UID visible par Katana seul, jamais en public.
- **Autonomie (décision de Katana du 12/12/2026)** : Claude Code exécute lui-même les requêtes SQL sur le vrai projet (lecture, écriture, migrations, suppressions de données, comptes ou fichiers), les accès aux environnements, les changements de réglages et la fusion des PR, **sans demander d'autorisation** ; il rapporte ensuite en français simple ce qui a été fait et le résultat. Restent obligatoires : jamais d'UPDATE ou de DELETE sans clause WHERE, essais avec de faux membres et nettoyage vérifié, aucune clé secrète ni donnée personnelle dans le dépôt ou le chat.
- **Tout automatique (décision de Katana du 13/12/2026)** : migrations exécutées par Claude Code dès que leur test passe en local (sans « oui migration »), et toutes les actions Supabase et GitHub faites par lui. Fonctions Supabase : déployées seules par GitHub à la mise en ligne (« Verify JWT » fixé dans `.github/workflows/fonctions-supabase.yml`), ou à la main dans Actions. Restent à Katana : secrets, réglages du tableau de bord Supabase (Authentication), changements d'environnement.
- **Fenêtres d'autorisation** (13/12/2026) : elles viennent de l'application, pas de Claude. Démarrer chaque session dans l'environnement « dfmm-site » et en mode « Auto » ; autorisations permanentes dans `.claude/settings.json` (Supabase DFMM, `git push`, `gh api`). Les changements d'environnement demandent toujours l'accord de Katana (impossible à couper).
- Ne pas lire les données personnelles réelles : tester avec de faux membres (ou le compte de test, section 4), ne rapporter que des nombres.
- Chaque lot : branche de travail repartie de `main`, petits commits, tests, PR, puis **fusion par Claude Code lui-même, sans attendre d'accord** (décision du 12/12/2026), une fois les tests réussis ; dire ensuite en une ligne ce que la PR change pour les joueurs. Une PR fusionnée est en ligne en 2 à 4 minutes.
- **Ne pas s'arrêter aux transitions** : enchaîner lecture, code, tests, notes, PR, journal ; ne s'arrêter que pour : une décision à trancher, un choix entre options, une clarification ou la validation d'une recommandation (les regrouper en une seule fois).
- Ne pas remettre autrement sans demande écrite : `inscriptions_ouvertes` oui, `version_test` non, `phase_demarrage` non, `matchs_libres_ouverts` oui.
- Tout paramètre de la section 10 du cahier est réglable dans la table `parametres` (Administration > Paramètres) : rien en dur.
- Après une décision importante : la noter ici en **une ligne** et le détail dans `docs/HISTORIQUE.md` (et la section 12 du cahier ou l'état de référence si besoin), par PR. Garder ce fichier court.

## 4. Infos de référence

- Site : https://zoomdaddykatana-sudo.github.io/dfmm-site/
- **Mise en ligne** (`.github/workflows/mise-en-ligne.yml`, à chaque arrivée sur `main`) : la base, puis les fonctions, puis le site ; une étape ratée arrête les suivantes. Une nouvelle migration est testée puis exécutée une seule fois.
- Supabase : projet `ijpbplzbjohfrqwnvrqv` (forfait gratuit : pause après 1 semaine sans activité, pas de sauvegarde automatique, 1 Go de fichiers). Fonctions avec « Verify JWT » **désactivé** : `inscription`, `rappels`, `equipe-pseudos`, `briefing-coupure`, `mdp-oublie` ; **activé** : `pseudo-volsever`, `effacer-donnees`, `code-email`, `briefing-voix`, `briefing-visiteur`, `lien-reinitialisation`. Secrets rangés : `VOLSEVER_API_KEY`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `GMAIL_SCRIPT_URL`, `GMAIL_SCRIPT_SECRET`, `FCM_COMPTE_SERVICE`. Secrets GitHub : `SUPABASE_ACCESS_TOKEN`, `APK_CLE`, `APK_CLE_MOT_DE_PASSE`, `FIREBASE_GOOGLE_SERVICES`. Tâches `pg_cron` : « dfmm-equipe-pseudos », « dfmm-agenda-menage », « dfmm-discussions-menage », « dfmm-briefing-menage », « dfmm-briefing-voix », « dfmm-pseudos-auto », « dfmm-empreintes-menage ».
- Migrations : `supabase/migrations/`, chacune avec son test dans `supabase/tests/<même nom>_test.sql` (il finit par un message rouge « FIN DU TEST … Tout est bon » voulu, avec la majuscule, qui annule tout). La liste des migrations de Supabase reste vide, c'est normal. Toutes exécutées jusqu'à 0114 (0107 exécutée hors du dépôt ; 0018 de la branche `claude/busy-mayer-onbzx4` à ne pas réutiliser). **Nouvelle migration = 0115.**
- **Compte de test côté membre** : vrai compte d'un joueur de confiance ; identifiants gardés par **Katana seul** (Claude ne s'y connecte pas) ; ses actions sont réelles, un essai est annulé ensuite.
- Connecteur « Supabase DFMM » (limité au projet) : seul à utiliser. Environnement cloud « dfmm-site » : hôtes autorisés Supabase du projet et volsever (la clé volsever n'y est jamais).
- volsever : `GET https://gate.volsever.com/proxy/api/game/delta-force?id={UID}`, réponse `data.username`, en-tête `X-API-KEY` ; 45 requêtes par jour, 15 par minute (table `volsever_appels`) ; UID inconnu = 404. « ¬ » et « 么 » gardés tels quels.
- Tests : `node --test tests/*.test.js` ; base : `bash outils/base-locale.sh supabase/tests/<test>.sql` (un test) ou `bash outils/tests-base.sh` (tous, 15 s ; un ancien test dépassé par un changement voulu = l'ajouter à `HISTORIQUES`) ; écrans : `node tests/e2e/<nom>.e2e.js [dossier des captures]` (liste : `ls tests/e2e/*.e2e.js` ; fausse base `faux-supabase.js`, horloge fixée au dimanche 22/11/2026, `window.FAUX_ROLE` imite le rôle). Essai connu pour échouer au hasard : `cartes-officielles`, « Occupation ». Pas d'essai des écrans pour une PR qui ne touche que des notes ou des textes.
- Sauvegarde : Administration > Sauvegarde, chaque semaine, et les images une fois par mois (Drive DFMM, « Sauvegarde app dfmm »). Nouvelle table = l'ajouter à `TABLES_SAUVEGARDE` (`js/app.js`), et à `CLES_SAUVEGARDE` si sa clé n'est pas `id`. Recharger : `outils/restaurer-sauvegarde.md` ; essai : `node outils/essai-restauration.mjs`.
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
- Service worker (`sw.js`) : il redemande toujours au site si un fichier a changé (`cache: 'no-cache'`, 13/12/2026) ; sans cela, un changement restait invisible jusqu'à 10 minutes (cache de GitHub Pages). Changer `VERSION` à chaque PR qui touche le site.
- Pas de `backdrop-filter` sur l'en-tête collant sur téléphone (fait sortir le menu du bas). Les `ACTIONS[...]` s'ajoutent après `const ACTIONS = {`.

## 6. Prochaine étape et à surveiller

Les tâches et leur état sont dans **`docs/A-FAIRE.md`**. À surveiller :
- Jamais essayés avec un vrai joueur : premier match libre (lecture claude.ai, validation), changement de pseudo, effacement des données. Limite Gmail de 100 e-mails par jour.
- Classement provisoire suivant (tous les 14 jours, coupure le samedi à 16 h) ; bouton « Vérifier les pseudos (volsever) » avant publication.
- À décider avec Katana : modification des informations d'un joueur, accompagnants et mineurs aux rencontres en vrai.
- Plus tard : déplacer les captures avant que le 1 Go de Supabase soit plein ; guide PDF avant la prochaine saison ; alertes sur le téléphone de Katana.

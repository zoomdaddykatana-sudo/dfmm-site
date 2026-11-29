# CLAUDE.md — reprise du projet DFMM / LEAGUE UV

À lire en entier au début de chaque session. Version courte du 29/11/2026 : l'historique complet (chaque lot, chaque décision datée, détails des migrations et des fonctions) est dans **`docs/HISTORIQUE.md`**. Avant de coder sur une partie, y chercher son nom (lot, migration, fonction, réglage) et lire le passage concerné.

État au 29/11/2026 : toutes les PR fusionnées (dernière : n° 46, données personnelles et suppression des captures d'un match annulé) ; migrations 0001 à 0026 exécutées dans le vrai projet, chacune avec son test réussi ; toutes les fonctions installées et à jour.

## 1. Le projet

- **DFMM** (Delta Force Mobile Madagascar) : site et application installable de la **LEAGUE UV**, ligue communautaire. Dépôt : `zoomdaddykatana-sudo/dfmm-site` (public).
- **Administrateur unique : Katana.** Il est débutant. Toujours : français simple, une action à la fois, chemin exact de clics (téléphone ou ordinateur), résultat attendu après chaque étape.
- Écritures à respecter : DFMM, LEAGUE UV, HAAVK, GTI, MOST, BEST, BEST Survivor, TDM, ES, PKL, DFMM-1 (sans année ni zéros).
- Technique : une page `index.html` (HTML, CSS, JavaScript sans outil de construction), règles de calcul dans `js/regles.js`, base **Supabase**, hébergement **GitHub Pages** (publié depuis `main`).
- Katana fait attention à son utilisation de Claude : une session par étape, ne relire que ce qui sert, pas de gros fichier lu en entier sans besoin (`index.html` fait environ 450 Ko : chercher avec Grep, lire par morceaux).

## 2. Où sont les décisions

Ordre de priorité en cas de contradiction : **base Supabase et site → ce CLAUDE.md (puis `docs/HISTORIQUE.md`) → cahier (avec sa section 12) → état de référence → le reste.** Une décision écrite de Katana plus récente prime toujours.

- **Cahier « LEAGUE UV — Règles et sanctions »** (Claude Doc, source des règles ; section 12 = décisions prises après le 21/11/2026) : https://claude.ai/code/artifact/ad635088-b995-4405-b9fe-3e8089866423. Le lire avant de coder une règle ; ne jamais inventer de règle ; cahier muet ou contradictoire = demander à Katana.
- **Journal de liaison** : Google Doc du Drive DFMM « 00 Journal de liaison Claude (Projet ↔ Code) », créé le 29/11/2026 pour faire passer les décisions entre les discussions du projet claude.ai et les sessions Claude Code. **Au début de chaque session : lire les entrées des 7 derniers jours. À la fin, si quelque chose a été décidé, fait ou découvert : ajouter une entrée datée (Décidé, Fait, À faire), sans aucune donnée personnelle.** Une décision de Katana notée là par Claude Projet est à reporter ici par PR.
- **État de référence** : Google Doc du Drive DFMM « 00 LIRE EN PREMIER — État de référence DFMM » (le plus récent ; copie plus ancienne dans le projet claude.ai `claude/DFMM_Etat_de_reference.md`) : où est chaque information, réglages réels, points à trancher.
- **Décisions prises après le cahier** : liste complète datée dans `docs/HISTORIQUE.md`, section 2. Les plus utiles au quotidien :
  - Égalité parfaite : co-lauréats, titre partagé, lot non attribué. Suspendus à la date de la coupure : hors médiane, Q1 et titres.
  - Seuil de 50 % : « membre confirmé » = ligne qui rapporte des points (membre actif, non suspendu, compte actif, ligne vérifiée).
  - Seuil progressif (29/11/2026) : `seuil_membres_pct` à 0 % au lancement, relevé petit à petit par Katana ; chaque match validé garde le seuil du jour de sa validation (`matchs.seuil_membres_pct`, migration 0024), jamais recalculé.
  - Coupure du provisoire : samedi 16 h selon l'heure d'**envoi** de la capture ; match de Katana compté s'il est validé avant la publication ; classement final : décisions comptées jusqu'à la publication.
  - Matchs de Katana : mercredi et samedi, calendrier automatique, rotation fixe en boucle (réglage `rotation_cartes`) : depuis le 29/11/2026, **5 cartes** : Craqué, Ascension, Ligne de tranchées, Accident de train, Faille (Canal d'Akh retirée sur décision de Katana : absente du salon personnalisé ; règlement affiché depuis le réglage ; éditeur de match : cartes de la rotation et des matchs libres) ; match reporté = garde sa carte au jour de match suivant ; date annulée = pas de carte. Décision du 29/11 (remplace celle du 23/11) : 16 h 00 = heure affichée au public (réglage `calendrier_heure`), salle ouverte à 15 h 45 (`salle_ouverture_min` = 15, inchangé) avec code et mot de passe sur le site, 16 h 05 = départ seulement si les critères sont remplis (16 joueurs minimum, factions équilibrées, tout le monde prêt). Le règlement garde « début à 16 h 05 » sans expliquer davantage.
  - Matchs libres : hors rotation ; **carte prévue** obligatoire à la déclaration (décision du 29/11/2026), choisie dans la liste du réglage `cartes_matchs_libres` (12 cartes du salon personnalisé vues par Katana dans le jeu : Accident de train, Ascension, Colisée, Craqué, Cyclone, Faille, Le Mog, Ligne de tranchées, Monument, Port Zénith, Réplique, Seuil ; pas Canal d'Akh), modifiable par l'organisateur jusqu'à l'heure de début (Katana : tant que le match n'est ni annulé ni validé), sans nouvelle notification ; le jour du match, la carte jouée peut changer selon les cartes disponibles pour les présents (la carte du match reste celle de la capture) ; migration 0025 ; déclarés 2 h avant ; **ouverts depuis le 29/11/2026** (`matchs_libres_ouverts` à oui, demande écrite de Katana, réglage changé par lui).
  - Lots (29/11/2026) : les 5 Pass DELUXE ne sont **pas** confirmés (pas les moyens à la date de fin estimée de la saison) : ne pas les enregistrer comme lots confirmés ; priorité à la promotion de la cagnotte, ne pas trop compter sur les sponsors pour le moment ; le site n'annonce aucun lot non confirmé.
  - Données personnelles (29/11/2026) : chapitre 13 du règlement, lien en bas de chaque page et dans l'inscription. Captures des matchs gardées **sans limite** (archives de la ligue), dans Supabase pour le moment ; captures d'un match annulé supprimées (bouton dans Administration > Créneaux, migration 0026) ; à l'effacement, clan et messages gardés ; claude.ai cité comme lecteur des captures.
  - Tous les matchs : fin dans `plage_fin_h` après le début annoncé, sinon en attente ; jamais plus d'1 joueur d'écart (sinon invalidé, sans exception) ; joueur grisé (parti) toujours compté.
  - Pas d'API Claude : Katana fait lire les captures dans claude.ai (consigne `PROMPT_CLAUDE`) et colle la réponse.
  - Pas d'e-mail aux joueurs ; mot de passe oublié = lien créé par Katana (Administration > Accès des joueurs), envoyé par Messenger.
  - Saisons au nom de la saison du jeu (actuelle : **Aurora**, 10/11/2026 → 21/01/2027, fin non confirmée) ; vérification 48 h après la fin, classement final le dimanche suivant.
  - Anciens membres DFMM-1 à DFMM-25 : gardent matricule et date d'origine (0 h Madagascar) à la réinscription ; nouveaux à partir de DFMM-26. Approuver avec l'ancien matricule (Administration > Inscriptions > Approuver > Matricule = l'ancien).
  - Katana joue en **hors concours** avec DFMM-6 (relié à sa connexion administrateur) : « HC » à la place du rang, jamais lauréat ni lot, hors médiane et Q1 ; ses lignes comptent pour le seuil de 50 % et les contrôles. Depuis le 29/11/2026 (étape G, choix A), « Mon compte » lui montre aussi son dossier DFMM-6 : informations, comptes de jeu, notifications, matchs libres (il peut en déclarer et en être responsable) ; pas de démarches, demandes, messages, sanctions, convocations ni effacement (refusé aussi par la base, migration 0027 : il fermerait l'accès administrateur).
  - Inscription : UID vérifié par volsever (inconnu = refus, réglable), e-mail jetable ou sans messagerie refusé, code Messenger `UV-XXXXXX` envoyé à la page DFMM (`PAGE_DFMM` = https://www.facebook.com/share/1HwLd6ddVX/), aucun âge minimum.
  - Couleurs : rouge #E53935 (plus d'ambre), gris en tertiaire seulement. Hashtag « #LeagueUV ».
- **Archivés (ne plus suivre pour les règles)** : guide PDF et guide illustré, présentation PDF, dossier de transfert (.docx), ancien classeur Google Sheets et Apps Script, anciens formulaires Google, ancien site intermédiaire.

## 3. État d'avancement (résumé ; détails dans `docs/HISTORIQUE.md`, section 3)

Tous terminés et fusionnés : socle (PR n° 1), calculs (n° 2), inscriptions et comptes (n° 3, 4, 6), vérifications à l'inscription (n° 13), sécurité (n° 15), matchs de Katana et matchs libres (n° 8, 12), classements (n° 9), sanctions et litiges (n° 10), titres et lots, textes et pages (n° 11), contrôle et lecture des captures (n° 16, 17), prochains événements et calendrier (n° 18), pseudo à la date d'origine (n° 20), page DFMM et brouillons (n° 23, 30), correctifs de l'audit (n° 24), délai de traitement (n° 25), UID de 25 chiffres (n° 29), bouton S'inscrire (n° 31), hors concours (n° 33), rappels sur les téléphones (n° 34, 36), installation sur l'écran d'accueil (n° 35), pseudos vérifiés avant publication (n° 39).

Reste à voir à la première occasion réelle (sans travail de code) :
- Prochaine inscription réelle : journal de la fonction `inscription` sans erreur et empreinte de connexion notée (nombres seulement).
- Premier usage du bouton « Vérifier les pseudos (volsever) » au prochain classement (changements de pseudo dans le contrôle avant publication).
- Essayés le 29/11/2026 avec le compte de test : déclaration d'un match libre (avec carte prévue) et envoi d'une capture dans le vrai stockage, tous deux réussis.
- Jamais essayés avec un vrai joueur : changement de pseudo (possible avec le compte de test), effacement des données (jamais sur le compte de test ; à la première vraie demande).

## 4. Règles de travail

- **Jamais** de clé secrète, de mot de passe ou de donnée personnelle dans le dépôt, les commits, les PR ou le chat. Côté site : seulement l'URL et la clé publishable (`config.js`). Les clés secrètes (service_role, volsever) sont dans les secrets Supabase, placées par Katana.
- Toute requête SQL sur le vrai projet est **présentée à Katana avant exécution**, avec le résultat attendu, puis son « oui » écrit, puis le message exact de Supabase rapporté. Jamais d'UPDATE ou de DELETE sans clause WHERE. Aucune suppression de donnée, compte ou fichier réel sans sa confirmation écrite. Aucun changement des réglages de sécurité (inscriptions, confirmation, droits) sans sa confirmation.
- Ne pas lire les données personnelles réelles : tester avec de faux membres (ou, côté membre, avec le compte de test de la section 5), ne rapporter que des nombres.
- Chaque lot : branche de travail repartie de `main`, petits commits, tests, PR, puis validation de Katana. **Ne jamais fusionner sans son accord écrit** (« fusionne la PR n° X »).
- Une PR fusionnée est en ligne en 1 à 2 minutes (site publié depuis `main`). L'ancienne branche `ccr-08840471-84tqcu` n'est plus publiée ; ne la supprimer, comme toute branche, qu'avec l'accord écrit de Katana.
- Inscriptions ouvertes depuis le 21/11/2026 ; `version_test` à non. Depuis le 29/11/2026 : `phase_demarrage` à non et `matchs_libres_ouverts` à oui (changés par Katana sur demande écrite) ; ne pas les remettre autrement sans demande écrite.
- **Ne pas s'arrêter aux transitions** (consigne de Katana du 29/11/2026, pour toutes les sessions) : enchaîner les étapes sans attendre (lecture, code, tests, notes, PR, journal) et ne s'arrêter que lorsqu'il y a une décision à prendre par Katana. Restent des arrêts obligatoires : son « oui » écrit avant une requête SQL sur le vrai projet, et son accord écrit avant une fusion ou une suppression. Pour éviter un arrêt de plus, lui proposer de donner ces accords en une seule fois quand c'est possible (par exemple « oui migration 0027 et fusionne la PR n° 47 »).
- Tout paramètre de la section 10 du cahier est réglable dans la table `parametres` (Administration > Paramètres) : rien en dur.
- Après une décision importante : la noter ici (et dans la section 12 du cahier et l'état de référence si besoin), par PR.

## 5. Infos de référence

- Site : https://zoomdaddykatana-sudo.github.io/dfmm-site/
- Supabase : projet `ijpbplzbjohfrqwnvrqv` (forfait gratuit : pause après 1 semaine sans activité, pas de sauvegarde automatique, 1 Go de fichiers). Fonctions : `inscription` et `rappels` (« Verify JWT » **désactivé** ; `rappels` protégée par le mot de passe de `prive.rappels_config`), `pseudo-volsever` et `effacer-donnees` (« Verify JWT » **activé**), `lien-reinitialisation`. Secret rangé : `VOLSEVER_API_KEY`.
- Migrations : `supabase/migrations/` 0001 à 0027 ; 0001 à 0026 exécutées par le SQL (0026 le 29/11/2026, test 14/14, nettoyage vérifié) ; **0027 (pas d'effacement d'un compte administrateur) à exécuter** avec l'accord écrit de Katana (la liste des migrations de Supabase reste vide, c'est normal). Chaque migration a son test dans `supabase/tests/` (il finit par un message rouge « FIN DU TEST » voulu, qui annule tout). Nouvelle migration = numéro suivant (0028) ; ne pas réutiliser la « migration 0018 » de la branche `claude/busy-mayer-onbzx4`.
- **Compte de test côté membre** (noté le 29/11/2026 à la demande de Katana) : un vrai joueur de confiance a créé son compte et en a donné l'accès à Katana, avec son accord, pour vérifier le site côté membre (écrans, Mon compte, matchs libres, envoi de capture, etc.). Peut servir pour les tests. Identifiants gardés par **Katana seul** : jamais dans le dépôt, le chat, le journal de liaison ni un document ; c'est Katana qui se connecte avec ce compte (Claude ne s'y connecte pas). C'est un vrai compte : ses actions sont réelles (match déclaré, capture envoyée, message) ; un essai qui ne doit pas compter est annulé ou retiré ensuite, et rien n'est supprimé sans l'accord écrit de Katana.
- Connecteur « Supabase DFMM » (limité au projet) : seul à utiliser ; le connecteur standard « Supabase » est déconnecté. Une session hors de l'environnement cloud « dfmm-site » ne joint pas la base directement : passer par ce connecteur.
- Environnement cloud « dfmm-site » : hôtes autorisés `ijpbplzbjohfrqwnvrqv.supabase.co`, `supabase.com`, `volsever.com`, `www.volsever.com`, `gate.volsever.com`, `docs.volsever.com` (la clé volsever n'est jamais dans cet environnement).
- volsever : `GET https://gate.volsever.com/proxy/api/game/delta-force?id={UID}`, réponse `data.username`, en-tête `X-API-KEY` ; 45 requêtes par jour et 15 par minute (compteur : table `volsever_appels`) ; UID inconnu = 404. « ¬ » est un tag de clan à garder tel quel ; « 么 » des pseudos TDM gardé tel quel.
- Tests locaux : `node --test tests/*.test.js` (81 tests) ; écrans : `node tests/e2e/lot3a.e2e.js` (47 étapes ; `faux-membre` dans le stockage du navigateur imite un membre connecté non administrateur, fausse base `tests/e2e/faux-supabase.js`, horloge fixée au dimanche 22/11/2026, `window.FAUX_ROLE` imite le rôle) ; base imitée : PostgreSQL 16 avec `supabase/tests/emulation_locale.sql`, puis les migrations dans l'ordre, puis les fichiers de test (les 27 tests SQL réussis au 29/11/2026, 0027 : 15/15). Pas d'essai des écrans pour une PR qui ne touche que des notes ou des textes.
- Sauvegarde : bouton dans Administration > Sauvegarde, chaque semaine (rangée dans le Drive DFMM, « Sauvegarde app dfmm »). Le test `tests/sauvegarde.test.js` échoue si une nouvelle table n'est pas ajoutée à `TABLES_SAUVEGARDE` (`index.html`).
- Code mort de l'ancien stockage local dans `index.html` (`S`, `ecrire`, `noter`, anciennes définitions de `TAB.*`, `ACT_MB`) : à retirer à part, seulement si Katana le demande.
- Détails par partie (matchs, classements, sanctions, litiges, matchs libres, calendrier, rappels, lots, actualités et messages, vérifications à l'inscription) : `docs/HISTORIQUE.md`, section 5.

## 6. Pièges déjà rencontrés

- Fonction Supabase : le nom se choisit à la création ; le fichier reste `index.ts`.
- E-mails : le service intégré de Supabase n'écrit qu'aux membres de l'équipe du projet ; jamais de confirmation par e-mail.
- La fonction `inscription` doit avoir « Verify JWT » désactivé.
- Supabase refuse toute modification (`update`) sans condition WHERE quand l'appel vient de l'API, rôle serveur compris ; la base locale ne le fait pas. Même pour une table d'une seule ligne, écrire `where id` (le test 0022 contrôle toutes les fonctions).
- Les projets Supabase récents ne donnent aucun droit automatique au rôle `service_role` : chaque nouvelle table doit lui être accordée ; la base locale imite ce comportement.
- Une même opération SQL a une seule valeur de `now()` : pour des dates de début et de fin dans une même opération, utiliser `clock_timestamp()`.
- Le compteur des matricules ne revient jamais en arrière : un test ne doit pas approuver avec un nouveau matricule dans le vrai projet sans remettre le compteur (voir les tests 0002 et 0004).
- Aucune valeur de test dans la vraie base sans nettoyage vérifié ; matricules fictifs (99xxx) et adresses `@test.invalid`.
- Le lien de réinitialisation doit être écouté dès le chargement de la page.
- Base imitée en local : le dossier des données doit appartenir à l'utilisateur `postgres` (par exemple `/var/lib/postgresql/…`), sinon `initdb` refuse.
- Match libre annulé avant que l'envoyeur annule sa capture : le fichier reste dans le stockage (« Annuler pour renvoyer » ne marche plus) ; le supprimer dans Supabase > Storage > captures > dossier du match (il reste un `.emptyFolderPlaceholder`, sans importance), puis noter la capture écartée.
- Le vrai Supabase interdit l'effacement direct d'un fichier en SQL (`storage.protect_delete`) : dans un test, `set_config('storage.allow_delete_query', 'true', true)` juste avant ; le site passe par le service de stockage.

## 7. Prochaine étape

Plan de la semaine du 29/11 au 06/12/2026, donné à Katana le 29/11 (une session par étape ; Katana garde 30 % de son utilisation pour autre chose) :

| Étape | Quoi | État |
|---|---|---|
| A | Notes à jour (PR n° 39 et rappels terminés) et CLAUDE.md allégé (historique dans `docs/HISTORIQUE.md`) ; état de référence du Drive mis à jour ; journal de liaison créé | **Fait** le 29/11 (PR n° 40) |
| B | Heure des matchs de Katana : décision du 29/11 (section 2) ; aucun réglage changé ; « salle ouverte vers 15 h 50 » remplacé par « salle ouverte à 15 h 45 » dans le règlement (section 4) et la page Processus (Match de Katana) | **Fait** le 29/11 (PR n° 41, à fusionner) |
| C | `phase_demarrage` à non quand tous les anciens matchs sont saisis ; sur demande écrite. Le 29/11 : 3 matchs validés avec `seuil_membres_pct` mis à 0 par Katana ; seuil gardé à la validation (PR n° 42, migration 0024 exécutée le 29/11, 3 matchs validés notés à 0 %) ; règlement : chiffre réel du réglage + « Ce seuil augmente progressivement ; un match validé garde le seuil du jour de sa validation. » ; `phase_demarrage` mis à non par Katana (la phrase du seuil est dans la section 5 du règlement) | **Fait** le 29/11 |
| D | Sauvegarde de la semaine (les 5 Pass DELUXE ne sont pas confirmés : rien à enregistrer, voir section 2) | **Fait** le 29/11 (par Katana) |
| E | `matchs_libres_ouverts` à oui : fait par Katana le 29/11 (Administration > Créneaux affiche « Matchs libres ouverts »). Reste : suivre le premier vrai match libre (déclaration, captures de l'organisateur et des responsables, lecture claude.ai, validation) ; essai possible avec le compte de test (section 5). Carte prévue des matchs libres (migration 0025, PR n° 43) et rotation sans Canal d'Akh (PR n° 44) en ligne le 29/11. **Essai fait le 29/11** avec le compte de test : 2 matchs libres d'essai (M-21, M-22) déclarés puis annulés, capture envoyée sur M-22 ; fichier supprimé par Katana (Supabase > Storage > captures > 22), capture notée écartée. Reste : le premier vrai match libre (lecture claude.ai, validation) | En cours |
| F | Texte « Données personnelles » validé le 29/11 (section 2) : chapitre 13 du règlement, liens, bouton « Supprimer les captures » d'un match annulé (migration 0026) | **Fait** le 29/11 (PR n° 46 fusionnée ; migration 0026 exécutée, test 14/14, nettoyage vérifié ; chapitre 13 vérifié en ligne par Katana sur son téléphone) |
| G | Espace « Mon compte » de Katana connecté en administrateur : décision du 29/11 (choix A, section 2) ; dossier DFMM-6 filtré sur sa fiche, démarches et effacement cachés ; migration 0027 (effacement d'un administrateur refusé par la base) | Code et tests faits le 29/11 (node 81/81, écrans 47/47, SQL 27/27) ; reste : migration 0027 dans le vrai projet (accord écrit), PR à fusionner (accord écrit) |
| H | Double authentification Supabase et GitHub ; ménage des branches déjà fusionnées (accord écrit) | À faire |
| I | Facultatif : corriger le scénario Make (publications Facebook : heures fixes, filtre de date, erreurs du tableur, affiche obligatoire) avant toute activation | Si place |

Après le 07/12/2026 : remettre `inscriptions_max_heure_ip` à 3 (accord de Katana) ; classement provisoire suivant vers le dimanche 13/12 (tous les 14 jours, coupure le samedi à 16 h).

Plus tard : déplacer les captures vers un espace plus grand avant que les 1 Go de Supabase soient pleins ; retrait du code mort ; lecture complète des captures (carte, date, mode remplis tout seuls, avertissement si une valeur saisie diffère) ; guide PDF à refaire avant la prochaine saison ; alertes sur le téléphone de Katana prévues par le cahier (différentes des rappels de match) ; code de confirmation par e-mail à l'inscription.

Réglages connus (lus le 23/11/2026, mis à jour le 29/11, à relire si besoin) : `inscriptions_ouvertes` oui, `version_test` non, `phase_demarrage` non (29/11), `matchs_libres_ouverts` oui (29/11), `seuil_membres_pct` 0 (29/11), `inscriptions_max_heure` 30, `inscriptions_max_heure_ip` 10 (campagne d'inscription du 24/11 au 07/12), `pseudo_delai_h` 144 (voulu).

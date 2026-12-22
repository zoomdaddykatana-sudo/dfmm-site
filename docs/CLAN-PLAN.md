# Clan DFMM — Plan de codage du lancement

Plan du 21/12/2026, préparé par Claude Code à partir de la [revue de cohérence](CLAN-DFMM.md#revue-coherence). Dix sessions, de **A** à **J**, **une par conversation**. Chaque session suit ce fichier sans rien demander à Katana, sauf la session J (textes du chapitre 13).

**Qui code (21/12/2026) : Codex**, selon la section 11 de `AGENTS.md`. Claude Code peut reprendre n'importe quelle session avec le même déroulé ; il peut alors exécuter la migration lui-même avec le connecteur au lieu d'attendre le workflow.

## Lancer une session

Katana ouvre une nouvelle tâche Codex sur le dépôt (ou une session Claude Code dans l'environnement « dfmm-site », mode Auto) et colle seulement :

```text
Session B — codage Clan DFMM
```

(remplacer B par la lettre suivante du [tableau de suivi](#suivi)). Rien d'autre à écrire ni à valider : la session code, teste, exécute la migration, fusionne et donne un résumé en fin de session.

<a id="controles"></a>

## Points de contrôle par Claude Code (obligatoires)

Décision de Katana du 21/12/2026 : Claude Code vérifie le travail **après la session A**, **après la session E** et **avant d'allumer (session J)**.

- **À la fin des sessions A et E**, le message final à Katana se termine par : « Avant la session suivante, demande à Claude Code : Vérifie le travail de Codex sur les clans. »
- **Au début des sessions B, F et J**, avant toute autre action, regarder la ligne « Contrôle » du tableau de suivi. Si le contrôle précédent n'est pas marqué « Fait », **ne rien coder** et répondre seulement à Katana : « Avant cette session, demande d'abord à Claude Code : Vérifie le travail de Codex sur les clans. Relance-moi ensuite avec la même commande. »
- Claude Code fait le contrôle (relecture des PR, test de la base, essais des écrans, vérification des droits), corrige si besoin, puis marque la ligne « Contrôle » à « Fait (PR n°) ».

<a id="suivi"></a>

## Suivi

| Session | Sujet | Migration | État |
|---|---|---|---|
| A | Fondations : nouveau modèle, fiche du clan, logo, interrupteur | 0071 | Fait (PR n° 316) |
| **Contrôle 1** | Vérification de A par Claude Code, avant B | 0072 | Fait (PR n° 318) |
| B | Rôles et gestion interne | 0073 | Fait (PR n° 319) |
| C | Création d'un clan par un inscrit | 0074 | Fait (PR n° 321) |
| D | Candidatures et invitations | 0075 | Fait (PR n° 324) |
| E | Départs, exclusions, bannissements, parcours | 0076 | Fait (PR n° 327) |
| **Contrôle 2** | Vérification de B à E par Claude Code, avant F | 0077 | Fait (PR n° 331) |
| F | Annuaires et logo dans les classements | 0079 | Fait (PR n° 334) |
| G | Espace privé : trois discussions et « Disponible maintenant » | 0080 | Fait (PR n° 338) |
| H | Défis et matchs amicaux | 0082 | Fait (PR n° 342) |
| I | Tableau des performances et fiche chiffrée | 0083 | Fait (PR n° 344) |
| **Contrôle 3** | Vérification de F à I par Claude Code, avant J | 0084 | Fait (PR n° 346) |
| J | Lancement : chapitre 13, notifications, accès rapides, activation | 0085 | Fait (PR n° 347) |

Les numéros de migration se décalent si une autre migration est passée entre-temps : prendre toujours le numéro libre suivant.

## Déroulé commun à chaque session

**Lecture (économique).** `CLAUDE.md` (et `AGENTS.md` pour Codex, sections 1, 6, 8 et 11). Lire ensuite, dans cet ordre et rien de plus :
1. `docs/A-FAIRE.md`, seulement la consigne et le tableau P1 ;
2. ce fichier : la partie « Déroulé commun », les « Règles du lancement » et **la section de sa propre session** ;
3. les passages du carnet `docs/CLAN-DFMM.md` cités dans « À lire » de la session (chercher l'ancre ou le numéro avec Grep, ne jamais lire le carnet en entier) ;
4. dans `js/app.js`, `index.html` et les migrations : seulement les fonctions touchées, trouvées avec Grep (`afficherClans`, `ACTIONS.clan`, `gerer_clan`, `mes_clans`, puis ce que les sessions précédentes ont ajouté, listé dans leur section « Fait »).

Ne pas lire `docs/HISTORIQUE.md` ni `docs/RELAIS.md` en entier (seulement les entrées des 7 derniers jours de `RELAIS.md`), sauf un mot précis cherché avec Grep.

**Travail.**
1. Partir de `main` à jour, sur la branche donnée par l'environnement.
2. Passer la ligne de la session à « En cours » dans le tableau de suivi.
3. Écrire la migration et son test (`supabase/tests/00NN_<nom>_test.sql`, terminé par « FIN DU TEST »), puis : `bash outils/base-locale.sh supabase/tests/00NN_<nom>_test.sql` (base neuve, toutes les migrations, puis le test ; 5 secondes environ).
4. Écrire l'écran et les essais : `node --test tests/*.test.js`, puis `node tests/e2e/clans.e2e.js` (fausse base `tests/e2e/clans-faux.js`, créés en session A et complétés à chaque session).
5. Changer `VERSION` dans `sw.js`, ajouter toute nouvelle table à `TABLES_SAUVEGARDE`, toute nouvelle page à `entreesRecherche`, tout nouveau réglage dans `parametres` (section « Clans »).
6. Ouvrir la PR, la fusionner dès que les vérifications sont réussies.
7. **Vraie base** : après la fusion, le workflow « Migrations Supabase » refait le test puis exécute la nouvelle migration. Attendre son résultat (Actions, ou `gh api repos/zoomdaddykatana-sudo/dfmm-site/actions/runs?per_page=5`). Échec = corriger par une nouvelle migration, jamais en modifiant une migration fusionnée. Aucune donnée d'essai dans la vraie base.
8. Mettre à jour ce fichier : ligne du suivi à « Fait (PR n°) », section « Fait » de la session (noms des tables, fonctions et écrans créés, en quelques lignes), « Choix faits » s'il y en a. Ajouter la migration à la liste de `CLAUDE.md` (section 4). Entrée de quatre lignes en haut de `docs/RELAIS.md` (Claude Code la reporte au journal de liaison).
9. Finir par un message court à Katana : ce qui change pour les joueurs (rien tant que l'interrupteur est éteint), et la commande de la session suivante.

**Décisions.** Ne pas poser de question à Katana. Si un point n'est pas réglé par ce plan ni par le carnet, choisir l'option la plus simple, cohérente avec les règles ci-dessous, et l'écrire dans « Choix faits » de la session. Seule exception : la session J, qui présente à Katana les textes du chapitre 13 en une seule fois.

**Ce qui reste interdit, même en Auto.** Pas d'`update` ni de `delete` sans `where`. Essais seulement avec de faux membres (matricules 99xxx, adresses `@test.invalid`), nettoyage vérifié. Aucune donnée personnelle ni clé dans le dépôt, la PR ou le chat. Ne jamais toucher à `inscriptions_ouvertes`, `version_test`, `phase_demarrage`, `matchs_libres_ouverts`.

## Règles du lancement (résumé du carnet)

Ce résumé suffit pour coder ; le carnet ne sert que pour les passages cités par chaque session.

**Mots.** Inscrit = matricule DFMM validé. Visiteur = toute autre personne. Affilié = inscrit d'un clan. Direction = chef, vice-chefs, fondateurs encore affiliés. Gestion = chef et vice-chefs en fonction seulement.

**Interrupteur.** Depuis la session J, `clans_actifs` est à oui. Si le réglage repasse à non, seule l’administration conserve les écrans de gestion. L’ancien écran a été retiré.

**Rôles.** Un seul chef ; deux vice-chefs au plus ; capitaines sans limite ; affilié ; recrue (rôle que chaque clan active ou non). Fondateur = titre honorifique, sans pouvoir, cumulable avec tout rôle, gardé après le départ dans l'historique. Un affilié n'a qu'un seul rôle.

**Pouvoirs.** Chef : tout. Vice-chefs : gestion courante (fiche, recrutement, invitations, défis), pas de nomination ni d'exclusion, sauf pendant l'absence ou la suspension du chef. Seul le chef nomme ou rétrograde vice-chefs et capitaines, exclut ou bannit. Le chef ne bannit pas directement un vice-chef : il en fait la demande à l'administration. Seule Katana (administration) nomme un chef ; le chef ne quitte pas le clan sans avoir proposé un successeur. Inscrit suspendu : garde son rôle mais ne peut rien faire sur le site pendant la suspension.

**Fiche du clan.** Obligatoires : nom, tag, logo, date de fondation (texte libre : année, mois et année, ou date ; à défaut, date de validation DFMM). Facultatifs : devise, description, province, règlement interne (texte libre), liens de réseaux sociaux. Priorité de chaque mode (Guerre, Extraction, Détonation) ou « Non pratiqué ». Aucun lien Messenger. Tag unique (comparaison sans majuscules ni symboles) ; les tags existants et ressemblants sont montrés au moment du choix ; chaque changement de nom, tag ou logo est notifié à Katana. Fiche et annuaire réservés aux inscrits connectés. Les 4 clans existants sont gardés et affichent « Fiche à compléter » tant que les champs obligatoires manquent.

**Visibilité.** Visiteurs : seulement les compteurs de l'accueil et le logo du clan à côté du pseudo dans les classements publics. Le reste (fiches, annuaires, profils) : inscrits connectés. La vie interne (discussions, motifs, performances) : selon le rôle, jamais en dehors du clan.

**Réglages (section « Clans », rien en dur).** `clans_actifs` oui · `clan_creation_min` 8 · `clan_creation_max_declares` 15 · `clan_creation_jours` 14 · `clan_invitation_jours` 14 · `clan_candidature_jours` 30 · `clan_candidatures_par_jour` 5 · `clan_delai_depart_h` 24 · `clan_delai_exclusion_h` 72 · `clan_dispo_minutes` 30 · `clan_logo_ko` 200.

**Notifications.** Avec `public.notifier` (comme dans 0053), seulement pour les cas de la question 162 du carnet et de la revue (candidature à compléter, demande de bannissement d'un vice-chef, invitation expirée). Jamais pour les messages de discussion ni les petites modifications.

<a id="session-a"></a>

## Session A — Fondations et fiche du clan

**À lire.** Carnet : `#section-c` (questions 21 à 27, C6, C7, C9), R2 et R3 de la revue. Code : migration `0053_clans.sql` en entier (courte), `afficherClans` et `ACTIONS.clan` dans `js/app.js`, la façon dont l'espace public `affiches` est créé et limité (Grep `affiches` dans les migrations).

**Faire.**
- Migration 0071 :
  - `clans` : tag, logo (chemin), devise, description, province, fondation (texte), règlement, liens (jsonb), modes (jsonb : priorité ou « non_pratique »), recrutement_ouvert, statut (`reconnu`, `archive`), dates de création et de modification ; index unique sur le tag normalisé.
  - `clan_joueurs` : le rôle (`chef`, `vice_chef`, `capitaine`, `affilie`, `recrue`), `fondateur` (oui/non), `depuis` ; reprise des lignes existantes (`membre` devient `affilie`) ; garder `mes_clans` et `gerer_clan` compatibles avec l'écran actuel.
  - `clan_historique` : changements de nom, tag et logo (qui, quand, avant, après).
  - Espace de stockage public `clans` (images seulement, `clan_logo_ko`), écriture par le chef ou un vice-chef du clan dans son dossier `<clan>/`, lecture publique (le logo est visible dans les classements).
  - Fonctions : `fiche_clan(id)` (inscrits connectés), `modifier_clan(...)` (chef et vice-chefs ; notification à Katana pour nom, tag, logo), `tags_clans()` (liste pour l'aide au choix).
  - Tous les réglages de la section « Clans », `clans_actifs` à non.
- `outils/base-locale.sh` existe déjà : s'en servir.
- Écran (visible par Katana seul tant que l'interrupteur est éteint) : fiche du clan, mode édition pour chef et vice-chefs, logo réduit dans le navigateur en carré WebP de 256 px avant l'envoi, aide au choix du tag (tags pris et ressemblants, en JavaScript), bandeau « Fiche à compléter ».
- Essais : test SQL ; `tests/e2e/clans.e2e.js` et `tests/e2e/clans-faux.js` (nouveaux) ; vérifier que l'ancien écran des clans marche encore.

**Hors périmètre.** Annuaire (F), rôles (B), création par un inscrit (C).

**Fait.** PR n° 316, migration 0071 [testée et exécutée](https://github.com/zoomdaddykatana-sudo/dfmm-site/actions/runs/50807068758). Tables `clans` et `clan_joueurs` enrichies, `clan_historique` sauvegardée, stockage public `clans`, 11 réglages. Fonctions `fiche_clan`, `tags_clans`, `modifier_clan`, `inscrit_clans`, `gestion_clan`, `depot_logo_clan`, `cle_tag_clan`, déclencheurs `clan_etat_role` et `limite_logo_clan`. Mon compte → Clans → Voir la fiche (`voirFicheClan`, `editerFicheClan`, `enregistrerFicheClan`). Tests 0053, 0071 et clans.e2e.js réussis.

**Choix faits.** L’ancien champ `etat` reste compatible avec 0053. Les demandes et les bannissements n’ont pas de rôle. Les dates inconnues restent vides pour les anciens clans et affiliés. Sans date de validation connue, le chef saisit la fondation. Tag de 24 caractères maximum, graphie préservée pour un symbole seul comme ¬. Une notification regroupe les changements d’identité d’un même enregistrement. Les logos WebP sont recadrés au centre. Katana peut consulter les fiches pendant la préparation, seuls les chefs et vice-chefs peuvent modifier la leur une fois l’accès ouvert.

**Contrôle 1 (Claude Code, 21/12/2026, PR n° 318).** Relu : migration 0071, test, écran, essais ; vraie base vérifiée (4 clans gardés, « Fiche à compléter », rôles repris, `clans_actifs` à non, stockage `clans` public en WebP de 200 Ko, droits des fonctions corrects). Tests 0053, 0071, site et `clans.e2e.js` réussis. Corrigé par la migration 0072 : textes facultatifs limités (devise 120, province 60, description 1 000, règlement 5 000 caractères, 5 liens de 300 caractères ; déclencheur `clan_limites`), **trois fichiers au plus par dossier de clan** dans le stockage (`depot_logo_clan_nouveau`, avec verrou) ; mêmes limites dans l'écran. Reste ouvert, sans blocage : droits de lecture du règlement interne (C8 du carnet, aujourd'hui lisible par tous les inscrits connectés) ; l'ancien logo est effacé au remplacement, l'historique garde seulement son chemin. Les numéros de migration des sessions suivantes sont décalés d'un cran.

<a id="session-b"></a>

## Session B — Rôles et gestion interne

**À lire.** Carnet : `#section-d` (questions 28 à 40, D1 à D13), F5 à F7, questions 145, R1, R4 et R5 de la revue. Section « Fait » de la session A.

**Faire.**
- Migration 0073 : fonctions de nomination et de rétrogradation (vice-chefs, au plus deux ; capitaines), activation du rôle de recrue par le clan (et durée d'essai en texte libre), titre de fondateur attribué par Katana, proposition de successeur par le chef (demande à l'administration), nomination du chef par Katana (reprendre l'action « nommer » existante), demande de bannissement d'un vice-chef adressée à l'administration (réponses : « Accepter mon départ », « Contester la demande », « Présenter ma défense » ; Katana tranche).
- Règle du chef absent ou suspendu : les vice-chefs reçoivent ses pouvoirs le temps de la suspension ; sans vice-chef, Katana.
- Écran : liste des affiliés par rôle avec boutons selon le rôle de celui qui regarde ; partie Administration pour les nominations et demandes.
- Essais SQL et e2e (chaque rôle ne voit que ses boutons).

**Hors périmètre.** Votes (D7, D8), succession détaillée (D13) : version 2.

**Fait.** PR n° 319, migration 0073 [testée et exécutée](https://github.com/zoomdaddykatana-sudo/dfmm-site/actions/runs/50813758540). Mon compte → Clans → Effectif et rôles (Administration et effectif pour Katana). `effectif_clan` et `direction_clan` gèrent les rôles, les recrues, les fondateurs, la succession et les litiges. `clan_relai`, `pouvoir_clan` et `gestion_clan` déterminent les droits. `mes_clans` et `gerer_clan` conservent l’ancien écran et la nomination du chef. Tables sauvegardées `clan_fondateurs` et `clan_demandes_direction`. Tests SQL 0073, 0053, 0071, 0072, 162 tests du site et 24 scénarios Chromium réussis.

**Choix faits.** Katana signale l’absence et le retour du chef. La suspension déclenche et termine automatiquement l’intérim. Tous les vice-chefs disponibles assurent le relais, sinon Katana. Dès l’ouverture, le chef doit avoir une proposition en attente pour partir. La désactivation des recrues les rend affiliées. Durée et modalités de l’essai partagent 120 caractères. Motif et preuves en texte libre, puis une réponse du vice-chef (500 caractères chacun). La défense est réservée à son auteur et à Katana. Aucune réponse ne déclenche de bannissement automatique. Le titre de fondateur est permanent et revient à la réaffiliation via `clan_retour`. En C, inscrire les fondateurs dans `clan_fondateurs` avant l’insertion des affiliés, ou appeler `direction_clan` avec l’action `fondateur` après leur affiliation.

<a id="session-c"></a>

## Session C — Création d'un clan par un inscrit

**À lire.** Carnet : `#section-b` (questions 11 à 20, B1 à B9), D1, D11, question 162. Section « Fait » de A et B.

**Faire.**
- Migration 0074 : `clan_dossiers` (demande de création : fiche proposée, demandeur = futur chef, joueurs déclarés jusqu'à `clan_creation_max_declares`, fondateurs choisis parmi eux) et `clan_dossier_joueurs` (confirmé, refusé, en attente).
- Règles : demandeur inscrit actif sans clan ; chaque déclaré confirme par notification ; un joueur doit quitter son clan avant de confirmer ; remplacement d'un joueur sans perdre les confirmations ; transmission à Katana dès `clan_creation_min` confirmations ; expiration après `clan_creation_jours` ; refus de Katana avec motif obligatoire ; à la validation, le clan est créé, le demandeur devient chef, les confirmés deviennent affiliés, les fondateurs reçoivent leur titre, les autres rejoignent dès qu'ils confirment. Katana peut valider exceptionnellement à 7 (B8).
- Écran : formulaire de demande (recherche par matricule ou nom de gamer, comme la liste des joueurs), avancement visible par le demandeur, confirmation par le joueur, examen par Katana dans Administration.
- Essais SQL et e2e.

**Fait.** PR n° 321, migration 0074 [testée et exécutée](https://github.com/zoomdaddykatana-sudo/dfmm-site/actions/runs/50817164017). Tables sauvegardées `clan_dossiers` et `clan_dossier_joueurs`. Mon compte → Clans permet de déposer la fiche, désigner les fondateurs, suivre les réponses, remplacer un joueur ou répondre à une demande. Administration → Créations de clans permet de valider ou de refuser avec motif. Écrans `editerFicheClan`, `selectionClan`, `htmlDossiersClan`, `examinerClans`. Fonctions `creation_clan`, `chercher_creation_clan`, `mes_dossiers_clan`, `clan_libre`, `clan_integrer`, `depot_logo_clan` et déclencheur `clan_engagement`. Cinq tests SQL, deux confirmations concurrentes, 162 tests du site et 24 scénarios Chromium réussis.

**Choix faits.** Le dépôt vaut confirmation du futur chef. Un brouillon privé réserve un numéro pour le logo, avec les limites de A. Le minimum et l’échéance sont fixés au dépôt. Le dossier incomplet expire à la lecture et le changement est enregistré à la prochaine opération. Une fois le minimum atteint, le dossier reste dans la file de Katana sans nouvelle échéance ni alerte supplémentaire. Pour un clan déclaré déjà existant, Katana vérifie cette condition et peut accorder explicitement la dérogation à sept confirmations. Seuls les joueurs en attente ou ayant refusé sont remplaçables avant décision. Une confirmation engage le joueur dans un seul dossier à la fois, y compris face à l’ancien écran. Les déclarés encore en attente peuvent confirmer après validation. Le titre est inscrit dans `clan_fondateurs` avant chaque affiliation. La décision et son motif éventuel sont notifiés au chef et aux fondateurs confirmés.

<a id="session-d"></a>

## Session D — Candidatures et invitations

**À lire.** Carnet : `#section-e` (E1 à E14), G11, garde-fous de la revue. Section « Fait » de A à C.

**Faire.**
- Migration 0075 : `clan_candidatures` (type `candidature` ou `invitation`, message de 200 caractères au plus, statut, expiration) ; recrutement ouvert ou fermé (fermé = plus de candidatures, invitations toujours possibles) ; texte libre « Conditions de recrutement » sur la fiche ; case du joueur « Je ne veux pas recevoir d'invitations ».
- Règles : plusieurs candidatures en parallèle, une seule en cours par clan, au plus `clan_candidatures_par_jour` nouvelles par 24 h ; candidature expirée après `clan_candidature_jours`, invitation après `clan_invitation_jours` (notification « invitation expirée ») ; invitations par le chef et les vice-chefs seulement, aux inscrits sans clan ; acceptation par le joueur suffit ; dès qu'un joueur rejoint un clan, ses autres candidatures et invitations deviennent inactives et affichent « Ce joueur appartient déjà à un autre clan » ; pas de délai après un refus.
- Remplacer la règle actuelle « une seule demande en cours » de 0053.
- Le parcours du candidat (clans précédents, dates, rôles ; jamais de motif ni de sanction) est visible par la gestion du clan seulement si le candidat coche son accord.
- Écran : bouton « Postuler » sur la fiche, liste des candidatures et invitations côté joueur et côté gestion.
- Essais SQL et e2e.

**Hors périmètre.** Questionnaire et critères automatiques (E10, E11) : version 2.

**Fait.** PR n° 324, migration 0075 [testée et exécutée](https://github.com/zoomdaddykatana-sudo/dfmm-site/actions/runs/50821422979). Mon compte → Clans → Candidatures et invitations, fiche → Postuler et gestion → Recrutement. Les conditions figurent aussi dans les dossiers de création. Tables sauvegardées `clan_candidatures`, `clan_preferences` et `clan_anciens`. Fonctions `recrutement_clan`, `repondre_clan`, `clan_traiter`, `expirer_clans` et déclencheur `clan_affiliation`. Six tests SQL, reprise de 0053, deux acceptations concurrentes, 162 tests du site et 24 scénarios Chromium réussis.

**Choix faits.**
- Le transfert des demandes de 0053 se fait dans une seule transaction. Leur date inconnue reste vide. La dernière notification identifiable par son destinataire et son texte est rattachée sans renvoi. `mes_clans` reconstitue les demandes et `gerer_clan` utilise les mêmes décisions. Avant l’ouverture, l’ancien écran garde une seule demande sans échéance. Le délai des anciennes demandes commencera au premier passage de `expirer_clans` après l’ouverture.
- À l’ouverture, une demande en attente par type, joueur et clan. Les candidatures déposées dans les dernières 24 h comptent même après refus ou retrait. Les délais sont fixés à l’envoi. Les conditions sont limitées à 1 000 caractères. La préférence bloque les futures invitations. La tâche `dfmm-clans-expiration` passe toutes les cinq minutes et les consultations et décisions vérifient aussi l’échéance. Seul le passage à l’état expiré avertit le joueur invité.
- Le verrou de création de C sérialise les dépôts et les décisions. Une candidature ne réserve aucune place. Une confirmation en cours bloque une acceptation ailleurs via `clan_libre` et `clan_engagement`. L’index de 0053 garantit une affiliation unique. Les arrivées par recrutement donnent le rôle de recrue si l’essai est activé. Toute affiliation, y compris une nomination ou confirmation tardive, désactive les autres demandes et complète les notifications existantes par leur identifiant.
- L’accord vaut pour une candidature en attente et pour sa gestion en fonction seulement. `clan_anciens` garde le clan, les dates connues et le dernier rôle à la sortie depuis 0075. E reprend ces données sans doublons et conserve la liste stricte des champs transmis, sans motif ni sanction. En F, rendre « Je cherche un clan » incompatible avec le refus des invitations.

<a id="session-e"></a>

## Session E — Départs, exclusions, bannissements et parcours

**À lire.** Carnet : `#section-g` (G1 à G18). Section « Fait » de A à D.

**Faire.**
- Migration 0076 : `clan_parcours` (entrées et sorties, rôle, motif, type de sortie) ; `clan_bannissements` (durée : 24 h, 3, 7, 14, 30 ou 90 jours, permanent).
- Départ volontaire : motif obligatoire dans la liste G1, dans l'ordre, commentaire facultatif pour « Raison personnelle » ; effet immédiat et définitif ; `clan_delai_depart_h` avant de postuler ailleurs (temps restant affiché). Le chef doit avoir proposé un successeur (session B).
- Exclusion simple (chef seul) : `clan_delai_exclusion_h` avant de repostuler au même clan, réinvitation possible tout de suite. Bannissement (chef seul) : pas de retour avant l'échéance ; levée par la gestion en fonction.
- Motifs visibles seulement par la direction du clan. Ancienneté actuelle et cumulée (G16). Retour comme simple affilié (G15).
- Clan vide = archivé (question 152).
- Reprendre les anciens états `banni` de 0053.
- Essais SQL et e2e.

**Fait.** PR n° 327, migration 0076 [testée et exécutée](https://github.com/zoomdaddykatana-sudo/dfmm-site/actions/runs/50829925042). Mon compte → Clans → Mon parcours, Quitter le clan et Effectif et rôles. Fonctions `mon_parcours`, `sortie_clan`, `inviter_recherche_clan`, `direction_clan`, `effectif_clan`, `mes_clans`, `gerer_clan`, `mes_dossiers_clan`, `fiche_clan`. Sauvegarde des trois nouvelles tables. Prochaine migration disponible 0077.

**Choix faits.**
- `clan_parcours` reprend les périodes closes distinctes de `clan_anciens` et ouvre une période par affiliation existante, avec le seul rôle connu. `clan_affiliation` fixe une même fin dans les deux tables. `clan_anciens` reste la projection de D pour la candidature consentie en attente, jamais une seconde source de durée. `clan_periode` conserve la suite des rôles. G16 réunit les intervalles par clan avant addition. Une entrée inconnue laisse le cumul inconnu. Une suspension ne ferme rien.
- G1 à G5 et G14. Confirmation définitive sur l’identifiant de période, onze motifs, commentaire facultatif de 500 caractères pour « Raison personnelle ». Le chef propose un affilié disponible. Départ et validation revérifient le choix. Une cible indisponible peut être remplacée. Katana garde la nomination, le relais de B reste en place. Aucun résultat ni contribution supprimé.
- G3 vise seulement une candidature ailleurs. Les invitations, le retour au clan quitté et la création restent possibles. G7 bloque une candidature au même clan après exclusion, avec réinvitation possible par le chef ou son relais. Les deux délais sont recalculés avec les réglages courants. Une réadhésion clôt l’effet de l’ancienne sortie. Première entrée selon l’essai du clan, retour comme affilié avec le titre de fondateur conservé. Une nomination explicite reste possible.
- `clan_bannissements` reprend les lignes 0053 sans inventer de dates, de responsable ou de motif. Les interdictions sans échéance gardent la ligne « banni ». Les temporaires sont vérifiées à chaque opération, même sans connexion du joueur. Durées en multiples de 24 h, 0 pour permanent. La gestion actuelle peut lever une décision une seule fois, sans réintégration ni sanction DFMM. Les contrôles couvrent aussi les candidatures, invitations, nominations et confirmations tardives de C.
- `clan_motifs` est distinct du parcours. Seule la direction encore affiliée voit les motifs dans l’effectif. Les tables suivent la politique de sauvegarde administrative de D. Les preuves et réponses D10 restent dans le dossier de B. Katana choisit la durée en validant. L’historique du clan indique seulement la décision administrative. Les nouvelles notifications ne reprennent aucun motif, y compris sur l’ancien écran. Interrupteur éteint, les joueurs gardent les commandes de 0053 et le motif libre.
- À l’ouverture, la perte du dernier rôle archive le clan et clôt les demandes en attente sans les effacer. L’état « Clan archivé » se distingue de la mention E7. Aucun archivage des dossiers en formation ou des clans existants pendant la migration. Un clan sans chef mais avec des affiliés conserve l’intérim.
- Contrôle 2 à faire par Claude Code sur 0073 à 0076. Vérifier les droits RLS et SECURITY DEFINER, le verrou de C avant les décisions et les déclencheurs (engagement, rôle, retour, vérification, affiliation, fin de mandat, période). Essais locaux sur base neuve et peuplée, SQL 0053 et 0071 à 0076, site et écrans à 320, 380 et 1 280 px. Deux connexions PostgreSQL ont testé deux départs, départ et exclusion, bannissement et acceptation, levée et candidature, deux affiliations concurrentes.
- F à J. Filtrer les archives, garder les motifs hors de la recherche et du partage, conserver les contributions attribuées et rattacher les résultats à la période. Les compétitions officielles entre clans ne sont pas encore modélisées. À leur création, arrêter la représentation lors de la sortie, interdire une seconde représentation dans l’épreuve et prévenir les organisateurs (G5). Aucune activation avant J.

**Contrôle 2 (Claude Code, 21/12/2026, PR n° 331).** Relu : migrations 0073 à 0076, leurs tests, les écrans et les essais. Droits vérifiés : aucune table écrite directement par un compte, toutes les décisions passent par des fonctions SECURITY DEFINER qui prennent le verrou de C avant de lire, suspendus et effacés exclus, motifs réservés à la direction, aucun motif dans les notifications. Tests SQL 0053 et 0071 à 0077 réussis sur base neuve, 0077 rejouée sur base peuplée ; 162 tests du site ; 24 scénarios Chromium à 320, 380 et 1 280 px. Onze essais à deux connexions PostgreSQL (double départ, départ contre exclusion dans les deux ordres, deux acceptations d'invitations, acceptation contre invitation ailleurs, bannissement contre promotion, levée contre candidature dans les deux ordres, deux nominations de vice-chef, départ du chef contre validation du successeur) : un seul gagnant à chaque fois, état cohérent. Corrigé par la migration 0077 :
- un chef resté **seul** peut partir (aucun successeur possible) et le clan vide est archivé ; l'écran prévient le chef qui part ;
- à la validation d'une création, un joueur confirmé devenu indisponible (suspendu, inactif, données effacées) **ne bloque plus** Katana : il repasse « en attente » et pourra confirmer plus tard ; le futur chef reste obligatoire ;
- fonctions de déclencheur `clan_fin_mandat` et `clan_retour` sans droit d'exécution pour les comptes ;
- texte de l'effectif : la mention d'un « avertissement » de clan, qui n'existe pas, est retirée.

Points ouverts, sans blocage (à trancher plus tard) : la gestion du clan (chef et vice-chefs) peut lever un bannissement décidé par Katana sur demande du chef ; l'effacement des données d'un membre ne ferme pas son affiliation ni ses périodes, et garde son commentaire de départ (à régler en J avec le chapitre 13) ; un demandeur peut remplacer plusieurs fois un même joueur en attente, ce qui renvoie une notification à chaque fois ; C8 (lecture du règlement interne). Prochaine migration libre : **0078**.

<a id="session-f"></a>

## Session F — Annuaires et logo dans les classements

**À lire.** Carnet : questions 117, 156, 157, 160, E12, E13. Section « Fait » de A à E. Code : la fonction qui affiche les classements publics et les profils (Grep).

**Faire.**
- Annuaire des clans (inscrits connectés) : recherche par nom ou tag, filtres province, mode prioritaire, recrutement ouvert.
- Annuaire des joueurs qui cherchent un clan : case « Je cherche un clan » dans Mon compte (impossible avec « pas d'invitations »).
- Logo du clan actuel à côté du pseudo dans les classements publics et sur les profils ; pseudo inchangé, aucun tag ajouté.
- Migration seulement si une fonction de lecture publique est nécessaire pour les logos.
- Essais e2e (visiteur : logo visible, fiche invisible).

**Fait.** PR n° 334, migration 0079 (0078 déjà prise par les notifications, PR 333). Mon compte → Clans et recherche rapide ouvrent les deux annuaires (`ouvrirAnnuaire`, `annuaire_clans`, `annuaire_joueurs_clan`). Candidatures et invitations permet de cocher « Je cherche un clan » (`recherche_clan`, colonne `clan_preferences.cherche`, table déjà sauvegardée). `logos_clans` fournit le logo actuel aux classements et aux profils de Mon compte, de la liste des joueurs et de la recherche. Interrupteur éteint.

**Choix faits.** Le filtre de province reprend les valeurs renseignées sur les fiches et le mode prioritaire correspond au rang 1. Les filtres se cumulent. Seuls les joueurs libres ayant choisi de figurer dans l’annuaire y apparaissent, avec leur nom de gamer et leur matricule. Il faut décocher une préférence avant de cocher l’autre. Le déclencheur `clan_fin_recherche` retire le choix à l’affiliation. En public, seuls les matricules déjà classés reçoivent un chemin de logo, sans lien ni nom de clan, y compris dans les anciens classements. Les annuaires et le parcours partagé ne révèlent ni motif ni sanction.

<a id="session-g"></a>

## Session G — Espace privé du clan

**À lire.** Carnet : `#section-h` (H1, H3, H13, H14, H16, H17, H11, H19), R6 de la revue. Code : migration `0037` des discussions et l'écran Discussions (Grep `discussions_groupes`).

**Faire.**
- Migration 0080 : trois discussions créées pour chaque clan, en reprenant le système de discussions existant : « Dirigeants » (direction : chef, vice-chefs, fondateurs affiliés), « Général » et « Compétitions et rencontres » (tous les affiliés). Accès retiré dès le départ ; messages gardés jusqu'à suppression par l'auteur, sans nom après effacement d'un compte ; les nouveaux affiliés voient tout l'historique.
- Bouton « Disponible pour jouer maintenant » : visible des affiliés pendant `clan_dispo_minutes`, puis fin automatique.
- Essais SQL et e2e (un ancien affilié ne lit plus rien).

**Hors périmètre.** Modérateurs, sourdine, épinglage, fil d'annonces, agenda privé du clan : version 2.

**Fait.** PR n° 338 (Claude Code, Codex arrêté faute de quota), migration 0080. Discussions de clan dans le système existant : clés `c-<clan>-dirigeants|general|competitions`, catégorie `clan` de `disc_groupes`, colonne `discussions_groupes.clan_id` (déclencheur `disc_groupe_clan`), nom de la publication dans `discussions_messages.nom_publie` (déclencheurs `disc_nom_publie`, `disc_effacement`, fonction `disc_nom`), `discussions_liste` et `discussions_lire` remplacées, `rappels_dus` sans les clans. Table sauvegardée `clan_dispos`, fonctions `espace_clan(clan)` et `clan_disponible(actif)`. Écran : Mon compte → Clans → « Espace du clan » (`voirEspaceClan`, actions `espace-clan`, `espace-disc`, `clan-dispo`), section « Mon clan » de Discussions, entrée de recherche. Test 0080, anciens tests des discussions et des clans, 162 tests du site, `clans.e2e.js`, `discussions.e2e.js`, `recherche.e2e.js`, `bulle-apk.e2e.js` réussis.

**Choix faits.** L'administration ne lit pas les discussions d'un clan dont elle n'est pas affiliée (question 159 : « seuls ses membres ») ; elle peut toujours supprimer un message par son numéro (fonction existante). Pas d'alerte de téléphone pour les messages de clan (question 162), même si le joueur a coché « discussions privées ». Un affilié suspendu lit, mais n'écrit pas et ne se dit pas disponible. Le nom gardé est le nom de gamer au moment du message ; à l'effacement du compte : « Membre », sans matricule ni photo. Interrupteur éteint : seules les fiches de l'administration voient les discussions de leur propre clan. Une disponibilité disparaît au départ du clan (lecture filtrée sur l'affiliation du moment) et à l'effacement du compte. En-tête de Discussions : « sauf celles des clans, réservées à leurs affiliés » ajouté seulement si une discussion de clan est visible ; **le chapitre 13 sera à compléter en session J** (il dit aujourd'hui que l'administration lit toutes les discussions).

<a id="session-h"></a>

## Session H — Défis et matchs amicaux

**À lire.** Carnet : `#section-i` (défis, organisation, diffusion), questions 112, 114, 115. Section « Fait » de A à G.

**Faire.**
- Migration 0082 : `clan_defis`.
  - Défi privé : envoyé par le chef ou un vice-chef depuis la fiche d'un autre clan ; mode, format, date, heure, carte, enjeu facultatif ; visible seulement par la gestion des deux clans ; contre-proposition possible ; les deux chefs confirment.
  - Défi ouvert : réglage « Ouvert aux défis » sur la fiche ; bouton « Relever le défi » pour tout inscrit, affilié ou non ; l'équipe qui relève se décrit librement (non-inscrits et étrangers permis).
  - Résultat : victoire, défaite ou égalité ; déclaré par un camp, confirmé par l'autre (pour un défi ouvert, par l'inscrit qui l'a relevé) ; le résultat seul est gardé, sans performances individuelles.
  - Historique des amicaux public ou privé, au choix de chaque clan, sans effet sur l'autre.
- Groupe de discussion commun aux chefs et vice-chefs de tous les clans, mis à jour à chaque changement de rôle.
- Essais SQL et e2e.

**Hors périmètre.** Retards, absences, forfaits (question 100) ; tournois officiels.

**Fait.** PR n° 342, migration 0082 (0081 prise par l’équipe nationale, PR 339). Table sauvegardée `clan_defis`, colonnes `clans.defis_ouverts` et `clans.amicaux_publics`, fonctions `defi_clan`, `mes_defis` et `fiche_clan`. Mon compte → Clans → Défis et amicaux (`voirDefis`), fiche (`amicauxClan`, `proposerDefi`). Discussions → Mon clan → Chefs et vice-chefs, clé `interclans` dans `disc_groupes`, accès selon le rôle actuel. `clans_actifs` reste à non.

**Choix faits.** Défis ouverts et historique public désactivés par défaut. Historique privé pour les affiliés, public pour les inscrits, limité à la date, l’adversaire (« Équipe libre » pour un défi ouvert) et au résultat vu du clan. Heure de Madagascar. Un message accompagne la proposition. Chaque modification remplace les conditions et annule les accords. Les deux responsables doivent être distincts. Pour un défi ouvert, l’inscrit qui relève représente son équipe face au chef. Un résultat contesté revient à l’étape de déclaration. Les dirigeants des clans concernés et l’inscrit qui relève reçoivent les réponses. Aucun rappel pour la discussion commune.

<a id="session-i"></a>

## Session I — Tableau des performances et fiche chiffrée

**À lire.** Carnet : questions 119 à 121, 134. Section « Fait » de A à H. Code : calcul des statistiques des joueurs (Grep `statistiques` dans `js/app.js` et les migrations).

**Faire.**
- Tableau des performances LEAGUE UV des affiliés pour le chef et les vice-chefs : chaque match compte pour le clan du joueur au moment du match (dates de `clan_parcours`).
- Meilleur joueur du clan, selon le même critère que le classement de la LEAGUE UV de la saison : visible par la direction seulement. Réglage du clan « Montrer le classement interne aux affiliés » (non par défaut).
- Fiche : effectif, ancienneté du clan, matchs officiels DFMM (« Aucun match officiel pour l'instant » tant qu'il n'y en a pas), taux de victoire, tournois gagnés ; les amicaux restent dans l'historique, hors chiffres.
- Rien de ce tableau en public (règle « jamais qui est le meilleur »).
- Essais SQL et e2e.

**Fait.** PR n° 344, migration 0083 [testée et exécutée](https://github.com/zoomdaddykatana-sudo/dfmm-site/actions/runs/50957052268). Mon compte → Clans → Performances LEAGUE UV (`performancesClan`, `performances_clan`). Le chef et les vice-chefs voient les totaux et règlent `clans.classement_interne` (non par défaut). La direction voit les meilleurs, les affiliés ne reçoivent que les rangs et noms si le partage est activé. Fiche (`fiche_clan`, `chiffresClan`) avec effectif, ancienneté DFMM et résultats collectifs de la table sauvegardée `clan_officiels`. Aucun chiffre individuel dans la fiche.

**Choix faits.** La LEAGUE UV a plusieurs catégories. On prend la première de la saison active, MOST Eliminator (éliminations positives, puis nombre de matchs, puis score, égalités conservées). Fin du match comprise entre l’arrivée incluse et le départ exclu, sans attribuer de match avant une arrivée inconnue. Les anciens affiliés conservent leurs contributions. Ancienneté depuis la validation DFMM, date inconnue signalée pour les anciens clans. Les équipes de l’agenda ne sont pas liées aux clans. Le registre officiel reste vide en attendant les rencontres homologuées, une finale gagnée vaut un tournoi. Aucun écran de saisie des résultats officiels dans cette session.

**Contrôle 3 (Claude Code, 22/12/2026, PR n° 346).** Relu : migrations 0079, 0080, 0082 et 0083, leurs tests, les écrans et les essais. Vraie base vérifiée : aucune table de clan lisible par un visiteur ni modifiable directement par un compte, tableau des performances refusé hors du clan, administration comprise. Tests SQL des clans et des discussions, 162 tests du site, `clans.e2e.js` à 320, 380 et 1 280 px (`LARGEURS=320` pour une seule largeur), `discussions.e2e.js`, `recherche.e2e.js` réussis. Trois essais à deux connexions sur les défis (double envoi, accord contre modification, retrait contre accord) : un seul gagnant. Corrigé par la migration 0084 et les écrans :
- performances : une arrivée inconnue ne comptait **aucun** match (cas des 5 affiliations existantes) ; ces matchs comptent depuis la date constatée (`clan_parcours.constate_le`, 21/12/2026), l'arrivée reste inconnue et la date est indiquée au chef et aux vice-chefs ;
- défis : les vice-chefs confirment à la place d'un chef absent ou suspendu (`pouvoir_clan`) ; une seule proposition en cours par adversaire ; date passée et défi à son propre clan refusés ; résultat déclaré seulement après le début du match ;
- un affilié suspendu n'est plus annoncé disponible ; à l'effacement d'un compte, la description libre de son équipe est retirée des défis ;
- texte de l'espace du clan rendu exact (les discussions figurent dans la sauvegarde), espacement des titres sous les boutons.

À traiter en J : dire dans le chapitre 13 que les discussions, motifs et défis des clans figurent dans la sauvegarde de Katana ; points ouverts du contrôle 2. Sans blocage : un défi accepté par les deux camps ne peut plus être annulé (forfaits hors périmètre) ; proposer puis retirer un défi en boucle renvoie une notification à chaque fois ; les résultats officiels n'ont pas encore d'écran de saisie. Prochaine migration libre : **0085**.

<a id="session-j"></a>

## Session J — Lancement

**À lire.** Carnet : questions 162 à 164, R6. Section « Fait » de toutes les sessions. `index.html` : le chapitre 13 (Grep « Données personnelles »).

**Faire.**
1. Écrire les textes du chapitre 13 pour les clans : données gardées (rôle, dates, parcours, motifs de départ, candidatures, discussions, défis), qui les voit, combien de temps. **Les présenter à Katana en une seule fois et attendre sa validation mot pour mot.** C'est la seule question du plan.
2. Vérifier la liste des notifications (162 et revue) ; quatre accès rapides du chef dans Mon compte > Clan : candidatures, publier dans « Général », défis et événements, effectif.
3. Entrées de recherche, aide de la page, guide « Rejoindre DFMM » si besoin.
4. Retirer l'ancien écran des clans, mettre `clans_actifs` à oui par une petite migration (`update ... where cle = 'clans_actifs'`), essais e2e complets.
5. `docs/HISTORIQUE.md` (détail), une ligne dans `CLAUDE.md`, ligne de `docs/A-FAIRE.md` déplacée dans « Fait récemment », journal de liaison. Proposer à Katana un brouillon de publication Facebook (Brouillon seulement).

**Fait.** PR n° 347, migration 0085. Les six blocs du chapitre 13 et de Discussions ont été validés mot pour mot par Katana le 22/12/2026. Accueil (`nombre_clans_reconnus`), Mon compte → Clans (`afficherClans`, quatre accès rapides du chef, aide), recherche et guide à jour. Ancien écran retiré. `clan_effacement` ferme l’affiliation et retire les commentaires de départ. `clan_grade_notifier` prévient le joueur quand son grade change. Activation en dernière instruction avant validation de la transaction.

**Choix faits.** Le raccourci de publication ouvre la discussion du clan. Défis et événements donne accès à l’agenda de la communauté. Le fil d’annonces, l’agenda privé et le questionnaire restent prévus pour plus tard. Le compteur des clans reconnus est indépendant des quatre totaux encore en attente. Voir le [journal](HISTORIQUE.md) pour la vérification des notifications et les essais.

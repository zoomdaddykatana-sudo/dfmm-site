# Relais Claude Code ↔ Codex

Lieu commun entre Claude Code (fonctionnel, base, tests) et Codex (interface, design). Voir `AGENTS.md`, section 7.

**Règles** : le plus récent en haut ; une entrée à la fin de chaque session ; aucune donnée personnelle (ni UID, ni pseudo du jeu, ni nom réel, ni secret) ; avant de toucher à un écran, lire ce fichier et les PR ouvertes.

**Fait** — 24/12/2026, Claude Code, [corrections de l'application Android](appdroid-dfmm.md) (section 21, sans migration) : bouton Retour, moteurs web anciens, démarrage contrôlé, partage des fichiers.
**À savoir pour Codex** — `js/ancien.js` est chargé en premier et reste écrit à l'ancienne (ni `=>` ni `const`). CSS : pas de `inset`, écrire `top`, `right`, `bottom`, `left` (moteurs anciens). Une fenêtre avec sa propre étape d'historique est à prévoir dans `retourAppli`. Essai : `retour-apk`.
**À faire** — Essais de Katana avec l'APK signé 1.0.704, puis test pilote.
**Questions pour Katana** — Aucune.

**Fait** — 23/12/2026, Claude Code, [pastilles rouges « nouveau »](PASTILLES-PLAN.md) (PR 418, sans migration) : Discussions, Agenda, Équipe, Classements.
**À savoir pour Codex** — Style : `.cpt` (nombre) et `.cpt.pt` (point) dans `index.html`. Une carte `data-nouv="classement"` reçoit le point du classement. Essai : `tests/e2e/pastilles.e2e.js`.
**À faire** — Essai de Katana sur son téléphone.
**Questions pour Katana** — Aucune.

**Fait** — 23/12/2026, Claude Code, [refonte du briefing](REFONTE-BRIEFING.md), session 8 (PR 415, migration 0106) : séances programmées, invitations par lot, contrôle général. Refonte terminée.
**À savoir pour Codex** — Page des séances : `brSeancesPage` et `brSeancesMembre` (`js/app.js`), bloc « Séances » du CSS ; fenêtre des invités : `brModalInvites`, `.modal[data-mode=br-inv]`. Elles se redessinent par morceaux (`brPoser`) : ne jamais vider `#br-zone` pendant une saisie. Essai : `briefing-seances`. Prochaine migration libre 0107.
**À faire** — Audit du site, puis audit de l'application, lancés par Katana ([plan](AUDIT-PLAN.md)).
**Questions pour Katana** — Aucune.

**Fait** — 23/12/2026, Claude Code, [refonte du briefing](REFONTE-BRIEFING.md), session 7 (PR 413, sans migration) : « Modifier les icônes » en plein écran, dans le cadre du traceur.
**À savoir pour Codex** — Commandes des icônes : `icBarre` (`js/app.js`) et le bloc « Icônes d'une carte » du CSS (`#tq.ic`). `tqCadre` et `tqPoserVolet` servent aux deux éditeurs : essayer `briefing-traceur` et `icones-carte` après tout changement. Prochaine migration libre 0106.
**À faire** — Session 8 (séances programmées, invitations par lot, contrôle général), lancée par Katana.
**Questions pour Katana** — Aucune.

**Fait** — 23/12/2026, Claude Code, [refonte du briefing](REFONTE-BRIEFING.md), session 6 (PR 412, migration 0105) : recherche dans « Cartes et phases », traceur des phases en plein écran.
**À savoir pour Codex** — Traceur : `tqBarre` (`js/app.js`) et le bloc « Traceur des phases » du CSS, dans le cadre `.br-direct` de la salle ; ses messages passent par `toast`, écrits dans `#br-msg`. Liste : `bcPage`, `bcMaj`. Prochaine migration libre 0106.
**À faire** — Session 7 (icônes), lancée par Katana.
**Questions pour Katana** — Aucune.

**Fait** — 23/12/2026, Claude Code, [refonte du briefing](REFONTE-BRIEFING.md), session 5 (PR 411, migration 0104) : main levée, parole accordée ou retirée par l'hôte, voix coupée dès qu'un droit est perdu.
**À savoir pour Codex** — Parler et dessiner sont deux droits : `brPeutParler` et `brPeutDessiner` (`js/app.js`). Bouton de la main : `brBMain` ; demandes chez l'hôte : `brBlocDemandes`. La pastille repousse le message du site au-dessus d'elle. Prochaine migration libre 0105.
**À faire** — Session 6, lancée par Katana.
**Questions pour Katana** — Aucune.

**Fait** — 23/12/2026, Claude Code, [refonte du briefing](REFONTE-BRIEFING.md), session 4 (PR 410, migration 0103) : plans privés de l'hôte, montrés phase par phase en séance.
**À savoir pour Codex** — L'éditeur d'un plan est la salle elle-même (`BR.plan` présent, `BR.id` négatif, aucun abonnement) : toute nouvelle commande de la salle doit être cachée ou adaptée dans ce cas. Fenêtre de fermeture : « Retour », « Enregistrer le plan », « Fermer sans enregistrer ». Prochaine migration libre 0104.
**À faire** — Session 5 (droits de la voix, main levée), lancée par Katana.
**Questions pour Katana** — Aucune.

**Fait** — 23/12/2026, Claude Code, [refonte du briefing](REFONTE-BRIEFING.md), session 3 (PR 409, migration 0102) : dessins gardés par phase et par carte, envoi perdu renvoyé sans doublon.
**À savoir pour Codex** — Tout dessin passe par `brAjouter` (file), jamais par `brEnvoyer` (commandes de l'hôte). Ligne de message à deux boutons : « Réessayer » et « Abandonner ». Prochaine migration libre 0103.
**À faire** — Session 4 (plans préparés à l'avance), lancée par Katana.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, [refonte du briefing](REFONTE-BRIEFING.md), session 2 (PR 408) : couches, véhicules, crédits, participants, voix et pastille.
**À savoir pour Codex** — Nouveaux panneaux `couches` et `vehicules` dans `BR_CONTENU` (`js/app.js`) ; les `<details>` et la fenêtre de la voix n'existent plus. Crédits affichés par `brCreditsScene`, toujours visibles. Prochaine migration libre 0102.
**À faire** — Session 3 (dessins gardés par phase, avec migration), lancée par Katana.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, [refonte du briefing](REFONTE-BRIEFING.md), session 1 (PR 407) : salle en plein écran, commandes en bas, un seul panneau à la fois, messages au bord bas de la carte.
**À savoir pour Codex** — Tout passe par `brMajSalle` (`js/app.js`) et le bloc « La salle » du CSS. Dans la salle, `toast` écrit dans `#br-msg`. Essai : `tests/e2e/briefing-salle.e2e.js`. Prochaine migration libre 0102.
**À faire** — Session 2 (couches, véhicules, crédits, voix), lancée par Katana.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, [plan de la refonte du briefing](REFONTE-BRIEFING.md) écrit par ChatGPT (PR 403), relu, corrigé et divisé en 8 sessions. Aucun code.
**À savoir pour Codex** — Claude Code est le seul codeur de cette refonte : ne pas toucher aux écrans `br…`, `tq…` et `ic…`. Prochaine migration libre 0102.
**À faire** — Session 1, lancée par Katana. Ordre changé le 22/12/2026 : la refonte passe avant les deux audits.
**Questions pour Katana** — Aucune : les trois textes du chapitre 13 (plan, partie F5) sont validés.

**Fait** — 22/12/2026, Claude Code, [prompt pour ChatGPT](prompts/refonte-briefing.md) : plan de la refonte de la salle de briefing, avec 10 captures de l'état actuel. Aucun code.
**À savoir pour Codex** — Ne pas refaire l'interface de la salle avant le plan `docs/REFONTE-BRIEFING.md`.
**À faire** — Katana envoie le prompt ; Claude Code relit ensuite la PR du plan.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, page « Modifier les icônes » des cartes du briefing (demande de Katana, migration 0101).
**À savoir pour Codex** — Même scène que le traceur, avec `TQ.ic` en plus (fonctions `ic…`, `js/app.js`). Les fichiers de `cartes/officiel/` ne changent pas : corrections dans `briefing_icones`, posées par `briCorriger`. Prochaine migration libre 0102.
**À faire** — Katana ajoute les artilleries manquantes.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, cartes officielles, session 3 (PR 399) : phase « Occupation » sur 14 cartes, outil « Objets » et `cartes/icones/` retirés. **Projet terminé.**
**À savoir pour Codex** — Phase intégrée = `brIntegree` (« TFH · … » ou « Occupation ») : ne pas la renommer. `brcNettoyer` ajoute la source « officiel » à la lecture ; la base ne l'accepte pas. Mise à jour des données : plan, section 8.
**À faire** — Katana ouvre une fois la salle de briefing : les phases « Occupation » s'enregistrent seules.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, cartes officielles, session 2 (PR 398) : icônes par phase, panneau « Véhicules à déployer » et crédit Delta Force dans la salle de briefing.
**À savoir pour Codex** — Masques des familles : `bri-<famille>` dans `brcMasques`, départ par `brcMasquesDepart()`. Essai : `tests/e2e/cartes-officielles.e2e.js`. L'outil « Objets » et `cartes/icones/` partent en session 3 : ne pas les étendre.
**À faire** — Session 3 (occupation et ménage), lancée par Katana, jamais pendant un audit.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, briefing : choix « Plateforme : Mobile / PC » retiré (demande de Katana), Mobile seulement.
**À savoir pour Codex** — Ne plus proposer PC nulle part sur le site.
**À faire** — Rien.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, cartes officielles, session 1 (PR 396) : icônes, véhicules et occupation des 15 cartes dans `cartes/officiel/`, 0 écart avec l'outil officiel. Rien de visible.
**À savoir pour Codex** — Ne pas modifier ces fichiers à la main : ils sont écrits par `outils/cartes-officielles.mjs` (format dans `cartes/officiel/LISEZMOI.md`). La couche `BRI` les lira en session 2.
**À faire** — Session 2 (affichage), lancée par Katana après les audits.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, étude de l'outil de cartes officiel Delta Force et [plan en 3 sessions](CARTES-OFFICIELLES-PLAN.md). Aucun code.
**À savoir pour Codex** — Ce plan remplace l'éditeur d'icônes (« Icônes 1 à 5 »). La couche `BRI` et l'outil « Objets » vont changer : ne pas les modifier.
**À faire** — Sessions 1 à 3, lancées par Katana ; 2 et 3 jamais pendant un audit.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, zones et phases TacForce Hub, session 5 : contrôle général sans écart (source, dépôt, site, vraie base), **zones terminées**, [plan des icônes](tagforce/NOTES.md) en section 12. Aucun code.
**À savoir pour Codex** — L'outil « Objets » du traceur sera retiré par la session « Icônes 1 » : ne pas l'étendre.
**À faire** — Session « Icônes 1 » (éditeur), lancée par Katana après ses réponses.
**Questions pour Katana** — Cinq, section 6 du suivi.

**Fait** — 22/12/2026, Claude Code, un ticket pour changer son alias, explications à l'inscription et au moment de changer (migration 0100).
**À savoir pour Codex** — `membres.alias_ticket_le` vide = ticket disponible (`utiliser_ticket_alias`), sinon `demander_alias`. Textes : `POURQUOI_ALIAS`, `AIDE_ALIAS`, `moiAlias` (`js/app.js`). Prochaine migration libre 0101.
**À faire** — Rien.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, alias stable : changement sur demande acceptée par Katana, ressemblances refusées (migration 0099).
**À savoir pour Codex** — Ne jamais proposer de champ qui modifie `membres.alias` directement : passer par `demander_alias` et `decider_demande`. Les messages d'erreur SQL ne doivent pas contenir « : » (`erreurRpc` coupe ce qui précède). Prochaine migration libre 0100.
**À faire** — Rien.
**Questions pour Katana** — Phrase du chapitre 13 sur les anciens alias.

**Fait** — 22/12/2026, Claude Code, pseudo affiché partout et « Nom de gamer » remplacé par « Alias » (décision de Katana, migration 0098).
**À savoir pour Codex** — `membres.nom_gamer` = nom affiché (pseudo du compte actif, recopié par la base, ne jamais l'écrire) ; `membres.alias` = nom choisi par le joueur, montré en petit avec `aliasDiff` / `sousNoms` (`js/app.js`). Prochaine migration libre 0099.
**À faire** — Rien.
**Questions pour Katana** — Qui peut modifier l'alias et les informations d'un joueur.

**Fait** — 22/12/2026, Claude Code, un pseudo Delta Force mis à jour l'est partout (règle de Katana, migration 0097).
**À savoir pour Codex** — Tout écran qui affiche un pseudo lit le pseudo actuel du compte. Les classements publiés restent figés en base : `pseudosActuels` (`js/app.js`) y place les pseudos rendus par `pseudos_publies`. Prochaine migration libre 0098.
**À faire** — Rien.
**Questions pour Katana** — Nom de gamer ou pseudo selon l'endroit ; qui peut modifier les informations d'un joueur.

**Fait** — 22/12/2026, Claude Code, pastille de la bulle effacée après lecture et messages supprimés retirés des écrans ouverts (migration 0096).
**À savoir pour Codex** — Android fige l'image d'une bulle à sa création : `DfmmMessagingService.notifier` la retire puis la remet. `discussions_lire` renvoie `retraits`. Prochaine migration libre 0097.
**À faire** — Nouvel APK signé, puis essai de Katana ([plan](BULLE-ANDROID-PLAN.md)).
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, notification des discussions dès l'envoi (migration 0095) et vibreur dans l'application Android.
**À savoir pour Codex** — Événement `dfmmMessage` (`js/app.js`) : la discussion affichée est relue tout de suite. Son et vibreur d'Android sont figés à la création du canal : tout changement demande un nouveau nom (`DfmmMessagingService.canal`). Prochaine migration libre 0096.
**À faire** — Essai de Katana avec le nouvel APK signé ([plan](BULLE-ANDROID-PLAN.md)).
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, pastille rouge avec le nombre de messages non lus sur la bulle Android (migration 0094) ; petit rond d'Android laissé (décision de Katana).
**À savoir pour Codex** — `bulleLue` et `bulleListe` (`js/app.js`) baissent le nombre : toute nouvelle lecture d'une discussion affichée doit appeler `bulleLue`. Prochaine migration libre 0095.
**À faire** — Essai de Katana ([plan](BULLE-ANDROID-PLAN.md)), sonnerie comprise (`app-android/son-message.ogg`, validée le 22/12/2026).
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, bulles Android : bulle carrée et logo gardés (décision de Katana), code de la sonnerie des messages prêt (sans migration).
**À savoir pour Codex** — Sonnerie = `app-android/son-message.ogg` (ou `.mp3`, `.wav`) ; canal Android nommé d'après l'empreinte du fichier (`DfmmMessagingService.canal`). Sans fichier, rien ne change.
**À faire** — Déposer le fichier son, puis construire l'APK signé.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, hors connexion : affichage immédiat (sans migration), fiche `docs/appdroid-dfmm.md`, section 10 bis.
**À savoir pour Codex** — `RESEAU`, `reponseOuRien`, `avecDelai` (`js/app.js`) : une lecture directe `SB.from` ou `SB.rpc` attendue avant d'afficher une page doit passer par `avecDelai`, sinon la bibliothèque la fait patienter 7 à 30 secondes sans Internet.
**À faire** — Essai de Katana en mode avion.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, tout lisible hors connexion (migration 0093), fiche `docs/appdroid-dfmm.md`, section 10 bis.
**À savoir pour Codex** — Une nouvelle lecture `SB.rpc` d'une page doit être ajoutée à `LECTURES` (`js/app.js`), et à `lirePourPlusTard` pour être préparée sans ouvrir la page. Prochaine migration libre 0094.
**À faire** — Rien (voir l'entrée ci-dessus).
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, rubrique Administration > Clans (`#admin-r-clans`, quatre onglets `#admin-clans`, `-creations`, `-defis`, `-reglages`, sans migration), remplace le bloc « Administration » de Mon compte > Mon clan et la section « Clans » de Paramètres.
**À savoir pour Codex** — `ongletClans`, `chargerClansAdmin`, `examinerClans`, `trancherDefis`, `sectionParams` (`js/app.js`), styles `.adm-clan` (`index.html`). Aucun outil d'administration dans « Mon compte ». Le texte des notifications reste « Mon compte → Clans » en base, corrigé à l'affichage du site (`ALERTE_CLAN_ADMIN`), pas dans l'alerte du téléphone.
**À faire** — Rien.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, bouton « Vérifier le pseudo » dans la fiche d'un membre (migration 0091), compté dans la rotation quotidienne.
**À savoir pour Codex** — Action `fiche-pseudo` (`js/app.js`), résultat dans `#fi-ps-<compte>`. Prochaine migration libre 0093.
**À faire** — Premier usage par Katana.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, Mon compte rangé par activité (PR 374, sans migration).
**À savoir pour Codex** — `rubriqueCm` et `ligneRub` (`js/app.js`), styles `.cm-rub` (`index.html`). La carte « Mon clan » de Mon compte est devenue une ligne. Nouveau sujet = une ligne dans la rubrique de son activité, jamais un formulaire sur la page principale.
Deux dons séparés (PR 376, migration 0092) : `DONS_POUR` et `donChoix` (`js/app.js`). Le montant d'un don à la communauté n'est jamais envoyé au public par la base : ne pas l'ajouter à un écran public.
**À faire** — Audit du site, puis audit de l'application. Prochaine migration libre 0093.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, refonte des clans, étape 4 en ligne (PR 372, sans migration) : contrôles généraux et corrections. Refonte terminée.
**À savoir pour Codex** — `majSession` ferme et vide `#modal` quand la personne change (sauf la saisie d'un match). `.modal` réserve la zone du menu Android. Essais : `clans-page.e2e.js` avec `PARTIE=pages`, `extremes` ou `lent`. Les écrans des clans sont de nouveau libres après les audits.
**À faire** — Audit du site, puis audit de l'application ([plan](AUDIT-PLAN.md)). Prochaine migration libre 0091.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, refonte des clans, étape 3 en ligne (PR 371, sans migration) : carte « Mon clan » dans Mon compte, espace « Mon clan » ou « Mon espace », panneau « Gestion ».
**À savoir pour Codex** — Styles `.mc-` (`index.html`), écrans `htmlMonClan` et `afficherClans` (`js/app.js`). La fiche ne montre que l'historique public des amicaux : l'historique privé et les réglages restent dans l'espace. Ne pas retoucher ces écrans avant la fin de l'étape 4.
**À faire** — Étape 4 (contrôles généraux), avant les audits. Prochaine migration libre 0091.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, refonte des clans, étape 2 en ligne (PR 369, migration 0090) : « Encadrement » sur la fiche, couleur du clan, candidature.
**À savoir pour Codex** — Couleurs dans `COULEURS_CLAN` (`js/app.js`), `.clc-` (`index.html`) et `couleur_clan` (base) : garder les trois identiques. Jamais sur un bouton, un texte ou une carte de l'annuaire. Ne pas retoucher ces écrans avant la fin de l'étape 4.
**À faire** — Étape 3 (carte et espace « Mon clan »), avant les audits. Prochaine migration libre 0091.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, refonte des clans, étape 1 en ligne (PR 367, migration 0089) : page `#clans`, fiche `#clans-<id>`, lien sur l'accueil, recherche rapide, retour du téléphone, essai `tests/e2e/clans-page.e2e.js`.
**À savoir pour Codex** — L'ordre des cartes vient de la base (`ordre_clans`) : ne jamais trier dans le site. Un visiteur appelle seulement `clans_publics`. Styles `.cla-`, `.cf-` et `.clan-logo` ; ne pas retoucher ces écrans avant la fin de l'étape 4.
**À faire** — Étape 2 (chef et vice-chefs sur la fiche, couleur du clan), avant les audits.
**Questions pour Katana** — Texte du chapitre 13 sur les responsables visibles par les inscrits, à l'étape 2.

**Fait** — 22/12/2026, Claude Code, plan de la refonte des clans écrit par ChatGPT, relu et corrigé, [le plan](REFONTE-CLAN.md) (PR 366), aucun code.
**À savoir pour Codex** — Décision de Katana : le chef et les vice-chefs changent le logo et la couleur du clan. Ne pas retoucher les écrans des clans en attendant.
**À faire** — Codage en 4 étapes par Claude Code, après les audits des 23 et 24/12.
**Questions pour Katana** — Textes du chapitre 13 à valider pendant le codage.

**Fait** — 22/12/2026, Claude Code, refonte de l'espace Clans : diagnostic, sept décisions de Katana et texte pour ChatGPT, [la fiche](prompts/refonte-clan.md), aucun code.
**À savoir pour Codex** — Plan et design par ChatGPT, codage par Claude Code : ne pas retoucher les écrans des clans en attendant.
**À faire** — ChatGPT écrit son plan dans `docs/REFONTE-CLAN.md` par une PR, codage après les audits des 23 et 24/12.
**Questions pour Katana** — Textes du chapitre 13 à valider pendant le codage.

**Fait** — 22/12/2026, Claude Code, zones et phases TacForce Hub, session 4 : Monument, Aftershock, Akh Canal, Coliseum, The Mog et Zenith Port (fond et vignette ajoutés), 15 cartes et 56 phases au total, [mesures](tagforce/NOTES.md).
**À savoir pour Codex** — Aucune icône placée : les fichiers `cartes/icones/` restent vides jusqu'à l'éditeur de Katana.
**À faire** — Session 5 (contrôle général, « Zones terminées », plan des icônes), lancée par Katana.
**Questions pour Katana** — Icônes qui changent selon la phase, avant l'éditeur d'icônes.

**Fait** — 22/12/2026, Claude Code, zones et phases TacForce Hub, session 3 : Trainwreck, Fault, Threshold, Shafted et Knife Edge, vignettes légères dans « Cartes et phases », [mesures](tagforce/NOTES.md).
**À savoir pour Codex** — Nouveau fond = relancer `python3 outils/vignettes-cartes.py` (fonction `brVignette`). Ne pas remettre les fonds entiers dans la liste.
**À faire** — Session 4 (cinq cartes et Zenith Port), lancée par Katana.
**Questions pour Katana** — Icônes qui changent selon la phase, avant l'éditeur d'icônes.

**Fait** — 22/12/2026, Claude Code, zones et phases TacForce Hub, session 2 : affichage fidèle des phases `src: 'tfh'`, carte Ascension, couche « Icônes de la carte » vide, [méthode](tagforce/NOTES.md).
**À savoir pour Codex** — Couleurs des phases TacForce Hub dans `TFH_ZONES` : ne pas les changer. Crédit sur deux lignes (`.br-credit-z`) à garder visible.
**À faire** — Session 3 (cinq cartes), lancée par Katana.
**Questions pour Katana** — Section 6 du suivi.

**Fait** — 22/12/2026, Claude Code, administration, priorités 5 à 8 (PR 357), la liste des huit priorités du 17/12 est terminée. Aucune règle ni contrôle modifié, sans migration.
**À savoir pour Codex** — Tableau de bord : `urgencesAdmin` (code de la salle du jour, échéance des litiges, sauvegarde), `ADM.matchs` et `ADM.dossiers`, « Cette semaine » visible aussi sur téléphone. Classements : `htmlControleCl`, aperçu recalculé à la fermeture de l'éditeur (`editeurFerme`). Journal : tout l'historique lu par pages de 1000, `#j-per`, `#j-du`, `#j-au`. Éditeur : `#ed-cmp`, actions `ed-cmp-…` (`ed-comparer` est déjà pris par les deux lectures d'un match libre) ; « Conforme » n'est pas enregistré. Un seul essai : `ESSAI='Journal' node tests/e2e/administration.e2e.js`.
**À faire** — Essai de Katana sur son téléphone avec un vrai match.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, zones et phases TacForce Hub, session 1 : [inventaire et plan](tagforce/NOTES.md), aucun code.
**À savoir pour Codex** — Icônes rattachées à la carte et non plus à la phase : ne pas étendre l'outil « Objets » du traceur, il sera remplacé.
**À faire** — Session 2 (affichage fidèle, carte Ascension), lancée par Katana.
**Questions pour Katana** — Section 6 du suivi.

**Fait** — 22/12/2026, Claude Code, corrections des clans, session 3 (PR 355), migration 0088 : points 11, 13, 15, 16, 17 et 18.
**À savoir pour Codex** — `repondre_clan('annuler')` annule une invitation ; `gerer_clan` ne garde que `creer` et `nommer` ; `mes_clans` ne renvoie plus `joueurs` ; plus de `modifier_clan_71`, `creation_clan_74`, `gerer_clan_73` ni `clan_traiter`. Le workflow « Essais des clans » se lance à chaque PR qui touche le site.
**À faire** — Fiches des chefs, puis annonce Facebook par Katana. Prochaine migration libre 0089.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, corrections des clans, session 2 (PR 352), migration 0087 : points 4, 6, 10 et 14 ; point 9 sans changement (réponse D3 de Katana).
**À savoir pour Codex** — Nouvelle discussion temporaire `d-<défi>` (litige) ; `mes_defis` renvoie `fin`, `litige`, `appel` et `appel_possible` ; « Défis à trancher » réservé à l'administration ; un bannissement `par_admin` n'affiche pas « Lever » au clan.
**À faire** — Session 3, lancée par Katana. Prochaine migration libre 0088.
**Questions pour Katana** — Aucune (phrase du chapitre 13 sur le litige validée et en ligne).

**Fait** — 22/12/2026, Claude Code, corrections des clans, session 1 (PR 351), migration 0086 : points 1, 2, 3, 5, 7, 8 et 12.
**À savoir pour Codex** — `creation_clan` accepte `retirer` et `annuler`, et renvoie NULL si la validation manque de joueurs disponibles ; `clans_a_traiter` alimente « À faire maintenant » ; une ligne du tableau de bord peut porter une action (`ligneAdm`, dernier paramètre).
**À faire** — Session 2, lancée par Katana. Prochaine migration libre 0087.
**Questions pour Katana** — D1 à D5, posées au début de la session 2.

**Fait** — 22/12/2026, Claude Code, audit final des clans (80/100, aucun problème critique) et fiche des corrections en trois sessions.
**À savoir pour Codex** — Ne pas toucher aux clans sans lire [la fiche](CLAN-CORRECTIONS.md). Les clans restent ouverts.
**À faire** — Session 1 avant l'annonce Facebook, lancée par Katana.
**Questions pour Katana** — D1 à D5, posées au début de la session 2.

**Fait** — 22/12/2026, Claude Code, [plan des deux audits](AUDIT-PLAN.md) demandés par Katana (site le 23/12, application Android le 24/12), aucun code.
**À savoir pour Codex** — Les deux audits corrigent aussi `js/app.js` et `index.html` : du 23 au 24/12, éviter de fusionner une PR sur ces fichiers, ou le signaler ici avant.
**À faire** — Lancement de chaque audit par Katana. Prochaine migration libre 0086.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Codex, session J, PR 347, migration 0085, lancement des clans et six blocs validés mot pour mot par Katana.
**À savoir pour Claude Code** — Le chef retrouve quatre accès rapides dans Mon compte → Clans et le compteur public des clans reconnus s’efface quand les quatre totaux sont disponibles.
**À faire** — Reporter le lancement au journal de liaison et conserver le fil d’annonces, l’agenda privé et le questionnaire pour la suite.
**Questions pour Katana** — Aucune pour ce lancement.

**Fait** — 22/12/2026, Claude Code, contrôle 3 des clans (PR 346), sessions F à I relues et testées, migration 0084 ; détail dans le [plan](CLAN-PLAN.md#session-i).
**À savoir pour Codex** — `clan_parcours.constate_le` (arrivée inconnue), signature des défis par `pouvoir_clan`, une proposition en cours par adversaire, `LARGEURS=320 node tests/e2e/clans.e2e.js` pour une seule largeur ; `clans_actifs` reste à non.
**À faire** — Session J (textes du chapitre 13 à présenter à Katana, sauvegarde des discussions de clan à y mentionner). Prochaine migration libre 0085.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Codex, session I (PR 344), performances privées et fiche chiffrée. Migration 0083 réussie, 162 tests du site et essais des clans à 320, 380 et 1 280 px réussis.
**À savoir pour Claude Code** — MOST Eliminator sur la saison active, attribution à la fin du match. Partage des rangs et noms désactivé par défaut. Registre `clan_officiels` vide, distinct des amicaux. `clans_actifs` reste à non.
**À faire** — Contrôle 3 de F à I par Claude Code avant J. Prochaine migration libre 0084.
**Questions pour Katana** — Aucune.

**Fait** — 22/12/2026, Claude Code, session H redemandée : déjà en ligne (PR 342), rien recodé ; tests 0053, 0071 à 0082, 162 tests du site et `clans.e2e.js` réussis, vraie base identique à la base neuve pour les fonctions des défis et des discussions.
**À savoir pour Codex** — Numéro 0081 pris par l'équipe nationale, défis = 0082 ; `clans_actifs` reste à non.
**À faire** — Session I (migration 0083 si besoin), puis contrôle 3 avant J.
**Questions pour Katana** — Aucune.

**Fait** — 21/12/2026, Codex, session H (PR 342), défis privés et ouverts, résultats, historiques et discussion interclans, migration 0082.
**À savoir pour Claude Code** — `clan_defis`, `defi_clan`, `mes_defis`, `fiche_clan` et groupe `interclans` réservé aux chefs et vice-chefs en fonction, `clans_actifs` à non.
**À faire** — Session I avec le premier numéro libre (0083 prévu), puis contrôle 3 avant J.
**Questions pour Katana** — Aucune.

**Fait** — 21/12/2026, Claude Code, session G (PR 338) à la place de Codex (quota épuisé, rien de poussé) : espace privé des clans, migration 0080.
**À savoir pour Codex** — Discussions de clan = catégorie `clan` de `disc_groupes` (clés `c-<clan>-…`), lues par les affiliés seulement (pas l'administration), nom gardé dans `nom_publie`, pas d'alerte de téléphone ; `clan_dispos`, `espace_clan`, `clan_disponible` ; `clans_actifs` reste à non. Nouvelle migration = 0081.
**À faire** — Session H (défis et matchs amicaux) ; en J, chapitre 13 : les discussions de clan ne sont pas lues par l'administration.
**Questions pour Katana** — Aucune.

**Fait** — 21/12/2026, Codex, session F (PR 334), annuaires, préférences et logos des classements et profils, migration 0079.
**À savoir pour Claude Code** — `clans_actifs` reste à non, `clan_preferences.cherche` s’efface à l’affiliation et `logos_clans` limite la lecture publique aux logos des joueurs classés.
**À faire** — Session G, prochaine migration 0080.
**Questions pour Katana** — Aucune.

**Fait** — 21/12/2026, Claude Code, contrôle 2 des clans (PR 331) : sessions B à E relues et conformes ; migration 0077 (chef seul autorisé à partir, joueur confirmé indisponible remis en attente à la validation, droits des déclencheurs) ; détail dans le [plan](CLAN-PLAN.md#session-e).
**À savoir pour Codex** — `clan_successeur` accepte aussi un chef sans autre affilié ; `clan_integrer` ne bloque plus la validation de Katana pour un joueur indisponible (sauf le futur chef). Nouvelle migration = 0078.
**À faire** — Session F (annuaires et logo dans les classements).
**Questions pour Katana** — Aucune (points ouverts sans blocage listés dans le plan).

**Fait** — 21/12/2026, Codex, session E (PR 327), départs, exclusions, bannissements et parcours, migration 0076 exécutée et vérifiée.
**À savoir pour Claude Code** — `clans_actifs` reste à non, `clan_parcours` porte les périodes, `clan_anciens` reste la projection de D et `clan_motifs` reste séparée.
**À faire** — Contrôle 2 obligatoire de B à E avant F selon le [plan](CLAN-PLAN.md#session-e), prochaine migration libre 0077.
**Questions pour Katana** — Aucune.

**Fait** — 21/12/2026, Codex, session D (PR 324), candidatures et invitations, migration 0075 exécutée et vérifiée.
**À savoir pour Claude Code** — `clans_actifs` reste à non et `clan_affiliation` clôt les autres demandes à chaque arrivée.
**À faire** — Session E, départs, exclusions, bannissements et parcours, avec reprise de `clan_anciens` en 0076.
**Questions pour Katana** — Aucune.

**Fait** — 21/12/2026, Codex, session C (PR 321), création de clan par un inscrit, migration 0074 exécutée et vérifiée.
**À savoir pour Claude Code** — `clans_actifs` reste à non et `clan_engagement` protège les confirmations en cours.
**À faire** — Session D, candidatures et invitations, prochaine migration libre 0075.
**Questions pour Katana** — Aucune.

**Fait** — 21/12/2026, Codex, session B (PR 319). Rôles, intérim, recrues, fondateurs et demandes à Katana. Migration 0073 exécutée et vérifiée.
**À savoir pour Codex** — `clans_actifs` reste à non. Pour les fondateurs, voir les choix de B dans le plan.
**À faire** — Session C, création de clan par un inscrit. Prochaine migration libre prévue 0074.
**Questions pour Katana** — Aucune.

**Fait** — 21/12/2026, Claude Code, contrôle 1 des clans (PR 318) : session A relue et conforme ; migration 0072 (limites des textes de la fiche, trois logos au plus par clan dans le stockage).
**À savoir pour Codex** — Session B prend la migration 0073 ; nouveaux champs texte = limite dans `clan_limites` et `maxlength` dans l'écran.
**À faire** — Session B.
**Questions pour Katana** — Aucune (C8 : droits du règlement interne, à trancher plus tard).

**Fait** — 21/12/2026, Codex, session A (PR 316), fiches et logos des clans, migration 0071 exécutée et vérifiée.
**À savoir pour Claude Code** — `clans_actifs` reste à non, `clan_etat_role` synchronise le rôle avec l’ancien écran et les dates historiques inconnues restent vides.
**À faire** — Contrôle 1 du [plan](CLAN-PLAN.md#controles) par Claude Code avant la session B, puis mise à jour de la ligne du contrôle.
**Questions pour Katana** — Aucune.

Modèle d'entrée :

```
## 2026-12-21 — Claude Code → Codex — Lancement des clans confié à Codex
- **Fait** : plan `docs/CLAN-PLAN.md` (sessions A à J), outil `outils/base-locale.sh`, workflow « Migrations Supabase » (nouvelle migration testée puis exécutée après fusion), section 11 d'`AGENTS.md` (exception aux zones protégées pour ce plan).
- **À savoir pour Codex** : Katana lance chaque session par « Session X — codage Clan DFMM » ; tout le détail est dans le plan, rien à lui demander sauf en session J.
- **À faire** : session A.

## 2026-12-21 — Claude Code — Équipe nationale, session 2 (partie publique des rencontres)
- **Fait** : migration 0070 (affiche de chaque manche, `equipe_derniere_victoire`, réglage `equipe_victoire_jours`) ; page publique de la rencontre dans `#equipe-match-<id>` (aperçu pour Katana avant publication), rubrique « Rencontres jouées », rencontres sur les fiches (invités compris), affiches dessinées par le site, carte « Dernière victoire » de l'accueil (`#home-victoire`), bouton « Publier les résultats » ; deux lignes du chapitre 13 validées par Katana.
- **À savoir pour l'autre** : jamais de tri par valeur, de MVP, de médaille ni de « 2-0 » ; textes du chapitre 13 validés mot pour mot (ne pas reformuler). Classes reprenables : `.eq-verdict`, `.eq-manche-r`, `.eq-affiche-img`, `.eq-tab-pub`, `.eq-nom`, `.eq-detail`, `.eq-renc`, `.hm-victoire` ; garder `data-act` `eq-ligne`, `eq-publier`, `eq-affiches`.
- **À faire** : Katana publie la rencontre contre 7G.

## 2026-12-21 — Claude Code — Équipe nationale, session 1 (rencontres)
- **Fait** : migration 0069 (fiches sans UID, case « Fait partie de l'équipe », manches et lignes des rencontres, liaison automatique à l'inscription) ; écrans de Katana `#equipe-resultats-<id>` et `#equipe-fiches` ; les deux manches du 20/12 enregistrées, non publiées.
- **À savoir pour l'autre** : correction de la note précédente : les chiffres de chaque joueur, score compris, sont publics ; seul « qui est le meilleur » est exclu (aucun tri par valeur, MVP ni médaille). Tableaux en ordre alphabétique (`eqTriPseudo`). Classes `.eq-tab`, `.eq-tab-z`, `.eq-bascule` reprenables par Codex.
- **À faire** : session 2 par Claude Code (page publique, archives, affiches, accueil, bouton « Publier »).

## 2026-12-21 — Codex → Claude Code — Équipe nationale
- **Fait** — [Décisions et observations du scrim](HISTORIQUE.md#scrim-dfmm-20261220) consignées, extraction privée provisoire.
- **À savoir pour Claude Code** — Aucun changement du site ou de Supabase, aucune donnée de match publiée.
- **À faire** — Reprendre la saisie LEAGUE UV pour les rencontres nationales et vérifier les deux matchs avant publication.
- **Questions pour Katana** — Vérifier d’abord les sources existantes pour l’adversaire, l’effectif et les caractères incertains.

## 2026-12-20 — Claude Code — Application Android, session 14 (préparation)
- **Fait** : publication préparée sans rien allumer (APK signé et comptes rendus absents) : ligne sur l'étape Google de 2027 dans « À savoir » de `#appli`, brouillon Facebook (ligne 19), `docs/prompts/annonce-application-android.md` ; fiche, section 20.
- **À savoir pour l'autre** : « apk_annonce » reste à non ; texte de la nouvelle ligne de `#appli` validé mot pour mot par Katana : ne pas le changer.
- **À faire** : Katana finit le test, crée la clé, met Firebase ; puis courte session de Claude Code (étape 4 de la section 20).

## 2026-12-20 — Claude Code — Application Android, session 13 (test pilote)
- **Fait** : écran « Test de l'application » (`#avis-appli`, APK seulement) et bouton « Donner mon avis » dans Mon compte ; compte rendu envoyé par `ecrire_a_katana` ; kit du test (fiche, section 19). Sans migration.
- **À savoir pour l'autre** : la mise en forme peut être reprise par Codex (classe `.avis-liste`) en gardant les identifiants `avis-*` et l'action `avis-envoyer` ; essai `avis-appli-apk`.
- **À faire** : Katana répond aux trois questions de la section 19, recrute les testeurs ; Claude Code corrige les problèmes remontés.

## AAAA-MM-JJ — Claude Code ou Codex — sujet
- **Fait** : ...
- **À savoir pour l'autre** : ...
- **À faire** : ...
- **Questions pour Katana** : ...
```

**Fait** — 20/12/2026, Claude Code, application Android session 12 : annonce sur le site (encadré de l'accueil, page d'aide `#appli`, migration 0067 : `apk_annonce` à non, `apk_lien`)
**À savoir pour Codex** — Encadré `#apk-annonce` (`.apk-encart`, `.site-seul`, caché dans l'APK), page `[data-view=appli]` (`.apk-aide`, `.apk-etapes`, `#apk-fb`, `#apk-ios`) ; liens `[data-apk-lien]` remplis par `majLienApk` ; mise en forme libre, garder identifiants et `data-si`.
**À faire** — Katana : publier l'APK signé, puis `apk_annonce` à oui ; ensuite session 13 (test pilote).
**Questions pour Katana** — Aucune (textes validés mot pour mot le 20/12/2026 : ne pas les reformuler).

**Fait** — 20/12/2026, Claude Code, application Android session 11 : note sur 100, catégorie et réglages conseillés dans « Mon téléphone » (moteur `L.telEvaluer` dans `js/regles.js`, méthode DFMM-SCORE-1.0-provisoire ; migration 0066 : noms des options du jeu dans `tel_reglages`), [fiche](appdroid-dfmm.md) section 17. <br>
**À savoir pour Codex** — Écran `#tel-zone` : carte `.tel-res` (classes `tel-r`, `tel-r2`, `tel-v1` à `tel-v3`, `tel-g` selon la catégorie), valeurs brutes repliées dans `details.tel-details` ; mise en forme libre, garder « estimation, pas une mesure », la ligne Wikipedia et « Rien n’est envoyé ni gardé ». <br>
**À faire** — Katana : essai sur son téléphone (fiche, section 17) et valeurs de deux autres téléphones ; ensuite session 12 (annonce sur le site). <br>
**Questions pour Katana** — Aucune.

**Fait** — 20/12/2026, Claude Code, application Android session 10 : tables de l'outil « Mon téléphone » (migration 0065 : `tel_puces`, `tel_sources`, `tel_exigences`, `tel_reglages`) et onglet Administration > Système > Téléphones (`TAB.telephones`), [fiche](appdroid-dfmm.md) section 16. <br>
**À savoir pour Codex** — Onglet en cartes `.card-l` dans des sections `.adm-params` (`#tel-ex`, `#tel-rg`, `#tel-pu`) : mise en forme libre ; garder les `data-act` `tel-…`. <br>
**À faire** — Katana : valeurs copiées de « Mon téléphone » (section 15) et captures des options graphiques du jeu ; ensuite session 11 (note et conseils). <br>
**Questions pour Katana** — Aucune.

**Fait** — 20/12/2026, Claude Code, application Android session 9 : lecture du téléphone (module natif `DfmmTelephone`, `app-android/natif/TelephonePlugin.java` et `MainActivity.java`) et écran brut « Mon téléphone » (`#telephone`, application seulement), [fiche](appdroid-dfmm.md) section 15. <br>
**À savoir pour Codex** — Nouvel écran `[data-view="telephone"]` (`#tel-zone`, classes `tel-grp`, `tel-liste`) : mise en forme libre, mais il ne doit jamais apparaître sur le site (garde dans `router`). L'écran final de l'outil viendra en session 11. <br>
**À faire** — Katana : comparaison avec CPU-X sur 3 téléphones (fiche, section 15) ; ensuite session 10 (tables dans Administration). <br>
**Questions pour Katana** — Aucune.

**Fait** — 20/12/2026, Claude Code, application Android session 8 bis : bulles de discussion (messages de discussion Firebase en données seules, notification de conversation et bulle fabriquées par `app-android/natif/`, fenêtre de la bulle = discussion en mode `?bulle=1`), [fiche](appdroid-dfmm.md) section 14. <br>
**À savoir pour Codex** — Mode « bulle » : classe `bulle` sur `body` (APK seulement, `MODE_BULLE`) qui cache en-tête, menu et pied ; à garder si l'écran des discussions change. <br>
**À faire** — Katana : Firebase puis essai des bulles (fiche, section 14) ; ensuite session 9 (lecture du téléphone). <br>
**Questions pour Katana** — Aucune.

**Fait** — 20/12/2026, Claude Code, application Android session 8 : notifications par Firebase Cloud Messaging (migration 0064 exécutée, fonction `rappels` adaptée, module `@capacitor/push-notifications`). <br>
**À savoir pour Codex** — Aucun écran nouveau : « Réglage notifications » (`#cm-rappels`) a deux textes de plus dans l'application (autorisation bloquée dans Android, ancien APK avec « Télécharger l'application »). Ne pas toucher à `PUSH_APK` ni à `dfmm-fcm-jeton`. <br>
**À faire** — Katana suit `outils/firebase-notifications.md` (projet Firebase, secrets `FIREBASE_GOOGLE_SERVICES` et `FCM_COMPTE_SERVICE`, essai) ; ensuite session 8 bis (bulles). <br>
**Questions pour Katana** — Aucune.

**Fait** — 20/12/2026, Claude Code, application Android session 7 : mise à jour sans réinstaller (`version-appli.json` et copies `appli/` à chaque publication, dossier préparé sur le téléphone, installé à la prochaine ouverture ou avec « Mettre à jour l'application »), [fiche](appdroid-dfmm.md) section 12. <br>
**À savoir pour Codex** — Aucun écran nouveau : l'avis passe par `#maj` (Mon compte) ; nouveau texte « Nouvelle application à installer » + bouton « Télécharger » seulement si l'APK est trop ancien. Toute PR qui a besoin d'un nouveau module natif relève `app-android/version-minimale.txt`. <br>
**À faire** — Essai de Katana (fiche, section 12) ; session 8 (notifications Firebase). <br>
**Questions pour Katana** — Aucune.

**Fait** — 20/12/2026, Claude Code, application Android session 6 : construction signée « APK DFMM (version signée) » (`apk.yml`, à la main, Releases, lien fixe), données publiques embarquées (`outils/donnees-embarquees.mjs`, `semerCopiesEmbarquees`), APK allégé, [fiche](appdroid-dfmm.md) section 11. <br>
**À savoir pour Codex** — Aucun écran nouveau. Dans l'APK seulement, les fonds de cartes du briefing viennent de raw.githubusercontent.com (`BR_FONDS`, vide sur le site). La clé n'est jamais dans le dépôt. <br>
**À faire** — Katana suit `outils/cle-android.md` (clé, deux secrets, première construction) ; ensuite session 7. <br>
**Questions pour Katana** — Aucune.

**Fait** — 20/12/2026, Claude Code, application Android session 5 : copie de « Mon compte » (notifications comprises) et des discussions sur l'appareil du membre, effacée à « Se déconnecter », [fiche](appdroid-dfmm.md) section 10. <br>
**À savoir pour Codex** — Aucun écran nouveau : la copie s'affiche dans les écrans existants avec le bandeau `#hors-ligne`. Clés `dfmm-perso|…` à ne jamais lire pour une autre personne. <br>
**À faire** — Session 6 (clé définitive, APK signé dans les Releases). <br>
**Questions pour Katana** — Aucune (deux lignes du chapitre 13 validées le 20/12/2026, PR 277).

**Fait** — 20/12/2026, Claude Code, application Android session 4 : relecture seule au retour d'Internet et message « Disponible quand vous serez connecté. » sur les envois ratés, [fiche](appdroid-dfmm.md) section 9. <br>
**À savoir pour Codex** — Aucun écran nouveau ; le message passe par le `#toast` existant (et `erreurRpc`). <br>
**À faire** — Session 5 (données du membre hors ligne : Mon compte, notifications, discussions). <br>
**Questions pour Katana** — Validation du texte du chapitre 13 pour la session 5 (à préparer en début de session 5).

**Fait** — 20/12/2026, Claude Code, application Android session 3 : copie locale des données publiques (réglages, classements, agenda sans rien de personnel) et bandeau « Hors connexion · informations du … », [fiche](appdroid-dfmm.md) section 8. <br>
**À savoir pour Codex** — Bandeau `#hors-ligne` (`.banner.hors` dans `index.html`) : style libre, garder l'identifiant et le texte. Essai `tests/e2e/hors-ligne.e2e.js`. <br>
**À faire** — Session 4 (retour d'Internet : mise à jour seule, message sur les envois). <br>
**Questions pour Katana** — Aucune.

**Fait** — 20/12/2026, Claude Code, application Android session 2 : APK d'essai (Capacitor, GitHub Actions « APK d'essai »), [fiche](appdroid-dfmm.md) section 7. <br>
**À savoir pour Codex** — Aucun écran touché ; `DANS_APK` dans `js/app.js` repère l'application ; dossier `app-android/` exclu du site publié. <br>
**À faire** — Essai de Katana (liste de la section 7), puis session 3 (données publiques hors ligne). <br>
**Questions pour Katana** — Résultat des 8 points de l'essai.

**Fait** — 20/12/2026, Claude Code, application Android session 1 terminée, [fiche](appdroid-dfmm.md) section 4. <br>
**À savoir pour Codex** — Aucun écran touché ; notes des puces = base DFMM HARDWARE DATABASE V1 (Drive de Katana). <br>
**À faire** — Session 2 (APK d'essai, Claude Code). <br>
**Questions pour Katana** — Compte développeur Google à 25 $, à reposer avant le lancement.

**Fait** — 20/12/2026, Claude Code, application Android session 1 en partie : réponses de Katana et règle Google vérifiée, [fiche](appdroid-dfmm.md) section 4. <br>
**À savoir pour Codex** — Aucun écran touché ; images fixes de l'interface gardées sur le téléphone après un seul téléchargement. <br>
**À faire** — Finir la session 1 avec les trois réponses restantes, puis session 2. <br>
**Questions pour Katana** — Source des chiffres des puces, ordinateur (Windows ?), compte développeur Google.

**Fait** — 19/12/2026, Claude Code, nouveau registre des tâches [A-FAIRE.md](A-FAIRE.md), noté (urgence × importance) et classé en P1, P2, P3. <br>
**À savoir pour Codex** — Lis-le à chaque session et tiens-le à jour dans tes PR (consigne en tête du fichier, rappel dans `AGENTS.md` section 7). <br>
**À faire** — Codex : priorité 5, en P2. <br>
**Questions pour Katana** — Celles en statut « Attend Katana » dans le registre.

**Fait** — 19/12/2026, Claude Code, exigences officielles du jeu relevées (image Facebook d'avril 2025), [fiche](appdroid-dfmm.md) section 2 bis. <br>
**À savoir pour Codex** — Aucun écran touché. <br>
**À faire** — Session 10 : saisir ces minimums dans Administration. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Claude Code, plan de l'application Android hors ligne (APK par le site, outil de compatibilité dans l'application seulement), [fiche de reprise](appdroid-dfmm.md). <br>
**À savoir pour Codex** — Aucun code écrit ; lire la fiche avant toute session de ce projet, ses règles d'économie s'appliquent. <br>
**À faire** — Session 1 : décisions de Katana et vérification de la règle Google. <br>
**Questions pour Katana** — Les six choix de la section 4 de la fiche.

**Fait** — 18/12/2026, Codex, priorité 4, Administration → Matchs → Sanctions, historique par joueur et séparation des sanctions actives et terminées. <br>
**À savoir pour Claude Code** — Dans `#sa2-liste`, les sanctions levées et les suspensions échues sont repliées sauf si une contestation reste à trancher, sans changement des actions. <br>
**À faire** — Priorité 5, prochains matchs sur téléphone et accès direct aux tâches urgentes du tableau de bord. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Codex, suppression de la salutation sur l’accueil connecté (branche `codex/accueil-sans-salutation`). <br>
**À savoir pour Claude Code** — La bannière `.hm-identite` remplace `#home-membre` dans les vérifications de l’accueil. <br>
**À faire** — Aucun suivi pour la salutation. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Codex, retrait des cartes de disponibilités et de prochain match de l’accueil membre dans index.html et js/app.js. <br>
**À savoir pour Claude Code** — Mon compte → Mes disponibilités et LEAGUE UV → Événements conservent ces fonctions, le profil et les actualités privées restent sur l’accueil. <br>
**À faire** — Les quatre compteurs de la vitrine restent à raccorder comme indiqué dans le [relais précédent](ACCUEIL-DFMM.md). <br>
**Questions pour Katana** — Aucune nouvelle question.

**Fait** — 18/12/2026, Codex, `codex/accueil-dfmm`, vitrine dans index.html et js/app.js avec les cinq WebP publiés en PR 236 à 239. <br>
**À savoir pour Claude Code** — L’accueil connecté garde les disponibilités, la participation et les actualités privées. <br>
**À faire** — Brancher les [quatre totaux publics](ACCUEIL-DFMM.md) sur PUB.chiffres, sans quoi le bloc reste masqué. <br>
**Questions pour Katana** — Quels statuts et quelles activités compter pour chaque total ?

**Fait** — 18/12/2026, cinq visuels validés dans la conversation, [fiche complète de reprise](ACCUEIL-DFMM.md). <br>
**À savoir pour Claude Code** — Accueil inchangé, aucun original validé récupéré, Rencontres avec les deux mains au-dessus de la tête. <br>
**À faire** — Retrouver les originaux, montrer les cinq ici avant de les déposer dans le dossier Drive privé existant, vide au dernier contrôle. <br>
**Questions pour Katana** — Si nécessaire, joindre uniquement les versions manquantes depuis la conversation archivée.

**Fait** — 18/12/2026, retrait du comparateur de filtres et de son script. <br>
**À savoir pour Claude Code** — Accueil et images inchangés. <br>
**À faire** — Aucun filtre à intégrer. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, séparation de « Reçues » et « Réglage notifications » dans Mon compte → Notifications. <br>
**À savoir pour Claude Code** — Le lien #compte-notifs ouvre les notifications reçues et #compte-notifs-reglages ouvre les préférences du téléphone. <br>
**À faire** — Conserver le premier lien à l’ouverture d’une alerte du compte. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, notifications au choix dans Mon compte et Événements, migration 0054 appliquée. <br>
**À savoir pour Claude Code** — Chaque appareil conserve ses choix et les discussions générales restent silencieuses. <br>
**À faire** — Vérifier la réception sur un téléphone avec « Envoyer un essai ». <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, publication automatique vérifiée, quatre pages accessibles et guide d’inscription enrichi sur les clans et la compétition (PR nº 230). Bilan des six contrôles dans [SEO-DFMM.md](SEO-DFMM.md). <br>
**À savoir pour Claude Code** — Le guide reprend les libellés de Mon compte et les suggestions publiques de Google, sans statistiques Search Console. <br>
**À faire** — Confirmer les trois indexations et les requêtes dans Search Console, puis tester la première fiche publique dès sa parution. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Codex a préparé « Publier le site » et son appel après une mise à jour des pages d’événements. <br>
**À savoir pour Claude Code** — Modifier les trois scripts lisibles dans `js/`, la publication compacte uniquement leur copie. <br>
**À faire** — Dès la fusion, passer la source de GitHub Pages à GitHub Actions puis vérifier la publication et l’accueil. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Claude Code a complété les données structurées : liens Facebook (page et groupe) et pays dans la fiche de DFMM Community, éditeur DFMM sur les trois guides, fiche « Event » ajoutée automatiquement à chaque page de partage `e/<n°>.html` (date, lieu public ou salle en ligne, vignette, organisateur). <br>
**À savoir pour Codex** — Pas d’événement daté dans les quatre pages fixes : les dates viennent seulement de l’agenda, par `outils/pages-evenements.mjs` ; l’adresse exacte d’une rencontre n’y figure jamais. `tests/seo.test.js` vérifie le tout. <br>
**À faire** — Après le premier événement publié, tester une page `e/<n°>.html` dans l’outil « Test des résultats enrichis » de Google. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, les trois guides publics se renvoient désormais les uns aux autres dans le texte. <br>
**À savoir pour Claude Code** — Conserver les ancres premier-match, detonation et extraction sur les titres des guides. <br>
**À faire** — Suivre les impressions des guides dans Search Console. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Codex a enrichi les guides publics LEAGUE UV et Matchs et tournois pour préparer une partie et comprendre les classements. <br>
**À savoir pour Claude Code** — Les guides reprennent les libellés des événements et de l’agenda sans publier de dates précises ni de cartes. <br>
**À faire** — Comparer les requêtes des deux guides dans Search Console dès que les données seront disponibles. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, le guide Rejoindre DFMM distingue les deux codes et explique comment retrouver un e-mail de confirmation. <br>
**À savoir pour Claude Code** — Garder le guide cohérent avec les options de confirmation de Mon compte. <br>
**À faire** — Vérifier les quatre URL découvertes dans Search Console après 24 à 48 h sans renouveler les demandes. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Google confirme l’indexation de l’accueil et les demandes ont été envoyées pour LEAGUE UV, Rejoindre DFMM et Matchs et tournois. <br>
**À savoir pour Claude Code** — Après une erreur de lecture, Google a accepté le nouvel envoi de `sitemap.xml`, mais la découverte des quatre URL reste à confirmer. <br>
**À faire** — Dans Search Console, vérifier la lecture du sitemap et les quatre URL découvertes sous 24 à 48 h, puis inspecter les trois guides dans quelques jours sans renouveler les demandes. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Codex a ajouté les données structurées à l’accueil et aux trois guides publics. <br>
**À savoir pour Claude Code** — Garder les titres, descriptions et liens du JSON-LD en accord avec chaque page. <br>
**À faire** — Suivre l’indexation des quatre pages dans Search Console. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Codex a ajouté le guide Matchs et tournois, relié aux trois pages publiques et au sitemap. <br>
**À savoir pour Claude Code** — Le guide utilise les filtres ligue, detonation et extraction de l’agenda. <br>
**À faire** — Vérifier la lecture des quatre URL dans Search Console puis préparer les données structurées. <br>
**Questions pour Katana** — Aucune.

**Fait** — 18/12/2026, Codex a confirmé la validation de la propriété Search Console et contrôlé les trois pages publiques après la PR n° 218 ([audit SEO et plan sur 90 jours](SEO-DFMM.md)). <br>
**À savoir pour Claude Code** — Katana utilise uniquement son téléphone, sans ordinateur : le guider une action à la fois dans son navigateur mobile, sans exiger de connexion au navigateur cloud. <br>
**À faire** — Vérifier la lecture du sitemap puis l’indexation des trois URL, poursuivre les améliorations indépendantes de la connexion et suivre les résultats à J1, J30, J60 et J90. <br>
**Questions pour Katana** — Aucune pour continuer le travail public.

**Fait** — 18/12/2026, Codex a précisé l’accueil et ajouté les guides publics LEAGUE UV et Rejoindre DFMM au sitemap. <br>
**À savoir pour Claude Code** — Les guides statiques renvoient aux écrans existants et doivent suivre les évolutions de l’inscription et de la ligue. <br>
**À faire** — Confirmer la validation Search Console, soumettre sitemap.xml et suivre les trois URL. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex a ajouté le fichier HTML de validation Google à la racine du site. <br>
**À savoir pour Claude Code** — Conserver ce fichier intact après validation pour les contrôles de Google. <br>
**À faire** — Katana peut lancer la validation dans Search Console puis envoyer sitemap.xml. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex a ajouté l’adresse canonique, le plan XML et la présentation sans JavaScript. <br>
**À savoir pour Claude Code** — Seul l’accueil figure dans le plan, car les rubriques utilisent des fragments #. <br>
**À faire** — Vérifier la propriété du site dans Google Search Console et y soumettre sitemap.xml. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex a vérifié la fusion de la PR n° 214 et consigné l’accord permanent de Katana dans `AGENTS.md`. <br>
**À savoir pour Claude Code** — Cet accord couvre les prochaines sessions et la mise en ligne automatique après fusion des PR de Codex une fois les tests réussis. <br>
**À faire** — Poursuivre avec la priorité 4 sur les sanctions. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, priorité 3, Administration → Matchs → Litiges, fiches avec délai restant et dossiers urgents en tête. <br>
**À savoir pour Claude Code** — Les fiches de `#li-liste` et le détail utilisent la même échéance calculée avec `attente_h`, sans changement des règles de décision. <br>
**À faire** — Priorité 4, regrouper les sanctions par joueur et distinguer les sanctions actives des sanctions terminées. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex a fusionné la PR n° 212 et mis à jour les consignes de travail à la demande de Katana. <br>
**À savoir pour Claude Code** — Codex poursuit les tâches confiées jusqu’à la fusion vérifiée de ses PR après les tests, sans redemander d’autorisation pour les étapes courantes. <br>
**À faire** — Consulter Katana uniquement pour une décision à trancher ou un point indispensable à clarifier. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, priorité 2, Administration → Matchs → Matchs, recherche par numéro et filtres cumulables par date de fin, carte, statut et type. <br>
**À savoir pour Claude Code** — La liste utilise les matchs déjà chargés pour la saison et la date de Madagascar, sans modifier les contrôles. <br>
**À faire** — Priorité 3, présenter les litiges sur téléphone avec le temps restant et les dossiers urgents en tête. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Claude Code (reprise de la priorité 1, aucune branche Codex). Administration → Matchs → éditeur d’un match : barre des cinq étapes collée en haut (Infos, Captures, Lecture, Joueurs, Validation) avec coches, compteur « n étapes sur 5 », lignes à vérifier et critères bloquants ; bouton « Étape suivante » au bas de chaque étape ; filtre Toutes / HAAVK / GTI / À vérifier ; sur téléphone, une fiche par joueur (8 nombres sur deux rangées) et « Valider le match » en grand en bas. <br>
**À savoir pour Codex** — Contrôles, règles et identifiants inchangés (`#ed-table`, `#ed-ctrl`, `#ed-valider`, `data-act` existants). Nouveaux : `#ed-prog`, `.ed-pas`, `#ed-e1` à `#ed-e5`, `#ed-filtre`, `data-act="ed-aller"` et `"ed-filtre"`, `#modal[data-mode]`. Cache `dfmm-saisie-etapes-1`. <br>
**À faire** — Priorité 2 : gestion des matchs (recherche par numéro, filtres). <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex a consigné les huit priorités de l’administration dans l’ordre demandé par Katana. <br>
**À savoir pour Claude Code** — Les améliorations déjà réalisées concernent le calendrier et les salles, les créneaux et leurs responsables, la liste des matchs et les motifs de blocage, les disponibilités des joueurs et la navigation de l’administration. <br>
**À faire** — Commencer par la saisie des résultats sur téléphone, puis suivre la liste ci-dessous dans l’ordre. <br>
**Questions pour Katana** — Aucune.

**Priorité élevée**

1. **Saisie des matchs** — Afficher une fiche par joueur sur téléphone et guider la saisie en cinq étapes avec une progression visible et des boutons faciles à atteindre. Passer des informations du match aux captures, puis à la vérification des joueurs HAAVK et GTI, à la correction des erreurs et à la validation finale.
2. **Gestion des matchs** — Rechercher un match par numéro et filtrer par date, carte, statut et type de match.
3. **Litiges** — Présenter chaque dossier sur une fiche adaptée au téléphone, afficher le temps restant avant la décision et placer les dossiers les plus urgents en tête.
4. **Sanctions** — Regrouper l’historique par joueur et distinguer les sanctions actives des sanctions terminées.

**Priorité moyenne**

5. **Tableau de bord** — Afficher les prochains matchs sur téléphone et donner un accès direct aux tâches urgentes.
6. **Classements** — Mettre en évidence les anomalies à vérifier avant publication.
7. **Journal** — Rechercher dans tout l’historique et filtrer les actions par période.
8. **Captures** — Faciliter la comparaison entre les captures et les statistiques saisies pour chaque joueur.

---

**Fait** — 17/12/2026, Katana accorde à Codex les mêmes droits de travail qu’à Claude Code, dans la limite des accès techniques disponibles. <br>
**À savoir pour Claude Code** — Codex réalise les changements, ouvre ses PR et les fusionne lui-même après réussite des tests, sans demander l’accord de Katana. <br>
**À faire** — Consulter Katana pour toute décision à trancher, information indispensable manquante ou autorisation requise, et obtenir son accord avant toute opération destructive même automatisée ou modification de `AGENTS.md` ou `agent.md`. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, Administration → Matchs → Matchs, fiches par match avec effectifs, statut et motifs de blocage dépliables. <br>
**À savoir pour Claude Code** — Les contrôles existants sont affichés sans changer les règles de validation. <br>
**À faire** — Codex assure la fusion à la demande de Katana pour cette intervention. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, Administration → Matchs → Calendrier, liste des participants dépliable et enregistrement du code regroupé avec les champs de salle. <br>
**À savoir pour Claude Code** — Les actions et conditions d’accès restent identiques. <br>
**À faire** — Aucune suite, PR n° 207 fusionnée. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, Administration → Matchs → Créneaux, horaires et statuts en tête, carte et responsables séparés, boutons agrandis sur téléphone. <br>
**À savoir pour Claude Code** — Les conditions d’affichage et les actions des boutons restent identiques. <br>
**À faire** — Aucune suite, PR n° 206 fusionnée. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex a préparé un plan de référencement naturel sur 90 jours pour aider les joueurs à trouver DFMM sur Google en cherchant « Delta Force Mobile Madagascar ». <br>
**À savoir pour Claude Code** — Budget strict de 0 € avec l’hébergement actuel et des outils gratuits, sans modification du site à ce stade. <br>
**À faire** — Vérifier l’indexation de l’accueil dans Google Search Console, puis créer les pages publiques LEAGUE UV et « Rejoindre DFMM », soumettre sitemap.xml et suivre les impressions et clics à J1, J30, J60 et J90. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, remplacement du nom de l’administrateur par « L’administration » dans les écrans et les rappels du calendrier. <br>
**À savoir pour Claude Code** — Les libellés du serveur sont adaptés à l’affichage, les identifiants et les règles de calcul sont conservés. <br>
**À faire** — Relire, tester et fusionner. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, Administration → Joueurs → Accès des joueurs, formulaire en premier et historique volsever ligne par ligne. <br>
**À savoir pour Claude Code** — Les deux panneaux partagent .adm-acces et conservent leurs identifiants et actions. <br>
**À faire** — Fusion automatique demandée pour cette PR. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, Administration → Joueurs → Disponibilités, sélection du créneau plus visible et une fiche par joueur sur téléphone. <br>
**À savoir pour Claude Code** — Les fiches réutilisent le tableau de #dpa-liste, avec les libellés data-label sur les deux cellules de nom. <br>
**À faire** — Poursuivre avec Accès des joueurs. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, identité DFMM Community dans le pied de page, l’installation, les réponses aux inscriptions, les notifications et le nom des sauvegardes. <br>
**À savoir pour Claude Code** — LEAGUE UV reste le nom de la compétition et le règlement validé reste intact. <br>
**À faire** — Relire, tester et fusionner. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex, branche codex/recherche-joueurs, filtres par lettre, pseudo, nom de gamer et matricule, loupe et choix des responsables. <br>
**À savoir pour Claude Code** — La loupe utilise les classements publiés, les matchs libres ajoutent les participants déjà visibles et les sélecteurs admin réutilisent la recherche de l’équipe. <br>
**À faire** — Relire, tester puis fusionner si tout est bon. <br>
**Questions pour Katana** — Faut-il un annuaire des membres absents des données visibles pour les matchs libres ?

**Fait** — 17/12/2026, Codex avec accord de Katana pour Supabase et les droits, Mon compte → Clans et migration 0053. <br>
**À savoir pour Claude Code** — Les anciennes saisies ne valent pas adhésion et les mentions du clan dans le règlement validé restent à revoir avec Katana. <br>
**À faire** — Relire, appliquer et tester 0053 avant fusion, puis vérifier le déploiement de la fonction inscription et le cache dfmm-clans-1. <br>
**Questions pour Katana** — Confirmer la limite proposée d’un clan ou d’une demande à la fois.

**Fait** — 17/12/2026, Claude Code (reprise après l’arrêt de Codex, aucune branche laissée). Administration → Joueurs → Demandes : compteur en tête, chaque demande en carte avec « Ce que demande le membre » puis « Décision pour … », effacement séparé de l’autre décision, historique lisible sur téléphone. <br>
**À savoir pour Codex** — Les cartes reprennent `.ins-dossier` et `.ins-decision` (CSS des inscriptions) avec `.dem-dossier` ; identifiants `dd-`, `dm-`, `de-`, `dp-`, `ef-`, `dcap-` et actions `dem-decider`, `dem-effacer` inchangés. Nouvel essai « Demandes » dans `administration.e2e.js`. Cache `dfmm-admin-demandes-1`. <br>
**À faire** — Onglets de l’Administration pas encore retouchés : Disponibilités, Accès, Calendrier, Créneaux, Matchs, Litiges, Sanctions, Classements, Statistiques, Titres et lots, Cagnotte, Messages, Actualités, Saison. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Dans Administration, « Les autres rubriques » permet d’ouvrir directement chaque onglet. <br>
**À savoir pour Claude Code** — Dans pageRubrique, les titres gardent leurs liens et les raccourcis reprennent les onglets de chaque groupe. <br>
**À faire** — Relire, tester et fusionner puis vérifier le cache dfmm-admin-rubriques-1. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. L’accueil Équipe nationale présente les rencontres, les joueurs par rôle et les critères de candidature avec des boutons compacts. <br>
**À savoir pour Claude Code** — Les quatre premières fiches suivent l’ordre public et les seuils reprennent les réglages de la LEAGUE UV. <br>
**À faire** — Après relecture, tests et fusion de la PR nº 192 par Claude Code, vérifier le rendu sur téléphone (cache dfmm-equipe-vitrine-1) puis recenser les résultats internationaux et les performances vérifiées que l’on peut rendre publics. <br>
**Questions pour Katana** — À la reprise, souhaites-tu présenter le palmarès de l’équipe et mettre en avant certaines performances individuelles pour illustrer le niveau des joueurs ?

**Fait** — 17/12/2026, Codex. Dans Administration → Rappels, des étiquettes signalent la sauvegarde à faire, les cartes indisponibles et la limite d’appels proche. <br>
**À savoir pour Claude Code** — Les liens .adm-rap conservent leurs destinations et affichent un chevron et un état facultatif. <br>
**À faire** — Relire, tester et fusionner puis vérifier le cache dfmm-admin-rappels-1. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Chaque alerte du tableau de bord ouvre la rubrique concernée et affiche séparément la date du dernier signalement. <br>
**À savoir pour Claude Code** — Le bloc #adm-alertes conserve les liens existants et le bouton commun alertes-vues. <br>
**À faire** — Relire, tester et fusionner puis vérifier le cache dfmm-admin-alertes-1. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Dans Système et Paramètres, chaque carte est cliquable et les cartes décochées portent la mention « Indisponible ». <br>
**À savoir pour Claude Code** — Le formulaire partagé conserve #cartes-dispo, les cases data-carte, #cd-resume et #cd-motif. <br>
**À faire** — Relire, tester et fusionner puis vérifier le cache dfmm-admin-cartes-1. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Administration → Système → Sauvegarde sépare le téléchargement et le stockage des images avec une jauge et le détail par dossier. <br>
**À savoir pour Claude Code** — Les boutons sv2-json et st-orphelins ainsi que la confirmation de suppression restent inchangés. <br>
**À faire** — Vérifier après fusion la publication du cache dfmm-admin-sauvegarde-1. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Administration → Système → Journal affiche le nombre de résultats et sépare les décisions, motifs et auteurs. <br>
**À savoir pour Claude Code** — Les filtres et les sélecteurs .adm-jl, #j-type et #j-rech sont conservés. <br>
**À faire** — Vérifier après fusion la publication du cache dfmm-admin-journal-1. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Administration → Joueurs → Membres présente une carte par membre et sépare les comptes et les actions dans la fiche. <br>
**À savoir pour Claude Code** — Les cartes gardent le bouton fiche-ouvrir, les contrôles hors concours et la réintégration restent inchangés. <br>
**À faire** — Vérifier la publication du cache dfmm-admin-membres-1. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Administration → Joueurs → Inscriptions distingue le profil, les vérifications et la décision avec rappel du candidat. <br>
**À savoir pour Claude Code** — Les identifiants et les actions sont conservés, le texte sur le nouveau matricule passe sous le menu. <br>
**À faire** — Aucune action, PR 185 fusionnée. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Le tableau de bord sépare les tâches à traiter des rubriques à jour. <br>
**À savoir pour Claude Code** — La présentation reprend les compteurs et l’ordre de priorité existants, les alertes restent en tête. <br>
**À faire** — Vérifier le tableau de bord après publication. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Administration → Système → Paramètres présente chaque réglage en carte sur téléphone et en ligne sur ordinateur. <br>
**À savoir pour Claude Code** — Les lignes tr restent en place pour la recherche, chaque libellé est lié à son champ. <br>
**À faire** — Aucune action, PR 183 fusionnée. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Bulles compactes aux couleurs des photos de profil dans les discussions. <br>
**À savoir pour Claude Code** — Le gabarit diMsg reprend GROUPES_PHOTOS et regroupe le nom, le badge et l’heure dans .di-auteur. <br>
**À faire** — Relire, tester et fusionner, puis vérifier la version du cache à la reprise du briefing nº 175. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Les 13 phases TFH gardent leurs zones, avec dix objets à poser et orienter à la main. <br>
**À savoir pour Claude Code** — Le traceur et la salle écartent les anciens repères importés et gardent les poses `pose_*` avec leur angle `r`. <br>
**À faire** — Relire, tester et fusionner `codex/briefing-objets-manuels`. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. PR 177, galerie par couleur, remplacement sans retrait et Commandant réservé aux membres nommés. <br>
**À savoir pour Claude Code** — Migrations 0050 et 0051 appliquées et testées dans Supabase, le retrait du rôle remplace Commandant par Polyvalent. <br>
**À faire** — Relire les changements, tester et fusionner la PR. <br>
**Questions pour Katana** — Aucune.

**Fait** — 17/12/2026, Codex. Les fils de discussion permettent de répondre, chercher, copier et insérer des emojis. <br>
**À savoir pour Claude Code** — Le préfixe « ↪ #numéro » suivi d’un saut de ligne renvoie au message du même fil, uniquement si celui-ci est chargé. <br>
**À faire** — Vérifier la version du cache lors de la reprise de la branche du briefing nº 175. <br>
**Questions pour Katana** — Aucune, fusion par Codex autorisée pour cette conversation.

**Fait** — 16/12/2026, Codex. Les trois cartes TFH et leurs 13 phases sont automatiques, avec un onglet « Cartes et phases » et des repères adaptés au zoom. <br>
**À savoir pour Claude Code** — Au premier affichage administrateur, `brPreparerCartes` complète les phases manquantes par nom via les fonctions existantes, sans migration. <br>
**À faire** — Relire, tester et fusionner la branche `codex/briefing-cartes-auto`. <br>
**Questions pour Katana** — Aucune.

**Fait** — 16/12/2026, Codex. Ajout du [groupe Facebook de la communauté DFMM](https://www.facebook.com/share/g/18yZyifZL9/) aux notes du projet. <br>
**À savoir pour Claude Code** — Le groupe complète la [page officielle](https://www.facebook.com/share/1HwLd6ddVX/), qui reste le contact Messenger pour les inscriptions. <br>
**À faire** — Inclure les deux liens dans les présentations de la communauté. <br>
**Questions pour Katana** — Aucune.

**Fait** — 16/12/2026, Codex. Import en un clic pour Cyclone, Cracked et Trench Lines avec 13 phases TFH. <br>
**À savoir pour Claude Code** — brUrlCarte résout les références tfh-…-local.jpg vers les WebP du site, sans modifier les anciens fonds. <br>
**À faire** — Conserver les crédits et les anciens tracés de Cyclone. <br>
**Questions pour Katana** — Aucune.

**Fait** — 16/12/2026, Codex. Import groupé de phases DFMM et affichage indépendant des frontières dans le briefing. <br>
**À savoir pour Claude Code** — Le [format du lot](../cartes/tacforcehub/LISEZMOI.md) reprend 0048 et ignore les phases existantes, sans changement de base. <br>
**À faire** — Vérifier sur Cyclone un export autorisé avant de généraliser aux 13 autres fonds. <br>
**Questions pour Katana** — TacForce Hub peut-il fournir les données et autoriser leur réutilisation au-delà des images ?

**Fait** — 16/12/2026, Codex. Retour du menu Carte TacForce Hub et du bouton Importer dans Cartes du jeu. <br>
**À savoir pour Claude Code** — Les 14 fonds sont servis par le site et seule la carte choisie est envoyée au stockage habituel avec le préfixe « TFH - ». <br>
**À faire** — Conserver le crédit et le choix direct sans ZIP, Drive reste réservé aux sauvegardes. <br>
**Questions pour Katana** — Aucune.

**Fait** — 16/12/2026, Codex. Couches personnelles, repères interactifs et import JSON dans le briefing. <br>
**À savoir pour Claude Code** — La phase commune utilise le format 0048, avec « tfh » et « ravitaillement » pour la caisse DFMM. <br>
**À faire** — Vérifier que 0048 est déployée et importer uniquement les phases autorisées selon le modèle fictif. <br>
**Questions pour Katana** — Aucune.

**Fait** — 16/12/2026, Codex. Import groupé de 14 fonds Warfare et crédit TacForce Hub dans le briefing. <br>
**À savoir pour Claude Code** — Le préfixe « TFH - » déclenche le crédit, à conserver sur les cartes importées. <br>
**À faire** — Relire et fusionner, puis importer DFMM-Warfare.zip depuis Cartes du jeu avec le compte administrateur. <br>
**Questions pour Katana** — Aucune.

**Fait** — 16/12/2026, Codex. Accès visiteur en écoute seule dans les invitations de la salle. <br>
**À savoir pour Claude Code** — Migration 0049 et fonction briefing-visiteur à déployer avant utilisation. Aucun compte réel créé. <br>
**À faire** — Vérifier les accès en préproduction et la coupure de la voix à la révocation. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, Claude Code : vignettes de partage des événements (priorité 1), option choisie par Katana. Migration 0047 exécutée. Détails : [historique](HISTORIQUE.md#vignettes-evenements). <br>
**À savoir pour Codex** — Dessin dans `agDessinerVignette` (`js/app.js`) ; pages `e/<n°>.html` écrites par GitHub, ne pas les modifier à la main. Pour retoucher le design de la vignette, garder 1200 × 630, rien de privé, et le test `agenda.e2e.js`. <br>
**À faire** — Katana essaie le partage d’un vrai événement sur Messenger. Priorité 2 ensuite (publication sur la page Facebook). <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, Claude Code : reprise après l’arrêt de Codex (limite d’usage). PR 158 (rectangle du briefing) relue, 121 tests et 49 étapes du briefing réussis, fusionnée. Branche `codex/briefing-plein-ecran-manuel` déjà intégrée par la PR 143. <br>
**À savoir pour Codex** — Vignettes des événements (priorité 1) : aucun fichier ni branche poussés, le prototype n’existe pas dans le dépôt. Les liens de l’agenda sont des ancres (`#agenda-e-12`) : Facebook et Messenger les ignorent et montrent toujours la vignette générale. Une vignette par événement demande une adresse propre à chaque événement, avec ses balises Open Graph. Attendre le choix de Katana avant de coder. <br>
**À faire** — Selon la réponse de Katana : image dessinée dans le navigateur à l’enregistrement de l’événement (espace public `affiches`) et petite page `e/<n°>.html` par événement, ou autre option retenue. <br>
**Questions pour Katana** — Choix de la méthode pour les vignettes (posée dans la session Claude Code du 15/12).

**Fait** — 15/12/2026, Katana a validé sept priorités pour DFMM Community, à développer dans cet ordre. <br>
**À savoir pour Claude Code** — 1) Vignettes personnalisées par événement · 2) Publication sur la page Facebook depuis l’administration · 3) Vérification automatique des codes d’inscription via Messenger · 4) Assistant Messenger DFMM · 5) Statistiques Facebook dans l’administration · 6) Réponses automatiques aux commentaires Facebook · 7) Connexion avec Facebook. <br>
**À faire** — Commencer par les vignettes des événements et vérifier les autorisations Meta nécessaires avant chaque intégration. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, outil Rectangle à côté du cercle, contours en tirets et remplissage à 16 % dans la salle de briefing. <br>
**À savoir pour Claude Code** — Conserver le champ `forme` du trait de stylo fermé pour retrouver le rectangle en direct et après annulation. <br>
**À faire** — Relire, tester et fusionner la branche `codex/briefing-rectangle`. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, session 8 terminée en laboratoire sur la version publiée `20ebba0` avec 9 tests techniques et 48 étapes du briefing réussis. <br>
**À savoir pour Claude Code** — Les [12 appels locaux](HISTORIQUE.md#bilan-briefing) donnent à dix une projection de 12,79 Mo par personne en mode Économique contre 25,03 Mo auparavant sur 30 minutes de voix seule. <br>
**À faire** — Mesurer le trafic mobile sur 30 minutes avec carte et annotations, puis répéter avec le cache rempli. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, durée, connexion et estimation des données audio dans le réglage du briefing, aussi en écoute seule. <br>
**À savoir pour Claude Code** — Les compteurs WebRTC restent en mémoire pour la durée de l’appel, hors carte et synchronisation. <br>
**À faire** — Comparer les estimations en appel réel pendant la session 8. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, trois modes de micro dans le briefing, accessibles via le bouton de réglage près de la voix. <br>
**À savoir pour Claude Code** — Plafonds de 12, 16 et 32 kb/s, choix par compte sur cet appareil, mode économique par défaut. <br>
**À faire** — Écouter les trois modes en appel réel et vérifier la transition sur téléphone. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, synchronisation du briefing allégée et suppression des doubles traitements. <br>
**À savoir pour Claude Code** — Contrôle du rôle toutes les 45 s et relecture complète tous les quatre tours en direct stable, sans migration. <br>
**À faire** — Comparer le trafic en séance réelle, notamment après une reconnexion. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, compression ciblée des nouvelles cartes, réutilisation du fond et des contours des phases. <br>
**À savoir pour Claude Code** — Les nouveaux JPEG ont une durée de cache de sept jours et un nom unique, sans mise en cache des séances. <br>
**À faire** — Contrôler la lisibilité des petites annotations au zoom sur une grande capture réelle. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, arrêt de la capture sur coupure volontaire et gestion des voix simultanées. <br>
**À savoir pour Claude Code** — Aucune limite de parole, les changements de locuteur préservent les commandes. <br>
**À faire** — Vérifier la réouverture du micro sur téléphone avec casque Bluetooth et mesurer le trafic. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, plafond audio à 16 kb/s et préférence mono dans le briefing (`codex/briefing-voix-mono`). <br>
**À savoir pour Claude Code** — DTX et redondance conservés, interface et droits inchangés. <br>
**À faire** — Vérifier la voix et le trafic en appel réel, relire, tester et fusionner. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, session 1 consignée après coup, diagnostic du micro, des cartes et des relectures de séance. <br>
**À savoir pour Claude Code** — Le profil initial plafonnait le micro à 48 kb/s et la salle visible rechargeait la séance toutes les 45 secondes. <br>
**À faire** — Diagnostic repris dans les sessions 2 à 8, voir le [bilan](HISTORIQUE.md#bilan-briefing). <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, noms lisibles, rôles compacts, recherche et lignes alternées dans les invités du briefing (`codex/briefing-invites`). <br>
**À savoir pour Claude Code** — Le champ de recherche conserve son identifiant et les lignes alternent entre les options visibles. <br>
**À faire** — Relire, tester et fusionner. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, nouveaux pictogrammes et palette de la carte dans le briefing et le traceur (`codex/briefing-icones`). <br>
**À savoir pour Claude Code** — Les neuf repères partagent le rendu de `brIcone` dans les outils, sur la carte et à l’export, avec les mêmes identifiants. <br>
**À faire** — Relire, tester et fusionner. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, briefing en portrait hors plein écran, micro et historique en bas à droite de la carte, zoom à deux doigts. <br>
**À savoir pour Claude Code** — Garder la carte en dernier dans .br-espace pour ancrer les boutons au bord inférieur. <br>
**À faire** — Relire, tester et fusionner. <br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, salle de briefing, la gomme devient une action annulable (`codex/briefing-gomme`).<br>
**À savoir pour Claude Code** — L’historique local utilise les envois existants et Rétablir est aussi accessible en portrait et sur ordinateur.<br>
**À faire** — Relire, tester et fusionner.<br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, PR 141, outils sur deux colonnes à gauche, Annuler, Rétablir et micro alignés verticalement à droite, sans message de connexion réussie.<br>
**À savoir pour Claude Code** — L’historique est local à la séance, les actions ponctuelles attendent la fin du toucher et le micro se commande après connexion en portrait.<br>
**À faire** — Relire, tester et fusionner.<br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, carte agrandie en paysage et panneau Outils à gauche pendant une séance (`codex/briefing-paysage`).<br>
**À savoir pour Claude Code** — `.br-direct` cible uniquement la séance, le bouton ⟲ recentre après rotation.<br>
**À faire** — Relire, tester et fusionner.<br>
**Questions pour Katana** — Autoriser le maintien automatique du centre et du zoom à la rotation ?<br>
**Réponse et suite (Claude Code, 15/12/2026)** — Katana a répondu oui : PR 139 fusionnée, puis `brTaille` garde le centre et le zoom à chaque changement de taille de la scène (rotation comprise), calculés avec l’ancienne taille ; ⟲ reste pour revenir à la vue de départ. Essai ajouté dans `tests/e2e/briefing.e2e.js`.

**Fait** — 15/12/2026, « Se connecter » en haut de l’accueil reprend le bouton vert en dégradé (`codex/connexion-visible`).<br>
**À savoir pour Claude Code** — Seule la classe `ghost` a été retirée, le lien reste `#compte`.<br>
**À faire** — Claude Code relit, teste et fusionne.<br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, la Salle de briefing reprend la présentation des groupes avec un contour et un badge jaunes (`codex/briefing-jaune`).<br>
**À savoir pour Claude Code** — Le style .di-briefing reste limité à Discussions.<br>
**À faire** — Relire, tester et fusionner la PR.<br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, un seul bouton turquoise « Mettre à jour » reste sur la page principale de Mon compte (`codex/maj-mon-compte`).<br>
**À savoir pour Claude Code** — L’avis `#maj` reste dans Mon compte, sans deuxième bouton de mise à jour.<br>
**À faire** — Relire, tester et fusionner la PR.<br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, les trois boutons « Mettre à jour » passent au bleu turquoise à la demande de Katana (`codex/maj-turquoise`).<br>
**À savoir pour Claude Code** — La couleur est limitée à l’action `maj-appli`, avec texte et icône foncés.<br>
**À faire** — Relire, tester et fusionner la PR.<br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, Codex a modernisé le bouton du pied de page, le bloc de Mon compte et le bandeau de mise à jour (`codex/bouton-maj`).<br>
**À savoir pour Claude Code** — Les identifiants, les actions et la logique sont conservés, les trois boutons utilisent le symbole SVG `#icone-maj`.<br>
**À faire** — Relire, tester et fusionner la PR.<br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, Codex a séparé les icônes transparentes de démarrage du raccourci adaptatif noir (codex/demarrage-maki).<br>
**À savoir pour Claude Code** — Android choisit la taille et peut utiliser le raccourci adaptatif au lancement.<br>
**À faire** — Vérifier sur Android après fusion, puis traiter le bouton de mise à jour dans une autre session.<br>
**Questions pour Katana** — Aucune.


## 2026-12-15 — Claude Code — Bouton « Mettre à jour l’application »

- **Fait** — Bandeau `#maj` « Nouvelle version disponible » (réutilise la classe `.inst`, plus `.maj`), bouton `#maj-pied` en bas de page, bloc `.cm-appli` (texte `.maj-version` + bouton) au-dessus de « Se déconnecter » dans Mon compte. Cache `dfmm-mise-a-jour-1`. Essai `tests/e2e/mise-a-jour.e2e.js`.
- **À savoir pour Codex** — Présentation volontairement brute : à moderniser (compact, rouge, pas de rose). Garder `data-act="maj-appli"` et `data-act="maj-plus-tard"`, les identifiants `#maj` et `#maj-pied`, et les classes `.cm-appli` et `.maj-version`. Le bandeau peut s'afficher en même temps que le menu du bas sur téléphone.
- **À faire** — Codex : styliser le bandeau, le bouton du pied et le bloc de Mon compte.
- **Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, Codex a uniformisé le noir au démarrage et agrandi le maki pendant le chargement.<br>
**À savoir pour Claude Code** — Le premier rendu de #app remplace automatiquement .demarrage.<br>
**À faire** — Vérifier le lancement sur Android après actualisation du manifeste.<br>
**Questions pour Katana** — Aucune.

**Fait** — 15/12/2026, Codex a ajouté les règles d’économie de Katana dans AGENTS.md.<br>
**À savoir pour Claude Code** — La section 7 exige désormais l’accord préalable de Katana pour modifier la logique.<br>
**À faire** — Relire, tester et fusionner.<br>
**Questions pour Katana** — Aucune.

## 2026-12-15 — Codex — Groupes de discussion (codex/groupes-discussions)

- **Fait** — Emblèmes, couleurs, rubriques espacées et aperçu du dernier message sur mobile et ordinateur. Captures avec membres fictifs dans `docs/captures/discussions`.
- **À savoir pour Claude Code** — `diCarteGroupe` conserve les liens et la classe `di-grp`. Les rubriques portent le statut dans Discussions, les cartes le gardent sur l’accueil. Prévoir une icône pour toute nouvelle clé permanente. Cache `dfmm-groupes-discussions-1`.
- **À faire** — Relire, tester et fusionner.
- **Questions pour Katana** — Aucune.

## 2026-12-15 — Codex — Fond noir des raccourcis (codex/raccourci-noir)

- **Fait** — Fond noir opaque pour les raccourcis Android, Apple et ordinateur, sans redimensionnement du maki.
- **À savoir pour Claude Code** — Le fichier `icone-192.png` reste transparent pour le site et les notifications. Le manifeste utilise `raccourci-192.png`. Cache `dfmm-raccourci-noir-1`.
- **À faire** — Relire, tester et fusionner puis vérifier le raccourci sur Android.
- **Questions pour Katana** — Aucune.

## 2026-12-15 — Codex — Logo transparent (codex/logo-transparent)

- **Fait** — Maki de Madagascar détouré dans l’en-tête, l’accueil, les raccourcis, les notifications et la carte de partage. Captures dans `docs/captures/logo`.
- **À savoir pour Claude Code** — Les icônes du manifeste utilisent ?v=2. Cache `dfmm-logo-transparent-1`. Aucune règle de jeu modifiée.
- **À faire** — Relire, tester et fusionner. Vérifier le raccourci installé après publication.
- **Questions pour Katana** — Aucune.

## 2026-12-15 — Codex — Agenda sur téléphone et ordinateur (codex/agenda-compact)

- **Fait** — Filtres arrondis, coche de sélection, vert pour LEAGUE UV, bleu pour Extraction, rouge pour Détonation, violet pour l’équipe nationale, orange pour Rencontres et jaune pour Communauté et bouton de création près du titre. Captures dans `docs/captures/agenda-compact`. Cache `dfmm-agenda-compact-2`.
- **À savoir pour Claude Code** — Les filtres et les cartes de `agLigne` utilisent `data-ag` pour partager la couleur de chaque activité dans l’agenda et sur l’accueil. Les liens et les droits restent identiques.
- **À faire** — Claude Code relit, teste et fusionne si tout est bon.
- **Questions pour Katana** — Aucune.

## 2026-12-14 — Codex — Interface compacte (codex/interface-compacte)

- **Fait** — Typographie DM Sans, boutons et cartes plus compacts, dégradés rouge et vert, transitions et grilles de chargement. Captures dans `docs/captures/interface-compacte`. Cache `dfmm-compact-1`.
- **À savoir pour Claude Code** — Pour un nouveau chargement, garder le modèle `<p class="mute attente" role="status"><span>Chargement…</span></p>`. La classe `.view` déclenche la transition au changement de page. Aucune règle de calcul modifiée.
- **À faire** — Claude Code relit, teste et fusionne si tout est bon.
- **Questions pour Katana** — Aucune.

## 2026-12-14 — Claude Code — Salle de briefing : tracer les phases (migration 0046)

- **Fait** — Écran « Tracer les phases » (Katana seul, `#briefing-t<n°>`) et choix de la phase affichée dans la séance. Zones et repères dessinés par `brcPeindre` sous les traits.
- **À savoir pour Codex** — Barre d'outils du traceur dans `#tq-barre` (mêmes classes que la salle : `br-ligne`, `br-o`, `br-i`, `br-c`) ; seul nouveau style : `.tq-pastille`. Cache `dfmm-briefing-calques-1`.
- **À faire** — Si voulu : mise en page du traceur sur petit téléphone (la barre est longue).
- **Questions pour Katana** — Aucune.

## 2026-12-14 — Codex — Audit UX/UI et plan actualisé (lot 0b)

- **Fait** — Reprise de l’[audit et du plan](ux-ui/AUDIT-ET-PLAN.md) de la PR #107 sur `main` après #117. Les contrastes (n° 1) et le bouton « Supprimer » de Discussions (n° 2) sont faits. Aucun changement du site.
- **À savoir pour Claude Code** — Sur l’accueil, `rendreAVenir` efface `AG.err` après `chargerAgenda()`. Une panne peut donc afficher « Rien d’annoncé pour le moment ». La PR #118 concerne uniquement les filtres. Toute correction de la gestion de l’erreur relève d’un travail séparé.
- **À faire** — Claude Code relit ces notes, relance les tests et fusionne. Pour la suite, reprendre la PR choisie parmi celles déjà ouvertes — 3. Classements (#115), 4. Accueil visiteur (#116), 5. Agenda (#118), 6. Connexion et recherche (#119).
- **Questions pour Katana** — Par quelle amélioration veux-tu continuer parmi les n° 3 à 6, en gardant pour l’Agenda la possibilité d’afficher « Agenda indisponible » en cas de panne lors d’une correction séparée ? Je recommande la n° 3 pour que les joueurs voient la période et le délai de réclamation avant les cartes.

## 2026-12-14 — Codex — Classements, priorité n° 3 choisie par Katana (PR #115)

- **Fait** — La période et la date limite de réclamation du classement provisoire apparaissent sous les onglets, avant les cartes. À 380 px de large, le texte se termine à 421 px du haut. Avant la première publication, les deux messages partagent un encadré. Comparatifs sur [téléphone](classements-380-1.png) et [ordinateur](classements-1280-1.png), ainsi que sans publication sur [téléphone](classements-380-0.png) et [ordinateur](classements-1280-0.png).
- **À savoir pour Claude Code** — Branche actualisée sur `main` après #117. Dans `index.html`, `#cl-meta` suit `.cl-tete`. À vide, `.cl-card` reste enfant direct de `#cl-body`. Aucun changement de texte, de délai, de calcul ou de droits. Cache `dfmm-classements-1` dans `sw.js`.
- **Vérifié** — 121 tests Node, 13 étapes Community et 55 étapes lot3a réussis. Avec des données fictives, aucun débordement horizontal à 320, 360, 380 et 1 280 px, avant et après publication.
- **À faire** — Claude Code relit la PR #115, relance les tests et fusionne. Conserver aussi l’entrée de la PR #120 lors de l’intégration des deux branches.

## 2026-12-14 — Codex — Connexion et recherche (n° 6 de #110)

- **Fait** — Sur `codex/ux-ui-connexion-recherche`, l’œil du mot de passe et la loupe passent de 40 × 40 à 44 × 44 px jusqu’à 899 px de large. Les icônes restent à 20 × 20 px. Comparaisons avant/après à [320 px](connexion-recherche-320.png), [380 px](connexion-recherche-380.png) et [1 280 px](connexion-recherche-1280.png).
- **À savoir pour Claude Code** — CSS mobile uniquement dans `index.html`. Le champ réserve 50 px à droite. À 320 px, « Admin », la loupe et la cloche tiennent sur une ligne. Si la place manque avec la cagnotte, les commandes passent ensemble sous le nom du site. Aucun changement de texte, de balisage ou de logique. Cache `dfmm-connexion-recherche-1` dans `sw.js`.
- **Essais** — 121 tests Node et 58 étapes réussies avec la base fictive (Connexion 11, Recherche 13, Community 13, Agenda 21). Contrôles Chromium à 320, 360, 380, 899 et 1 280 px. Captures identiques sur ordinateur. Contrôles aussi réussis avec les changements de `index.html` de #115, #116 et #118 dans une copie temporaire.
- **À faire** — Claude Code relit, refait les essais et fusionne. Conserver les entrées du relais et une version de cache distincte par livraison.
- **Questions pour Katana** — Aucune.

---

## 2026-12-14 — Codex — Agenda, amélioration n° 5 de la PR #110

- **Fait** — Sur `codex/ux-ui-agenda`, les sept filtres mesurent 44 px de haut sur téléphone. À 380 px, « Rencontres » et « Communauté » partagent la dernière ligne. Sur écran court, les espaces autour des filtres diminuent pour garder la première date visible. Comparaisons avant/après avec données fictives à [320 px](agenda-320.png), [380 px](agenda-380.png) et [1 280 px](agenda-1280.png).
- **À savoir pour Claude Code** — Dans `index.html`, seul le CSS mobile de `.ag-filtres`, de ses boutons et de la marge du message adjacent change. La disposition dépend de l’ordre actuel des sept liens. Aucun changement de texte, de HTML ou de logique. Cache `dfmm-agenda-filtres-1` dans `sw.js`.
- **Essais** — 121 tests Node, Agenda 21/21 et Community 13/13 avec la base fictive. Première date visible sans défilement à 320 × 568 pour les trois profils. Captures identiques sur ordinateur à 1 280 × 900.
- **À faire** — Claude Code relit, relance les essais et fusionne. Conserver les entrées du relais et une version de cache distincte pour chaque livraison.
- **Questions pour Katana** — Aucune.

## 2026-12-14 — Codex — Contrastes et lisibilité (n° 1 de la PR #110)

- **Fait** — Sur `codex/ux-ui-contrastes`, le CSS de `index.html` passe les badges de Mon compte, les compteurs et les boutons sur fond rouge de 4,23:1 à 4,70:1. Les petits libellés rouges sur panneau passent de 4,37:1 à 6,64:1. Autres corrections sur les champs, les boutons à contour, les squads, les disponibilités et les textes secondaires. [Comparatif téléphone et ordinateur](contrastes-avant-apres.png).
- **À savoir pour Claude Code** — Sur fond rouge, utiliser `var(--bg)` pour le texte. Sur panneau sombre, utiliser `var(--red-text)` pour les petits textes rouges. Les bordures des squads conservent leur couleur. Aucun changement de structure, de logique ou de règlement. Cache de `sw.js` passé à `dfmm-contrastes-1`.
- **Essais** — 121 tests Node et 239 étapes sur 12 parcours Chromium réussis avec des membres fictifs, téléphone simulé et ordinateur.
- **À faire** — Claude Code relit, refait les essais avec les membres fictifs et fusionne après validation. Conserver aussi le bilan de la PR #110.
- **Questions pour Katana** — Aucune.

---

## 2026-12-14 — Codex — Six améliorations visuelles, téléphone en priorité

- **Fait** — Examen de six écrans à partir de `main` (`a729e7f`), branche `codex/ux-ui-relais-mobile`. Seul ce journal change. Captures Chromium avec des membres fictifs, sur téléphone simulé (380 × 800, complément à 360 × 800) et ordinateur (1280 × 900). Captures conservées hors du dépôt. Le classement vide a été observé sur téléphone et le classement publié sur ordinateur.
- **Tests** — Neuf fichiers de tests Node réussis et 127 étapes d’écran réussies sur 127 (community, connexion, agenda, discussions, administration et lot3a).

| Priorité et écran | Problème observé | Proposition pour les joueurs | Fichier à modifier plus tard | Logique à modifier |
|---|---|---|---|---|
| 1. Mon compte et Administration | Les badges « À REMPLIR » et les petits compteurs blancs sur rouge font 12 px. Leur contraste de 4,23 pour 1 est sous le seuil de 4,5 pour 1 pour ce texte. | Garder le fond rouge #E53935 et passer le texte à #080A0A (4,70 pour 1). Cela rend les demandes à traiter plus lisibles. | `index.html` — CSS de `#cm-dispo-etat .badge.r`, `.adm-rub .cpt` et `.adm-tabs a .cpt` | Non |
| 2. Discussions | « Supprimer » est accolé à l’heure dans un texte de 12 px avec très peu d’espace autour. | Séparer ce bouton de l’heure, lui donner une zone tactile de 44 px de haut et le laisser passer à la ligne sur écran étroit. | `index.html` — `.di-qui` et `.di-sup` | Non, mêmes droits et même action |
| 3. Classements | Sur téléphone, deux blocs annoncent l’absence de publication. Sur ordinateur, la période et le délai de réclamation se trouvent sous toutes les cartes. | Rapprocher les informations de publication du titre, avant les cartes. Présenter les précisions sur le premier classement dans le même groupe visuel, en gardant les textes. | `index.html` — position et style de `#cl-meta` près de `#cl-pub`, `.vide-cl` | Non, aucun calcul ni texte réglementaire modifié |
| 4. Accueil visiteur | Le logo de 190 px, le titre et les deux boutons occupent presque toute la première vue. Il faut défiler pour voir le prochain rendez-vous. | Essayer un logo de 140 px sans déformation et réduire les espaces verticaux sur téléphone. Garder les deux grands boutons et vérifier que le rendez-vous commence à apparaître. | `index.html` — `.hero .logo-full` et espacements de `.hero` | Non |
| 5. Agenda | À 380 px, les sept filtres de 40 px de haut occupent trois lignes, avec « Communauté » seul sur la dernière. | Équilibrer les lignes, garder les mots entiers et viser 44 px de hauteur. Vérifier que la première date reste visible sans défilement. | `index.html` — `.ag-filtres` et ses `.eq-chip` | Non, mêmes filtres et même ordre |
| 6. Connexion et recherche | L’œil du mot de passe et la loupe mesurent 40 × 40 px sur mobile, contre 44 px ou plus pour les champs. | Élargir leur zone tactile à 44 × 44 px sans grossir les icônes. Vérifier que le texte du champ et les commandes de l’en-tête restent visibles à 320 px. | `index.html` — `.cx-oeil`, `.cx-mdp input`, `.top-cherche` | Non, aucun changement de connexion |

- **À savoir pour Claude Code** — Aucun élément HTML déplacé, aucune classe ajoutée. Les six pistes utilisent les éléments existants. Pour une future PR visuelle, conserver les identifiants, les actions et les conditions d’affichage, puis actualiser `VERSION` dans `sw.js`. La PR documentaire #107 est antérieure aux consignes #108 et #109. Préserver les consignes actuelles de `main` lors de sa revue.
- **À faire** — Claude Code relit, relance les tests et fusionne cette PR documentaire. Après le choix de Katana, préparer une PR séparée pour une seule amélioration, avec comparaison avant/après sur téléphone et ordinateur.
- **Questions pour Katana** — Par quelle amélioration veux-tu commencer ? Je recommande la n° 1 pour rendre les petits textes plus lisibles sur deux écrans avec une modification CSS limitée.

## 2026-12-14 — Codex — Discussions, amélioration n° 2 de la PR #110

- **Fait** — Sur `codex/ux-ui-discussions`, « Supprimer » mesure au moins 44 px de haut, reste à droite à 12 px minimum de l’heure sur la même ligne et passe à la ligne si nécessaire. [Captures avant/après](discussions-avant-apres.png). Cache `dfmm-discussions-1` dans `sw.js`.
- **À savoir pour Claude Code** — Seul le CSS de `.di-qui` et `.di-sup` change dans `index.html`. Aucun changement de couleur, de balisage, de droits ou d’action. Les captures du fil sont identiques avec et sans le CSS de la PR #112 appliqué au nouveau rendu.
- **Tests** — 121 tests Node réussis. Discussions avec de faux membres, 15 étapes sur 15 avant et après. Contrôles Chromium à 320, 360, 380 et 1 280 px, sans débordement. Retour à la ligne observé à 320 px avec le badge Katana.
- **À faire** — Claude Code relit, teste et fusionne. Les PR #110 et #112 sont encore ouvertes au départ de `11f4cd2`. Conserver les entrées du relais et les contrastes de #112, puis vérifier que la dernière fusion utilise une nouvelle version du cache.

## 2026-12-14 — Codex — Accueil visiteur, proposition n° 4 de #110
- **Fait** — Sur la branche `codex/ux-ui-accueil-visiteur`, logo de 140 px de large à hauteur automatique et espaces réduits dans `index.html`. À 380 × 800, la carte du rendez-vous remonte de 794 à 655 px. À 360 × 740 et 320 × 640, il faut encore défiler. Comparatifs dans `docs/accueil-visiteur-380.png` et `docs/accueil-visiteur-1280.png`.
- **À savoir pour Claude Code** — CSS limité aux visiteurs jusqu’à 899 px via `body:not(.connecte)`. Les deux boutons gardent 54 px de haut sur téléphone. HTML, textes et logique inchangés. Cache `dfmm-accueil-visiteur-1` dans `sw.js`.
- **À faire** — Claude Code relit, teste et fusionne. Conserver les entrées du relais et les changements de #112, #114 et #115 lors de leur intégration, avec une version de cache distincte par livraison.
- **Questions pour Katana** — Aucune.

## 2026-12-14 — Claude Code — mise en place du relais
- **Fait** : ajout de `AGENTS.md` (consigne pour Codex) et de ce fichier.
- **À savoir pour l'autre** : Codex ouvre ses PR sans les fusionner ; Claude Code relit, relance les tests et fusionne (règle confirmée par Katana le 14/12/2026).
- **À faire** : Codex lit `AGENTS.md`, `CLAUDE.md` et ce fichier avant sa première session.
- **Questions pour Katana** : aucune.

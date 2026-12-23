# À faire — DFMM Community

Registre unique des tâches, problèmes, projets et envies de Katana. **Partagé par Claude Code et Codex** : le dépôt est notre seul lieu commun, puisque Codex ne lit pas le Drive. Il n'y a donc **pas de copie sur le Drive** : une seule liste, jamais deux versions qui se contredisent.

Dernier classement : 23/12/2026, par Claude Code.

## Consigne (Claude Code et Codex)

1. **Lire ce fichier au début de chaque session**, après `CLAUDE.md` (ou `AGENTS.md`).
2. **Ajouter tout de suite** chaque nouvelle tâche, chaque problème signalé par Katana ou un joueur, chaque idée ou envie, même lointaine : une ligne, avec sa note, à sa place dans le classement.
3. **Noter et classer soi-même** avec la grille ci-dessous. Katana n'a rien à noter. Il peut changer une note, et sa note prime alors.
4. **Tenir le fichier à jour dans la PR qui fait le travail** : statut « En cours » au démarrage, ligne déplacée dans « Fait récemment » à la fin, avec le numéro de PR.
5. **Reclasser à chaque session** les lignes dont la date approche : une échéance proche augmente l'urgence.
6. **Garder le fichier court** : une ligne par sujet. Le détail va dans la fiche du sujet (`docs/…`), dans la PR ou dans `docs/HISTORIQUE.md`. « Fait récemment » ne garde que 30 jours.
7. **Aucune donnée personnelle** : ni UID, ni pseudo du jeu, ni nom réel, ni secret.
8. Une tâche qui attend une réponse de Katana passe en statut « Attend Katana ». Ces questions lui sont posées **toutes ensemble**, en une seule fois.

## Grille de notation

| Critère | 3 | 2 | 1 |
|---|---|---|---|
| **U — Urgence** | à faire cette semaine, ou échéance à moins de 30 jours | ce mois-ci, ou échéance à moins de 90 jours | quand on aura le temps |
| **I — Importance** | bloque les joueurs, la sécurité, les données ou la ligue | améliore nettement le site ou le travail de Katana | confort, envie, finition |

**Score = U × I**, donc 1, 2, 3, 4, 6 ou 9.
- **P1** (score 6 ou 9) : à faire en premier.
- **P2** (score 3 ou 4) : ensuite.
- **P3** (score 1 ou 2) : plus tard.

À score égal : d'abord la date la plus proche, ensuite le plus petit **effort** (**S** = moins d'une session, **M** = une ou deux sessions, **L** = plusieurs sessions).

**Qui** : CC = Claude Code · CX = Codex · K = Katana.

**Statut** : À faire · En cours · Attend Katana · Bloqué (par quoi) · Récurrent.

## P1 — à faire en premier

| Tâche | U | I | Score | Effort | Qui | Statut | Échéance / lien |
|---|---|---|---|---|---|---|---|
| **Essai en mode avion** de l'affichage immédiat hors connexion | 3 | 3 | 9 | S | K | Attend Katana | [Fiche](appdroid-dfmm.md), section 10 bis |
| **Audit complet du site**, d'une seule traite, corrections comprises (demande de Katana du 22/12/2026) | 3 | 3 | 9 | L | CC | Refonte du briefing terminée : à lancer par Katana (message à copier dans le plan) | Date à refixer selon l'avancement. [Plan](AUDIT-PLAN.md), section 4 |
| **Audit complet de l'application Android**, d'une seule traite, corrections comprises (demande de Katana du 22/12/2026) | 3 | 3 | 9 | L | CC | À lancer par Katana après l'audit du site | Date à refixer selon l'avancement. [Plan](AUDIT-PLAN.md), section 5 |
| **Briefing, essais sur téléphone après la refonte** : séance programmée pour demain puis heure modifiée, vue depuis un second appareil ; trois membres invités en deux recherches ; main levée à deux appareils ; traceur et icônes | 3 | 2 | 6 | S | K | À faire | [Détail](HISTORIQUE.md#briefing-refonte-8) |
| **Classement provisoire du 27/12/2026** (coupure le samedi 26/12 à 16 h) : publication sur le site, puis texte de la ligne 24 de « File de publication » à compléter | 3 | 2 | 6 | S | K + CC | À faire | 27/12/2026 |
| Supprimer la publication Facebook du 23/12 à 12 h (ancienne affiche, 16 h 00), si ce n'est pas déjà fait : la correction est en ligne | 3 | 2 | 6 | S | K | À faire | Dès que possible |
| Clans : chaque chef complète sa fiche (tag, logo, date de fondation), puis annonce Facebook | 3 | 2 | 6 | S | K | À faire | Corrections de la session 1 en ligne, [la fiche](CLAN-CORRECTIONS.md) |
| Lien du site ouvert dans Facebook Lite : alerte « site non sécurisé » sans bouton pour continuer (le site est bien en HTTPS) | 3 | 2 | 6 | S | K | Attend Katana | Essai dans Chrome, puis capture de l'alerte et modèle du téléphone |
| Publier les résultats de la rencontre contre 7G (décocher d'abord « Publier cette manche » pour la manche jouée avec un étranger, puis « Publier les résultats »), puis, si voulu, brouillon Facebook avec l'affiche | 3 | 2 | 6 | S | K | À faire | Chemin de clics : PR 308 |
| Préparer la fin de la saison Aurora (passage de saison, classements de fin) | 2 | 3 | 6 | M | CC | À faire | Le 21/01/2027 (date non confirmée) |
| Surveiller la première vraie inscription avec le code par e-mail (code reçu, puis confirmé dans « Mon compte ») | 2 | 3 | 6 | S | CC | Récurrent | Limite Gmail : 100 e-mails par jour |
| Classement provisoire tous les 14 jours (coupure le samedi à 16 h), avec le premier usage de « Vérifier les pseudos (volsever) » | 2 | 3 | 6 | S | CC + K | Récurrent | Prochaine coupure |
| Sauvegarde hebdomadaire (Administration > Sauvegarde) : Supabase gratuit n'a pas de sauvegarde automatique | 2 | 3 | 6 | S | K | Récurrent | Chaque semaine |

## P2 — ensuite

| Tâche | U | I | Score | Effort | Qui | Statut | Échéance / lien |
|---|---|---|---|---|---|---|---|
| Reste de la cagnotte LEAGUE UV ajouté à la saison d'après (décision du 22/12/2026, déjà au règlement) : calcul du report et textes de la page Cagnotte, qui disent encore « rendu à la communauté » (vrai pour Aurora seulement) | 1 | 3 | 3 | S | CC | À faire, avec le passage de saison | Textes au début de la saison qui suit Aurora, report avant sa fin |
| Mettre à jour les textes des notifications (écrits fin novembre, quand elles ne servaient qu'à la LEAGUE UV) : essai en « DFMM Community — essai », revoir les titres des autres sujets (rappels de match, discussions, Mon compte) selon le nom officiel | 2 | 2 | 4 | S | CC | À faire (demande de Katana du 21/12/2026) | Fonction `rappels_matchs_dus` (dernière version : migration 0025), sujets de 0054 et 0057 ; une migration |
| Renouveler la connexion Facebook de Make (dernier renouvellement le 21/12/2026) | 1 | 3 | 3 | S | K | À faire | Vers le 15/02/2027 (environ 60 jours) |
| Code à 6 chiffres dans l'e-mail « Mot de passe oublié » (en plus du bouton), à taper dans le site ou l'application sans changer d'appli : script Gmail à recoller par Katana (Deploy > Manage deployments > Edit > New version) | 1 | 2 | 2 | S | CC + K | À faire (proposé le 20/12/2026) | — |
| Brancher les quatre totaux publics de l’accueil (bloc masqué, nombre de clans reconnus déjà affiché séparément) | 2 | 2 | 4 | S | CC | Attend Katana | Quels statuts et quelles activités compter ? [Fiche](ACCUEIL-DFMM.md) |
| Pastilles rouges « nouveau » : essai sur téléphone | 2 | 2 | 4 | S | K | À faire | [Plan](PASTILLES-PLAN.md) |
| Rappels Facebook des matchs du 06/01 au 20/01/2027 à ajouter dans la file : affiches prêtes (Ascension, Lignes de tranchées, Accident de train, Faille, Craqué), carte à vérifier quand la date apparaît dans le calendrier du site | 2 | 2 | 4 | S | CC | À faire | Avant le 05/01/2027 |
| Essai `bulle-apk` : l'étape « Première fois : explication de l'icône de bulle » échoue (11 étapes sur 12, relancé le 23/12/2026), déjà avant les pastilles ; trouver si c'est l'essai ou l'application | 2 | 2 | 4 | S | CC | À faire, au plus tard pendant l'audit de l'application | `tests/e2e/bulle-apk.e2e.js` |
| Vérifier la réception des notifications sur un vrai téléphone (« Envoyer un essai ») | 2 | 2 | 4 | S | K | À faire | |
| Application Android : bulles et notifications des discussions **comme Messenger** (plan en 4 étapes accepté par Katana le 22/12/2026 : apparence et sonnerie, vrai message, rapidité, design) ; étapes 1 à 3 **avant** la publication de l'application | 2 | 2 | 4 | L | CC ou CX | Étape 1 : bulle carrée gardée, sonnerie prête dans le code ; petit rond laissé, pastille rouge codée (0094) ; sonnerie validée ; pastille et sonnerie essayées avec succès ; étape 3 codée (0095, instantané et vibreur), attend l'essai de Katana ; reste l'étape 2 ; textes du chapitre 13 validés le 22/12/2026 | [Plan](BULLE-ANDROID-PLAN.md) |
| Guide PDF avant la prochaine saison | 2 | 2 | 4 | M | CC | À faire | Avant le 21/01/2027 |
| Suivre le premier vrai match libre (lecture dans claude.ai, puis validation) | 1 | 3 | 3 | S | CC + K | À faire | Au premier match libre |
| Essayer avec un vrai joueur l'effacement des données et le changement de pseudo | 1 | 3 | 3 | S | CC + K | À faire | Jamais essayés |
| Rencontres en vrai : règle pour les mineurs | 1 | 3 | 3 | S | K | Attend Katana | Avant la première rencontre en vrai |
| Priorité Facebook 3 : vérification automatique des codes d'inscription envoyés par Messenger | 1 | 3 | 3 | L | CC | À faire | Autorisations Meta à vérifier d'abord |
| Briefing : ajouter les artilleries et autres icônes manquantes (Cartes et phases > « Modifier les icônes ») | 2 | 2 | 4 | S | K | À faire, à son rythme | [Plan](CARTES-OFFICIELLES-PLAN.md), section 9 |

## P3 — plus tard

| Tâche | U | I | Score | Effort | Qui | Statut | Échéance / lien |
|---|---|---|---|---|---|---|---|
| Nom de domaine **dfmmcommunity.com** chez Cloudflare (environ 10,5 $ par an, carte Visa ou PayPal), puis déplacement du site | 1 | 2 | 2 | M | K + CC | Attend Katana | Reprise quand Katana le dira, pas pendant la fin de saison. [Fiche](PROPRIETE-DFMM.md) |
| Logo du maki : accord écrit de son auteur s'il ne s'agit pas de Katana (avant tout dépôt de marque) | 1 | 2 | 2 | S | K | Attend Katana | [Fiche](PROPRIETE-DFMM.md) |
| Déposer la marque « DFMM Community » et le logo à l'OMAPI (sans « Delta Force ») | 1 | 2 | 2 | M | K | Attend Katana | Frais à vérifier. [Fiche](PROPRIETE-DFMM.md) |
| Association déclarée comme propriétaire juridique de DFMM Community | 1 | 2 | 2 | L | K | Attend Katana | [Fiche](PROPRIETE-DFMM.md) |
| Search Console : relevés J30, J60, J90 et statut du sitemap (« Couldn't fetch » le 21/12/2026, fichier pourtant correct) | 2 | 1 | 2 | S | K | Récurrent | `SEO-DFMM.md` · J1 fait le 21/12/2026 · J30 vers le 17/01/2027 |
| Tester une page `e/<n°>.html` dans « Test des résultats enrichis » de Google | 2 | 1 | 2 | S | CC | À faire | Après le premier événement publié |
| Application Android, test pilote et publication (sessions 1 à 13 faites, session 14 préparée le 20/12/2026) | 1 | 2 | 2 | L | CC + CX | Attend Katana (ordre : fiche, section 20) : étapes 1 à 3 du [plan des bulles](BULLE-ANDROID-PLAN.md) **avant** la publication (décision du 22/12/2026) ; Firebase **avant** la publication (décision du 20/12/2026) ; clé et deux secrets faits le 21/12/2026 ; Firebase fait le 21/12/2026 (APK signé 1.0.604, notification d'essai reçue) ; essais (fiche, sections 12, 14 — bulles : notification reçue le 21/12/2026, bulle pas encore essayée (icône à toucher), essai à refaire — et 15, dont la comparaison avec CPU-X) ; valeurs de deux autres téléphones (dont un ancien) et essai de la note (section 17) ; textes de l'annonce validés le 20/12/2026 ; après l'APK signé, réglage « apk_annonce » à oui ; test pilote avec l'APK d'essai (textes validés, Firebase après le test, « apk_lien » réglé) : recruter 5 à 10 membres, envoyer le message de recrutement ; puis corrections et session 14 | [Fiche](appdroid-dfmm.md) |
| Site : inviter les visiteurs à télécharger l'application Android (APK), à la place de l'ancien raccourci retiré le 20/12/2026 | 1 | 2 | 2 | S | CC | Fait (session 12, éteint, textes validés) : attend l'APK signé, puis « apk_annonce » à oui | [Fiche](appdroid-dfmm.md) |
| Application Android : compte développeur Google à 25 $ (refusé le 20/12/2026, confirmé en session 14 : étape de 2027 expliquée dans la page d'aide) | 1 | 2 | 2 | S | K | Attend Katana | À reposer avant la session 14 ou avant 2027. [Fiche](appdroid-dfmm.md), section 4 |
| Retirer de nouveau l'invitation au raccourci (remise le 21/12/2026) quand l'APK signé est publié et `apk_annonce` mis à oui | 1 | 1 | 1 | S | CC | À faire à la publication de l'APK signé | [Fiche](appdroid-dfmm.md), section 20 |
| Modèle « classement provisoire » (`docs/prompts/affiche-classement-provisoire.md`) : remplacer le raccourci (retiré) par l'application Android | 2 | 1 | 1 | S | CC | À faire à la publication de l'APK signé | [Fiche](appdroid-dfmm.md), section 20 |
| Bulle de discussion comme Messenger, sur le site (étapes 1, 3 et 4 : bulle du site, messages privés, finitions) | 1 | 2 | 2 | M | CC | Attend Katana (décisions de la fiche) | [Fiche](bulle-discussion.md) |
| Priorités Facebook 2, 4, 5, 6 et 7 (publication depuis l'administration, assistant Messenger, statistiques, réponses aux commentaires, connexion avec Facebook) | 1 | 2 | 2 | L | CC | À faire | Dans cet ordre ; autorisations Meta |
| Rencontres en vrai : accompagnants | 1 | 2 | 2 | S | K | Attend Katana | |
| Mesurer le forfait mobile d'un briefing de 30 minutes avec la carte | 1 | 2 | 2 | S | K | À faire | [Bilan](HISTORIQUE.md#bilan-briefing) |
| Lecture complète des captures | 1 | 2 | 2 | M | CC | À faire | |
| Alertes sur le téléphone de Katana | 1 | 2 | 2 | M | CC | À faire | |
| Stockage Supabase : déplacer les captures avant que le quota de 1 Go soit plein (environ 9 Mo utilisés le 19/12/2026) | 1 | 2 | 2 | M | CC | À faire | Revérifier chaque mois |
| Dépôt de preuve à l'OMDA (règlement, textes, logo) | 1 | 1 | 1 | S | K | À faire | [Fiche](PROPRIETE-DFMM.md) |
| Retrouver les originaux des cinq visuels de l'accueil et les ranger dans le Drive | 1 | 1 | 1 | S | K | À faire | [Fiche](ACCUEIL-DFMM.md) |
| Administration en cartes à l'intérieur des onglets | 1 | 1 | 1 | M | CX | Attend Katana | Seulement si Katana le veut |

## Fait récemment (30 jours)

| Date | Tâche | PR |
|---|---|---|
| 23/12/2026 | [Pastilles rouges « nouveau »](PASTILLES-PLAN.md) sur les onglets et leurs éléments (Discussions, Agenda, Équipe, Classements). Sans migration. | 418 |
| 23/12/2026 | [Refonte du briefing](HISTORIQUE.md#briefing-refonte-8), session 8 · Séances programmées, invitations par lot, contrôle général : refonte terminée. Migration 0106. | 415 |
| 23/12/2026 | [Refonte du briefing](HISTORIQUE.md#briefing-refonte-7), session 7 · « Modifier les icônes » en plein écran, recherche, réglages à côté de la carte, travail protégé. Sans migration. | 413 |
| 23/12/2026 | [Refonte du briefing](HISTORIQUE.md#briefing-refonte-6), session 6 · Recherche dans « Cartes et phases », traceur des phases en plein écran, travail protégé. Migration 0105. | 412 |
| 23/12/2026 | [Refonte du briefing](HISTORIQUE.md#briefing-refonte-5), session 5 · Main levée des spectateurs, droits de la voix appliqués pendant l'appel. Migration 0104. | 411 |
| 23/12/2026 | [Refonte du briefing](HISTORIQUE.md#briefing-refonte-4), session 4 · Plans privés préparés à l'avance, montrés phase par phase, dessins de l'hôte gardés avant la fermeture. Migration 0103. | 410 |
| 23/12/2026 | [Refonte du briefing](HISTORIQUE.md#briefing-refonte-3), session 3 · Dessins gardés par phase et par carte, deux effacements, envoi perdu renvoyé sans doublon. Migration 0102. | 409 |
| 22/12/2026 | [Refonte du briefing](HISTORIQUE.md#briefing-refonte-2), session 2 · Couches, véhicules à déployer, crédits, participants, voix et pastille refaits. Sans migration. | 408 |
| 22/12/2026 | [Refonte du briefing](HISTORIQUE.md#briefing-refonte-1), session 1 · Carte dès l'entrée, commandes en bas, noms de phases lisibles, messages hors de la carte, carte gardée en cas de coupure. Sans migration. | 407 |
| 22/12/2026 | Refonte du briefing : plan de ChatGPT relu, corrigé et divisé en 8 sessions. Aucun code. | 403, 404 |
| 22/12/2026 | Briefing : page « Modifier les icônes », pour ajouter, déplacer ou retirer une icône sur chaque carte. Migration 0101. | — |
| 22/12/2026 | Cartes officielles, session 3 · Phase « Occupation » sur 14 cartes, ménage (outil « Objets », listes vides), contrôle général sans écart : **projet terminé**. Sans migration. | 399 |
| 22/12/2026 | Cartes officielles, session 2 · Icônes de chaque phase, véhicules à déployer et crédit dans la salle de briefing, sur les 15 cartes. Sans migration. | 398 |
| 22/12/2026 | Cartes officielles, session 1 · Données des 15 cartes (icônes, véhicules, occupation), 0 écart avec l'outil officiel. Rien de visible. | 396 |
| 22/12/2026 | Briefing, zones TacForce Hub, session 5 · Contrôle général : 15 cartes et 56 phases sans écart, dans la vraie base aussi, zones terminées et plan des icônes. Notes seulement. | 363 |
| 22/12/2026 | Alias stable : 1 ticket pour le changer soi-même, puis demande à l'administration ; alias ressemblants refusés ; règles expliquées aux joueurs. Migrations 0099 et 0100. | 392, 393 |
| 22/12/2026 | Règle : un pseudo mis à jour l'est partout (équipe nationale, rencontres, classements publiés, statistiques). Migration 0097. | — |
| 22/12/2026 | Hors connexion : tous les onglets affichés tout de suite (21 s avant), contenu téléchargé dès l'ouverture. Sans migration. | 384 |
| 22/12/2026 | Tout lisible hors connexion, même les pages jamais ouvertes ; dans l'application, le membre reste toujours connecté. Migration 0093. | 381 |
| 22/12/2026 | Administration, rubrique « Clans » : liste, créations, défis à trancher et réglages réunis, sortis de « Mon compte » et de Paramètres. Sans migration. | 378, 379 |
| 22/12/2026 | Bouton « Vérifier le pseudo » sur la fiche d'un membre, compté dans la rotation quotidienne. Migration 0091. | — |
| 22/12/2026 | Deux dons séparés : LEAGUE UV (lots) et communauté (utilisation libre par l'administration, noms publics sans montants). Migration 0092. | 376 |
| 22/12/2026 | Mon compte rangé par activité (Mon profil, Communauté, LEAGUE UV, Soutenir), une ligne par sujet ; les matchs libres ont leur page `#compte-matchs-libres`. Sans migration. | 374 |
| 22/12/2026 | [Refonte des clans](REFONTE-CLAN.md), étape 4 et dernière · Contrôles à 320, 380 et 1 280 px, fenêtre vidée à la déconnexion, titres longs, menu Android, logos illisibles. Sans migration. | 372 |
| 22/12/2026 | [Refonte des clans](REFONTE-CLAN.md), étape 3 · Carte « Mon clan » dans Mon compte, espace « Mon clan » ou « Mon espace », panneau « Gestion », historique privé des amicaux réservé à l'espace du clan. Sans migration. | 371 |
| 22/12/2026 | [Refonte des clans](REFONTE-CLAN.md), étape 2 · Chef et vice-chefs sur la fiche pour les inscrits validés, couleur du clan, candidature protégée de la double touche, chapitre 13 validé. Migration 0090. | 369 |
| 22/12/2026 | [Refonte des clans](REFONTE-CLAN.md), étape 1 · Page « Clans » ouverte aux visiteurs (nom, logo, recrutement), recherche et filtres, fiche sur une vraie page, chapitre 13 validé. Migration 0089. | 367 |
| 22/12/2026 | Briefing, zones TacForce Hub, session 4 · Monument, Aftershock, Akh Canal, Coliseum, The Mog et Zenith Port (fond ajouté) : les 15 cartes sont en ligne. Sans migration. | 362 |
| 22/12/2026 | Briefing, zones TacForce Hub, session 3 · Trainwreck, Fault, Threshold, Shafted et Knife Edge, liste « Cartes et phases » allégée. Sans migration. | 361 |
| 22/12/2026 | Briefing, zones TacForce Hub, session 2 · Affichage fidèle, carte Ascension, couche d'icônes vide, crédit complété. Sans migration. | 359 |
| 22/12/2026 | Administration, priorités 5 à 8 (fin de la liste de Katana du 17/12) · urgences et semaine sur téléphone, anomalies des classements, recherche et périodes du journal, comparaison ligne par ligne avec la capture. Sans migration. | 357 |
| 22/12/2026 | Clans, corrections de l'audit final, session 3 · Annulation d'une invitation et alerte à l'acceptation, limites par 24 h, fonctions regroupées, essais d'écran lancés par GitHub. Migration 0088. | 355 |
| 22/12/2026 | Clans, corrections de l'audit final, session 2 · Annulation d'un défi, discussion du litige et appel, départ pendant une suspension, bannissements de l'administration. Migration 0087. | 352 |
| 22/12/2026 | Clans, corrections de l'audit final, session 1 · Alertes à Katana, retrait et annulation d'une création, 8 joueurs disponibles exigés, défis passés, durées en jours. Migration 0086. | 351 |
| 22/12/2026 | [Clans, lancement A à J](CLAN-PLAN.md) · Chapitre 13 validé, accès du chef, effacement et ouverture aux inscrits. Migration 0085. | 347 |
| 22/12/2026 | Clans, contrôle 3 de F à I par Claude Code · matchs des affiliés sans date d'arrivée, relais du chef et garde-fous des défis. Migration 0084. | 346 |
| 22/12/2026 | Clans, session I · Performances privées et fiche chiffrée. Migration 0083. | 344 |
| 21/12/2026 | Clans, session H · Défis, amicaux et discussion commune des chefs et vice-chefs. Migration 0082. | 342 |
| 21/12/2026 | Équipe nationale : case « Publier cette manche » et total des manches gagnées (migration 0081) | — |
| 21/12/2026 | Connexion Facebook de Make renouvelée par Katana (à refaire vers le 15/02/2027) | — |
| 21/12/2026 | Application Android : « Ouvrir en bulle » (bouton « Bulle » en haut d'une discussion, module natif `DfmmBulle`), idée de Katana. Sans migration. | — |
| 21/12/2026 | Notifications des discussions : une alerte à chaque nouveau message (plus de pause de 15 minutes), demande de Katana pendant l'essai des bulles. Migration 0078 (exécutée par le workflow à la fusion). | — |
| 21/12/2026 | Clans, session G · Espace privé : trois discussions par clan, « Disponible pour jouer maintenant ». Migration 0080. | 338 |
| 21/12/2026 | Clans, session F · Annuaires, préférences et logos des classements et profils. Migration 0079. | 334 |
| 21/12/2026 | Application Android : Firebase en service (projet, deux secrets), APK signé 1.0.604, notification d'essai reçue | — |
| 21/12/2026 | Clans, contrôle 2 de B à E par Claude Code · chef seul autorisé à partir, création validable malgré un joueur indisponible. Migration 0077. | 331 |
| 21/12/2026 | Clans, session E · Départs, exclusions, bannissements et parcours. Migration 0076 exécutée. | 327 |
| 21/12/2026 | Application Android : clé définitive et secrets placés par Katana, premier APK signé 1.0.602 construit | — |
| 21/12/2026 | Clans, session D · Candidatures et invitations. Migration 0075 exécutée. | 324 |
| 21/12/2026 | Search Console : quatre pages vérifiées, relevé J1 (1 clic, 4 impressions, position 5,75) | — |
| 21/12/2026 | Clans, session C · Création, confirmations, fondateurs et examen par Katana. Migration 0074 exécutée. | 321 |
| 21/12/2026 | Clans, session B · Rôles, intérim, recrues, fondateurs et demandes à Katana. Migration 0073 exécutée. | 319 |
| 21/12/2026 | Équipe nationale, session 2 : page publique de la rencontre (« Victoire », manches, lignes par ordre alphabétique, détail d'un joueur), « Rencontres jouées », rencontres sur chaque fiche, affiche de chaque manche sans chiffres, carte « Dernière victoire » de l'accueil (14 jours, réglable), bouton « Publier les résultats », deux lignes du chapitre 13 validées par Katana (migration 0070) | 308 |
| 20/12/2026 | Récupération du compte simplifiée : un seul champ de mot de passe avec l'œil, faute de frappe dans l'adresse corrigée en un appui, « déjà demandé » annoncé, 3 demandes par adresse en 24 h (10 par connexion, 30 pour le site), lien et message Messenger en un appui depuis la fiche d'un membre | 296 |
| 20/12/2026 | Lien « Choisir un nouveau mot de passe » : plus usé par le robot de Gmail ni par l'aperçu de Messenger (jeton utilisé seulement à « Enregistrer »), bouton « Recevoir un nouveau lien » sur l'écran « lien plus valable » | 295 |
| 20/12/2026 | Application Android, session 13 : écran « Test de l'application » et kit du test pilote (sans migration) | — |
| 20/12/2026 | Application Android, session 12 : annonce sur le site, éteinte en attendant Katana (migration 0067) | — |
| 20/12/2026 | Application Android, session 8 bis : bulles de discussion Android (sans migration) | — |
| 20/12/2026 | Application Android, session 8 : notifications par Firebase (migration 0064) | PR 281 |
| 20/12/2026 | Application Android, session 7 : mise à jour sans réinstaller (seuls les fichiers changés sont téléchargés) | — |
| 21/12/2026 | Invitation à installer le raccourci remise sur le site, à l'identique (jamais dans l'APK), tant que l'APK n'est pas finalisé | — |
| 20/12/2026 | Plus de proposition d'installer le raccourci (site et application) ; onglets déjà ouverts réaffichés tout de suite, mis à jour en arrière-plan | — |
| 20/12/2026 | Vérification automatique des pseudos chez volsever : 10 joueurs par jour par ordre de matricule, retour au début en fin de liste, migration 0063 | — |
| 20/12/2026 | Liste des joueurs dans Discussions (membres seulement, pseudos à copier, UID au choix du joueur), migration 0062 | — |
| 20/12/2026 | Sondage des disponibilités : réponse libre à la question 2 (obstacles), migration 0061 | 266 |
| 20/12/2026 | Sondage des disponibilités : question 3 (préavis) à choix multiple, avec réponse libre, migration 0060 | 265 |
| 20/12/2026 | Réactions aux messages des discussions (🤣 🫡 😡 🔥 🍻 ♥️ 🙏), migration 0059 | 264 |
| 19/12/2026 | Propriété du site : mention « © 2026 DFMM Community », page « Mentions légales », fichier `LICENSE` (tous droits réservés) | 261 |
| 19/12/2026 | Mot de passe oublié : un envoi raté ne compte plus dans la limite (migration 0058) | — |
| 19/12/2026 | Inscriptions à vérifier en dossiers repliés (détail au clic, « À traiter » puis « Précisions demandées ») | 260 |
| 19/12/2026 | Notifications des discussions générales (migration 0057) | — |
| 18/12/2026 | Mot de passe oublié en libre-service (migration 0056) | — |
| 18/12/2026 | Sanctions regroupées par joueur dans Administration | 243 |

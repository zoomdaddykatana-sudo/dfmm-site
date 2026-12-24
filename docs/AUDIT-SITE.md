# Audit du site DFMM Community, 23/12/2026

Audit seulement : **rien n'a été corrigé** (consigne de Katana). Plan suivi : [AUDIT-PLAN.md](AUDIT-PLAN.md), sections 2, 3, 4 et 6. Essais sur la base imitée ; la vraie base a seulement été lue (catalogue, conseillers, journaux, nombres).

## Résumé pour Katana

- **0 critique, 0 élevé, 7 moyens, 10 faibles, 12 pour information.**
- Le site est solide : droits d'accès, calculs des classements et des lots, et protection des textes sont bons.
- Les plus utiles à corriger : la page publique qui annonce le samedi au lieu du dimanche, les messages trompeurs sans Internet, et les matchs annoncés après la fin de la saison.
- Rien n'a été modifié. Les questions sont en bas de page.

## Avancement

| Bloc | État |
|---|---|
| S1. Base et droits | Fait |
| S2. Fonctions et serveur | Fait |
| S3. Sécurité des pages | Fait |
| S4. Compte | Fait |
| S5. Règles de la ligue | Fait |
| S6. Écrans | Fait |
| S7. Clans | Fait |
| S8. Vitesse | Fait |
| S9. Accessibilité et textes | Fait |
| S10. Données personnelles | Fait |
| S11. Fonctionnement | Fait |

## Problèmes trouvés

| N° | Gravité | Bloc | Où | Ce qui arrive au joueur | Preuve | Correction proposée | Effort |
|---|---|---|---|---|---|---|---|
| 1 | Moyenne | S1, S7 | `appliquer_retrait`, `sanctionner` (base), aucun déclencheur sur `membres.statut` | Un joueur retiré ou exclu de DFMM reste dans son clan : il compte dans l'effectif et reste dans la liste. Un vice-chef exclu bloque une des deux places. Le clan d'un chef retiré n'a plus de responsable. Il ne peut pas partir lui-même. | Essai sur la base imitée (aucun cas en vrai aujourd'hui : 0) | Au retrait ou à l'exclusion, clôturer l'affiliation et lancer la procédure « clan sans chef » (question 1) | M |
| 2 | Moyenne | S4 | `seConnecter`, `js/app.js` | Sans Internet (ou après trop d'essais), la connexion répond « e-mail ou mot de passe incorrect » : le joueur croit avoir perdu son mot de passe. Même défaut au changement de mot de passe. | Essai avec la vraie bibliothèque et le réseau coupé | Lire le type d'erreur : message « pas d'Internet », « trop d'essais » ou « incorrect » | S |
| 3 | Moyenne | S4 | `changerMdp`, `js/app.js` | Si Internet coupe pendant l'enregistrement du nouveau mot de passe, le site dit que le lien a déjà servi et l'oublie, alors qu'il est encore valable. Le joueur use une de ses 3 demandes par jour. | Même essai | Garder le jeton quand l'erreur vient du réseau et proposer « Réessayer » | S |
| 14 | Moyenne | S5 | `calendrier_preparer` (base) | Le calendrier continue d'annoncer des matchs après la fin de la saison. Aurora finit le 21/01/2027 : le match du dimanche 24/01 sera annoncé dès la mi-janvier, alors qu'un match terminé après la fin est refusé. | Essai sur la base imitée : 3 dates sur 4 annoncées après la fin | Ne plus créer de date après la fin de la saison active et afficher « reprise à la prochaine saison » (question 3) | S |
| 15 | Moyenne | S11 | `league-uv.html` (page publique, visible sur Google) | La page annonce les matchs « le mercredi et le samedi ». Le vrai calendrier est mercredi et dimanche : un joueur peut venir le mauvais jour. | Page en ligne lue le 23/12/2026 | Corriger le jour, ou renvoyer à l'agenda pour ne plus avoir à le changer | S |
| 16 | Moyenne | S8 | `index.html`, écran de démarrage | À la première visite sur un réseau lent, l'écran reste noir environ 7,6 secondes, sans aucun signe de chargement. Un nouveau joueur venu de Facebook peut croire le site en panne. Les visites suivantes sont rapides (0,3 s). | Mesure : réseau à 700 kb/s, téléphone simulé 4 fois plus lent, 575 Ko, 24 fichiers ; capture entièrement noire | Afficher tout de suite un petit « Chargement… » dessiné sans image, puis réduire `js/app.js` (267 Ko compressés), par exemple en chargeant l'administration et le briefing à la demande | S, puis L |
| 17 | Moyenne | S11 | Sauvegarde hebdomadaire | La sauvegarde se recharge bien, mais aucune procédure de restauration n'est écrite. Les comptes de connexion et les images n'y sont pas : après une perte de la base, chaque joueur devrait refaire un mot de passe. | Restauration essayée en local : 90 tables, 0 erreur, 0 ligne perdue ; 14 compteurs à recaler ; tous les comptes de connexion manquants | Écrire la procédure et un outil de restauration testé ; copier aussi les images de temps en temps (question 4) | M |
| 4 | Faible | S2 | `effacer-donnees` et `js/app.js:3876` | Si la suppression des captures ou du compte échoue, la demande est déjà « acceptée » : elle ne peut pas être relancée et l'échec des fichiers n'est pas annoncé à Katana. | Lecture du code | Annoncer l'échec et permettre de relancer | S |
| 5 | Faible | S2 | `inscription` | Un mot de passe de plus de 72 caractères donne « Inscription impossible pour le moment ». | À confirmer | Refuser clairement au-delà de 72 caractères | S |
| 6 | Faible | S7 | Discussion de litige entre clans | L'auteur peut supprimer ses messages avant que Katana ne lise le litige. | Essai sur la base imitée | Bloquer la suppression dans une discussion de litige (question 2) | S |
| 7 | Faible | S7 | Invitations de clan | Limite par joueur et par clan, mais aucun plafond total par responsable : un chef peut inviter tous les joueurs du site. | Lecture de la fonction | Ajouter un plafond réglable par 24 h | S |
| 13 | Faible | S2 à S4 | Six points | Point de sécurité, voir Drive (aucun n'est critique ni élevé). | Voir Drive | Voir Drive | S à M |
| 18 | Faible | S10 | Chapitre 13, « Pourquoi » | Le texte dit qu'un seul e-mail peut être envoyé (le code). Le site envoie aussi le lien « Mot de passe oublié ». | Texte comparé à la fonction `mdp-oublie` | Ajouter cet e-mail au texte (question 5) | S |
| 19 | Faible | S10 | `reserver_essai_inscription`, `declarer_don`, `reserver_mdp_oubli` | Le chapitre 13 promet l'effacement de l'empreinte de connexion après 24 h. Elle part seulement à la demande suivante, et après 2 jours pour le mot de passe oublié. Le texte ne cite pas non plus cette empreinte pour les dons et le mot de passe oublié. | Nombres lus dans la vraie base : 4 empreintes d'inscription, 1 de don et 6 de mot de passe oublié ont plus de 24 h | Nettoyage automatique chaque heure, et texte complété (question 5) | S |
| 20 | Faible | S10 | `effacer_donnees_membre` | Après un effacement, les anciens alias sont supprimés, mais l'alias actuel et les notifications du joueur restent en base. Le texte ne le dit pas. | Effacement complet essayé sur la base imitée | Vider l'alias et les notifications, ou l'écrire dans le chapitre 13 (question 6) | S |
| 21 | Faible | S9 | Liens « ‹ Retour », « ‹ Mon compte », « Tout voir », titres de rubrique de l'administration | Zones d'appui de 18 à 22 px de haut : faciles à rater au doigt (24 px au minimum, 44 px conseillés). | Mesure sur tous les écrans | Agrandir la zone d'appui sans changer le dessin | S |
| 22 | Faible | S11 | `telechargerSauvegarde`, `js/app.js` | Lecture par paquets de 1 000 sans ordre fixé : au-delà de 1 000 lignes dans une table, une ligne pourrait manquer ou être en double. Aucune table n'a encore 600 lignes. | À confirmer (lecture du code) | Fixer l'ordre de lecture et comparer le nombre de lignes | S |
| 8 | Info | S1 | 13 clés étrangères sans index, `clan_historique` et `clan_anciens` sans clé primaire | Rien aujourd'hui ; ralentissement possible plus tard. | Conseiller Supabase | Ajouter index et clés | S |
| 9 | Info | S1 | `supabase/tests/` | 11 anciens tests ne passent plus sur la base finale (changements voulus) et le test 0020 échoue après 23 h 20. | Tests lancés | Les mettre à jour ou les marquer « historiques » | M |
| 10 | Info | S2 | Workflows | Base, fonctions et site sont publiés en même temps, sans ordre garanti. | Lecture des workflows | Publier la base, puis les fonctions, puis le site | M |
| 11 | Info | S3 | `sw.js` | Chaque adresse avec « ?… » garde une copie de page en plus (place perdue sur le téléphone). | Lecture du code | Ignorer la partie après « ? » | S |
| 12 | Info | S3 | Pages secondaires (`rejoindre-dfmm`, etc.) | Pas de CSP, mais aucun script actif. | Lecture | Ajouter la même CSP | S |
| 23 | Info | S11 | Administration > Sauvegarde, « Stockage des images » | Le total oublie les logos des clans et les cartes du briefing (environ 0,8 Mo sur 9,5 Mo aujourd'hui). | Lecture du code et nombres de la vraie base | Additionner tous les dossiers | S |
| 24 | Info | S6 | Message bref en bas de l'écran (`.toast`) | Pendant quelques secondes, il recouvre le bouton placé dessous et bloque l'appui (exemple : « Postuler »). | Vu pendant l'essai des clans | Laisser passer l'appui à travers le message | S |
| 25 | Info | S9 | Textes du site | Le tutoiement et le vouvoiement sont mélangés, parfois sur le même parcours. | Environ 220 passages en « tu » et 250 mots en « vous » | Choisir une règle (question 7) | M |
| 26 | Info | S8 | Démarrage d'un membre connecté | 33 lectures de la base à la première ouverture, dont plusieurs répétées (actualités 3 fois, membre, notifications et messages 2 fois). | Comptage sur la fausse base | Garder la première réponse | M |
| 27 | Info | S5 | Cahier des règles, section 12 | Le cahier est en retard sur le site : jours et heures des matchs, 12 cartes au lieu de 14, « aucun e-mail aux joueurs ». | Cahier comparé aux réglages | Mettre à jour la section 12 (question 8) | S |
| 28 | Info | S9 | Pages de détail (Mon compte, discussions, événement) | Pas de titre principal pour les lecteurs d'écran. | Contrôle automatique | Ajouter un titre de niveau 1 | S |
| 29 | Info | S11 | `CLAUDE.md`, essais | La fonction `briefing-visiteur` manque dans la liste. Le fichier fait 59 Ko alors qu'il doit rester court. L'essai « disponibilites » attend un ancien nombre d'onglets. | Lecture, série des tests | Mettre à jour les notes et cet essai | S |

Effort : S = petit, M = moyen, L = grand. Statut de tous les problèmes : **attend l'accord de Katana**.

## Ce qui a été contrôlé

**S1. Base et droits.** Les 106 migrations passent sans erreur sur une base neuve. Le vrai projet est identique au dépôt (fonctions, droits, règles, déclencheurs, index). Toutes les tables ont la RLS. Matrice d'accès de 12 rôles sur environ 40 fonctions et 23 tables : aucun accès anormal. Actions simultanées : 8 joueurs demandent le même alias, un seul l'obtient ; 8 inscriptions pour 2 places, exactement 2 acceptées.

**S2. Fonctions et serveur.** Les 11 fonctions relues : appelant vérifié, CORS limité au site, erreurs techniques masquées, « Verify JWT » conforme. Aucun secret, e-mail ou numéro trouvé dans les 747 commits. Journaux des 24 dernières heures : aucune erreur du serveur.

**S3. Sécurité des pages.** 288 insertions de texte vérifiées par recherche automatique, les cas signalés relus à la main : aucun texte de joueur inséré sans protection. CSP en place, liens externes protégés. Copies locales effacées à la déconnexion ; code de salle, administration et briefing jamais gardés.

**S4. Compte.** Essais d'écran de la connexion et du code par e-mail, limites d'inscription et de mot de passe oublié, changement d'alias, réseau coupé.

**S5. Règles de la ligue.** Un second calcul, écrit à part depuis le cahier, comparé au moteur du site sur 400 fins de saison Aurora inventées (retirés, exclus, suspendus, égalités, hors concours) : 8 800 comparaisons de titres et de lots, 0 écart. Dates : provisoires des 27/12 et 10/01, cagnotte fermée le vendredi 22/01 à 23 h 59, classement final le dimanche 24/01/2027. Le site et la base donnent la même clôture pour sept dates de fin différentes. Réglages conformes au cahier.

**S6. Écrans.** Toutes les pages et sections principales, en visiteur, membre, suspendu et administrateur, à 320, 380 et 1 280 px : aucun débordement, aucune erreur JavaScript, aucun bouton sans nom, aucun champ sans étiquette. Double appui sur « Envoyer » : un seul message. Bouton retour : bon ordre. Listes vides, longues listes, textes longs et coupures couverts par les essais du dépôt.

**S7. Clans.** Parcours complet couvert par les tests de la base et des écrans : création, candidature, invitation, rôles, départ, exclusion, bannissement, discussions, défis, performances, effacement. Un ancien affilié ne lit plus rien du clan.

**S8. Vitesse.** Mesures du numéro 16. Site en ligne identique au dépôt.

**S9. Accessibilité et textes.** Étiquettes, noms et images corrects, écritures officielles respectées. Contrastes : aucun défaut confirmé ; les cas signalés par l'outil sur des fonds dégradés ont été regardés à l'œil sur deux écrans.

**S10. Données personnelles.** Chapitre 13 lu en entier et comparé au site. Durées de l'agenda, des discussions et du briefing respectées par des tâches automatiques actives.

**S11. Fonctionnement.** Sauvegarde du 20/12/2026 présente. Aucune tâche automatique en échec sur 7 jours. Base : 33 Mo sur 500. Images : environ 9,5 Mo sur 1 Go. Publications du site, migrations et fonctions : toutes réussies parmi les 100 derniers lancements de GitHub.

**Tests.** 174 tests unitaires sur 174. 106 migrations sans erreur. Essais d'écran : 30 réussis sur 32 ; « disponibilites » échoue (numéro 29) ; « clans » a échoué une fois, gêné par le message bref (numéro 24), et réussit seul à 380 px.

## Non vérifié

| Quoi | Pourquoi |
|---|---|
| Vrai téléphone, notifications reçues, voix du briefing | Impossible depuis cette session |
| Envoi réel d'un e-mail, réponse de volsever | Écrire à un joueur et appeler volsever étaient interdits |
| Réglages du tableau de bord Supabase et de GitHub Pages | Accès réservé à Katana |
| Lecteur d'écran réel | Contrôle automatique seulement |
| Démarrage quand le réseau est très lent sans être coupé | À confirmer sur téléphone |

## Plan de correction proposé

| Lot | Contenu | Numéros | Effort |
|---|---|---|---|
| 1. Messages et dates trompeurs | Page LEAGUE UV, connexion sans Internet, lien de mot de passe, matchs après la saison | 15, 2, 3, 14 | S |
| 2. Clans et sécurité | Sortie du clan au retrait ou à l'exclusion, points de sécurité (Drive), litiges, invitations | 1, 13, 6, 7 | M |
| 3. Sauvegarde | Procédure et outil de restauration, export contrôlé, total du stockage | 17, 22, 23 | M |
| 4. Données personnelles | Empreintes, effacement, textes du chapitre 13 à valider mot pour mot | 4, 18, 19, 20 | S |
| 5. Première visite et confort | Signe de chargement, zones d'appui, message bref, mot de passe trop long, titres | 16, 21, 24, 5, 28 | M |
| 6. Entretien | Index, anciens tests, ordre de publication, copies, notes, cahier, tutoiement | 8 à 12, 25 à 27, 29 | M |

L'allègement de `js/app.js` (numéro 16, effort L) mérite une session à part.

## Réponses de Katana (24/12/2026)

1 : **non** (le problème 1 est classé sans suite). 2 à 8 : **oui**. Corrigés par la migration 0108 : problèmes 6, 14, 20, 25 (migration 0109) et la copie des images (17, en partie). Puis, avec l'accord de Katana du même jour : problèmes 2, 3, 15 (lot 1 terminé), 18 et 19 (textes validés, migration 0110).

**Lot 2 corrigé** le 24/12/2026 avec l'accord de Katana (migration 0111) : problème 7 (20 invitations par responsable en 24 h, réglable) et problème 13 (points de sécurité, voir Drive ; un réglage reste à faire par Katana).

**Lot 3 corrigé** le 24/12/2026 avec l'accord de Katana (migration 0112) : problème 17 ([marche à suivre](../outils/restaurer-sauvegarde.md), outil et essai sur les 90 tables ; comptes de connexion recréés sans mot de passe), problème 22 (ordre fixe, nombre de lignes comparé et noté dans le fichier) et problème 23 (logos des clans et cartes du briefing comptés). L'outil n'a jamais été lancé sur un vrai projet Supabase.

**Lots 4 et 5 corrigés** le 24/12/2026 avec l'accord de Katana (migration 0113) : problème 4 (effacement non fini annoncé et relançable), problème 5 (72 octets au plus, refus clair), problème 16, première partie (« Chargement… » affiché dès l'arrivée de la page ; l'allègement de `js/app.js` reste à faire), problème 21 (zones d'appui d'au moins 44 px), problème 24 (l'appui traverse le message bref) et problème 28 (titre caché sur les pages en cours de lecture ou introuvables). Les problèmes 18 à 20 du lot 4 étaient déjà faits (migrations 0108 et 0110).

**Lot 6 corrigé** le 24/12/2026 avec l'accord de Katana (migration 0114) : problème 8 (13 index, deux clés primaires), 9 (113 tests de la base réussis, `outils/tests-base.sh`), 10 (base, puis fonctions, puis site), 11 (une seule copie par page), 12 (CSP sur les pages secondaires et celles des événements), 26 (lectures répétées de l'ouverture partagées), 29 (`CLAUDE.md` raccourci, liste des fonctions complète, essai « disponibilites » à jour). Le problème 27 était déjà fait.

## Questions pour Katana

1. Un joueur retiré ou exclu de DFMM doit-il sortir automatiquement de son clan ? **Recommandé : oui.**
2. Bloquer la suppression des messages dans un litige entre clans ? **Recommandé : oui.**
3. Après la fin de la saison, arrêter les dates de match jusqu'à la saison suivante ? **Recommandé : oui.**
4. Copier aussi les images dans le Drive, une fois par mois ? **Recommandé : oui.**
5. Compléter le chapitre 13 (e-mail du mot de passe oublié, empreintes) ? **Recommandé : oui**, texte proposé d'abord.
6. À l'effacement, supprimer aussi l'alias actuel et les notifications ? **Recommandé : oui.**
7. Tutoyer partout, sauf dans le règlement ? **Recommandé : oui.**
8. Mettre à jour la section 12 du cahier ? **Recommandé : oui.**

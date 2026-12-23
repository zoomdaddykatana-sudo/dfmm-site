# Audit du site DFMM Community, 23/12/2026

Audit seulement : **rien n'a été corrigé** (consigne de Katana). Plan suivi : [AUDIT-PLAN.md](AUDIT-PLAN.md), sections 2, 3, 4 et 6. Rapport en cours d'écriture. Essais sur la base imitée ; la vraie base a seulement été lue (catalogue, conseillers, journaux, nombres).

## Avancement

| Bloc | État |
|---|---|
| S1. Base et droits | Fait |
| S2. Fonctions et serveur | Fait |
| S3. Sécurité des pages | Fait |
| S4. Compte | Fait |
| S5. Règles de la ligue | À faire |
| S6. Écrans | À faire |
| S7. Clans | À faire |
| S8. Vitesse | À faire |
| S9. Accessibilité et textes | À faire |
| S10. Données personnelles | À faire |
| S11. Fonctionnement | À faire |

## Problèmes trouvés

| N° | Gravité | Bloc | Où | Ce qui arrive au joueur | Preuve | Correction proposée | Effort |
|---|---|---|---|---|---|---|---|
| 1 | Moyenne | S1, S7 | `appliquer_retrait`, `sanctionner` (base), aucun déclencheur sur `membres.statut` | Un joueur retiré ou exclu de DFMM reste dans son clan : il compte dans l'effectif et reste dans la liste. Un vice-chef exclu bloque une des deux places. Le clan d'un chef retiré n'a plus de responsable. Il ne peut pas partir lui-même. | Essai sur la base imitée (aucun cas en vrai aujourd'hui : 0) | Au retrait ou à l'exclusion, clôturer l'affiliation et lancer la procédure « clan sans chef » (question 1) | M |
| 2 | Moyenne | S4 | `seConnecter`, `js/app.js` | Sans Internet (ou après trop d'essais), la connexion répond « e-mail ou mot de passe incorrect » : le joueur croit avoir perdu son mot de passe. Même défaut au changement de mot de passe. | Essai avec la vraie bibliothèque et le réseau coupé | Lire le type d'erreur : message « pas d'Internet », « trop d'essais » ou « incorrect » | S |
| 3 | Moyenne | S4 | `changerMdp`, `js/app.js` | Si Internet coupe pendant l'enregistrement du nouveau mot de passe, le site dit que le lien a déjà servi et l'oublie, alors qu'il est encore valable. Le joueur use une de ses 3 demandes par jour. | Même essai | Garder le jeton quand l'erreur vient du réseau et proposer « Réessayer » | S |
| 4 | Faible | S2 | `effacer-donnees` et `js/app.js:3876` | Si la suppression des captures ou du compte échoue, la demande est déjà « acceptée » : elle ne peut pas être relancée et l'échec des fichiers n'est pas annoncé à Katana. | Lecture du code | Annoncer l'échec et permettre de relancer | S |
| 5 | Faible | S2 | `inscription` | Un mot de passe de plus de 72 caractères donne « Inscription impossible pour le moment ». | À confirmer | Refuser clairement au-delà de 72 caractères | S |
| 6 | Faible | S7 | Discussion de litige entre clans | L'auteur peut supprimer ses messages avant que Katana ne lise le litige. | Essai sur la base imitée | Bloquer la suppression dans une discussion de litige (question 2) | S |
| 7 | Faible | S7 | Invitations de clan | Limite par joueur et par clan, mais aucun plafond total par responsable : un chef peut inviter tous les joueurs du site. | Lecture de la fonction | Ajouter un plafond réglable par 24 h | S |
| 8 | Info | S1 | 13 clés étrangères sans index, `clan_historique` et `clan_anciens` sans clé primaire | Rien aujourd'hui ; ralentissement possible plus tard. | Conseiller Supabase | Ajouter index et clés | S |
| 9 | Info | S1 | `supabase/tests/` | 11 anciens tests ne passent plus sur la base finale (changements voulus) et le test 0020 échoue après 23 h 20. | Tests lancés | Les mettre à jour ou les marquer « historiques » | M |
| 10 | Info | S2 | Workflows | Base, fonctions et site sont publiés en même temps, sans ordre garanti. | Lecture des workflows | Publier la base, puis les fonctions, puis le site | M |
| 11 | Info | S3 | `sw.js` | Chaque adresse avec « ?… » garde une copie de page en plus (place perdue sur le téléphone). | Lecture du code | Ignorer la partie après « ? » | S |
| 12 | Info | S3 | Pages secondaires (`rejoindre-dfmm`, etc.) | Pas de CSP, mais aucun script actif. | Lecture | Ajouter la même CSP | S |
| 13 | Faible | S2 à S4 | Six points | Point de sécurité, voir Drive (aucun n'est critique ni élevé). | Voir Drive | Voir Drive | S à M |

## Ce qui a été contrôlé

**S1. Base et droits.** Les 106 migrations passent sans erreur sur une base neuve. Le vrai projet est identique au dépôt (fonctions, droits, règles, déclencheurs, index). Toutes les tables ont la RLS. Matrice d'accès de 12 rôles sur environ 40 fonctions et 23 tables : aucun accès anormal. Actions simultanées : 8 joueurs demandent le même alias, un seul l'obtient ; 8 inscriptions pour 2 places, exactement 2 acceptées.

**S2. Fonctions et serveur.** Les 11 fonctions relues : appelant vérifié, CORS limité au site, erreurs techniques masquées, « Verify JWT » conforme. Aucun secret, e-mail ou numéro trouvé dans les 747 commits. Journaux des 24 dernières heures : aucune erreur du serveur.

**S3. Sécurité des pages.** 288 insertions de texte vérifiées par recherche automatique, les cas signalés relus à la main : aucun texte de joueur inséré sans protection. CSP en place, liens externes protégés. Copies locales effacées à la déconnexion ; code de salle, administration et briefing jamais gardés.

**S4. Compte.** Essais d'écran de la connexion et du code par e-mail, limites d'inscription et de mot de passe oublié, changement d'alias, réseau coupé.

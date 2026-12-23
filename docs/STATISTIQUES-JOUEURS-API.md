# Statistiques générales des joueurs — Joueurs malagasy

Étude puis outil du 23/12/2026. Aucune donnée personnelle ici.

## L'outil en ligne (migration 0107)

- **Décision de Katana du 23/12/2026** : intégrer deltaforceapi.com pour collecter les statistiques Guerre, toutes les saisons, des joueurs malagasy dont il enregistre l'UID. Exception à la règle du 22/12/2026 pour cet outil seulement.
- **Écran** : Administration > Résultats > Joueurs malagasy. Plusieurs UID d'un coup (200 au plus), lecture un joueur à la fois page ouverte, tri, recherche, « Actualiser », « Retirer ».
- **Base** : `suivi_joueurs` (administration seule, dans la sauvegarde). Un joueur inscrit est affiché avec le pseudo de son compte. Lecture ratée = derniers chiffres gardés.
- **Fonction** `stats-joueurs` : version mondiale puis Garena, `RefreshPlayer` (profil et statistiques, sans les matchs), puis `GetPlayerWarfareStats`. Au premier appel, elle ouvre un compte chez le service et range la clé dans `prive.suivi_cle` : le service demande un code TOTP, impossible à faire à la main. Clé refusée : vider cette table, la fonction en recrée une.
- **Essai réel** de la fonction avant la mise en ligne : 3,4 s par joueur ; relu aussitôt, le service ne rend pas de nouveaux chiffres (`ancien`).
- **Reste à décider avec Katana** : relecture automatique (quand le quota du service sera connu), affichage public ou aux membres, texte du chapitre 13.

## Ce que Katana veut

Afficher les **statistiques générales** d'un joueur (celles de son profil dans le jeu, page « Détails »). Il ne s'agit **pas** de remplacer les captures de fin de match de la LEAGUE UV.

## Règle du 22/12/2026

Rien d'autre ne change dans le site tant que DFMM n'a pas sa propre API venant de l'éditeur. `deltaforceapi.com` est indépendant de l'éditeur : seul l'outil ci-dessus l'utilise.

## Idée écartée : un compte du jeu connecté en permanence

Déconseillé : le règlement anti-triche interdit les émulateurs et les programmes non autorisés (jusqu'à 10 ans de bannissement).

## Essai de deltaforceapi.com

Essai avec le seul compte de Katana (compte mobile), comparé à ses captures du jeu prises le même jour. Compte d'essai et clé supprimés ensuite.

| Données du jeu | Service | Résultat |
|---|---|---|
| Guerre, Aperçu, saison et toutes saisons | `GetPlayerWarfareStats` | **Tout est identique** : matchs, temps de jeu, points, radar, victoires, captures, éliminations, précision, tirs à la tête, véhicules |
| Score/min et éliminations/min | à calculer (score ou éliminations ÷ temps de jeu) | Identique |
| « Sauvetages » (Guerre) | champ `assists` | Identique, malgré le nom du champ |
| Opérations, Aperçu, saison et toutes saisons | `GetPlayerOperationStats` | Identique |
| « Gains/Échecs » (Opérations) | à calculer : `extractedAssets` ÷ `totalDeaths` | Identique sur les deux captures (saison et toutes saisons) |
| Guerre, **Unité des victorieux** | pas de total par mode | **Absent**, sauf le score de commandant (actuel et record), identique |
| Courbe « 10 derniers matchs » | — | Absente |
| Nom et image du rang | points seulement | À déduire des points |

Le service donne aussi, sans qu'on ait pu les comparer : morts, MVP, abandons, et les chiffres en classé seulement.

## Limites constatées

- Historique des matchs incomplet : impossible de recalculer « Unité des victorieux » avec (19 matchs trouvés sur 74).
- Mise à jour en direct : plus de 40 s lors du premier essai ; lecture des chiffres enregistrés presque immédiate.
- Prix, limites d'utilisation et origine des données non indiqués. Le service peut s'arrêter sans prévenir.
- Essayé sur un seul joueur.

## Mode d'emploi

- Documentation : https://deltaforceapi.com ; adresse des appels : `https://api.deltaforceapi.com/deltaforceapi.gateway.ApiService/<nom>` (POST, JSON, en-têtes `Connect-Protocol-Version: 1` et `Deltaforceapi-Gateway-Key`).
- Compte par `AuthService/CreateUser` (nom seulement, rend un secret TOTP), clé par `AuthService/CreateApiKey`.
- `GetPlayer` (UID et `REGION_GLOBAL`) rend l'identifiant interne, à passer ensuite en `playerId`. `seasonId` = une saison, absent = toutes ; `ranked: true` = classé seulement. `RefreshPlayer` = mise à jour en direct.
- Les deux hôtes sont autorisés dans l'environnement « dfmm-site ».

## Encore ouvert

1. Demander au service son prix, ses limites et son autorisation d'usage.
2. Accord des joueurs (leur UID part chez un tiers) et texte du chapitre 13.
3. Tout affichage hors de l'administration garde la règle « jamais qui est le meilleur ».

# Statistiques générales des joueurs — étude d'une source extérieure

Étude du 23/12/2026, **sans aucun code dans le site**. Aucune donnée personnelle ici.

## Ce que Katana veut

Afficher les **statistiques générales** d'un joueur (celles de son profil dans le jeu, page « Détails »). Il ne s'agit **pas** de remplacer les captures de fin de match de la LEAGUE UV.

## Règle toujours en vigueur (Katana, 22/12/2026)

Rien ne change dans le site tant que DFMM n'a pas sa propre API venant de l'éditeur. `deltaforceapi.com` est un service indépendant de l'éditeur : **l'utiliser demande une décision écrite de Katana**.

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

## Avant tout code, à décider avec Katana

1. Exception à la règle du 22/12/2026, ou attente d'une API de l'éditeur.
2. Demander au service son prix, ses limites et son autorisation d'usage.
3. Accord des joueurs (leur UID part chez un tiers) et texte du chapitre 13.
4. Qui voit ces chiffres, en gardant la règle « jamais qui est le meilleur ».

Technique : clé dans les secrets Supabase, appels par une fonction, copie en base, jamais d'appel depuis le navigateur.

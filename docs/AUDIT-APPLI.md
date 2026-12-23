# Audit de l'application Android DFMM (23/12/2026)

Audit seulement, demandé par Katana : **rien n'a été corrigé**. Plan suivi : [`AUDIT-PLAN.md`](AUDIT-PLAN.md), sections 2, 3, 5 et 6.
Version contrôlée : APK signé **1.0.666** (dernière Release) et site en ligne du 23/12/2026.

## Résumé

@@RESUME@@

## Avancement

| Bloc | Sujet | État |
|---|---|---|
| A1 | Départ et essais automatiques | fait |
| A2 | Construction et signature | fait |
| A3 | Mise à jour sans réinstaller | fait |
| A4 | Hors connexion et connexion gardée | fait |
| A5 | Notifications Firebase | fait, sauf réception sur un vrai téléphone |
| A6 | Bulles | fait, sauf bulle réelle avec Firebase |
| A7 | Module natif et sécurité | fait |
| A8 | « Mon téléphone » | fait, sauf comparaison sur vrais téléphones |
| A9 | Émulateur | @@A9@@ |
| A10 | Vitesse et poids | fait |
| A11 | Page d'aide et publication | fait |

## Problèmes

Gravité : Critique, Élevée, Moyenne, Faible, Info. Effort : S (moins d'une heure), M (une session), L (plusieurs sessions). « APK » : nouvel APK signé nécessaire.

@@PB@@


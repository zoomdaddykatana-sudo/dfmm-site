# Bulle de discussion « comme Messenger » — plan

Demande de Katana du 19/12/2026 : une bulle de discussion flottante, « vraiment comme Messenger ». **En attente de l'application Android** (décision de Katana du 19/12/2026), aucun code pour l'instant. Une session = une étape.

## Ce que la bulle fera sur le site

- Bulle ronde en bas à droite sur toutes les pages (membres connectés seulement, conseil), avec une pastille rouge qui compte les non-lus.
- Bulle déplaçable au doigt, collée au bord quand on la lâche, cachée en la glissant sur une croix.
- Un toucher ouvre une fenêtre de discussion par-dessus la page : presque plein écran sur téléphone, petite fenêtre en bas sur ordinateur.
- Liste des conversations (photo de profil, dernier message, heure).
- Messages reçus tout de suite (Supabase Realtime, déjà utilisé par le briefing) au lieu de la relecture actuelle toutes les 8 secondes.
- « En train d'écrire… », « Vu », réactions par appui long.

**Limite** : sur le site, la bulle n'apparaît que lorsque le site est ouvert. Rester par-dessus les autres applications n'est possible qu'avec l'application Android (voir `docs/appdroid-dfmm.md`, session 8 bis).

## Discussions générales dans les notifications — FAIT le 19/12/2026 (migration 0057)

Deux cases (« Discussion Général DFMM », « Discussion LEAGUE UV »), décochées par défaut, une alerte par 15 min et par groupe. Détail : `docs/HISTORIQUE.md`. Texte d'origine ci-dessous.

Aujourd'hui (migration 0054), les groupes généraux (« Général DFMM », « LEAGUE UV », catégorie `tous`) ne déclenchent aucune notification : seuls les groupes réservés en déclenchent. Katana demande **une case à cocher « Discussions générales »** dans Mon compte > Notifications > « Réglage notifications », à côté des autres cases (cochée = vert).

À trancher avant de coder : case **décochée par défaut** (conseil, pour ne pas réveiller tout le monde) ; même limite d'**une alerte par quart d'heure** que les autres discussions (conseil). Demande une migration (nouveau sujet à côté de `discussions`, condition `categorie<>'tous'` adaptée dans la fonction de la 0054) et la mise à jour du texte des notifications au chapitre 13 si besoin.

## Étapes

| N° | Étape | Contenu | Katana fournit |
|---|---|---|---|
| 1 | Bulle sur le site | Bulle, fenêtre, liste, groupes actuels, Realtime, pastille, « Vu ». | Avis sur une maquette |
| 2 | Discussions générales à cocher | **Fait le 19/12/2026** (migration 0057). | — |
| 3 | Messages privés | Conversations entre deux joueurs (migration), chapitre 13. | Décisions ci-dessous, validation des textes |
| 4 | Finitions | « En train d'écrire… », réactions, notifications des messages privés. | — |
| 5 | Bulles Android | **Fait le 20/12/2026** (session 8 bis de `docs/appdroid-dfmm.md`, section 14) : bulles officielles d'Android 11 et plus, une par discussion notifiée ; contenu = la discussion du site en mode « bulle ». | Essai sur son téléphone (après Firebase) |

## Décisions à prendre par Katana

1. Messages privés entre joueurs : oui ou non ?
2. Si oui, Katana peut-il les lire (plainte), ou seulement les messages signalés ?
3. Photos et vocaux : non au début (conseil, stockage gratuit de 1 Go) ?
4. Durée de conservation des messages privés ?
5. Bulle réservée aux membres connectés et cachée pendant la Salle de briefing (conseil) ?
6. Case « Discussions générales » décochée par défaut (conseil) ?

Réponses : *(à remplir)*

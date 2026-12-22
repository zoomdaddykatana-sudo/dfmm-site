[Maps by TacForce Hub](https://tacforcehub.com/)

Ces 15 fonds Warfare sont utilisés avec autorisation du 16 décembre 2026 (Zenith Port ajouté le 22 décembre 2026) dans la salle de briefing non commerciale de DFMM Community. Conserver le crédit et le lien visibles dans le briefing.

## Cartes et phases

Dans **Discussions → Salle de briefing**, les cartes sont proposées directement pour les séances. Pour consulter ou modifier les tracés, ouvrir **Cartes et phases**, puis choisir la carte.

À la première ouverture du briefing par un administrateur après chargement du site, le site complète Cyclone (5 phases), Cracked (3), Trench Lines (5), Ascension (4), Trainwreck (4), Fault (3), Threshold (3), Shafted (3), Knife Edge (3), Monument (4), Aftershock (4), Akh Canal (4), Coliseum (4), The Mog (3) et Zenith Port (4). Il garde les tracés existants et ignore les phases de même nom. Les phases intégrées commencent par « TFH · ». Pour en créer une variante, utiliser **Dupliquer**. Une interruption entraîne une nouvelle vérification à l’ouverture suivante.

Accord écrit du 16 décembre 2026 pour les données JSON de [Warfare](https://tacforcehub.com/warfare.html). Les fichiers du dossier sont des lots DFMM convertis depuis les données [Cyclone](https://tacforcehub.com/data/warfare/cyclone.json), [Cracked](https://tacforcehub.com/data/warfare/cracked.json), [Trench Lines](https://tacforcehub.com/data/warfare/trenchlines.json), [Ascension](https://tacforcehub.com/data/warfare/ascension.json), [Trainwreck](https://tacforcehub.com/data/warfare/trainwreck.json), [Fault](https://tacforcehub.com/data/warfare/fault.json), [Threshold](https://tacforcehub.com/data/warfare/threshold.json), [Shafted](https://tacforcehub.com/data/warfare/shafted.json), [Knife Edge](https://tacforcehub.com/data/warfare/knifeedge.json), [Monument](https://tacforcehub.com/data/warfare/monument.json), [Aftershock](https://tacforcehub.com/data/warfare/aftershock.json), [Akh Canal](https://tacforcehub.com/data/warfare/akhcanal.json), [Coliseum](https://tacforcehub.com/data/warfare/coliseum.json), [The Mog](https://tacforcehub.com/data/warfare/mog.json) et [Zenith Port](https://tacforcehub.com/data/warfare/zenithport.json), avec `outils/tacforcehub.mjs`. Les 308 zones conservent leurs coordonnées divisées par 4096 sur chaque axe. Les lots ne placent aucun objet. Pour les nouveaux fonds intégrés, la référence tfh-…-local.jpg en base désigne le WebP du site, sans copie dans le stockage. Les fonds déjà envoyés restent utilisables.

## Poser un objet

Choisir la phase, ouvrir **Objets**, toucher une des dix icônes puis son emplacement sur la carte. Régler l’angle avec le curseur ou saisir les degrés dans le sens horaire. Le nom est facultatif (12 caractères). Pour déplacer un objet, le sélectionner puis toucher sa nouvelle position. Utiliser **+ Autre** pour en poser un deuxième, **Retirer** pour supprimer la sélection et **Enregistrer** pour conserver la phase.

## Format des fichiers intégrés

Le lot est un tableau JSON de phases au [format DFMM](../../outils/exemple-phase-dfmm.json). Ce modèle est fictif et réservé aux tests. Chaque entrée contient les champs suivants.

- `carte` correspond au nom du fond sans extension, par exemple `cyclone`.
- `nom` est unique par carte et `ordre` est un entier de 1 à 50.
- `donnees` contient les polygones `z`, la source `tfh` et une liste `m` vide. Les objets posés dans l’éditeur utilisent les repères `tfh` avec un identifiant `i` préfixé par `pose_`, une position relative au fond, un angle `r` et un nom `n`.

Le site vérifie chaque lot avant son enregistrement. Chaque carte peut contenir jusqu’à 30 phases.

[Maps by TacForce Hub](https://tacforcehub.com/)

Ces 14 fonds Warfare sont utilisés avec autorisation du 16 décembre 2026 dans la salle de briefing non commerciale de DFMM Community. Conserver le crédit et le lien visibles dans le briefing.

## Import en un clic

Dans **Salle de briefing → Cartes du jeu**, choisir **Importer les 3 cartes et leurs phases**. Le site garde les phases existantes et complète uniquement Cyclone (5 phases), Cracked (3) et Trench Lines (5). Les phases de la source commencent par « TFH · ». Relancer après une interruption complète les ajouts manquants. Pour une seule de ces cartes absente, le choix individuel inclut aussi ses phases.

Accord écrit du 16 décembre 2026 pour les données JSON de [Warfare](https://tacforcehub.com/warfare.html). Les fichiers du dossier sont des lots DFMM convertis depuis les données [Cyclone](https://tacforcehub.com/data/warfare/cyclone.json), [Cracked](https://tacforcehub.com/data/warfare/cracked.json) et [Trench Lines](https://tacforcehub.com/data/warfare/trenchlines.json). Coordonnées divisées par 4096 sur chaque axe, icônes DFMM, véhicules et délais par camp. Pour les nouveaux fonds intégrés, la référence tfh-…-local.jpg en base désigne le WebP du site, sans copie dans le stockage. Les fonds déjà envoyés restent utilisables.

## Import manuel

Ouvrir **Import manuel → Importer plusieurs phases DFMM (.json)** pour ajouter des tracés personnalisés sur des fonds déjà présents.

Le lot est un tableau JSON de phases au [format DFMM](../../outils/exemple-phase-dfmm.json). Ce modèle est fictif et réservé aux tests. Chaque entrée contient les champs suivants.

- `carte` correspond au nom du fond sans extension, par exemple `cyclone`.
- `nom` est unique par carte et `ordre` est un entier de 1 à 50.
- `donnees` garde les polygones `z`, les repères `m` et le parc par camp `v`. Les positions sont relatives au fond, depuis le coin supérieur gauche. Un repère de véhicule affiche les informations du parc portant exactement le même nom. Utiliser l’icône DFMM `tfh` avec `i` égal à `ravitaillement` pour une caisse. Omettre les informations inconnues.

Le fichier est limité à 10 Mo, chaque carte à 30 phases. Le site vérifie toutes les entrées et ignore les noms déjà enregistrés. Les ajouts se font un par un. Si l’import s’arrête, reprendre avec le même fichier. Corriger les phases existantes dans le traceur.

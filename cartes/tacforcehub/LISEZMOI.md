[Maps by TacForce Hub](https://tacforcehub.com/)

Ces 14 fonds Warfare sont utilisés avec autorisation du 16 décembre 2026 dans la salle de briefing non commerciale de DFMM Community. Conserver le crédit et le lien visibles dans le briefing. L’autorisation porte sur les images des cartes.

## Ajouter des phases vérifiées

Le [mode Warfare](https://tacforcehub.com/warfare.html) présente les secteurs et leurs couches. L’accord sur les fonds ne mentionne ni tracés ni coordonnées. Obtenir un accord écrit et un export pour réutiliser les données de TacForce Hub. Voir leurs [conditions de réutilisation](https://tacforcehub.com/copyright.html). Ne pas réutiliser les icônes externes.

Dans **Salle de briefing → Cartes du jeu**, ajouter le fond Cyclone puis choisir **Importer plusieurs phases DFMM (.json)**. Vérifier le fond et les noms avant de confirmer. Contrôler dans **Tracer les phases** le cadrage des zones, chaque objectif et sous-objectif et les repères avant de passer aux autres cartes. Ne pas reporter des coordonnées depuis une capture cadrée autrement.

Le lot est un tableau JSON de phases au [format DFMM](../../outils/exemple-phase-dfmm.json). Ce modèle est fictif et réservé aux tests. Chaque entrée contient les champs suivants.

- `carte` correspond au nom du fond sans extension, par exemple `cyclone`.
- `nom` est unique par carte et `ordre` est un entier de 1 à 50.
- `donnees` garde les polygones `z`, les repères `m` et le parc par camp `v`. Les positions sont relatives au fond, depuis le coin supérieur gauche. Un repère de véhicule affiche les informations du parc portant exactement le même nom. Utiliser l’icône DFMM `tfh` avec `i` égal à `ravitaillement` pour une caisse. Omettre les informations inconnues.

Le fichier est limité à 10 Mo, chaque carte à 30 phases. Le site vérifie toutes les entrées et ignore les noms déjà enregistrés. Les ajouts se font un par un. Si l’import s’arrête, reprendre avec le même fichier. Corriger les phases existantes dans le traceur.

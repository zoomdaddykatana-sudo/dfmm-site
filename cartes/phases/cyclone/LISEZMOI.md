# Cyclone : phases tracées à partir des captures de Katana (16/12/2026)

Origine : les 5 captures du jeu prises par Katana, une par phase (dossier Drive « Cartographie tactique — Cyclone »). Aucune donnée de TacForce Hub n'est utilisée. Seul le fond « TFH - Cyclone » vient de TacForce Hub : garder « Maps by TacForce Hub » et le lien visibles. Les captures restent hors du dépôt, car elles montrent un UID.

Les positions sont des fractions du fond `cartes/tacforcehub/cyclone.webp`, depuis le coin supérieur gauche. Chaque fichier suit le format des lots DFMM (`cartes/tacforcehub/LISEZMOI.md`). Ces fichiers restent des archives distinctes des phases TFH intégrées.

| Fichier | Contenu | État |
|---|---|---|
| `phases-zones-seules.json` | Phases A à E : zone verte (attaque), secteur gris, zone rouge (défense) | **En ligne** sur la carte TFH - Cyclone |
| `phases-completes.json` | Les mêmes phases, avec les lettres des objectifs (A, B, C, D1, D2, E1, E2), les points de déploiement des deux camps et les 35 objets du terrain | Retiré du site le 16/12/2026 à la demande de Katana, à améliorer |
| `objets-terrain.json` | Les 35 objets seuls : 15 ravitaillements (caisse de munitions), 8 armes fixes (tourelle), 6 lance-missiles, 6 réparations (caisse à outils et clés croisées) | Retiré, à améliorer |

## Points à revoir avant de remettre les objets

- Katana trouve que le résultat ne correspond pas à ce qu'il veut. À reprendre avec lui.
- Noms des icônes du jeu à confirmer : la fusée est-elle de l'artillerie ? Les clés croisées (dans la mer et sur le porte-avions) sont-elles une réparation ou un point de véhicule ?
- Aucun véhicule n'est visible sur les captures.
- Phase B : la frontière verte était cachée par le panneau du jeu (en haut à gauche) ; elle est prolongée en ligne droite.
- Le haut et le bas des zones sont fermés par un cadre droit (montagne au nord, mer au sud).

## Icônes retirées du site (PR n° 170, annulée)

Les objets utilisaient des repères `{ t: 'tfh', i: <icône> }`, acceptés par la base sans migration. Pour les remettre, ajouter à `BR_SYMBOLES` (`js/app.js`) :

```js
tourelle: 'M-10 5H10V9H-10ZM-7 5A7 7 0 0 1 7 5ZM-1.6-11H1.6V-1H-1.6Z',
missile: 'M0-11L3.5-6V4L7 8V10H-7V8L-3.5 4V-6ZM-1.5-4V2H1.5V-4Z',
reparation: 'M-9 7L1-3A5.5 5.5 0 0 1 8-10L4-6 6-4 10-8A5.5 5.5 0 0 1 3-1L-7 9Z',
```

et reprendre le reste de la PR n° 170 (`BRC_OBJETS`, couches « Armes fixes » et « Réparations », étape de test « objets du terrain »).

## Outils (`outils/cartographie/`)

Scripts Python (OpenCV, Shapely) utilisés pour ce travail, à adapter (chemins du dossier de travail écrits en dur) :

1. `cal.py` : cale chaque capture sur le fond (points communs, transformation affine).
2. `lignes2.py` puis `poly.py` : extraient les frontières blanches de chaque capture en listes de points.
3. `compose.py` : construit les zones verte, grise et rouge, les lettres et les déploiements, puis une image de contrôle.
4. `icones.py` : détecte les icônes du jeu ; un objet n'est gardé que s'il est trouvé au même endroit sur au moins 2 captures.

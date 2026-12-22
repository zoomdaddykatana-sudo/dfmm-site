# Zones et phases TacForce Hub dans la salle de briefing : suivi

À relire **en entier** au début de chaque session de ce projet, à mettre à jour à la fin.
« TagForce » dans les demandes de Katana désigne **TacForce Hub** : https://tacforcehub.com/ (page des cartes : https://tacforcehub.com/warfare.html). Accord de reprise réglé, confirmé par Katana le 22/12/2026 : ne pas le revérifier.

## 1. État

| Session | Contenu | État |
|---|---|---|
| 1 | Inventaire et plan, aucune zone reprise | **Faite le 22/12/2026** |
| 2 | Affichage fidèle, couche « icônes » vide, carte pilote **Ascension** | **Faite le 22/12/2026** (PR 359) |
| 3 | Trainwreck, Fault, Threshold, Shafted, Knife Edge | **Prochaine** |
| 4 | Monument, Aftershock, Akh Canal, Coliseum, The Mog (et Zenith Port si Katana dit oui) | À faire |
| 5 | Contrôle général de toutes les cartes, puis « Zones terminées » et plan des icônes | À faire |
| Icônes 1 | Éditeur d'icônes pour Katana | Après la session 5 |
| Icônes suivantes | Une par carte, plateforme et version du jeu | Après l'éditeur |

Les groupes sont plus gros que « 1 ou 2 cartes par session », car il n'y a **aucun calage à faire** (section 3) : un même outil convertit toutes les cartes. Trainwreck et Fault passent en premier, car elles sont dans la rotation des matchs. Si une session devient trop longue, finir la carte en cours, la publier et noter ici ce qui reste.

**Calendrier** : les audits du 23 et du 24/12/2026 (`docs/AUDIT-PLAN.md`) modifient aussi `js/app.js`. Ne pas faire une session de ce projet en même temps qu'un audit.

## 2. Inventaire des cartes

Fonds : `cartes/tacforcehub/<clé>.webp`, tous en 4096 × 4096. Noms français : ceux du réglage `cartes_matchs_libres`. « Contraint » = Shafted est déduit par élimination.

| Clé | TacForce Hub | Nom français | Fond chez nous | Phases | Zones | Dont doublons | Zones chez nous |
|---|---|---|---|---|---|---|---|
| `cyclone` | Cyclone | Cyclone | oui | 5 : A, B1, C, D1 / D2, E1 / E2 | 22 | 0 | **en ligne** |
| `cracked` | Cracked | Craqué | oui | 3 : A, B1 / B2, C1 / C2 | 19 | 5 | **en ligne** |
| `trenchlines` | Trench Lines | Lignes de tranchées | oui | 5 : A, B1 / B2, C1, D1 / D2, E | 28 | 6 | **en ligne** |
| `ascension` | Ascension | Ascension | oui | 4 : A, B1 / B2, C1 / C2, D | 25 | 7 | **en ligne** |
| `trainwreck` | Trainwreck | Accident de train | oui | 4 : A, B1, C1 / C2, D1 / D2 | 29 | 11 | session 3 |
| `fault` | Fault | Faille | oui | 3 : A1, B1 / B2, C1 / C2 | 21 | 7 | session 3 |
| `threshold` | Threshold | Seuil | oui | 3 : A, B1 / B2, C1 / C2 | 19 | 5 | session 3 |
| `shafted` | Shafted | Contraint | oui | 3 : A, B1 / B2, C | 18 | 5 | session 3 |
| `knifeedge` | Knife Edge | Tranchant de couteau | oui | 3 : A, B1 / B2, C1 / C2 | 16 | 2 | session 3 |
| `monument` | Monument | Monument | oui | 4 : A, B1, C1 / C2, D1 / D2 | 18 | 0 | session 4 |
| `aftershock` | Aftershock | Réplique | oui | 4 : A, B1 / B2, C1 / C2, D1 | 18 | 0 | session 4 |
| `akhcanal` | Akh Canal | Canal d'Akh | oui | 4 : A, B1 / B2, C1, D1 / D2 | 18 | 0 | session 4 |
| `coliseum` | Coliseum | Colisée | oui | 4 : A, B1 / B2 / B3, C1 / C2, D1 / D2 / D3 | 21 | 0 | session 4 |
| `mog` | The Mog | Le Mog | oui | 3 : A, B1 / B2 / B3, C1 / C2 | 15 | 0 | session 4 |
| `zenithport` | Zenith Port | Port Zénith | **non** | 4 : A1, A1 / A, B1 / B2, C1 / C2 / C3 | 21 | 0 | attend Katana |

- 15 cartes chez TacForce Hub, 14 fonds chez nous. Aucun fond de chez nous n'est absent chez eux.
- Avec fond : 52 phases et 287 zones. En ligne après la session 2 : 17 phases et 94 zones. Reste : **35 phases et 193 zones** (10 cartes).
- Zenith Port : fond de 753 ko disponible chez eux (`/bilder/Warfare/maps/zenithport.webp`), données du 18/12/2026.
- La carte Cyclone de la base utilise encore un ancien fond envoyé au stockage (4096 × 4096) ; l'affichage marche, rien à changer.

## 3. Comment TacForce Hub décrit ses zones

**Méthode retenue : lire leurs fichiers JSON.** Ni capture, ni tracé à la main.

- Données : `https://tacforcehub.com/data/warfare/<clé>.json`. Fond : `/bilder/Warfare/maps/<clé>.webp`. Dessin : SVG fait par `js/warfare-map.js`.
- Le JSON contient `width`, `height` (4096) et `sectors[]`, la liste des phases **dans l'ordre**. Chaque secteur a `zones[]` (`kind`, `points` en pixels, `label` pour les objectifs seulement), `markers[]` (icônes) et `vehicles[]`.
- Le site est accessible depuis l'environnement cloud, avec `curl` et avec Chromium (Playwright). `cdnjs.cloudflare.com` est bloqué : sans effet sur la carte.

**Calage : aucun.** Les 14 fonds ont la même empreinte MD5 que les leurs (vérifié le 22/12/2026). Coordonnée DFMM = pixel ÷ 4096, arrondie à 5 décimales (pile à mi-chemin : chiffre pair). Si une empreinte change un jour, ne pas reprendre la carte sans revoir ce point.

**Déjà en ligne : exact.** Les 69 zones de Cyclone, Cracked et Trench Lines (fichiers du dépôt) ont été comparées à leurs données du jour : 0 écart de type, d'ordre ou de point.

### Types et couleurs (relevés dans un navigateur)

| `kind` | Nom affiché chez eux | Type DFMM | Trait | Fond | Style |
|---|---|---|---|---|---|
| `neutral` | aucun nom | `grise` | `rgba(237,234,224,.55)` | aucun | tirets 6, 5 |
| `attack` | Attacker area | `verte` | `#5FC27E` | `rgba(95,194,126,.1)` | plein |
| `defend` | Defender area | `rouge` | `#E0503C` | `rgba(224,80,60,.1)` | plein |
| `objective` | Objective | `objectif` | `rgba(237,234,224,.6)` | `rgba(237,234,224,.16)` | plein |

Ordre de dessin : neutral, attack, defend, objective. Épaisseur écrite dans leur style : 0,4 (objectif : 0,2), agrandie avec le zoom ; juger sur capture.

### Particularités à garder telles quelles

- **Zones en double** : 48 zones sont des copies exactes d’une autre zone de la même phase. Elles se superposent, donc la couleur est plus foncée. Ne pas les retirer.
- **Ascension** : 15 points dépassent le bord du fond (jusqu'à -173 px). La base accepte de -0,1 à 1,1 : garder les points.
- **Boutons des phases** : ils affichent « Sector » puis la première lettre du premier objectif (A, B, C…). Sur Zenith Port, deux boutons s'appellent donc « A ».
- Seuls les objectifs ont un nom (A, B1…). Les autres zones n'en ont pas : ne pas en inventer.

## 4. Ce qui existe déjà dans la salle de briefing

Tout est dans `js/app.js` (chercher ces noms avec Grep) :

- `TFH_CARTES` : liste des cartes intégrées (4 aujourd'hui). **Ajouter une carte = une ligne ici et un fichier `cartes/tacforcehub/<clé>.json`.** `brFondLocal` et `brUrlCarte` trouvent alors seuls le fond WebP.
- `brPreparerCartes` : à la première ouverture par Katana, enregistre dans la base les cartes et phases absentes. **Les phases déjà présentes (même nom) ne sont jamais réécrites** : ne pas renommer une phase en ligne, sinon elle serait créée en double. Un fichier est lu par carte : surveiller la durée avec 14 cartes.
- `BRC_ZONES` (couleurs), `brcPeindre` (dessin), `brcMenu` (couches), `#br-phase-s` (**sélecteur de phase, déjà là**, réservé à l'hôte, reçu en direct par tous).
- Ordre d'affichage actuel : fond, zones, puis dessins des joueurs **au-dessus**. Le même ordre sert à l'image enregistrée.
- Crédit actuel : `brCreditTFH`, « Maps by TacForce Hub », avec lien. À garder : c'est la condition de leur accord sur les fonds.
- `brcRetirerImport` : cache les anciennes icônes automatiques encore dans la base pour les 13 phases. Ne pas l'enlever.
- Base : `briefing_cartes`, `briefing_calques` (une ligne par phase), contrôle `briefing_calque_propre` (80 zones, 600 points par zone, nom de zone de 4 caractères). Toutes les cartes tiennent dans ces limites : **aucune migration nécessaire pour les zones**.

### Affichage des phases TacForce Hub (session 2)

- Seulement si `donnees.src` vaut `tfh` : table `TFH_ZONES` (couleurs, épaisseur, ordre neutre → attaque → défense → objectif), zone neutre sans fond, pas d'ombre. Les phases tracées par Katana gardent `BRC_ZONES`.
- Épaisseur : 0,4 pixel (objectif 0,2) quand la carte entière est à l'écran, puis elle grossit avec le zoom, comme chez eux (paramètre `ajuste` de `brcPeindre`). Même rendu dans le traceur et dans l'image enregistrée.
- Ordre d'affichage : fond, zones, icônes de la carte, dessins des joueurs au-dessus.
- Crédit `brCreditZones` : « Zones et phases : TacForce Hub » et « Maps by TacForce Hub », avec le lien ; aussi sur l'image enregistrée. Sans phase TacForce Hub affichée, la carte garde « Maps by » seul.
- Sélecteur de phase inchangé. Sur téléphone, le mot « Phase » était séparé de sa liste : corrigé.

### Couche « icônes de la carte » (session 2, vide)

- `BRI`, `briCharger`, `briPeindre`, `briMenu` dans `js/app.js`. Lit `cartes/icones/<clé>/<plateforme>-<version>.json` de la carte affichée ; changer de phase ne relit rien et ne change rien.
- Choix « Plateforme » (Mobile par défaut, PC) et « Version » (Aurora) dans le menu « Couches », propres à chaque écran, avec la case « Icônes de la carte ». Le menu apparaît donc aussi sans phase sur ces cartes.
- Types acceptés : les dix clés de `BRC_OBJETS`. Un fichier mal formé affiche « Icônes indisponibles. » sans bloquer la salle.
- **Aucune icône placée.** L'essai d'écran en invente une dans la page d'essai seulement.
- Nouvelle version du jeu : l'ajouter à `BRI_VERSIONS` et créer les fichiers de toutes les cartes.

## 5. Format des données (décidé en session 1)

### Zones : format existant gardé

`cartes/tacforcehub/<clé>.json` au lieu de `maps/<id_carte>/zones.json`. Raison : la salle, la base et les essais lisent déjà ce format ; un second format ferait deux vérités.

| Demande de Katana | Dans le format DFMM |
|---|---|
| carte | `carte` : la clé |
| phases dans l'ordre | un élément par phase : `nom` (« TFH · B1 / B2 »), `ordre` |
| zones | `donnees.z` : `t` (type), `n` (nom de l'objectif), `p` (points de 0 à 1) |
| source | `donnees.src` = `tfh` ; date de reprise dans ce fichier, section 7 |
| couleur | donnée par le type (tableau de la section 3) |
| icônes | `donnees.m` reste **vide** |

### Icônes : une liste par carte, sans phase

`cartes/icones/<clé>/<plateforme>-<version>.json`, plateforme `mobile` ou `pc` :

```json
{ "carte": "ascension", "plateforme": "mobile", "version": "VERSION", "icones": [] }
```

Une icône : `{ "id", "type", "x", "y", "libelle" }`, `x` et `y` de 0 à 1. **Pas de champ phase.**

- L'outil « Objets » actuel range les icônes **dans une phase** : contraire à cette règle. Le laisser en place, sans l'étendre, jusqu'à la session icônes 1 qui le remplacera. Aucun objet n'y a été posé à ce jour.
- Session icônes 1 : décider si « Enregistrer » écrit dans la base (Katana voit le résultat tout de suite, migration à prévoir) ou produit un fichier à publier par Claude Code.

### À savoir avant les icônes

Chez TacForce Hub, sur les 14 cartes dont nous avons le fond, **toutes les caisses de munitions et tous les ravitaillements de véhicules sont identiques dans toutes les phases**. En revanche les **objectifs, les bases et presque tous les véhicules changent selon la phase**, ainsi que les armes fixes de 8 cartes (Ascension, Threshold, Shafted, Cracked, Trench Lines, Trainwreck, Cyclone, Zenith Port). La règle « mêmes icônes pour toutes les phases » marche donc pour les objets fixes. Question posée à Katana en section 6.

## 6. Questions pour Katana

Le 22/12/2026, au lancement de la session 2, les trois réponses sont restées entre crochets (non choisies). Aucune ne bloque la session 3 ; la question 1 est à régler avant la session 4.

1. **Zenith Port** : ajouter leur fond de carte (nous ne l'avons pas) pour avoir la 15e carte ? À savoir avant la session 4. Recommandation : oui, cette carte est dans nos matchs libres.
2. **Version du jeu** à écrire dans le nom des fichiers d'icônes (exemple : le nom de la saison) ? En attendant : `mobile-aurora` et `pc-aurora`, listes vides (créées en session 2).
3. **Icônes qui changent avec la phase** (objectifs, bases, véhicules, certaines armes fixes) : ne pas les placer, ou prévoir une exception ? À savoir avant la session icônes 1.

## 7. Décisions et reprises

- 22/12/2026 (session 2) : reprise d'**Ascension**, données du jour, 0 écart.
- 22/12/2026 : une seule source, leurs JSON ; aucun calage ; format des zones existant gardé ; icônes rattachées à la carte.
- 22/12/2026 : crédit prévu « Zones et phases : TacForce Hub » (le vrai nom du site), en plus de « Maps by TacForce Hub ».
- 16/12/2026 : reprise de Cyclone, Cracked et Trench Lines (PR 171 à 175), vérifiée sans écart le 22/12/2026.

## 8. Méthode par carte (essayée sur Ascension, session 2)

1. `node outils/tacforcehub.mjs <clé> [<clé>…]` : télécharge leurs données, vérifie la taille et l'empreinte du fond, écrit `cartes/tacforcehub/<clé>.json` et les deux fichiers d'icônes vides, puis compare point par point. Résultat attendu : **0 écart**. En cas d'« ARRÊT », ne rien forcer.
2. Comparer phases, zones et doublons affichés avec le tableau de la section 2.
3. Ajouter la carte à `TFH_CARTES` (`js/app.js`), avec le nom anglais du tableau.
4. `node outils/comparer-tacforcehub.js <clé> <dossier>` (environ 10 s) : une planche PC et une planche téléphone, TacForce Hub à gauche, DFMM à droite. **Regarder les planches** et vérifier que l'écart « avec les zones » reste à environ 0,1 de l'écart « sans » (le reste vient de la photo du fond, réduite autrement par les deux sites). Montrer les planches à Katana.
5. Adapter les nombres dans `tests/e2e/briefing.e2e.js` (étapes « Séances : quatre cartes et 17 phases », « reprise sans doublon », « Phase invalide ») : nombre de cartes, de phases (+1 dans la reprise) et de zones.
6. Essais : `node --test tests/*.test.js`, puis `node tests/e2e/briefing.e2e.js` (environ 2 min, en arrière-plan). Certains essais d'écran partagent un port : ne pas lancer ensemble `bulle-apk`, `code-email`, `discussions` et les autres sans vérifier.
7. Changer `VERSION` dans `sw.js`, noter ici la carte et la date, puis PR et fusion. Les phases entrent dans la base quand Katana ouvre la salle de briefing.

`node outils/tacforcehub.mjs --verifier` compare toutes les cartes du dépôt à la source du jour, sans rien écrire (utile en session 5).

**Mesures d'Ascension** : 4 phases, 25 zones dont 7 doublons, 837 points dont 15 hors du fond, 0 écart. Écart moyen de couleur sur 255, avec puis sans les zones : PC 1,52 à 1,80 puis 1,50 à 1,78 ; téléphone 2,56 à 2,60 puis 2,47 à 2,50. L'outil redonne à l'octet près les fichiers de Cyclone, Cracked et Trench Lines.

**Essais, session 2** : 165 tests sur 165, salle de briefing 55 étapes sur 55. La voix réelle ne peut pas être essayée ici : seule son interface l'est, sur une imitation.

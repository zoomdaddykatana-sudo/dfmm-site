# Zones et phases TacForce Hub dans la salle de briefing : suivi

À relire **en entier** au début de chaque session de ce projet, à mettre à jour à la fin.
« TagForce » dans les demandes de Katana désigne **TacForce Hub** : https://tacforcehub.com/ (page des cartes : https://tacforcehub.com/warfare.html). Accord de reprise réglé, confirmé par Katana le 22/12/2026 : ne pas le revérifier.

> **Suite changée par Katana le 22/12/2026** : les icônes viennent de l'outil officiel, déjà placées. Voir le [plan](../CARTES-OFFICIELLES-PLAN.md). **Tout est en ligne, occupation comprise, et l'outil « Objets » est retiré.** Les sessions « Icônes 1 à 5 », les questions de la section 6 et la section 12 ci-dessous ne sont plus à suivre.

## 1. État

> **Zones terminées le 22/12/2026** (session 5) : 15 cartes, 56 phases et 308 zones, identiques à TacForce Hub dans le dépôt, sur le site et dans la vraie base. Contrôle en section 11, plan des icônes en section 12.

| Session | Contenu | État |
|---|---|---|
| 1 | Inventaire et plan, aucune zone reprise | **Faite le 22/12/2026** |
| 2 | Affichage fidèle, couche « icônes » vide, carte pilote **Ascension** | **Faite le 22/12/2026** (PR 359) |
| 3 | Trainwreck, Fault, Threshold, Shafted, Knife Edge | **Faite le 22/12/2026** (PR 361) |
| 4 | Monument, Aftershock, Akh Canal, Coliseum, The Mog et Zenith Port (fond ajouté) | **Faite le 22/12/2026** (PR 362) |
| 5 | Contrôle général de toutes les cartes, « Zones terminées » et plan des icônes | **Faite le 22/12/2026** (PR 363) |
| Icônes 1 | Éditeur d'icônes pour Katana (section 12) | **Prochaine**, après les réponses de Katana (section 6) |
| Icônes 2 à 5 | Types manquants et copie vers PC, puis trois contrôles après les poses de Katana (section 12) | Après l'éditeur |

Les groupes sont plus gros que « 1 ou 2 cartes par session », car il n'y a **aucun calage à faire** (section 3) : un même outil convertit toutes les cartes. Trainwreck et Fault passent en premier, car elles sont dans la rotation des matchs. Si une session devient trop longue, finir la carte en cours, la publier et noter ici ce qui reste.

**Calendrier** : les audits du 23 et du 24/12/2026 (`docs/AUDIT-PLAN.md`) modifient aussi `js/app.js`. Ne pas faire une session de ce projet en même temps qu'un audit.

## 2. Inventaire des cartes

Fonds : `cartes/tacforcehub/<clé>.webp`, tous en 4096 × 4096. Noms français : ceux du réglage `cartes_matchs_libres` (14 cartes ; Canal d'Akh n'y est pas, retirée par Katana le 29/11/2026 car absente du salon personnalisé). « Contraint » = Shafted est déduit par élimination.

| Clé | TacForce Hub | Nom français | Fond chez nous | Phases | Zones | Dont doublons | Zones chez nous |
|---|---|---|---|---|---|---|---|
| `cyclone` | Cyclone | Cyclone | oui | 5 : A, B1, C, D1 / D2, E1 / E2 | 22 | 0 | **en ligne** |
| `cracked` | Cracked | Craqué | oui | 3 : A, B1 / B2, C1 / C2 | 19 | 5 | **en ligne** |
| `trenchlines` | Trench Lines | Lignes de tranchées | oui | 5 : A, B1 / B2, C1, D1 / D2, E | 28 | 6 | **en ligne** |
| `ascension` | Ascension | Ascension | oui | 4 : A, B1 / B2, C1 / C2, D | 25 | 7 | **en ligne** |
| `trainwreck` | Trainwreck | Accident de train | oui | 4 : A, B1, C1 / C2, D1 / D2 | 29 | 11 | **en ligne** |
| `fault` | Fault | Faille | oui | 3 : A1, B1 / B2, C1 / C2 | 21 | 7 | **en ligne** |
| `threshold` | Threshold | Seuil | oui | 3 : A, B1 / B2, C1 / C2 | 19 | 5 | **en ligne** |
| `shafted` | Shafted | Contraint | oui | 3 : A, B1 / B2, C | 18 | 5 | **en ligne** |
| `knifeedge` | Knife Edge | Tranchant de couteau | oui | 3 : A, B1 / B2, C1 / C2 | 16 | 2 | **en ligne** |
| `monument` | Monument | Monument | oui | 4 : A, B1, C1 / C2, D1 / D2 | 18 | 0 | **en ligne** |
| `aftershock` | Aftershock | Réplique | oui | 4 : A, B1 / B2, C1 / C2, D1 | 18 | 0 | **en ligne** |
| `akhcanal` | Akh Canal | Canal d'Akh | oui | 4 : A, B1 / B2, C1, D1 / D2 | 18 | 0 | **en ligne** |
| `coliseum` | Coliseum | Colisée | oui | 4 : A, B1 / B2 / B3, C1 / C2, D1 / D2 / D3 | 21 | 0 | **en ligne** |
| `mog` | The Mog | Le Mog | oui | 3 : A, B1 / B2 / B3, C1 / C2 | 15 | 0 | **en ligne** |
| `zenithport` | Zenith Port | Port Zénith | oui (session 4) | 4 : A1, A1 / A, B1 / B2, C1 / C2 / C3 | 21 | 0 | **en ligne** |

- 15 cartes chez TacForce Hub, les 15 fonds chez nous.
- En ligne après la session 4 : **15 cartes, 56 phases et 308 zones**. Il ne reste aucune carte à reprendre.
- Zenith Port : fond de 753 ko téléchargé chez eux le 22/12/2026 (`/bilder/Warfare/maps/zenithport.webp`), 4096 × 4096, gardé tel quel.
- La carte Cyclone de la base utilise encore un ancien fond envoyé au stockage (4096 × 4096) ; l'affichage marche, rien à changer.

## 3. Comment TacForce Hub décrit ses zones

**Méthode retenue : lire leurs fichiers JSON.** Ni capture, ni tracé à la main.

- Données : `https://tacforcehub.com/data/warfare/<clé>.json`. Fond : `/bilder/Warfare/maps/<clé>.webp`. Dessin : SVG fait par `js/warfare-map.js`.
- Le JSON contient `width`, `height` (4096) et `sectors[]`, la liste des phases **dans l'ordre**. Chaque secteur a `zones[]` (`kind`, `points` en pixels, `label` pour les objectifs seulement), `markers[]` (icônes) et `vehicles[]`.
- Le site est accessible depuis l'environnement cloud, avec `curl` et avec Chromium (Playwright). `cdnjs.cloudflare.com` est bloqué : sans effet sur la carte.

**Calage : aucun.** Les 15 fonds ont la même empreinte MD5 que les leurs (vérifié le 22/12/2026). Coordonnée DFMM = pixel ÷ 4096, arrondie à 5 décimales (pile à mi-chemin : chiffre pair). Si une empreinte change un jour, ne pas reprendre la carte sans revoir ce point.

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

- `TFH_CARTES` : liste des cartes intégrées (15 aujourd'hui, toutes celles de TacForce Hub). **Ajouter une carte = une entrée ici, `cartes/tacforcehub/<clé>.json`, `cartes/officiel/<clé>.json` et la vignette.** `brFondLocal` et `brUrlCarte` trouvent alors seuls le fond WebP.
- `brPreparerCartes` : à la première ouverture par Katana, enregistre dans la base les cartes et phases absentes. **Les phases déjà présentes (même nom) ne sont jamais réécrites** : ne pas renommer une phase en ligne, sinon elle serait créée en double. Un fichier est lu par carte : mesures en section 9.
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

- **Remplacé le 22/12/2026** par les données de l'outil officiel ([plan](../CARTES-OFFICIELLES-PLAN.md), session 2) ; la suite de cette section est gardée pour mémoire.
- `BRI`, `briCharger`, `briPeindre`, `briMenu` dans `js/app.js`. Lit `cartes/icones/<clé>/<plateforme>-<version>.json` de la carte affichée ; changer de phase ne relit rien et ne change rien.
- **Mobile seulement depuis le 22/12/2026** (décision de Katana : choix « Plateforme » et fichiers PC retirés). Choix « Version » (Aurora) dans le menu « Couches », propres à chaque écran, avec la case « Icônes de la carte ». Le menu apparaît donc aussi sans phase sur ces cartes.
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

`cartes/icones/<clé>/<plateforme>-<version>.json`, plateforme `mobile` seulement :

```json
{ "carte": "ascension", "plateforme": "mobile", "version": "VERSION", "icones": [] }
```

Une icône : `{ "id", "type", "x", "y", "libelle" }`, `x` et `y` de 0 à 1. **Pas de champ phase.**

- L'outil « Objets » actuel range les icônes **dans une phase** : contraire à cette règle. Le laisser en place, sans l'étendre, jusqu'à la session icônes 1 qui le remplacera. Aucun objet n'y a été posé à ce jour.
- Session icônes 1 : décider si « Enregistrer » écrit dans la base (Katana voit le résultat tout de suite, migration à prévoir) ou produit un fichier à publier par Claude Code.

### À savoir avant les icônes

Chez TacForce Hub, sur les 14 cartes dont nous avons le fond, **toutes les caisses de munitions et tous les ravitaillements de véhicules sont identiques dans toutes les phases**. En revanche les **objectifs, les bases et presque tous les véhicules changent selon la phase**, ainsi que les armes fixes de 8 cartes (Ascension, Threshold, Shafted, Cracked, Trench Lines, Trainwreck, Cyclone, Zenith Port). La règle « mêmes icônes pour toutes les phases » marche donc pour les objets fixes. **Exception, Zenith Port** (vu en session 5) : même les caisses de munitions, les ravitaillements et les tyroliennes n'y sont montrés que dans certaines phases. Question posée à Katana en section 6, chiffres en section 12.

## 6. Questions pour Katana

Réponses du 22/12/2026 :

1. **Zenith Port : oui**, ajouter leur fond de carte. Fait en session 4.
2. **Version du jeu pour les icônes : `aurora`** (`mobile-aurora`, `pc-aurora`).
3. **Icônes qui changent avec la phase** (objectifs, bases, véhicules, certaines armes fixes) : Katana répondra plus tard. Expliquée avec un exemple et reposée à la fin de la session 5, avec les autres questions des icônes. **Réponses du 22/12/2026 (soir) : oui à A, B, D et E, comme recommandé.** Pour C, voir sous le tableau.

| Question | Réponse de Katana |
|---|---|
| A. Icônes qui changent selon la phase : choix 1, 2 ou 3 de la section 12 | **Choix 2** |
| B. Icônes enregistrées dans la base ou dans des fichiers | **Base** |
| C. Neuf types manquants | Outil de cartes officiel, voir le plan |
| D. PC : partir d'une copie des icônes Mobile, puis corriger | Oui |
| E. Ordre des cartes, avec Craqué en premier | Ordre de la section 12 |

Question C, **close par Katana le 22/12/2026** : données et images viennent de l'[outil de cartes officiel](https://www.playdeltaforce.com/events/mapswiki/en/index.html), selon le [plan](../CARTES-OFFICIELLES-PLAN.md).

## 7. Décisions et reprises

- 22/12/2026 (soir) : Katana choisit une liste par carte avec phases à cocher, l'enregistrement dans la base, la copie Mobile vers PC et l'ordre de la section 12 (Craqué en premier).
- 22/12/2026 (session 5) : contrôle général sans écart, **zones terminées** ; aucune reprise nécessaire.
- 22/12/2026 (session 4) : reprise de **Monument, Aftershock, Akh Canal, Coliseum, The Mog et Zenith Port**, données du jour, 0 écart. Fond et vignette de Zenith Port ajoutés.
- 22/12/2026 (session 3) : reprise de **Trainwreck, Fault, Threshold, Shafted et Knife Edge**, données du jour, 0 écart.
- 22/12/2026 (session 3) : vignettes légères pour la liste « Cartes et phases » (section 9).
- 22/12/2026 : Katana dit oui à Zenith Port et garde `aurora` comme version des icônes.
- 22/12/2026 (session 2) : reprise d'**Ascension**, données du jour, 0 écart.
- 22/12/2026 : une seule source, leurs JSON ; aucun calage ; format des zones existant gardé ; icônes rattachées à la carte.
- 22/12/2026 : crédit prévu « Zones et phases : TacForce Hub » (le vrai nom du site), en plus de « Maps by TacForce Hub ».
- 16/12/2026 : reprise de Cyclone, Cracked et Trench Lines (PR 171 à 175), vérifiée sans écart le 22/12/2026.

## 8. Méthode par carte (essayée sur Ascension, session 2)

1. `node outils/tacforcehub.mjs <clé> [<clé>…]` : télécharge leurs données, vérifie la taille et l'empreinte du fond, écrit `cartes/tacforcehub/<clé>.json` et les deux fichiers d'icônes vides, puis compare point par point. Résultat attendu : **0 écart**. En cas d'« ARRÊT », ne rien forcer.
2. Comparer phases, zones et doublons affichés avec le tableau de la section 2.
3. Ajouter la carte à `TFH_CARTES` (`js/app.js`), avec le nom anglais du tableau. Vignette : déjà faite pour les 15 fonds ; après l'ajout d'un fond, `python3 outils/vignettes-cartes.py`.
4. `node outils/comparer-tacforcehub.js <clé> <dossier>` (environ 10 s) : une planche PC et une planche téléphone, TacForce Hub à gauche, DFMM à droite. **Regarder les planches** et vérifier que l'écart « avec les zones » reste à environ 0,1 de l'écart « sans » (le reste vient de la photo du fond, réduite autrement par les deux sites). Montrer les planches à Katana. Un nombre très élevé sur la première phase seule = photo de TacForce Hub pas encore affichée (vu sur Trainwreck, 36,48, puis 2,53 après reprise) ; l'outil attend maintenant la photo.
5. Adapter les nombres dans `tests/e2e/briefing.e2e.js` (étapes « Séances : quinze cartes et 56 phases », « reprise sans doublon », « Phase invalide ») : nombre de cartes, de phases (+1 dans la reprise) et de zones.
6. Essais : `node --test tests/*.test.js`, puis `node tests/e2e/briefing.e2e.js` (environ 2 min, en arrière-plan). Certains essais d'écran partagent un port : ne pas lancer ensemble `bulle-apk`, `code-email`, `discussions` et les autres sans vérifier.
7. Changer `VERSION` dans `sw.js`, noter ici la carte et la date, puis PR et fusion. Les phases entrent dans la base quand Katana ouvre la salle de briefing.

`node outils/tacforcehub.mjs --verifier` compare toutes les cartes du dépôt à la source du jour, sans rien écrire (utile en session 5).

**Mesures d'Ascension** : 4 phases, 25 zones dont 7 doublons, 837 points dont 15 hors du fond, 0 écart. Écart moyen de couleur sur 255, avec puis sans les zones : PC 1,52 à 1,80 puis 1,50 à 1,78 ; téléphone 2,56 à 2,60 puis 2,47 à 2,50. L'outil redonne à l'octet près les fichiers de Cyclone, Cracked et Trench Lines.

**Essais, session 2** : 165 tests sur 165, salle de briefing 55 étapes sur 55. La voix réelle ne peut pas être essayée ici : seule son interface l'est, sur une imitation.

## 9. Mesures de la session 3 (22/12/2026)

| Carte | Phases | Zones (doublons) | Points | Écarts | PC, avec puis sans zones | Téléphone, avec puis sans |
|---|---|---|---|---|---|---|
| Trainwreck | 4 | 29 (11) | 737 | 0 | 2,52 à 2,62 / 2,63 à 2,66 | 3,44 à 3,57 / 3,49 à 3,53 |
| Fault | 3 | 21 (7) | 502 | 0 | 1,53 à 1,54 / 1,53 à 1,54 | 2,28 à 2,33 / 2,23 |
| Threshold | 3 | 19 (5) | 426 | 0 | 1,98 à 2,06 / 2,16 à 2,17 | 2,26 à 2,36 / 2,40 à 2,42 |
| Shafted | 3 | 18 (5) | 494 | 0 | 0,78 à 0,80 / 0,76 | 1,30 à 1,32 / 1,15 |
| Knife Edge | 3 | 16 (2) | 294 | 0 | 0,84 à 0,88 / 0,81 | 1,49 à 1,52 / 1,38 |

Aucun point hors du fond. `--verifier` : 0 écart sur les 9 cartes. Les 16 phases ont été regardées sur PC et sur téléphone : identiques à l'œil. Écart « avec » moins « sans » : 0,17 au plus.

**Vitesse** (téléphone imité : processeur 4 fois plus lent, réponse en 300 ms, 1,6 Mbit/s ; base imitée, 350 ms par demande) :

| Écran de Katana | 4 cartes | 9 cartes |
|---|---|---|
| Entrée dans la salle, cartes déjà enregistrées | 1,3 s | 1,7 s |
| Toute première entrée (enregistrement des cartes) | 3,0 s | 3,1 s |
| Onglet « Cartes et phases », avant | 10,3 s, 1,9 Mo | 25,8 s, 5,0 Mo |
| Onglet « Cartes et phases », avec les vignettes | | 0,9 s, 65 Ko |

- La préparation n'a lieu qu'une fois par ouverture du site, chez l'administrateur seul : rien ne change pour les invités.
- Vignettes `cartes/tacforcehub/<clé>-vignette.webp` (320 × 320, même image réduite), utilisées par `brVignette`. À garder **à côté des fonds**, pas dans un sous-dossier : `outils/version-appli.mjs` et `app-android/preparer.sh` ne l'excluraient pas de la même façon.
- Session 4 : refaire la mesure de l'entrée avec 15 cartes.

**Essais, session 3** : 165 tests sur 165, salle de briefing 55 étapes sur 55 (sélecteur de phase, dessin en direct et interface de la voix compris), les autres essais d'écran sans échec. La voix réelle reste à essayer entre deux téléphones : ici, elle est imitée.

## 10. Mesures de la session 4 (22/12/2026)

| Carte | Phases | Zones (doublons) | Points | Écarts | PC, avec puis sans zones | Téléphone, avec puis sans |
|---|---|---|---|---|---|---|
| Monument | 4 | 18 (0) | 443 | 0 | 2,23 à 2,26 / 2,26 | 2,84 à 2,87 / 2,78 à 2,79 |
| Aftershock | 4 | 18 (0) | 234 | 0 | 3,34 à 3,56 / 3,31 à 3,57 | 4,90 à 5,34 / 4,84 à 5,33 |
| Akh Canal | 4 | 18 (0) | 200 | 0 | 3,23 à 3,33 / 3,32 à 3,34 | 4,70 à 4,73 / 4,73 à 4,74 |
| Coliseum | 4 | 21 (0) | 341 | 0 | 3,59 à 3,61 / 3,68 à 3,69 | 6,47 à 6,76 / 6,59 à 6,78 |
| The Mog | 3 | 15 (0) | 455 | 0 | 2,77 à 2,82 / 2,79 à 2,83 | 3,28 à 3,98 / 3,23 à 3,94 |
| Zenith Port | 4 | 21 (0) | 193 | 0 | 1,28 à 1,99 / 1,20 à 1,94 | 2,69 à 3,79 / 2,45 à 3,60 |

Aucun point hors du fond. `--verifier` : 0 écart sur les 15 cartes. Les 23 phases ont été regardées sur PC et sur téléphone : identiques à l'œil. Écart « avec » moins « sans » : 0,24 au plus (Zenith Port, première phase, téléphone). Les nombres plus hauts de Coliseum et d'Aftershock sont les mêmes sans les zones : ils viennent de la photo, très détaillée.

**Vitesse** (téléphone imité comme en session 3 : processeur 4 fois plus lent, réponse en 300 ms, 1,6 Mbit/s, base imitée à 350 ms par demande ; 9 et 15 cartes mesurées avec le même outil, deux passages chacune, mêmes résultats à 0,04 s près) :

| Écran de Katana | 9 cartes | 15 cartes |
|---|---|---|
| Entrée dans la salle, cartes déjà enregistrées | 1,9 s, 94 Ko | 2,4 à 2,5 s, 133 Ko |
| Toute première entrée (enregistrement des cartes) | 3,4 s | 3,9 à 4,0 s |
| Onglet « Cartes et phases » | 0,6 s, 65 Ko | 0,7 s, 164 Ko |

- Environ 0,5 s de plus à l'entrée, une seule fois par ouverture du site, chez l'administrateur seul. Rien ne change pour les invités.
- Ne pas comparer directement avec les secondes de la section 9 : l'outil de mesure n'était pas gardé, il a été réécrit. Comparer les deux colonnes de ce tableau.

**Essais, session 4** : 165 tests sur 165, salle de briefing 55 étapes sur 55 (sélecteur de phase, dessin en direct et interface de la voix compris), les 21 autres essais d'écran sans échec. La voix réelle est imitée ici : à essayer entre deux téléphones.

## 11. Contrôle général (session 5, 22/12/2026)

| Contrôle | Résultat |
|---|---|
| `--verifier` sur les 15 cartes, données et fonds du jour | **0 écart** partout, aucune carte changée chez eux |
| Vraie base (lecture seule) | 15 cartes, 56 phases, 308 zones ; **56 phases sur 56 identiques** au dépôt (type, nom et chaque point), aucune en trop, aucune manquante, aucun nom en double |
| Site publié | les 15 fichiers de zones et les 30 fichiers d'icônes sont identiques au dépôt |
| Planches PC et téléphone | les 56 phases regardées sur les deux : identiques à l'œil, aucune ne pose problème ; écart « avec » moins « sans » : 0,24 au plus, comme avant |
| Noms, ordre des phases | identiques à leur page pour les 15 cartes |
| Couleurs | relevées de nouveau dans un navigateur sur les 308 zones : celles de la section 3 |
| Crédit et lien | présents dans le site publié et sur l'image enregistrée |
| Image enregistrée | fichier ouvert et regardé pour Ascension, Cyclone et Zenith Port, PC et téléphone : 4096 × 4096, zones et crédit corrects |
| Fichiers d'icônes | 30 sur 30 (`mobile-aurora`, `pc-aurora`), tous vides ; **aucune icône placée** |
| Essais | 166 tests sur 166 ; salle de briefing 55 étapes sur 55 ; les 23 autres essais d'écran réussis, dont « clans » à la seconde fois (la première : message « Candidature envoyée. » par-dessus le bouton « Postuler », ordinateur très chargé) |

- Contrôle refait le soir du 22/12/2026 sur le site du jour (après la PR 393) : source, dépôt, site publié, vraie base et mesures des planches, mêmes résultats.
- Comparaison avec la base : empreinte MD5 par phase, points arrondis à 5 décimales, calculée des deux côtés. Rien de personnel n'est lu.
- Les 13 phases reprises en premier (Cyclone, Cracked, Trench Lines) gardent dans la base 358 anciens repères automatiques du 16/12/2026. `brcRetirerImport` les cache : rien ne s'affiche. Aucun objet posé avec l'outil « Objets » dans la base.
- La voix est imitée dans les essais : seul un essai entre deux téléphones vérifie le vrai son.

## 12. Plan des icônes (préparé en session 5, aucun code)

Rappel : **Katana seul place les icônes.** Claude Code fait l'outil, n'en place aucune et ne recopie pas celles de TacForce Hub.

### Les icônes qui changent selon la phase

Relevé chez TacForce Hub (un emplacement = un type, une position et une orientation) : 884 emplacements sur les 15 cartes, dont 381 visibles dans toutes les phases et 503 dans certaines seulement.

Exemple, **Cyclone** (5 phases, 73 emplacements) : les 14 caisses de munitions et les 4 ravitaillements ne bougent jamais. Les 2 pièces d'artillerie côtière ne sont là qu'en phase A, et chaque objectif seulement dans la sienne.

| Choix | Ce que voit le joueur | Travail de Katana |
|---|---|---|
| 1. Tout, tout le temps | En phase A de Cyclone, il voit aussi les objectifs B1 à E2 et les bases des autres phases | Le plus simple : chaque icône posée une fois |
| **2. Une seule liste par carte, avec phases à cocher (recommandé)** | Seulement ce qui existe dans la phase affichée | Chaque icône posée une fois ; réglage de départ « Toutes les phases », phases cochées seulement si besoin |
| 3. Une liste séparée par phase | Comme le choix 2 | Les 14 caisses de Cyclone posées 5 fois, soit 70 poses au lieu de 14, et chaque correction à refaire 5 fois |

Le choix 2 garde la décision de Katana : l'icône appartient à la carte. Le champ `phases`, facultatif, ne fait que filtrer. Il contient les **noms** des phases (« TFH · B1 / B2 »), qui ne changent jamais, et non leur ordre, modifiable dans le traceur. Sans phase affichée : toutes les icônes.

### Où les enregistrer : la base (recommandé)

| | Base Supabase (recommandé) | Fichiers du dépôt |
|---|---|---|
| Après « Enregistrer » | Visible tout de suite | Visible après publication par Claude Code |
| Depuis le téléphone | Oui | Fichier à envoyer à chaque correction |
| Sauvegarde | Avec la sauvegarde hebdomadaire | Dans l'historique GitHub |
| À prévoir | Une migration (0101 si toujours libre) | Aucune |

- Une table `briefing_icones` : une ligne par carte, plateforme et version, liste contrôlée par la base (types connus, positions de 0 à 1, 300 icônes au plus). Écriture par Katana seul ; lecture comme les phases d'une séance, visiteurs invités compris.
- Une icône : `{ "id", "type", "x", "y", "r", "libelle", "phases" }`. `r` (angle) manque au format de la section 5 : à ajouter.
- Une seule source : la salle lit la base, et les 30 fichiers vides sont retirés en même temps que leur lecture.
- Deux appareils ouverts : refuser d'écraser une version plus récente. Table à accorder à `service_role` et à ajouter à `TABLES_SAUVEGARDE`.

### L'éditeur

Accès : Salle de briefing > Cartes et phases > une carte > « Icônes de la carte ».

1. En haut : Plateforme, Version, phase affichée en repère, nombre d'icônes et état de l'enregistrement.
2. Palette : toucher un type, puis toucher la carte.
3. Toucher une icône posée : la déplacer, l'orienter, la nommer, cocher ses phases, la dupliquer ou la retirer.
4. « Annuler », « Rétablir » et « Enregistrer ». Travail non enregistré gardé sur l'appareil en cas de coupure.

- **Téléphone** : palette et réglages dans un panneau en bas, boutons de 44 pixels au moins, deux doigts pour zoomer et déplacer la carte, quatre flèches pour ajuster finement (le doigt cache l'icône).
- **Ordinateur** : palette à gauche, réglages à droite, glisser à la souris, molette pour zoomer, flèches du clavier, Suppr, Ctrl+Z.

### Types d'icônes

- **Dix déjà prêts** (`BRC_OBJETS`, images découpées dans la capture de Katana) : objectif, base d'attaque, base de défense, véhicule d'assaut, bateau, ravitaillement des véhicules, caisse de munitions, artillerie côtière, canon antiaérien, mitrailleuse fixe. Plusieurs noms sont coupés (« Coastal A… », « Fixed Ma… ») : à écrire en entier.
- Objectif : une seule image, « A ». Lettre et numéro (B1, C2…) à dessiner par le site à partir du nom.
- **Neuf absents chez nous et présents chez TacForce Hub** : tyrolienne, ascenseur, Phalanx, véhicule léger amphibie, blindé amphibie, hélicoptère armé, hélicoptère de reconnaissance, chasseur de chars à roues, char léger GTQ-35. Images : captures du jeu par Katana. Ne pas prendre les images de TacForce Hub sans que Katana le demande.

### L'outil « Objets » actuel

Retiré en session Icônes 1, au moment où l'éditeur le remplace : deux outils pour la même chose se contrediraient. Rien à reprendre, puisqu'aucun objet n'y est posé (vérifié le 22/12/2026, à revérifier avant le retrait). Le traceur garde les zones et les repères des phases personnelles. `brcRetirerImport` reste.

### Sessions

| Session | Qui | Contenu |
|---|---|---|
| Icônes 1 | Claude Code | Table, éditeur sur téléphone et ordinateur avec les dix types, affichage dans la salle et sur l'image enregistrée, retrait d'« Objets », essais |
| Essai | Katana | Craqué, Mobile : la carte en entier, puis ses remarques |
| Icônes 2 | Claude Code | Remarques de l'essai, types manquants, « Copier Mobile vers PC », nouvelle version du jeu créée à partir de la précédente |
| Poses | Katana | À son rythme, sans Claude Code : chaque carte est visible dès « Enregistrer » |
| Icônes 3, 4 et 5 | Claude Code | Contrôle de cinq cartes à la fois : icônes en double, hors de la carte ou sans phase, lisibilité sur téléphone. Rien n'est déplacé sans Katana |

Cela remplace l'idée d'une session par carte, plateforme et version, devenue inutile si l'enregistrement va dans la base.

### Ordre des cartes

Entre parenthèses : emplacements chez TacForce Hub, pour estimer le travail.

1. **Rotation des matchs** : Craqué (35, carte d'essai), Ascension (93), Lignes de tranchées (58), Accident de train (86), Faille (68).
2. **Matchs libres**, de la plus rapide à la plus longue : Seuil (30), Contraint (34), Réplique (39), Tranchant de couteau (43), Le Mog (44), Monument (54), Cyclone (73), Colisée (74), Port Zénith (99).
3. **Canal d'Akh** (54), en dernier : absente du salon personnalisé.

Pour chaque carte : Mobile d'abord, PC ensuite.

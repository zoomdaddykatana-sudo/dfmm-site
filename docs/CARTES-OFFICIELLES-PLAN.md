# Salle de briefing : icônes et données de l'outil de cartes officiel

Demande de Katana du 22/12/2026. Source, choisie par Katana (ne pas rouvrir la question) : **Delta Force Map Tool**, https://www.playdeltaforce.com/events/mapswiki/en/index.html
**Warfare seulement.** Operations est hors du projet. **Projet terminé le 22/12/2026** : les trois sessions sont faites. Après une nouvelle version du jeu : section 8.

| Session | Contenu | État |
|---|---|---|
| 1. Données | Outil de reprise et fichiers des 15 cartes, rien de visible | **Faite le 22/12/2026**, 0 écart (section 7) |
| 2. Affichage | Icônes par phase, véhicules à déployer, crédit, en attaque / défense | **Faite le 22/12/2026** (PR 398, section 7), avant les audits, à la demande de Katana |
| 3. Occupation et fin | Mode occupation, ménage, contrôle général | **Faite le 22/12/2026** (PR 399, section 7), 0 écart |

## 1. Lancer une session (Katana)

Une **nouvelle session** par étape, dépôt `dfmm-site`, environnement « dfmm-site », mode « **Auto** ». Copier ce message en changeant seulement le numéro :

```
Fais la session 1 de docs/CARTES-OFFICIELLES-PLAN.md, du début à la fin. Je te donne toutes les autorisations de la section 2. Aucune pause et aucune question avant la fin : si un choix se présente, applique la section 2, note-le et continue. Fusionne, vérifie en ligne, puis fais-moi le bilan en français simple.
```

- **Session 1** : possible tout de suite, même pendant un audit (elle ne touche ni `js/app.js` ni `index.html`).
- **Sessions 2 et 3** : jamais en même temps qu'un audit ([plan](AUDIT-PLAN.md)), car elles modifient `js/app.js`.
- Session coupée (limite d'utilisation) : écrire dans la même session « Reprends où tu en es ».

## 2. Autorisations et règles pour ne jamais s'arrêter

**Autorisé sans demander** : lire et télécharger les données et images de la source et de TacForce Hub, modifier le site, les outils et les tests, créer les branches et PR, les fusionner quand les tests réussissent, vérifier le site publié. Aucune migration n'est prévue ; si elle devient indispensable, elle suit la règle habituelle (test d'abord).

**Choix déjà tranchés, à appliquer sans poser de question :**

| Cas | Règle |
|---|---|
| Donnée présente dans la source | La reprendre telle quelle |
| Donnée absente de la source, présente chez TacForce Hub | La prendre chez TacForce Hub et l'écrire dans le fichier (`source: "tfh"`) |
| Absente des deux | Ne rien inventer, la noter en section 7 |
| Différence entre PC et Mobile | Vraie différence du jeu : ne jamais compléter Mobile avec PC |
| Affichage sur le site (décision de Katana, 22/12/2026) | **Mobile seulement** : aucun choix PC ni donnée PC montrée, sessions 2 et 3 comprises. Les données PC restent dans `cartes/officiel/`, non lues |
| Donnée cachée par la source (son site ne l'affiche pas) | Ne pas la montrer, la noter |
| Deux valeurs contraires dans la source | Garder celle de la liste `init`, qui dessine la carte à l'ouverture |
| Icône sans position | La laisser de côté, la noter |
| Blocage après trois essais différents | Noter « Non fait » avec la raison, continuer la suite |

**À ne pas faire** : reprendre Operations ; modifier, renommer ou supprimer une phase enregistrée dans la base ; toucher aux dessins des joueurs ; changer un réglage de `parametres` ou un texte validé.

**Pour économiser** : ne pas refaire l'étude de la section 3 ; ne pas lire `js/app.js` en entier (noms à chercher en section 5) ; un seul outil pour toutes les cartes ; un seul passage complet des essais, à la fin ; pas de sous-agents ; planches de contrôle regroupées (une image pour plusieurs cartes).

## 3. Ce qui est déjà vérifié (22/12/2026)

- **Les zones sont déjà les bonnes.** Les 287 zones TacForce Hub en ligne sur 14 cartes existent toutes dans la source, au même point (moins de 1,5 pixel sur 4096), en PC comme en Mobile. **Aucune zone à refaire.**
- **Les fonds sont les mêmes** sur les 14 cartes : aucun calage, aucun fond à télécharger.
- La source n'a pas **Zenith Port** : zones, phases, icônes et véhicules de TacForce Hub (173 icônes posées sur ses 4 phases, avec les mêmes noms d'images).
- **Faille n'a que 3 phases** (A1, B1 / B2, C1 / C2), sur les deux sites. Une 4e (D1 / D2) dort dans les données de la source, qui ne l'affiche pas. Elle sort du fond de carte (tout D2 est en dehors), n'a presque aucune icône (2 bases et 3 bases, 2 objectifs) et TacForce Hub ne l'a pas. Rien à compléter : la garder cachée. Si Katana la voit dans le jeu, il envoie une capture.
- **Colisée 2** : carte d'essai cachée par la source, mêmes zones que Colisée. À ignorer.
- Icônes communes : toutes celles de TacForce Hub sont dans la source, sauf 5 ravitaillements de véhicules de Lignes de tranchées (PC seulement, absents en Mobile : voulu) et 2 petites différences de position (un véhicule de Réplique, une base du Canal d'Akh).
- **Accident de train** : 7 canons antiaériens sans position. Rien de plus chez TacForce Hub.
- **Tranchant de couteau**, phase 3 : C1 et C2 sont inversés entre deux listes de la source. `init` et TacForce Hub disent C1 à droite (x = 1913), C2 à gauche (x = 1603) : garder cela.
- **Cyclone**, phase 2 : la source dit « B », TacForce Hub « B1 ». Le nom de notre phase ne change pas.
- 38 images d'icônes utiles, 69 Ko en tout ; 16 images de véhicules (environ 30 Ko pièce, à réduire).

## 4. Comment la source décrit ses cartes

- Données : `<base>/js/lib/map_<code>.js`, base `https://www.playdeltaforce.com/events/mapswiki`. Fichiers JavaScript : les lire dans un bac à sable (`node:vm`, `window` vide), jamais dans le site.
- Codes : `pc` ascension · `ljd` threshold · `gc` shafted · `jq` cracked · `qhz` trenchlines · `df` knifeedge · `dg` trainwreck · `hdz` cyclone · `jzt` monument · `dc` fault · `yz` aftershock · `wmsyh` akhcanal · `dsc` coliseum · `mgjcq` mog.
- `window.<code>.info` : `width`, `height`, `centerX`, `centerY`, `rotate`, `sector` (**nombre de phases affichées** : ignorer ce qui dépasse).
- `window.<code>_mobile` et `_pc` : attaque / défense, `init[phase].typeList`, `mapArticle[phase]`, `deploy[phase]`. Avec `_s` à la fin : occupation, une seule liste, sans phase. `init` et `mapArticle` se répètent : retirer les doublons.
- Position de 0 à 1 sur notre fond, avec a = width / 128 et b = height / 128 :
  - `rotate` faux : X = (128 − (centerX − x) / a) / 256 ; Y = (128 + (centerY + y) / b) / 256
  - `rotate` 90 : X = (128 − (centerY + y) / b) / 256 ; Y = (128 − (centerX − x) / a) / 256
- Contour (`border`) : textes « X=…,Y=…,Z=… », même calcul. Noms : `据点` objectif, `进攻方基地` base d'attaque, `防守方基地` base de défense, `区域` zone de la phase (`g_qy…`, sans icône).
- Traductions françaises : `js/lib/i18n-dict.js`, `I18N_DICT.fr` (corriger les noms collés, comme « CanonAAFixe »).
- Images : `<base>/img/dzc_i/<icône>.png`, véhicules compris (`deploy_…`).
- **Piège** : un fichier absent répond « 200 » avec une page HTML de 27 645 octets. Vérifier `content-type`.
- `rotate` d'une icône : angle à ajouter à celui de la carte, voir `warInit` dans leur `js/main.js`.

## 5. Les sessions

### Session 1 — Données (aucun changement visible)

1. Écrire `outils/cartes-officielles.mjs` : les 14 cartes de la source, plus Zenith Port depuis TacForce Hub. Option `--verifier`, sans rien écrire, comme `outils/tacforcehub.mjs`.
2. Produire `cartes/officiel/<clé>.json`, un fichier par carte, avec Mobile et PC, attaque / défense et occupation. **Chaque icône écrite une seule fois**, avec la liste de ses phases (numéros d'ordre) : c'est le choix 2 de l'ancien plan des icônes, sans aucun travail pour Katana. Contenu : `type`, `x`, `y`, `r`, `phases` ; véhicules à déployer : camp, nom, nombre, délai ; zones pour l'occupation seulement.
3. Produire les images dans `cartes/officiel/icones/` (WebP, véhicules réduits) et la table des noms français.
4. Test `tests/cartes-officielles.test.js` : 15 cartes, positions de 0 à 1, types tous avec image et nom, phases existantes, limites de poids.
5. Contrôle : comparer les positions avec celles du vrai site ouvert dans un navigateur (`enterWarMap()`, `changeWarMap(code, 'mobile')`, puis cocher toutes les icônes). **Attendu : 0 écart.**

**Finie quand** : fichiers fusionnés, 0 écart, manques notés en section 7.

### Session 2 — Affichage en attaque / défense

1. La couche `BRI` (`briCharger`, `briLire`, `briPeindre`, `briMenu` dans `js/app.js`) lit `cartes/officiel/<clé>.json` (partie `mobile` seulement) au lieu des 15 fichiers vides. Filtrer par la phase affichée (`BR.s.calque`, rang de la phase TFH) ; sans phase : icônes présentes dans toutes les phases.
2. Une case par famille : objectifs et bases, véhicules, ravitaillement, munitions, armes fixes, déplacements (tyrolienne, ascenseur). Départ sur téléphone : objectifs, bases, véhicules et armes fixes cochés, le reste au choix, pour garder la carte lisible.
3. Toucher une icône affiche son nom. Panneau « Véhicules à déployer » par camp : image, nom, nombre, délai.
4. Même rendu sur l'image enregistrée, pour les invités et les visiteurs, et hors connexion dans l'application (données embarquées, vérifier `app-android/preparer.sh` et `outils/version-appli.mjs`).
5. Crédit en bas : « Cartes et données : Delta Force », avec le lien vers l'outil officiel. Le crédit TacForce Hub reste, car zones et fonds ont été repris chez eux.
6. Essais : `tests/briefing.test.js`, `tests/e2e/briefing.e2e.js`, planches téléphone et ordinateur des 15 cartes regardées, vitesse d'ouverture comparée à avant.

**Finie quand** : les 15 cartes sont en ligne avec leurs icônes et contrôlées sur le site publié.

### Session 3 — Occupation, ménage et contrôle

1. Mode occupation : une phase « Occupation » en plus par carte, sauf Zenith Port (absente des deux sources), ajoutée toute seule par `brPreparerCartes`, avec les zones et les icônes de l'occupation. Aucune phase existante n'est touchée. Le choix passe par le sélecteur actuel, donc déjà reçu en direct par tous.
2. Ménage : retirer l'outil « Objets » (vérifier d'abord dans la base qu'aucun objet n'y est posé, sinon le garder), les 15 fichiers vides de `cartes/icones/` et leur écriture dans `outils/tacforcehub.mjs`. Garder `brcRetirerImport`.
3. Contrôle général : `--verifier` des deux outils, toutes les phases sur téléphone et ordinateur, invités et visiteurs, image enregistrée, tous les essais.
4. Mettre à jour les notes, clore la ligne du registre, écrire à Katana comment mettre à jour les données après une nouvelle version du jeu (une commande, puis une PR).

**Finie quand** : contrôle général sans écart et notes à jour.

## 6. Ce que ce plan remplace

L'éditeur d'icônes et les sessions « Icônes 1 à 5 » de `docs/tagforce/NOTES.md`, section 12 : les icônes arrivent déjà placées, Katana n'a plus rien à poser. Ses réponses du même soir (section 6 de ces notes) s'appliquent ainsi :

- **A, une liste par carte avec phases : gardée**, remplie automatiquement.
- **B (base), D (copie Mobile vers PC) et E (ordre des cartes)** : sans objet, car rien n'est posé à la main et la source sépare déjà PC et Mobile.
- **C, neuf types manquants** : images de l'outil officiel.

Corriger ou ajouter une icône : éditeur fait le 22/12/2026, section 9.

## 7. Manques et choix notés pendant les sessions

### Session 1 (22/12/2026)

**Résultat** : `outils/cartes-officielles.mjs`, 15 cartes, 53 images et les noms français dans `cartes/officiel/` (450 Ko en tout ; format et mise à jour : `LISEZMOI.md` du dossier). Comparaison avec le vrai site ouvert dans Chromium (`outils/comparer-cartes-officielles.js`) : 132 vues (14 cartes, Mobile et PC, chaque phase et l'occupation), 4 662 icônes, 560 véhicules, 350 zones, **0 écart**. Des erreurs mises exprès sont bien détectées. Zenith Port comparée aux données de TacForce Hub : 180 icônes sur ses 4 phases, 0 écart.

**Manques (rien d'inventé)**
- Accident de train : 7 canons antiaériens sans position.
- Tranchant de couteau, occupation : 8 caisses de munitions placées très loin hors de la carte par la source, laissées de côté.
- Hélicoptère Osprey (Colisée, occupation) : aucune image chez la source, `image` vaut `null`.
- Zenith Port : TacForce Hub ne sépare pas Mobile et PC (mêmes données dans les deux), ne donne pas le nombre de véhicules et n'a pas l'occupation.
- Colisée : la source a l'angle de ses canons, mais mal écrit ; son site et TacForce Hub les montrent droits, nous aussi.
- Seuil, occupation Mobile : la source l'étiquette « PC » mais l'affiche en Mobile, donc gardée.
- Cyclone, occupation : 2 bases sans image, que la source n'affiche pas. Leurs contours sont gardés.
- Véhicules présents dans les données mais jamais affichés par la source, laissés de côté : Cyclone (scooters des mers en phases 2 et 3, canots d'assaut en occupation), Monument (phases 2 et 3), Réplique (phases 3 et 4), Lignes de tranchées et Ascension (un quad en occupation), Accident de train et Canal d'Akh (occupation Mobile). Liste complète : lancer l'outil avec `--verifier`.

**Choix appliqués**
- Objectif ou base placé à deux endroits par la source : celui de `init` est gardé (Ascension Mobile phase 1, Tranchant de couteau phase 3, Accident de train occupation PC). Une base présente dans une seule des deux listes est gardée.
- Conditions d'apparition gardées en français (`cond`), avec le nombre de tickets propre à Mobile ou PC. À montrer avec le nom de l'icône en session 2. « Activé au début » n'est pas écrit.
- GTQ-35 : la source lui donne parfois l'image du M1A4 ; son image habituelle est gardée partout.
- Bases : images verte pour les attaquants et rouge pour les défenseurs, comme nos zones.
- Noms français de la source corrigés quand ils étaient collés ou mal traduits (« CanonAAFixe », « voix » au lieu de tickets).

### Session 2 (22/12/2026)

**Résultat** : la couche `BRI` (`js/app.js`) lit `cartes/officiel/<clé>.json` (partie `mobile`, attaque / défense) et `noms.json`. Six cases dans « Couches », nom et condition d'une icône au toucher, panneau « Véhicules à déployer », crédit « Cartes et données : Delta Force », même rendu sur l'image enregistrée. Essai `tests/e2e/cartes-officielles.e2e.js` : 15 cartes, 56 phases, téléphone (invité) et ordinateur (hôte), chaque icône réellement dessinée comparée au fichier (image, position, angle), **0 écart** ; planches de contrôle regardées. Avec `DFMM_SITE=https://zoomdaddykatana-sudo.github.io/dfmm-site/`, le même essai contrôle les fichiers publiés.

**Vitesse** (téléphone imité, 4 Mb/s, 4 passages) : fond affiché en 5,9 s au lieu de 5,8 s, icônes 0,3 s après, 63 Ko de plus sur 2,3 Mo.

**Choix appliqués**
- Départ réduit sur téléphone (objectifs, bases, véhicules, armes fixes) ; tout est coché sur ordinateur et tablette. Le choix revient au départ quand la carte change, comme avant.
- Phase reconnue par son rang parmi les phases « TFH · » : une phase personnelle de Katana ne décale rien et montre, comme « Aucune », les icônes présentes dans toutes les phases, sans véhicules à déployer (ils changent à chaque phase). **Session 3** : ne pas faire commencer le nom de la phase « Occupation » par « TFH · ».
- Le choix « Version » (Aurora) est retiré : la source n'en a pas. Les anciennes cases (Attaque, Défense…) ne s'affichent que si la phase contient d'anciens repères.
- Zenith Port garde le seul crédit TacForce Hub, d'où viennent ses données.
- Osprey (Colisée) : ligne sans image, la source n'en a pas.
- Une ligne de véhicule répétée par la source (Accident de train, quads) est gardée telle quelle.
- Application Android : fichiers et images compris dans l'APK et dans sa mise à jour, sans changement d'outil. Le briefing lui-même demande toujours Internet (salle, fonds et voix).

### Session 3 (22/12/2026)

**Résultat** : une phase « Occupation » de plus sur 14 cartes (pas Zenith Port), avec ses zones, ses icônes et ses véhicules, Mobile seulement. Outil « Objets », ses dix images et les 15 listes vides de `cartes/icones/` retirés. Sans migration.

**Contrôles, 0 écart**
- `--verifier` des deux outils : 15 cartes identiques à leurs sources. Comparaison avec le vrai site officiel dans Chromium : 132 vues, 4 662 icônes, 560 véhicules, 350 zones.
- `tests/e2e/cartes-officielles.e2e.js` : 15 cartes, 56 phases et 14 occupations, téléphone (invité) et ordinateur (hôte) ; chaque icône, chaque contour de zone et chaque véhicule comparés aux fichiers ; visiteur extérieur et image enregistrée aussi.
- Les 14 occupations passées dans le contrôle de la base (`briefing_calque_propre`, base imitée) : acceptées, zones rendues à l'identique.

**Choix appliqués**
- La phase est enregistrée dans la base à la première ouverture du briefing par Katana, comme les autres. Le fichier officiel n'est lu que tant qu'elle manque : rien de plus à charger ensuite.
- Nom exact « Occupation », sans « TFH · » : le rang des phases d'attaque / défense ne change pas. Ni renommée ni supprimée dans le traceur (elle serait recréée) ; « Dupliquer » en fait une copie libre.
- Zones dans le même style que les autres phases. La base n'accepte que la source « tfh » : celle de l'occupation (« officiel ») est ajoutée à la lecture (`brcNettoyer`). Crédit : « Cartes et données : Delta Force » et « Maps by TacForce Hub ».
- Véhicules qui dépendent d'un objectif (Ascension, Craqué, Lignes de tranchées) : titre « Objectif C tenu ».
- « Objets » retiré : dans la vraie base, aucun objet n'avait été posé (seulement les anciens repères automatiques du 16/12, toujours cachés par `brcRetirerImport`).

**Manques de la source (rien d'inventé)**
- Le Mog : pas de zone autour des objectifs, seulement leurs icônes. Monument : ni zone verte ni zone rouge en Mobile.
- Canal d'Akh, Tranchant de couteau, Contraint : aucun véhicule affiché en Mobile. Accident de train : défenseurs seulement.

## 8. Mettre à jour après une nouvelle version du jeu

**Katana** : ouvrir une nouvelle session (dépôt et environnement « dfmm-site », mode « Auto ») et envoyer :

```
Le jeu a une nouvelle version. Mets à jour les cartes officielles en suivant la section 8 de docs/CARTES-OFFICIELLES-PLAN.md, puis fusionne et fais-moi le bilan en français simple.
```

**Claude Code** :
1. `node outils/cartes-officielles.mjs --verifier` et `node outils/tacforcehub.mjs --verifier` : disent ce qui a changé, sans rien écrire. Rien de changé : s'arrêter là.
2. `node outils/cartes-officielles.mjs` (une seule commande réécrit icônes, véhicules et occupation), `node outils/comparer-cartes-officielles.js` (attendu : 0 écart), tests, `VERSION` de `sw.js`, PR.
3. **Zones** : celles déjà enregistrées dans la base (phases « TFH · » et « Occupation ») ne sont jamais réécrites par le site. Si elles changent, mettre à jour ces lignes de `briefing_calques` à part, après avoir vérifié que Katana ne les a pas retouchées.
4. Nouvelle carte : fond, vignette et phases d'abord (`docs/tagforce/NOTES.md`, section 4).
5. Corrections de Katana (section 9) : gardées. Une icône officielle qu'il avait retirée réapparaît si la source change sa position : regarder les cartes corrigées avec lui, pour enlever les doublons.

## 9. Corrections de Katana (22/12/2026, migration 0101)

Constat de Katana : des artilleries du jeu manquent dans l'outil officiel. Vérifié le jour même avec `--verifier` : nos 15 cartes sont identiques à la source, donc le manque vient d'elle.

- **Page** `#briefing-i<n° de carte>` : Salle de briefing > Cartes et phases > « Modifier les icônes », ou « Couches » dans la salle (hôte). Katana seul.
- **Icônes proposées** : les 39 types de `noms.json` et les 16 images de véhicules (`v_<clé>` dans la base).
- **Actions** : ajouter, déplacer (glisser ou flèches), orienter, choisir les phases, noter, retirer, annuler, rétablir, revenir aux icônes officielles. Une nouvelle icône est visible dans la phase affichée seulement ; cocher les autres au besoin.
- **Base** : `briefing_icones`, une ligne par carte, seulement les différences avec le fichier (`a` ajoutées, `r` officielles retirées ; phase 0 = occupation). Une icône officielle modifiée = retirée + ajoutée. Mélange fait par `briCorriger` (`js/app.js`).
- **Protections** : numéro de version (deux appareils ne s'écrasent pas), travail non enregistré gardé sur l'appareil, 300 icônes ajoutées au plus par carte.
- **Direct** : après « Enregistrer », les séances ouvertes sur la carte se mettent à jour seules.
- **Crédit** : « Cartes et données : Delta Force, complétées par DFMM » sur une carte corrigée.
- **Non compris** : zones (traceur des phases) et panneau « Véhicules à déployer » (toujours celui de la source).
- **Essais** : `supabase/tests/0101_briefing_icones_test.sql`, `tests/e2e/icones-carte.e2e.js`.

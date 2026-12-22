# Icônes, véhicules et occupation (Warfare)

Source : [outil de cartes officiel Delta Force](https://www.playdeltaforce.com/events/mapswiki/en/index.html), repris le 22/12/2026. Zenith Port, absente de cet outil, vient de [TacForce Hub](https://tacforcehub.com/warfare.html). Règles et choix : [plan](../../docs/CARTES-OFFICIELLES-PLAN.md).

**Ne pas corriger ces fichiers à la main** : ils sont écrits par `outils/cartes-officielles.mjs`.

## Mettre à jour

1. `node outils/cartes-officielles.mjs --verifier` : dit quelles cartes ont changé chez la source, sans rien écrire.
2. `node outils/cartes-officielles.mjs` : réécrit les 15 cartes, `noms.json` et les images (python3 et Pillow). Une icône, un véhicule ou une condition inconnus arrêtent la carte : les ajouter en haut de l'outil.
3. `node outils/comparer-cartes-officielles.js` : compare avec le vrai site ouvert dans Chromium (environ 15 s). Attendu : 0 écart.
4. `node --test tests/cartes-officielles.test.js`, puis PR.

Les **zones d'occupation déjà enregistrées** dans la base ne changent pas toutes seules : [plan, section 8](../../docs/CARTES-OFFICIELLES-PLAN.md).

## Format

`<clé>.json` : `carte`, `source` (`officiel` ou `tfh`), `phases` (nombre), puis `mobile` et `pc`, chacun avec :

- `attaque` : attaque / défense, `icones` et `vehicules` ;
- `occupation` : `icones`, `vehicules` et `zones`, ou `null` pour Zenith Port.

| Champ | Sens |
|---|---|
| `type` | clé de `noms.json` (nom français, famille, image) |
| `x`, `y` | position de 0 à 1 sur le fond de `cartes/tacforcehub/` |
| `r` | angle final en degrés, sens horaire ; absent = image droite |
| `cond` | condition d'apparition, en français ; absente = présente dès le début |
| `phases` | numéros des phases, à partir de 1, dans l'ordre des phases TFH |
| véhicule : `camp` | `attaque` ou `defense` ; en occupation, `objectif` (« C ») quand il dépend d'un objectif tenu |
| véhicule : `nombre`, `delai` | quantité et délai en secondes ; absents quand la source ne les donne pas |
| zone : `t`, `n`, `p` | comme les zones du briefing (`verte` attaquants, `rouge` défenseurs, `grise`, `objectif`) |

Une icône n'est écrite qu'une fois. Elle revient seulement si son angle ou sa condition change d'une phase à l'autre (2 cas). Toutes les images n'ont pas la même taille : les garder dans un carré, sans les étirer.

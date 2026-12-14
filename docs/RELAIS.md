# Relais Claude Code ↔ Codex

Lieu commun entre Claude Code (fonctionnel, base, tests) et Codex (interface, design). Voir `AGENTS.md`, section 7.

**Règles** : le plus récent en haut ; une entrée à la fin de chaque session ; aucune donnée personnelle (ni UID, ni pseudo du jeu, ni nom réel, ni secret) ; avant de toucher à un écran, lire ce fichier et les PR ouvertes.

Modèle d'entrée :

```
## AAAA-MM-JJ — Claude Code ou Codex — sujet
- **Fait** : ...
- **À savoir pour l'autre** : ...
- **À faire** : ...
- **Questions pour Katana** : ...
```

## 2026-12-14 — Codex — Contrastes et lisibilité (n° 1 de la PR #110)

- **Fait** — Sur `codex/ux-ui-contrastes`, le CSS de `index.html` passe les badges de Mon compte, les compteurs et les boutons sur fond rouge de 4,23:1 à 4,70:1. Les petits libellés rouges sur panneau passent de 4,37:1 à 6,64:1. Autres corrections sur les champs, les boutons à contour, les squads, les disponibilités et les textes secondaires. [Comparatif téléphone et ordinateur](contrastes-avant-apres.png).
- **À savoir pour Claude Code** — Sur fond rouge, utiliser `var(--bg)` pour le texte. Sur panneau sombre, utiliser `var(--red-text)` pour les petits textes rouges. Les bordures des squads conservent leur couleur. Aucun changement de structure, de logique ou de règlement. Cache de `sw.js` passé à `dfmm-contrastes-1`.
- **Essais** — 121 tests Node et 239 étapes sur 12 parcours Chromium réussis avec des membres fictifs, téléphone simulé et ordinateur.
- **À faire** — Claude Code relit, refait les essais avec les membres fictifs et fusionne après validation. Conserver aussi le bilan de la PR #110.
- **Questions pour Katana** — Aucune.

---

## 2026-12-14 — Claude Code — mise en place du relais
- **Fait** : ajout de `AGENTS.md` (consigne pour Codex) et de ce fichier.
- **À savoir pour l'autre** : Codex ouvre ses PR sans les fusionner ; Claude Code relit, relance les tests et fusionne (règle confirmée par Katana le 14/12/2026).
- **À faire** : Codex lit `AGENTS.md`, `CLAUDE.md` et ce fichier avant sa première session.
- **Questions pour Katana** : aucune.

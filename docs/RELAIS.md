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

---

## 2026-12-14 — Codex — Discussions, amélioration n° 2 de la PR #110

- **Fait** — Sur `codex/ux-ui-discussions`, « Supprimer » mesure au moins 44 px de haut, reste à droite à 12 px minimum de l’heure sur la même ligne et passe à la ligne si nécessaire. [Captures avant/après](discussions-avant-apres.png). Cache `dfmm-discussions-1` dans `sw.js`.
- **À savoir pour Claude Code** — Seul le CSS de `.di-qui` et `.di-sup` change dans `index.html`. Aucun changement de couleur, de balisage, de droits ou d’action. Les captures du fil sont identiques avec et sans le CSS de la PR #112 appliqué au nouveau rendu.
- **Tests** — 121 tests Node réussis. Discussions avec de faux membres, 15 étapes sur 15 avant et après. Contrôles Chromium à 320, 360, 380 et 1 280 px, sans débordement. Retour à la ligne observé à 320 px avec le badge Katana.
- **À faire** — Claude Code relit, teste et fusionne. Les PR #110 et #112 sont encore ouvertes au départ de `11f4cd2`. Conserver les entrées du relais et les contrastes de #112, puis vérifier que la dernière fusion utilise une nouvelle version du cache.
- **Questions pour Katana** — Aucune.

## 2026-12-14 — Claude Code — mise en place du relais
- **Fait** : ajout de `AGENTS.md` (consigne pour Codex) et de ce fichier.
- **À savoir pour l'autre** : Codex ouvre ses PR sans les fusionner ; Claude Code relit, relance les tests et fusionne (règle confirmée par Katana le 14/12/2026).
- **À faire** : Codex lit `AGENTS.md`, `CLAUDE.md` et ce fichier avant sa première session.
- **Questions pour Katana** : aucune.

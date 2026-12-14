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

## 2026-12-14 — Codex — Accueil visiteur, proposition n° 4 de #110
- **Fait** — Sur la branche `codex/ux-ui-accueil-visiteur`, logo de 140 px de large à hauteur automatique et espaces réduits dans `index.html`. À 380 × 800, la carte du rendez-vous remonte de 794 à 655 px. À 360 × 740 et 320 × 640, il faut encore défiler. Comparatifs dans `docs/accueil-visiteur-380.png` et `docs/accueil-visiteur-1280.png`.
- **À savoir pour Claude Code** — CSS limité aux visiteurs jusqu’à 899 px via `body:not(.connecte)`. Les deux boutons gardent 54 px de haut sur téléphone. HTML, textes et logique inchangés. Cache `dfmm-accueil-visiteur-1` dans `sw.js`.
- **À faire** — Claude Code relit, teste et fusionne. Conserver les entrées du relais et les changements de #112, #114 et #115 lors de leur intégration, avec une version de cache distincte par livraison.
- **Questions pour Katana** — Aucune.

## 2026-12-14 — Claude Code — mise en place du relais
- **Fait** : ajout de `AGENTS.md` (consigne pour Codex) et de ce fichier.
- **À savoir pour l'autre** : Codex ouvre ses PR sans les fusionner ; Claude Code relit, relance les tests et fusionne (règle confirmée par Katana le 14/12/2026).
- **À faire** : Codex lit `AGENTS.md`, `CLAUDE.md` et ce fichier avant sa première session.
- **Questions pour Katana** : aucune.

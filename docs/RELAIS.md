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

## 2026-12-14 — Codex — Classements, proposition n° 3 de #110
- **Fait** — Sur `codex/ux-ui-classements` depuis `main` (`5595ae7`), les informations de publication et de réclamation précèdent les cartes. Avant la première publication, les deux messages forment un seul encadré. Quatre comparatifs dans `docs/classements-*.png` (0 pour vide, 1 pour publié).
- **À savoir pour Claude Code** — Dans `index.html`, `#cl-meta` suit directement `.cl-tete`. Le style de l’encadré repose sur `.cl-card` enfant direct de `#cl-body` à vide. Les cartes publiées utilisent `.cl-acc`. Aucun changement de texte, de logique ou de droits. Cache `dfmm-classements-1` dans `sw.js`.
- **Vérifié** — 121 tests Node, parcours Community (13 étapes) et lot3a (55 étapes), essais Chromium avec données fictives à 320, 360, 380 et 1 280 px (vide, provisoire, final, archives et trois onglets). Rendu vide et provisoire également contrôlé avec les styles de #112 et #114 dans une copie temporaire.
- **À faire** — Claude Code relit, relance les tests et fusionne. Conserver les entrées du relais de #110, #112 et #114 et leurs améliorations. Renouveler la version du cache à chaque fusion qui touche le site.
- **Questions pour Katana** — Aucune.

## 2026-12-14 — Claude Code — mise en place du relais
- **Fait** : ajout de `AGENTS.md` (consigne pour Codex) et de ce fichier.
- **À savoir pour l'autre** : Codex ouvre ses PR sans les fusionner ; Claude Code relit, relance les tests et fusionne (règle confirmée par Katana le 14/12/2026).
- **À faire** : Codex lit `AGENTS.md`, `CLAUDE.md` et ce fichier avant sa première session.
- **Questions pour Katana** : aucune.

# Pastilles rouges « nouveau » — plan

Demande de Katana du 23/12/2026. **Projet noté, aucun code écrit : attendre que Katana dise de commencer.**

## Principe demandé

- Une pastille rouge sur un onglet du bas quand il contient quelque chose de nouveau.
- Dans l'onglet, une pastille rouge sur chaque élément nouveau (exemple : chaque groupe de discussion non lu).
- Ouvrir un élément efface sa pastille ; les éléments pas encore ouverts gardent la leur.

## Par onglet

| Onglet | Aujourd'hui | Prévu |
|---|---|---|
| Accueil | Nombre d'actualités nouvelles | Gardé ; un point en plus pour un nouveau classement publié |
| Équipe | Rien | Point quand les résultats d'une rencontre sont publiés, effacé à l'ouverture de cette rencontre |
| Agenda | Rien | Point pour un événement nouveau, annulé ou dont la date change, effacé à son ouverture |
| Discussions | « 2 nouveaux » dans la liste, rien sur l'onglet | Nombre sur l'onglet et sur chaque groupe non lu |
| Mon compte | Nombre de notifications et messages non lus | Gardé, avec la pastille sur la ligne concernée |

Rien sur le Règlement ni la Cagnotte, rien pour les visiteurs sans compte.

## Choix retenus

Conseils de Claude Code, présentés à Katana en sept questions le 23/12/2026. Katana a répondu « tu peux coder les pastilles » sans en changer un seul ; il peut encore les modifier avant le code.

1. Nombre pour les discussions, simple point pour l'Agenda et l'Équipe.
2. La pastille de l'onglet reste tant qu'un élément n'est pas ouvert ; toucher l'onglet ne suffit pas.
3. Discussions : tous les groupes du joueur comptent (Général, LEAGUE UV, clan, groupes réservés, événements).
4. Agenda : événements de la communauté seulement, pas les matchs de la LEAGUE UV.
5. Nouveau classement : point sur l'Accueil, effacé à l'ouverture des classements.
6. Agenda, Équipe et Classements : « déjà vu » retenu sur chaque appareil seulement, rien dans la base.
7. Au lancement, ces trois parties partent de zéro : rien d'ancien ne s'allume.

## Repères pour le code

- `etiquetteNav`, `majPastilleCompte`, `majPastilleActus` (`js/app.js`) : pastilles existantes des onglets.
- `discussions_liste` donne déjà `non_lus` par groupe ; `diCarteGroupe` l'affiche ; `bulleLue` le remet à zéro.
- Style : `.nav a .cpt` (`index.html`).

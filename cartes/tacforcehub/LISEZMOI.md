# Cartes TacForce Hub

Images des 14 cartes Warfare de TacForce Hub (https://tacforcehub.com/), reprises avec l'accord de leur équipe, donné le 15/12/2026 à Katana (demande envoyée par e-mail : montrer leurs images de cartes dans la salle de briefing, avec leur nom et un lien vers leur site).

## Données des cartes (second accord, 15/12/2026)

Après les images, TacForce Hub a aussi accepté que Katana reprenne leurs informations sur les cartes : phases (secteurs, zones), repères et véhicules disponibles. Pour l'instant, **3 cartes seulement** :

- `cyclone.json`, `trenchlines.json`, `cracked.json` : copies exactes de `https://tacforcehub.com/data/warfare/<clé>.json` (rien de modifié, rien d'inventé). Cyclone et Trench Lines ont 5 secteurs (phases A à E), Cracked en a 3 (A à C).
- `icons/` : 19 icônes de leurs repères (`https://tacforcehub.com/bilder/Warfare/icons/<icône>.png`) : bases, objectifs, véhicules posés, armes fixes. Les caisses de munitions et les stations de ravitaillement ne sont pas reprises (choix de Katana : carte plus lisible).
- Dans « Tracer les phases » (Katana seul), le bouton « Créer les phases depuis TacForce Hub » crée une phase par secteur (zones verte, rouge, grise, d'objectif, repères, véhicules disponibles), que Katana retouche ensuite à la main. Les noms des véhicules restent en anglais, comme dans le jeu.
- Partout où ces données s'affichent (liste des véhicules dans « Tracer les phases » et dans la séance), la mention « Phases, repères et véhicules : TacForce Hub, repris avec leur accord » et le lien vers leur site sont affichés.

## Règles

- Leur nom et le lien vers leur site s'affichent sous chaque carte qui en vient (fichier stocké avec le préfixe `tfh-`) et sous leurs données.
- Ne pas retirer ces mentions. S'ils retirent leur accord : supprimer ce dossier, les cartes `tfh-` de la salle de briefing et les phases créées depuis leurs données (`donnees.src = 'tfh'` dans `briefing_calques`).
- Texte exact de leur réponse et conditions : à recopier dans `docs/HISTORIQUE.md` (section « Données TacForce Hub ») dès que Claude a pu la lire (connexion Gmail coupée le 15/12/2026).

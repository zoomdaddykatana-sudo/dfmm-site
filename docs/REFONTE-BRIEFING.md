# Refonte de la salle de briefing : plan et design

Plan écrit par ChatGPT (PR 403), **relu et corrigé par Claude Code le 22/12/2026**. **Ordre changé par Katana le 22/12/2026** : la refonte passe avant les deux [audits](AUDIT-PLAN.md) ; la session 1 peut commencer.

## Corrections de la relecture

Le texte plus bas est déjà corrigé. En cas de doute, cette liste l'emporte.

1. **Pas de nouvel APK.** L'application se met à jour seule depuis la session 7 ([fiche](appdroid-dfmm.md), section 12). Un changement d'écran suffit pour le site et l'application.
2. **Réseau coupé : la carte reste affichée.** Le plan masquait le contenu dès que l'accès ne pouvait plus être vérifié, ce qui aurait vidé la carte à chaque coupure. On l'efface seulement si le serveur répond que l'accès est refusé.
3. **Une seule règle pour les dessins par phase, pas deux modes.** La signature de `briefing_envoyer` ne change pas. Un envoi sans carte ni phase (page restée ouverte, ancienne copie de l'application) est rangé par la base dans la carte et la phase affichées. Donc ni ancien mode, ni refus des anciennes versions, ni double jeu de fonctions.
4. **Un dessin garde la phase où il a été tracé.** S'il arrive après un changement de phase, il est rangé dans sa phase d'origine, pas refusé.
5. **Voix : une seule action à distance, retirer le participant.** Son téléphone redemande alors un accès et revient avec ses nouveaux droits, ou reste dehors. C'est la base qui la déclenche, la tâche de chaque minute sert de secours, et seulement si une séance est ouverte.
6. **Adresse des plans** : `#briefing-plans` pour la liste, `#briefing-p<n°>` pour un plan. Le plan n'en donnait pas ; `#briefing-<n°>` reste une séance.
7. **Chapitre 13 : trois textes au lieu de six**, avec « vous » comme dans le reste du règlement. Les dessins, leur effacement et la voix y sont déjà décrits.
8. **50 Go de LiveKit non confirmés.** Les 5 000 minutes et les 100 connexions sont confirmées. Au-delà des minutes gratuites, la voix s'arrête jusqu'au mois suivant.

## Sessions de codage (Claude Code)

Huit sessions, dans cet ordre. Chacune va jusqu'au bout : code, essais, PR fusionnée, vérification en ligne, notes. Les numéros de travaux renvoient à la partie I.

| Session | Contenu | Travaux | Base | Chapitre 13 (validé) |
|---|---|---|---|---|
| 1 | Carte dès l'entrée, commandes au pouce, noms de phases lisibles, messages hors de la carte · **faite le 22/12/2026** (PR 407) | 1, 2 | Non | — |
| 2 | Couches, véhicules, crédits, voix, participants, pastille · **faite le 22/12/2026** (PR 408) | 3, 4 | Non | — |
| 3 | Dessins gardés par phase et par carte, réessai sans doublon · **faite le 23/12/2026** (PR 409) | 6, 8 | Migration 0102 | — |
| 4 | Plans préparés à l'avance · **faite le 23/12/2026** (PR 410) | 7 | Migration 0103 | Texte 1, en ligne |
| 5 | Droits de la voix en direct, main levée · **faite le 23/12/2026** (PR 411) | 5, 14 | Migration 0104, `briefing-voix`, `briefing-coupure` | Texte 2, en ligne |
| 6 | Liste des cartes et traceur · **faite le 23/12/2026** (PR 412) | 9, 10 | Migration 0105 | — |
| 7 | Modifier les icônes · **faite le 23/12/2026** (PR 413) | 11 | Non | — |
| 8 | Séances programmées, invitations par lot, contrôle général · **faite le 23/12/2026** (PR 415) : refonte terminée | 12, 13, 15 | Migration 0106 | Texte 3, en ligne |

- Mesures de départ du travail 15 : au début de la session 1. Faites, avec les mesures d'après : [historique](HISTORIQUE.md#briefing-refonte-1).
- Session 1 : le changement de carte efface encore les dessins, donc avertir. La session 3 retire cet avertissement.
- Un bouton dont la fonction n'existe pas encore (« Lever la main », « Plans », « Programmer ») n'est pas affiché.

**Message à copier** dans une nouvelle session (dépôt `dfmm-site`, environnement « dfmm-site », mode « Auto »), en changeant le numéro :

```
Fais la session 1 de la refonte de la salle de briefing, en suivant docs/REFONTE-BRIEFING.md (corrections de la relecture, tableau des sessions, puis les parties citées). Va jusqu'au bout : code, essais, PR fusionnée, vérification en ligne, notes. Ne t'arrête que pour une décision qui me revient.
```

---

# Ce que j'ai lu et compris

Plan de conception pour Claude Code · DFMM Community · référence main `a6ffd65`. Le propriétaire a choisi de sauvegarder volontairement ses seuls dessins, de garder ses plans privés jusqu’à suppression sous plafond et d’accorder uniquement la voix à un membre spectateur pour l’ouverture en cours. Claude Code assure seul le codage et organise son travail. Les seuils nouveaux ci-dessous sont des propositions.

**Lecture dans l’ordre**

- [AGENTS](../AGENTS.md), [CLAUDE](../CLAUDE.md), puis [les dix captures](refonte-briefing/avant/) de 01 à 10. Accès connecté étudié sur les captures et dans le code, sans compte réel.
- [js/app.js](../js/app.js), sections ciblées de `rendreBriefing` à `brMajPastille`, y compris `tq…`, `ic…` et les actions. [index.html](../index.html), racines successives, règles de salle, portrait, plein écran et messages.
- [Migrations](../supabase/migrations/) dans leur ordre. 0045 pour séances, invitations, flux, fermeture et ménage. 0046 pour calques et dernière version de `briefing_envoyer`. 0048 pour `briefing_calque_propre`. 0049 pour visiteurs, rôle, liste et accès vocal. 0101 pour corrections et dernière version de `briefing_seance`.
- [Voix](../supabase/functions/briefing-voix/index.ts), [visiteur](../supabase/functions/briefing-visiteur/index.ts), [guide LiveKit](../outils/salle-briefing-livekit.md), [plan officiel](CARTES-OFFICIELLES-PLAN.md), [cartes](../cartes/) dont phases, tacforcehub et officiel, [historique et consommation](HISTORIQUE.md#bilan-briefing), [essais de salle](../tests/e2e/briefing.e2e.js). Compléments consultés dans RELAIS, A-FAIRE et [préparation Android](../app-android/preparer.sh).

**Fonctionnement actuel en dix lignes**

1. Discussions mène à `#briefing`. La base filtre les séances selon la connexion, le rôle, l’invitation et l’ouverture.
2. L’administrateur ouvre immédiatement une séance avec titre et carte facultative. Il gère aussi les séances fermées.
3. Les membres invités reçoivent une notification dans Mon compte. Parle et Écoute sont deux rôles distincts.
4. Le visiteur a un compte de connexion sans profil membre et une invitation de deux heures en écoute seule.
5. `brPreparerCartes` complète les données manquantes. Warfare Mobile comporte 15 cartes, 56 phases d’attaque/défense et 14 Occupations.
6. `brEntrer` écoute les ajouts de `briefing_flux`, lit la séance puis rattrape les événements reçus pendant la lecture.
7. `brPeindre` compose fond, zones, symboles et dessins. La vue de l’hôte est partagée, les couches restent locales.
8. `brHistorique` sérialise les actions de dessin, gomme comprise. L’hôte peut gommer les traits des invités.
9. LiveKit charge à la demande. En rejoignant, l’hôte ouvre son micro, le membre Parle commence micro coupé. Les auditeurs ne publient rien.
10. Fermer supprime le flux et les accès visiteurs. Les invitations membres restent pour la réouverture. Le ménage nocturne supprime les séances fermées depuis 30 jours.

**Diagnostic vérifié**

|Constat|Preuve et nuance|
|---|---|
|03, 04, 06 · Carte tardive, commandes concurrentes, place perdue|Confirmé par `brEntrer`, `brMajVoix`, `brMajOutils`. La capture 04 est déjà défilée. `.eq-wrap` limite à 720 px et `.br-scene` soustrait 300 px avec minimum 340.|
|05 · Panneaux et crédits couvrants|Confirmé par `brcMenuPeindre`, `briVehicules` et les trois décalages du bouton de suivi. Un seul panneau est déjà ouvert à la fois.|
|06, 07 · Messages au centre|Gêne confirmée. Position centrale systématique écartée. `toast` flotte en bas de la fenêtre, `brMsg` en haut de la scène. Les deux peuvent masquer le jeu.|
|Noms techniques et dessins mélangés|Confirmé. `brMajOutils` expose les noms bruts, `briPhase` dépend du préfixe et du rang. `brMajPhase` change le calque sans isoler les traits.|
|Carte changée sans avertissement|Confirmé dans `brMajOutils` et `brIntegrer`. Nuance importante, 0101 ignore les traits précédant le dernier événement carte ou vide. Les lignes restent en base jusqu’à la fermeture.|
|Préparation impossible, image seule|Vrai pour la stratégie partagée. `brExporter` produit un JPEG sur demande. Les calques et corrections persistent déjà, `icCharger` reprend même un brouillon compatible.|
|Échec d’envoi et spectateur sans signal|Confirmé dans `brTransmettre` et `brMajVoix`. Une réponse perdue peut aussi cacher une écriture réussie.|
|01, 02 · Aucune programmation, invitation individuelle|Confirmé dans `br-creer` et `brModalInvites`. La date affichée est celle de l’ouverture effective.|
|08 à 10 · Défilement excessif|Confirmé dans `rendreBriefing`, `rendreTraceur`, `tqBarre`, `icBarre` et le retour forcé à la carte de `ic-poser`.|
|Autres défauts|Couleurs de 28 px, zoom de 40 px, choix de phase d’icône de 40 px. `brRecharger` vide aussi la scène en cas d’erreur réseau. `tq-outil` abandonne un contour ouvert. `tq-enregistrer` peut marquer comme sauvé un changement fait pendant l’envoi.|
|Accès à surveiller|0049 renvoie le rôle hôte avant de tester l’ouverture. `briefing-voix` donne un jeton de deux heures et `brMajPastille` peut survivre au départ de la salle. Changer un rôle en base ne désactive pas à lui seul un micro déjà connecté.|
|Écarts avec les généralités du brief|Zenith Port vient de TacForce Hub aussi pour les icônes et véhicules, sans nombre fourni ni Occupation. Les zones Occupation proviennent de l’outil officiel. Le délai de 12 h par défaut est un seuil du ménage nocturne. Les essais utilisent des données fictives, le message de 06 ne prouve aucune panne en production.|

## A. L’idée générale en cinq lignes

1. Entrer directement sur la carte et garder le titre sur deux lignes compactes.
2. Mettre phase, outil courant et micro au pouce. Donner aux spectateurs une barre plus courte.
3. Réserver un seul panneau aux réglages et isoler les actions qui effacent.
4. Préparer ses dessins en privé, puis en montrer une copie phase par phase.
5. Réutiliser la même scène pour tracer et corriger, avec les réglages juste à côté sur ordinateur.

## B. Qui fait quoi

|Personne|Avant|Pendant|Après|
|---|---|---|---|
|Hôte unique|Prépare un plan, programme ou ouvre, invite par groupe.|Entre, applique une copie du plan, parle, change de phase, décide du dessin et des demandes.|Avant fermeture, sauvegarde volontaire ou image. Après fermeture, retrouve ses plans, rouvre ou supprime la séance.|
|Membre Parle|Lit l’heure et son rôle dans la liste après invitation.|Rejoint, active son micro, dessine si autorisé, gomme ses propres dessins, suit ou explore.|Peut quitter la carte en gardant la voix tant que l’accès tient. À la fermeture, perd l’accès au direct et aux traits.|
|Membre Écoute|Voit sa seule invitation concernée.|Écoute, inspecte, lève la main. Après accord, choisit d’ouvrir son micro. Le dessin reste bloqué.|Une réouverture redémarre en écoute seule. Aucun accès au plan.|
|Visiteur|Connexion externe, écran anglais, attend une invitation valide.|Écoute, navigue, regarde les couches. Aucun bouton de demande, de parole ou de dessin.|Sortie, retrait, fin des deux heures ou fermeture coupent la voix. Nouvelle invitation nécessaire après fermeture.|

## C. Écrans, dans l’ordre de lecture

### Cadre commun

**E** signifie écran et logique locale. **B** ajoute une migration ou une fonction serveur. Aucune modification native prévue, donc aucun nouvel APK à installer : l’application télécharge seule les fichiers changés du site. Les repères de G et I donnent le périmètre de chaque travail.

- Dernier `:root` de la page. Fond #0B0C10, panneaux #16181E, contrôles #1E2129, séparateurs #2A2D36, texte #FFFFFF, secondaire #C2C7D1. Principal #35D66F sur texte #0B0C10. Rouge #E53935 pour filet de danger, jamais seul pour transmettre un état. Danger avec libellé blanc sur sombre. Aucun rose, ambre ou flou. Respecter les couleurs des données de jeu et du dessin.
- DM Sans locale, titre 20/24, commande 14/18 semi-grasse, texte 15/21, précision 12/16. Rayons 8, marge 8 sur carte et 12 ailleurs, intervalle 6, cibles minimales 44 × 44 px, champs 48 et saisie 16. Souligner les liens. Ajouter symbole et libellé aux états, contour blanc de focus 2 px, contraste texte ≥ 4,5 et contrôles essentiels ≥ 3. Touches Tab, Entrée, Échap, noms accessibles complets pour tous les pictogrammes, état annoncé sans déplacer le focus. Transition 120 ms, zéro si mouvements réduits.
- Portrait P en dessous de 1 024 px, paysage L si largeur supérieure à hauteur sous ce seuil ou hauteur ≤ 500 px, ordinateur D dès 1 024 px avec hauteur suffisante. Dimensionner sur hauteur visible dynamique moins encoches et clavier. À 320 px garder 304 px utiles sur la carte. Libellé trop long dans un bouton fixe → pictogramme de 22 px avec nom complet accessible, jamais une cible réduite. Textes hors carte sur plusieurs lignes.
- Un panneau à la fois. P, feuille sous la carte, hauteur maximale 42 % de la fenêtre, remplace la rangée d’outils, barre micro maintenue. L, colonne droite de 280 px limitée à 45 % de la largeur. D, colonne droite de 312 px, repliable par « Masquer le panneau », « Afficher le panneau ». Réserver la place et recalculer le canvas autour du même point. Titre et « Fermer » fixes en tête, corps seul défilant, action principale fixe en pied. Pour un formulaire long ou clavier ouvert, « Agrandir » puis « Réduire ». Retour Android ou Échap ferme d’abord la feuille, puis le plein écran, puis revient à la liste. Rendre le focus au bouton d’origine.

### C1. Séances et plans · rendreBriefing, chargerBriefing, br-creer, brAction

- **P** En-tête du site, « Salle de briefing », onglets « Séances », « Plans », « Cartes et phases » pour l’hôte. Deux derniers réservés à lui. Avertissement du réglage général si fermé aux invités. « Nouvelle séance » vert, puis « En cours », « À venir » par date croissante et « Fermées » replié, récent d’abord. Fiche de 12 px de marge, titre, état, carte, heure de Madagascar, comptes Parle/Écoute, « Entrer » vert si ouverte, « Invités », « Plus ». Membre, uniquement ses séances autorisées, son rôle et « Entrer » à l’ouverture. Conserver Discussions et recherche rapide.
- **L** Même ordre, date et action à droite de chaque fiche. Formulaire à champs jumelés si au moins 560 px. **D** largeur 1 120, liste à gauche, création ou détail sélectionné à droite sur 360 px. En dessous des fiches rappeler durée réglée, ménage et sort des dessins.
- « Nouvelle séance » ouvre « Titre » obligatoire 1–80 caractères, « Carte » avec « Choisir plus tard », puis « Maintenant » ou « Programmer ». Maintenant → « Ouvrir la séance ». Programmer → « Date », « Heure », « Madagascar (UTC+3) », « Programmer la séance ». Refuser une date passée à la création. « Modifier l’heure », « Ouvrir maintenant » et « Annuler la séance » avec confirmation sur une séance prévue. À l’heure prévue, afficher « En attente de l’hôte ». Aucune ouverture automatique. Une séance fermée propose « Invités », « Rouvrir », « Supprimer » avec confirmation de la perte des invitations.
- « Plans » montre espace utilisé, « Nouveau plan », nom, carte, dernière modification, « Préparer », « Dupliquer », « Supprimer ». P une colonne, L deux dès 560 px, D liste et aperçu à la demande. Liste à l’adresse `#briefing-plans`, éditeur à `#briefing-p<n°>`, hôte seul, tous deux ajoutés au routage et à `entreesRecherche`. L’éditeur privé reprend C3 et C4, bandeau « Plan privé », sans voix, participants ni suivi, avec « Enregistrer le plan » et « Utiliser en séance ». Voir F.

### C2. Invités et visiteur · brModalInvites, br-inv-ajouter, br-inv-retirer, br-guest

- **P** Page de dialogue pleine hauteur. « Invités », « Fermer », compteurs et places restantes, « Déjà invités » repliable, puis « Inviter des membres ». Champ « Rechercher un membre » sur les critères actuels. Lignes cochables de 52 px, sélection conservée en filtrant. Pied fixe « Parle » ou « Écoute », « Inviter (3) » vert pour trois, désactivé à zéro. Résumé « 2 invités · 1 à réessayer », garder cochés les échecs seuls. Exclure doublons et respecter `briefing_invites_max` (20 par défaut). Conserver le conseil de dix intervenants au plus.
- **L** Deux colonnes dès 600 px, déjà invités à gauche, sélection à droite. **D** dialogue de 840 px maximum, colonnes égales, pied sous sélection. Chaque invité existant garde son sélecteur de rôle et « Retirer », sur deux lignes à 320. Montrer que « Parle » peut donner le dessin. Relire les droits après modification.
- « Visiteur extérieur » en fin de dialogue. Champs actuels de connexion, second champ masqué requis uniquement à la création (8–72 caractères). « Créer le compte » puis, séance ouverte seulement, « Inviter pour 2 h » ou « Retirer ». Afficher séparément succès de création et d’invitation. Effacer les saisies sensibles, aucun stockage local. Attente sur les trois formats, carte centrée de 420 px maximum avec « Guest access · Listen only », « No invitation yet. », « Refresh », « Sign out », puis « Enter » si autorisé. Bloquer les autres pages comme aujourd’hui.

### C3. Salle · brEntrer, brTaille, brMajOutils, brPeindre, brVueBougee

**P** Utiliser tout l’écran utile de la route de séance. Remplacer localement la navigation du site par « Retour aux séances ». Aucun défilement de page. En haut, 56 px avec retour, titre « Briefing Alpha » sur une ligne, « Cyclone / Phase A » dessous, rôle, « Plein écran » et « Plus ». À 320, mettre le rôle dans « Plus ». Carte immédiatement dessous. À 380 × 800 hors encoches, laisser 632 px au canvas hôte et 684 au spectateur. Au premier affichage, cadrer toute la carte ou reprendre la vue partagée. Les exemples H montrent une vue déjà zoomée.

- Sur la droite, « Couches », « Recadrer », « Annuler » si dessin possible, espacés de 6. En bas à gauche, deux liens soulignés côte à côte sur socle sombre de 44 px, [Delta Force](https://www.playdeltaforce.com/events/mapswiki/en/index.html) et [Maps by TacForce Hub](https://tacforcehub.com/). Les conserver dans toutes les scènes, plein écran inclus. Dans « Sources », reprendre « Cartes et données : Delta Force », « complétées par DFMM » selon corrections et « Zones et phases : TacForce Hub » quand applicable. Pour Zenith Port, indiquer explicitement « Données de cette carte : TacForce Hub », Delta Force reste lien vers le jeu. Garder la mention de projet non officiel.
- Hôte, barre de 112 px. Ligne 1 « Phase A », « Déplacer », « Stylo » (dernier outil de dessin), « Outils ». Ligne 2 « Participants », « Voix », « Rejoindre » puis « Micro actif » ou « Micro coupé ». À 320, micro avec pictogramme barré ou actif et nom accessible. « Phase A » ouvre une liste dont chaque ligne applique immédiatement une phase. « Sans phase », puis noms dans l’ordre courant, « Occupation » si disponible. Transformer seulement à l’affichage « TFH · D1 / D2 » en « Phase D1 / D2 » et « TFH - Cyclone » en « Cyclone ». Préserver identifiants, noms des variantes, ordre et reconnaissance des sources.
- Parle, remplacer le sélecteur par « Vue de l’hôte » si désynchronisé, sinon « Recadrer ». Si dessin interdit, garder la ligne vocale et déplacer le retour de vue juste au-dessus des crédits. Écoute, seule rangée de 60 px « Écouter la voix », « Lever la main », « Plus ». Une fois connecté, « Voix » ouvre les réglages. Visiteur, « Listen », « More » sans main. Pour tous, déplacer la carte libère la vue et fait apparaître « Revenir à la vue de l’hôte » si disponible. Partager une vue ne force jamais le retour d’un joueur en exploration.
- « Plus » regroupe « Participants », « Voix », « Véhicules à déployer », « Zoom avant », « Zoom arrière », « Sources », « Aide ». Hôte, section « Conduire la séance » avec « Carte », « Partager ma vue » ou « Arrêter le partage », « Les invités dessinent » ou « Toi seul dessines », « Invités », « Appliquer un plan », « Enregistrer le plan », « Enregistrer l’image ». En dernier, séparés par un trait rouge, « Effacer cette phase », « Tout effacer », « Fermer la séance ». Chaque confirmation nomme la portée et propose « Annuler » en premier. En attendant F, prévenir avant tout changement de carte que les dessins ne seront plus visibles.

**L** Même disposition en mode normal, en-tête 48 et barre unique de 56, accès moins fréquents dans « Plus ». Rotation seule sans passage forcé en plein écran. « Plein écran » retire les deux barres, carte bord à bord, « Retour », phase et « Outils » en haut à gauche, « Plus » et les commandes de carte à droite, outil courant et micro en bas à droite. Sous 560 px, garder le micro à droite au-dessus des crédits et réduire les boutons aux pictogrammes. À très faible hauteur basculer Annuler et Recadrer dans Outils et Plus. Spectateur conserve écoute et main, phase en lecture. « Retour » restaure la présentation précédente. Conserver centre et zoom au pixel logique près en rotation, changement de panneau et sortie.

**D** Lever la limite de 720 uniquement ici et dans les éditeurs. À 1 280 × 800, barre 56, scène 968 × 688 et panneau de 312, puis barre 56. Le panneau montre participants, invitations et conduite de séance, remplacés par l’outil ouvert. En bas phase, déplacement, dernier outil, outils, historique et micro. Si public sans dessin, utiliser les actions P du rôle. Molette centrée sur pointeur, glisser, double clic de fin d’itinéraire et raccourcis d’annulation hors champ de saisie.

### C4. Panneaux de salle

Appliquer à chacun la feuille P, le côté L et la colonne D de C. Les actions sont listées du haut vers le bas. En P, refermer le choix d’outil après sélection. En L et D, permettre de garder le panneau visible. Ne jamais remplacer le canvas pour actualiser une commande.

|Panneau et fonction|Contenu et interaction|
|---|---|
|Outils · `brMajOutils`, `brDown/Move/Up`, `brHistorique`|Grille 4 × 2 en P et D, 3 colonnes en L étroit. « Déplacer », « Stylo », « Itinéraire », « Cercle », « Rectangle », « Icône », « Texte », « Gomme ». Puis 8 pastilles cochables sur deux lignes, « Épaisseur » de 2 à 12, « Annuler », « Rétablir ». Réutiliser BR_COULEURS. Un doigt trace, deux doigts déplacent ou zooment sans envoyer de trait parasite. Cercle du centre vers le bord, rectangle dans les deux sens.|
|Outil actif · `brFinirRoute`, `brDemanderTexte`, `brToucher`|Itinéraire par points avec compteur, « Terminer l’itinéraire » dès deux points, « Annuler l’itinéraire ». Garder la fin sur changement d’outil si valide. « Icône » ouvre Objectif, Attaque, Défense, Ennemi, Danger, Tireur, Véhicule, Soin, Apparition. « Texte » puis toucher, saisir jusqu’à 60 caractères et « Placer ». Gomme au toucher, dernier trait autorisé d’abord.|
|Couches · `brcMenuPeindre`, `briCharger`, `brcInspecter`|« Sur mon écran », « Tout afficher » ou « Tout masquer », cases 44 px « Objectifs et bases », « Véhicules », « Armes fixes », « Ravitaillement », « Munitions », « Déplacements ». Puis « Zones », « Frontières », « Zones d’objectif » et anciens groupes utiles seulement. Garder les trois dernières familles masquées au départ sur petit écran selon `brcMasquesDepart`. Les dessins restent visibles. Hôte, « Modifier les icônes ». En déplacement, toucher un symbole ou une zone affiche nom et condition au bord du canvas.|
|Véhicules · `briVehicules`|« Véhicules à déployer », phase, groupes Attaque, Défense et objectifs tenus selon les données. Une ligne par véhicule, image 32, nom, « Nombre » et « Délai » en secondes si connus. « Nombre inconnu » si absent. Sans phase compatible, « Aucun véhicule indiqué pour cette phase ». Aucun changement du jeu.|
|Voix · `brChargerLK`, `br-voix`, `brMicro`, `brMajVoix`|« Rejoindre la voix » ou « Écouter la voix », « Activer le son » si lecture bloquée, « Ouvrir le micro » ou « Couper le micro » si autorisé. « Économique · 12 kb/s » par défaut, « Standard · 16 kb/s », « Haute qualité · 32 kb/s » pour émission seule avant ou pendant. Conserver le choix local par compte et les protections de changement en cours. « Connexion », durée, envoi, réception et « Audio estimé · hors carte et synchronisation ». « Quitter la voix ». Avertir du verrouillage du téléphone.|
|Participants · `brMajVoix`, `brMajPastille`|Demandes à traiter d’abord, puis hôte et invités avec rôle et état « Parle maintenant » ou « Dans la voix » seulement si connu. Distinguer invitation et présence vocale. Pas de tri qui saute à chaque prise de parole. « Invités » pour l’hôte. Hors salle, pastille au-dessus de la navigation avec « Revenir au briefing », micro si permis et « Quitter ». Le visiteur quitte aussi la voix en sortant.|

### C5. Cartes et phases · rendreBriefing, brPreparerCartes, brVignette

**P** Onglets, « Rechercher une carte », total filtré, liste alphabétique compacte. Ligne 64 px avec vignette différée de 48, nom et chevron. Toucher déplie une seule fiche avec « Tracer les phases » et « Modifier les icônes » si intégrée. Liens sources en pied. « Aucune carte trouvée » et « Effacer la recherche ». Garder sélection et position au retour sans stocker de préférence permanente.

**L** Recherche en haut, résultats à gauche, fiche à droite dès 600 px. **D** Recherche puis grille de trois colonnes, vignette 72 px, nom et deux boutons toujours visibles. Ne pas charger les quinze fonds. Conserver la vérification initiale de l’hôte, son avertissement et sa reprise après interruption. Ne pas réimporter les données à chaque recherche. Conserver les cartes personnelles existantes.

### C6. Tracer les phases · rendreTraceur, tqOuvrir, tqBarre, tqPeindre

Route `#briefing-t<n°>`, hôte seul. Reprendre le fond, les transformations du canvas, les crédits, le zoom et la taille des cibles de C3. Conserver une scène montée pendant les changements de commandes. L’état de travail appartient à la carte et à la phase ouvertes.

- **P** Haut 56 px « Retour », nom de carte et phase sur deux lignes, « Enregistrer » vert ou « Enregistré ✓ ». Le nom ouvre « Phase ». Carte puis bande de 44 px avec nombre de zones, repères ou points et « Annuler ». Pied 56 px « Déplacer », « Zone », « Repère » si personnel, « Gomme », « Plus ». « Plus » contient « Phase », « Capture », « Modifier les icônes » si intégrée et aide. Une fois le type choisi, réduire la feuille à une rangée de contexte au-dessus du pied. Même à 320, le point suivant et la fin du contour ne demandent aucun défilement.
- **L** Haut 48 px avec retour, phase et sauvegarde. Colonne droite selon C, rangée des outils en haut, contenu selon outil puis actions fixes en bas. Garder le compteur dans l’en-tête de colonne. Réduire le panneau pour viser près d’un bord. Zoom accessible même quand un contour est ouvert.
- **D** Haut 56 px « Cartes et phases », carte, « Modifier les icônes », état et sauvegarde. Rail gauche 64 px pour outils et historique. Centre 904 px à 1 280, zoom +/− et « Recadrer ». Colonne droite 312 avec « Phase », « Zone » ou « Repère », « Capture », compteurs et actions contextuelles. L’outil choisi ouvre sa rubrique. Garder « Fermer la zone » accessible en pied. Ctrl/Cmd+Z retire d’abord le dernier point, sinon annule la dernière modification. Entrée termine un contour valide hors saisie.

**Comportement identique dans les trois formats**

1. « Phase » affiche le sélecteur, « Nouvelle phase », « Nom » (1–30), « Ordre » (1–50), « Dupliquer » et « Supprimer » pour une phase personnelle enregistrée. Intégrée, garder nom protégé, ordre accessible avec protection du rang officiel décrite en F, aucune suppression ni outil Repère. Pour une variante préférer « Dupliquer ». Reprendre zones et repères en copie indépendante, proposer un nom libre, ne rien publier avant « Enregistrer ». Conserver l’ordre relatif officiel pour les icônes.
2. « Capture » → « Poser la capture de la phase ». `tqPoserRef` aligne à la largeur du fond. « Ajuster la capture » permet de la glisser et de la redimensionner avec deux doigts ou « Agrandir la capture » et « Réduire la capture ». « Transparence » initiale 50 %, pas de 5 de 0 à 100. « Changer la capture », « Retirer la capture ». En mode Déplacer, bouger la carte et la référence ensemble. Capture en mémoire uniquement, libérer à la sortie, jamais envoyée ni incluse dans le plan.
3. « Zone » → « Zone verte », « Zone rouge », « Zone grise (les deux camps) », « Zone d’objectif ». `tqDown/Move/Up` place un point au toucher, un glissement déplace sans ajout. Numéroter le premier sommet, contour provisoire en pointillé. « Retirer le dernier point », « Annuler la zone », « Fermer la zone » dès trois sommets distincts, ou toucher le premier à moins de 16 px. Suspendre le tracé pendant zoom ou déplacement. Avant de changer de type ou gommer, proposer « Continuer le tracé » ou « Abandonner la zone ». Interdire l’enregistrement d’une zone ouverte.
4. « Repère » → « Lettre », les neuf symboles de C4, « Ravitaillement », « Ravitaillement des véhicules », « Mitrailleuse fixe », « Canon antiaérien », « Artillerie côtière ». Huit couleurs, « Texte » requis pour Lettre, sinon « Nom facultatif », 12 caractères. Toucher pose, `tqLettreSuivante` prépare B après A, D2 après D1. « Gomme » privilégie repère proche, puis objectif et zone récente. `tqHist` garde 80 états de zones et repères.
5. `tqPhase` et serveur vérifient 80 zones, 600 points chacune, 12 000 au total, 300 repères, 40 véhicules et 400 000 caractères de données. Montrer le compteur concerné avant dépassement. Préserver les champs historiques, la distinction de source et la restauration du style Occupation par `brcNettoyer`.
6. `tqSiEnregistre` doit couvrir retour, autre éditeur, duplication et changement de phase, y compris un premier point isolé. « Rester », « Enregistrer » si valide, « Abandonner les changements ». À l’envoi, comparer la copie envoyée à l’état courant avant de retirer l’indication « Modifié ». Conflit de version → « Une autre version existe », « Recharger » après confirmation ou « Dupliquer » pour garder le travail. Échec réseau → conserver les changements en mémoire. Avant suppression indiquer la phase, les séances et plans concernés, voir F.

### C7. Modifier les icônes · icCharger, icBarre, icListe, icPeindre

Route `#briefing-i<n°>`, hôte seul. Cartes intégrées uniquement. Éditer les différences de toute la carte en une sauvegarde. Ne pas réécrire les fichiers officiels.

- **P** En-tête 56 px « Retour », carte et phase ouvrant « Phase », « Enregistrer ». Carte avec recadrage et crédits. Pied 56 px « Ajouter », « Sélectionner », « Annuler », « Rétablir », « Plus ». « Ajouter » ouvre le catalogue en feuille. Un choix replie la feuille, montre le symbole choisi, « Choisir une autre icône » et « Annuler la pose ». Après sélection sur carte, première rangée fixe avec quatre flèches et « Terminé ». Dessous, onglets « Position », « Phases », « Note » à la place du catalogue. Afficher seulement la rubrique choisie, garder le symbole au centre de la partie libre si le clavier réduit la vue.
- **L** En-tête 48 px retour, phase, historique et sauvegarde. À droite catalogue ou sélection dans 45 % au maximum. Actions « Ajouter » ou « Terminé » fixes. Si hauteur sous 360, flèches dans Position et corps défilant. La carte reste manipulable à gauche.
- **D** En haut « Cartes et phases », nom, « Tracer les phases », phase, état, « Enregistrer ». Même rail et scène que C6, rail « Sélectionner », « Ajouter », « Annuler », « Rétablir », « Recadrer ». À droite, recherche et catalogue, remplacés par fiche de sélection, flèches, angle, phases, note et commandes. Flèches clavier hors saisie pour ajuster, Échap désarme la pose ou ferme la sélection sans annuler une modification.

**De la pose à la publication**

1. `icCharger` lit noms, données Mobile, différences et version. Afficher « Chargement des icônes… » et suspendre la sauvegarde tant que les trois ne sont pas disponibles. Proposer uniquement phases intégrées et Occupation si fournie. « Rechercher une icône » filtre localement par nom français, avec familles C4 et images de véhicules. Grille de tuiles d’au moins 88 × 74, image 34. « Aucun résultat » et « Effacer la recherche ».
2. `icToucher` place dans les limites de la carte, angle zéro et phase courante cochée. Hors carte, rester en pose. Sans pose active, sélectionner le symbole le plus proche, celui du dessus à égalité. Marquer par cercle blanc et nom, origine officielle ou ajout DFMM. Un glissement sur fond déplace la vue. `icAppui` puis `icGlisser` déplacent la sélection à moins de 24 px après mouvement de 5 px. Deux doigts zooment sans pose ni déplacement involontaire. Supprimer le défilement forcé de `ic-poser`.
3. « Position » → « Gauche », « Haut », « Bas », « Droite », un pixel écran par touche. « Orientation » 0–360° par degré, 360 revient à 0. « Phases » → « Visible en », cases de 44 px, une phase minimum. Décocher la phase active désélectionne avec message. Occupation vaut 0, séparée des rangs 1 et suivants. « Note » → « Note facultative » de 80 caractères affichée à l’inspection. « En poser une autre » reprend le type, « Retirer » enlève l’occurrence sélectionnée, « Terminé » revient au catalogue.
4. `icPrendre` conserve les variantes superposées de même type et coordonnées, leurs angles et conditions. Retrait officiel dans r, version corrigée dans a. Vérifier les deux limites de 300 avant conversion, y compris variantes, et 200 000 caractères au total. `icHist` et `icReprendre` gardent 80 états, un par geste ou saisie terminée, nouvelle action vide Rétablir.
5. « Plus » → « Icônes officielles retirées ou modifiées », filtrées par mode, « Remettre » pour lever le retrait. Prévenir si un ajout corrigé coexiste encore. « Revenir aux icônes officielles » demande « Annuler » ou « Réinitialiser cette carte », toutes phases comprises. Annulation possible avant sortie. Aucune publication avant enregistrement.
6. Garder la reprise locale de `icChange` si la version concorde. Indiquer « Brouillon local indisponible » si le stockage échoue. En conflit, empêcher l’écrasement, garder la copie de travail et proposer « Recharger la version publiée » après confirmation. À la réussite, ne retirer que le brouillon effectivement sauvé. L’événement calque de 0101 actualise la salle, sans changer la portée des dessins.

## D. Où retrouver chaque commande

H = hôte, P = Parle, S = Écoute membre, V = visiteur. Tous suppose une invitation valable hors hôte. Sur un écran étroit les noms ci-dessous restent les noms accessibles des pictogrammes.

|Commande actuelle|Nouvelle place|Public|
|---|---|---|
|Se connecter, Salle de briefing, retour Discussions, recherche|Entrée, liste, retour aux séances et navigation du site|Selon accès|
|Séances, Cartes et phases, titre, carte, choisir plus tard, ouvrir|C1, Nouvelle séance et onglets|H|
|Entrer, retour Salle de briefing|Fiche ouverte et flèche haute|Tous|
|Invités, Fermer, Rouvrir, Supprimer, confirmations et Annuler|Fiche, Plus, dialogues C1|H|
|Recherche, choix du membre, Parle, Écoute, Inviter, changer le rôle, Retirer, Fermer|C2, sélection multiple acceptant une seule personne|H|
|Créer le compte, Inviter pour 2 h, Retirer|C2, Visiteur extérieur|H|
|Refresh, Sign out|Attente et More|V|
|Plein écran, Retour, Outils|En-tête, coin supérieur en plein écran, barre basse|Tous, outils de dessin selon droit|
|Carte, Phase, Aucune|Plus → Carte, bouton de phase → Sans phase|H|
|Tout le monde me suit, Chacun regarde librement|Conduire la séance → Partager ma vue ou Arrêter le partage|H|
|Les invités dessinent, Toi seul dessines, Invités|Conduire la séance et Participants|H|
|Tout effacer, Enregistrer l’image|Plus, destruction séparée de l’export|H|
|Déplacer, zoom +/−, recadrer, inspection|Carte, Plus et gestes|Tous|
|Revenir à la vue de l’hôte|Au-dessus des crédits quand vue libre|P S V|
|Stylo, Itinéraire, Terminer, Annuler l’itinéraire, Cercle, Rectangle|Outils et ligne active|H, P autorisé|
|Icône et ses neuf choix, Texte, Placer, Gomme|Outils et dialogue C4|H, P autorisé|
|Huit couleurs, Épaisseur, Annuler, Rétablir|Outils, raccourci Annuler en bordure ou barre D|H, P autorisé|
|Couches, familles, zones, Tout masquer/afficher, inspection, véhicules|Icône de couches, toucher en déplacement et Plus → Véhicules à déployer|Tous|
|Crédits et liens|Socle de carte et Sources|Tous|
|Rejoindre, Écouter, Activer le son, Quitter la voix, statistiques|Barre basse et Voix|Tous|
|Réglage des trois qualités, ouvrir/couper le micro|Voix et bouton fixe|H P, S après accord temporaire|
|Pastille, revenir, micro, quitter|Navigation hors salle|H P S selon droit|
|Tracer les phases, Modifier les icônes, retour|C5 et raccourcis croisés C6/C7, Couches pour les icônes|H|
|Phase, Nouvelle phase, Nom, Ordre, Dupliquer, Supprimer, Enregistrer|C6, Phase et barre haute|H|
|Poser/changer/retirer la capture, transparence, ajustement, taille +/−|C6, Capture|H|
|Déplacement, zoom, recadrage, Zone, quatre types, fermeture, retrait du point, abandon|C6, scène et ligne active|H|
|Repère, type, couleur, texte ou nom, Gomme, Annuler|C6, outils, Repère seulement en phase personnelle|H|
|Phase, famille, choisir, poser, choisir une autre icône|C7, Phase et Ajouter|H|
|Sélection, glissement, flèches, orientation, visibilité, note|C7, fiche du symbole|H|
|En poser une autre, Retirer, Terminé, Remettre, revenir aux officielles|C7, sélection et Plus|H|
|Annuler, Rétablir, Enregistrer les icônes|C7, pied ou rail et en-tête|H|

## E. Quand quelque chose change ou échoue

Remplacer les messages flottants de ces écrans par une ligne réservée au bord inférieur de la scène, au-dessus des commandes. Informations brèves pendant 4 s, erreurs persistantes, bouton de 44 px si action. Sans empilement, priorité aux pertes de droits. En plein écran réserver temporairement la bande et remonter les crédits. Annonce vocale accessible sans lire chaque trait.

|Situation|Texte et suite|
|---|---|
|Chargement|« Chargement de la carte… » dans l’emplacement final. Si le fond seul échoue, « Réessayer la carte ». Ne pas attendre les icônes pour ouvrir la voix.|
|Sans carte|Hôte « Choisir une carte ». Autres « L’hôte prépare la carte. » Voix disponible, dessin inactif.|
|Direct interrompu, serveur joignable|« Direct interrompu · actualisation en cours ». Continuer les lectures de secours et les envois confirmés. Relecture dès reconnexion.|
|Erreur de lecture ou hors connexion pendant la séance|« Connexion perdue · Réessayer ». Garder la carte, la phase et les dessins affichés : `brRecharger` ne doit vider la scène que si le serveur refuse l’accès. Les nouveaux dessins attendent dans la file de F2.4. Reprise seule au retour du réseau.|
|Envoi incertain|« Dessin non confirmé » avec compteur, « Réessayer », « Abandonner ». Aperçu pointillé local distinct du tracé partagé. Voir F.|
|Micro refusé|« Micro bloqué. Autorise-le dans les réglages du navigateur ou de l’application. » Garder l’écoute, proposer « Réessayer ».|
|Voix indisponible, quota ou incident|« Voix indisponible · Réessayer ». Carte utilisable. Aucune information technique sensible. Compteur indisponible → « Mesure indisponible ».|
|Dessin retiré|« Tu peux regarder et parler. » Revenir à Déplacer, annuler le geste et l’itinéraire, abandonner les envois interdits, désactiver historique. Pour passage en Écoute, couper aussi le micro.|
|Séance fermée, accès retiré ou expiré|« Séance terminée ou accès retiré. » Détruire canal, minuteurs, audio, pastille, traits et file locale. « Retour aux séances » ou « Invitation expired · Refresh ». Même règle depuis la pastille.|
|Aucune séance|Hôte « Nouvelle séance ». Membre « Aucune invitation en cours. » Visiteur, attente C2.|
|Entrée hors connexion|« Internet est nécessaire pour le briefing. » puis « Réessayer ». Exclure salle, plans et invitations de LECTURES, du cache hors ligne et des données publiques embarquées.|
|Phase reçue en plein geste|« La phase a changé. » Annuler le geste non terminé. Un dessin déjà terminé garde sa phase d’origine, voir F2.3.|
|Sauvegarde impossible|« Rien n’a été remplacé. » seulement après refus certain. Après délai dépassé, « Vérification de la sauvegarde… », relire version avant toute nouvelle écriture.|

## F. Stratégie, droits et coût

### F1. Un plan privé, une carte, plusieurs phases

- « Nouveau plan » demande « Nom du plan » (1–80) et « Carte ». Choisir ensuite une phase ou « Sans phase », dessiner avec C4. Une phase vide reste vide. « Enregistrer le plan » sauvegarde ensemble les phases modifiées après contrôle. Avertir à la sortie si non sauvé. « Dupliquer » crée un nouveau plan. « Supprimer » exige confirmation et ne modifie jamais une séance déjà lancée.
- « Utiliser en séance » choisit une séance ouverte ou propose d’en ouvrir une. Réciproquement, « Appliquer un plan » filtre sur la carte active. Sans carte, proposer celle du plan. Si différente, passer d’abord par le changement de carte confirmé. Ne diffuser que la phase choisie, à la demande de l’hôte via « Montrer cette phase ». Aucune publication des autres phases. Afficher au changement de phase « Plan disponible · Montrer » uniquement à l’hôte. Sans action, retrouver le direct de cette phase.
- Si des dessins de l’hôte existent déjà, « Remplacer mes dessins de cette phase ? » avec nombre et « Annuler ». Remplacement atomique de ses seuls dessins, invités intacts. Relire le résultat avant de permettre un second appui. Une copie publiée vit indépendamment du plan. Gommer, exporter ou effacer en séance ne modifie jamais le plan privé.
- En séance « Enregistrer le plan » propose « Nouveau plan » ou « Mettre à jour », puis liste des phases de la carte avec nombre de dessins de l’hôte, phase courante cochée. Les phases non cochées restent intactes. Confirmer explicitement tout remplacement par une phase vide. À la fermeture « Les dessins du direct seront supprimés. Seuls tes dessins peuvent être gardés dans un plan. » Choix « Retour », « Enregistrer le plan », « Fermer sans enregistrer ». Après sauvegarde réussie revenir à la confirmation. Pas de copie automatique, même au ménage. Pour plusieurs cartes, signaler les autres cartes avec dessins avant fermeture.
- « Enregistrer l’image » reste un JPEG local du rendu commun de la phase courante avec couches visibles, corrections, dessins confirmés de tous et crédits lisibles avec adresses. Prévenir que le fichier reste sur l’appareil. Aucun audio, capture de référence, brouillon ou nom de participant ajouté.

### F2. Contrat de données proposé pour Claude Code

1. **Contexte du direct.** Dans `briefing_flux`, rattacher les événements concernés à la carte, au calque (nul = Sans phase), à l’origine hôte ou invité, à l’identifiant unique d’opération et à la cible éventuelle. Utiliser des colonnes indexées par séance, carte, calque et ordre. Pas de numéro d’ouverture ici, la fermeture vide déjà le flux ; il est ajouté à `briefing_seances` avec la voix (F3). Distinguer un effacement de phase d’un effacement de carte. Le serveur fixe rôle, origine et auteur. Un rétablissement doit référencer le trait initial, recopier son contenu validé et conserver son origine, y compris quand l’hôte annule la gomme sur un dessin invité. Ne jamais déduire une origine hôte d’un auteur absent.
2. **Portée.** `briefing_seance` et `brIntegrer` donnent le même résultat. Restituer les seuls traits du contexte actif après le dernier effacement applicable et sans cibles gommées. « Effacer cette phase » concerne tous les dessins de cette phase. « Tout effacer » couvre toutes les phases de la carte courante après confirmation. Changer de carte annonce « Tes dessins restent disponibles jusqu’à la fermeture. » Revenir retrouve les traits, sans reprendre une vue d’une autre carte. Historique par contexte, invalidé par effacement, remplacement ou retrait du droit. Conserver la vue la plus récente uniquement, ignorer les envois différés d’une ancienne carte. Une mise à jour d’icônes seule garde l’historique.
3. **Écriture.** Dans une transaction verrouiller la séance, vérifier ouverture, invitation, rôle, suspension, paramètres et appartenance du calque à la carte. La page envoie la carte et la phase où le dessin a été tracé ; si elles manquent, la base prend celles de la séance. Les spectateurs, y compris avec voix, ne dessinent jamais. Garder validation des formes, taille maximale actuelle de 40 000 caractères par événement et limite `briefing_max_minute` (240 par défaut pour invités). Refuser la gomme hors contexte, sur cible absente ou d’autrui sauf hôte. Un dessin terminé juste avant un changement de phase ou de carte est rangé dans son contexte d’origine ; les autres écrans ne l’affichent que s’ils sont dans ce contexte. La lecture directe du flux et Realtime doivent respecter les règles de lecture par ligne de la base. Refuser les écritures directes. Publier uniquement les événements du direct. Une phase déjà montrée est connue des invités, un plan privé ne l’est jamais.
4. **Reprise.** Générer une clé par intention avant envoi. Unicité en base par séance, acteur et clé, y compris hôte sans ligne membre. Après contrôle des droits, rendre le résultat existant si même contenu, refuser toute réutilisation différente. En cas de délai perdu, vérifier d’abord la clé, même après changement de phase. Si elle est absente, renvoyer dans la phase d’origine ; abandonner seulement si cette phase a été effacée depuis ou si le droit est perdu. Pour une vraie panne, garder en mémoire de l’onglet jusqu’à 10 opérations ou 256 Kio par séance, suspendre les suivantes avant saturation. Sérialiser avec `brEnChaine`, réessai volontaire dans l’ordre, une confirmation par action, dédoublonner retour et direct par identifiant. Avertir avant de quitter avec des éléments restants. Ni stockage durable ni récupération après arrêt forcé de l’application.
5. **Plans.** Proposer `briefing_plans` avec identifiant, nom, carte, version, création et modification. `briefing_plan_phases` référence le plan, le calque et une liste ordonnée des primitives validées en coordonnées relatives, texte, style et type. Une seule entrée Sans phase par plan, contrainte d’unicité incluant le cas nul. Aucun lien d’auteur invité, de séance, de voix ou fichier. Vérifier en base que les copies issues du direct sont des originaux hôte encore visibles. Sauver en une transaction avec version attendue, refuser une version dépassée. Seul l’hôte peut lister, lire, modifier, publier et supprimer. Aperçu chargé uniquement à la demande. Pour publier, écrire des traits ordinaires en lots transactionnels et un signal de relecture, éviter la double transmission en mesurant le flux. Ne jamais placer le document privé dans un événement.
6. **Calques.** Une référence de phase personnelle utilisée par plan ou séance doit bloquer sa suppression tant que l’hôte n’a pas retiré la référence ou terminé la séance. Ne jamais convertir ses dessins en Sans phase par cascade. Empêcher côté serveur suppression ou renommage des intégrées et usurpation de leurs noms. Stabiliser le rang officiel des icônes indépendamment du tri d’affichage avec la clé carte et la séquence intégrée des fichiers validés, dans `briPhase` et `icPhases`. Vérifier cette correspondance avant tout changement d’ordre. Ajouter contrôle de version sur `modifie_le` de `briefing_calque_enregistrer`. Conserver les protections 0101.
7. **Migration en une fois.** Nouvelles migrations seulement, signatures de `briefing_envoyer` et `briefing_seance` inchangées, champ `depuis` conservé dans la réponse. Exécuter quand aucune séance n’est ouverte ; sinon ranger les dessins encore visibles dans la carte et la phase affichées. Une page ou une application restée sur l’ancienne version continue de marcher : la base lui renvoie les seuls dessins de la phase active et elle relit la séance à chaque changement de phase. Le vérifier par un essai avec l’ancien `js/app.js`.

### F3. Invitations, parole et fin des droits

- Programmer avec un état « prévue » et une date horodatée dans `briefing_seances`. Vérifier les contraintes de statut et d’ouverture, index, liste, notification et ménage. Le serveur convertit UTC+3 en instant UTC. Une invitation prévue donne accès seulement au titre, à l’horaire, à la carte nommée et au rôle du membre concerné. Le droit de salle reste nul avant « Ouvrir maintenant ». Ne compter la durée qu’à partir de cette action. Annulation supprime la séance prévue et ses invitations. Proposer la purge des séances jamais ouvertes 30 jours après l’heure prévue. Garder le message de Mon compte générique et lire l’heure actuelle à l’ouverture du lien.
- Pour les lots, réutiliser `briefing_inviter` en série avec résultat individuel. Verrouiller le comptage en base contre deux onglets, conserver la notification unique de première invitation. Ne créer aucun groupe permanent.
- Proposer `briefing_parole`, une ligne unique par membre, séance et ouverture, état demande ou autorisation. « Lever la main » devient « Baisser la main ». L’hôte voit « Accorder la parole » et « Refuser ». Accord → « Tu peux ouvrir ton micro » sans ouverture automatique. « Retirer la parole » ou « Rendre la parole » rétablit l’écoute. Suppression de la ligne sur retrait, refus, perte d’accès, changement de rôle, fermeture manuelle ou automatique. Aucune liste historique. Lecture réservée à l’hôte et au demandeur pour sa propre ligne. Signaler le changement par abonnement filtré et relire après reconnexion. Interdire au visiteur même par appel direct.
- Séparer `peut_parler` de `briefing_role_de`. Pour émettre un jeton, `briefing_voix_acces` exige explicitement une séance ouverte même pour l’hôte, une invitation valide pour les autres et renvoie l’autorisation de publication du micro seule. `briefing-voix` utilise ce résultat. Aucune caméra, publication de données, transcription ou conservation audio. Conserver le chargement différé du client existant, réduction des silences, suppression d’écho, réduction du bruit, redondance et arrêt de capture à la coupure.
- Distinguer les salles LiveKit par ouverture. Prévoir côté serveur la [gestion des participants](https://docs.livekit.io/intro/basics/rooms-participants-tracks/participants/) sur le service existant, sans nouvelle bibliothèque. Une seule action distante : retirer le participant, pour tout changement de droit ou perte d’accès, et fermer la salle vocale à la clôture. La page redemande alors un jeton : elle revient avec ses nouveaux droits, micro coupé, ou affiche la fin d’accès. Après un accord de parole, elle se reconnecte de la même façon. Appel déclenché par la base comme `disc_reveil` (0095), sans jamais bloquer l’action de l’hôte. Suspension, désactivation des invitations et expiration visiteur : contrôle chaque minute, qui n’appelle rien si aucune séance n’est ouverte. Réduire la validité d’entrée du jeton à 60 s maximum et au reliquat de visite. Le jeton expiré ne coupe pas à lui seul un appel. En cas d’échec du retrait distant, indiquer « Coupure à confirmer », réessayer côté serveur et vérifier la coupure réelle avant de la signaler. Vérifier les droits même lorsque seule la pastille reste. Ne jamais distribuer les secrets au téléphone.

### F4. Place et consommation

Offres gratuites vérifiées sur les pages officielles lors de la préparation. Recontrôler avant déploiement, pour tout le projet partagé avec le reste du site.

|Source|Limites observées et conséquence|
|---|---|
|[Supabase Free](https://supabase.com/pricing)|500 Mo de base par projet, 1 Go de fichiers, 5 Go de trafic sortant et 5 Go en cache, 2 millions de messages Realtime par mois, 200 connexions simultanées de pointe, 500 000 appels de fonctions par mois. Les dessins comptent dans la base.|
|[LiveKit Build](https://docs.livekit.io/deploy/admin/quotas-and-limits/) et [tarifs](https://livekit.com/pricing)|5 000 minutes de participation WebRTC par mois et 100 connexions simultanées ; au-delà, les nouvelles connexions sont refusées jusqu’au mois suivant. 50 Go de données descendantes, chiffre non confirmé sur les pages actuelles. Dix personnes connectées 30 minutes utilisent environ 300 minutes, même micros coupés. Seize appels de ce type utilisent 4 800 minutes, avant autres usages.|

Plafond proposé dans `parametres` de 20 plans et 256 Kio par plan, toutes phases comprises, soit 5 Mio de contenu maximal hors index, en-têtes, journaux et copies de sauvegarde. Mesurer les octets sérialisés en base avant écriture et la taille réelle des tables après essai. Aucun nouveau fichier Supabase. Afficher « Espace insuffisant · Supprime un plan ou réduis ses dessins », sans suppression automatique. Limiter aussi la taille cumulée du direct par ouverture avec seuil configurable proposé de 5 Mio de contenu, y compris traits masqués et copies, alerte à 80 %, garder fermeture et lecture possibles. Vérifier la marge réelle disponible avant activation. Éviter de republier une phase inchangée.

Conserver `brLireFond`, le dernier fond réutilisé, les vignettes différées et les contours réutilisés. Android lit déjà les fonds en ligne. Pas de préchargement de toutes les cartes, ni de nouvel hébergeur. Conserver l’abonnement avant lecture, le secours initial à 1 s, la dernière vue après 350 ms sans mouvement, la relecture au retour et à la reconnexion. En régime stable, sur 40 contrôles de 45 s viser toujours 30 vérifications légères et 10 lectures complètes de la seule phase active. Ne pas charger les plans avec ces lectures. Comparer messages et octets avec et sans publication, notamment à dix participants.

L’historique projette 12,79 Mo par personne à dix en Économique sur 30 min, voix seule extrapolée de courts essais. Ce chiffre ne garantit aucun forfait. Mesurer sur Android pendant 30 minutes, même scénario à froid puis à chaud, relever compteur système avant/après, compteur voix, participants, nombre de cartes, phases et traits. Distinguer transferts de fond et d’audio. Aucun relevé envoyé automatiquement.

### F5. Chapitre 13 à faire valider mot pour mot

Trois textes **validés mot pour mot par Katana le 22/12/2026**, à mettre en ligne tels quels, chacun avec sa session, pas avant. Le règlement dit déjà que les dessins sont gardés pendant la séance et effacés à la fermeture, et que la voix n’est jamais enregistrée : rien à ajouter pour les dessins par phase ni pour la vérification des droits de la voix. Une file d’envoi gardée en mémoire et perdue à la sortie n’est pas une donnée conservée.

**Texte 1** (session 4, « Combien de temps », ligne Salle de briefing, à la suite) :

> L’administration peut garder ses propres dessins dans un plan privé, jusqu’à ce qu’elle le supprime. Les dessins des invités n’y sont jamais copiés.

**Texte 2** (session 5, « Données », ligne Salle de briefing, à la suite) :

> Si vous levez la main pour parler, votre demande et la réponse sont gardées pendant la séance seulement. Vous et l’administration êtes les seuls à les voir.

**Texte 3** (session 8, « Combien de temps », ligne Salle de briefing, à la suite) :

> Une séance prévue mais jamais ouverte est supprimée avec sa liste d’invités 30 jours après l’heure prévue, ou dès son annulation.

Aucun nouveau suivi de présence durable, historique de refus, carnet de groupes, statistique individuelle ou préférence serveur. Interdire les données personnelles dans les titres et dessins du plan. Ajouter toute nouvelle table à `TABLES_SAUVEGARDE`, traiter explicitement les lignes éphémères dans la politique de sauvegarde pour éviter de les restaurer après fermeture. Vérifier purge, effacement du compte, durée des copies et notifications avant validation des phrases. Si une conservation supplémentaire s’avère nécessaire, faire valider sa phrase avant mise en service.

## G. Choix et effort

Utilité 3 = indispensable en match ou pour préparer, 2 = gain régulier, 1 = gain occasionnel. L’effort inclut les vérifications. Les numéros renvoient à I.

|Travail et problème résolu|Portée|Utilité|Effort|Risque principal|
|---|---|---:|---|---|
|1. Carte immédiate, espace ordinateur, rotation et messages hors dessin|E|3|moyen|Décalage de la visée|
|2. Commandes au pouce, phase lisible, confirmations|E|3|moyen|Commande cachée|
|3. Couches, inspection, véhicules et crédits compacts|E|3|moyen|Attribution ou filtre perdu|
|4. Voix et participants séparés, pastille et compteur|E|3|moyen|Micro ouvert par erreur|
|5. Droits vocaux réels, retrait et expiration|B+E|3|grand|Décalage entre les deux services|
|6. Dessins par phase, carte et ouverture|B+E|3|grand|Mélange de contextes|
|7. Plans privés et publication volontaire|B+E|3|grand|Copie d’un dessin invité|
|8. Réessai sans doublon et charge maîtrisée|B+E|3|grand|Perte après fermeture de l’application|
|9. Catalogue des cartes compact|E|2|petit|Perte de position|
|10. Traceur, référence et protection du travail|E puis B pour concurrence et contraintes|3|grand|Phase écrasée|
|11. Icônes, précision et reprise|E|3|grand|Variante supprimée|
|12. Séances programmées|B+E|2|moyen|Heure ambiguë|
|13. Invitations multiples et visiteur mieux séparé|E et B pour le verrou|2|moyen|Invitation partielle|
|14. Main levée des membres|B+E|2|grand|Droit de dessin accordé par erreur|
|15. Mesures de consommation et contrôle Android|Vérification de E+B|3|moyen|Projection prise pour une mesure|

**Écarté** · Copier le fond pour chaque plan (1, grand, stockage inutile), synchroniser tous les mouvements du doigt (1, grand, trafic), créer des groupes permanents pour inviter (1, moyen, données supplémentaires), préparer toutes les cartes hors connexion (1, grand, téléchargement imposé), ajouter un suivi permanent de présence (1, grand, vie privée). La sélection multiple, le dernier fond et les états LiveKit suffisent.

## H. Maquettes

Vues de conception avec données fictives. Même approche de l’objectif A sur Cyclone, avec un itinéraire vert de démonstration. Les dimensions indiquées sont en pixels d’écran avant export. Le lien vers le jeu et celui de la source des fonds restent visibles. [Delta Force](https://www.playdeltaforce.com/events/mapswiki/en/index.html) · [Maps by TacForce Hub](https://tacforcehub.com/).

|Hôte · 380 × 800|Spectateur · 380 × 800|
|---|---|
|![Hôte avec phase, stylo et micro actif](refonte-briefing/hote.webp)|![Joueur 1 en écoute, avant connexion vocale](refonte-briefing/spectateur.webp)|

**Plein écran paysage · 800 × 380** — Retour revient à la salle normale.

![Carte en plein écran, commandes sur les bords](refonte-briefing/paysage.webp)

**Ordinateur · 1 280 × 800** — Le panneau de droite peut être replié.

![Briefing Alpha avec Joueur 1 dans la voix](refonte-briefing/ordinateur.webp)

## I. Travaux classés du plus utile au moins urgent

Ce classement exprime les priorités produit. Claude Code choisit le découpage. Les références C à F font partie des critères de chaque ligne. Le tiret dans « Avant » signifie indépendant. Les noms de tables abrégés ci-dessous portent le préfixe `briefing_`, sauf `parametres`, `notifications` et `membres`. « Aucune » signifie aucune modification de base.

|N° · contenu|Fonctions et tables touchées|Avant|Essais à réussir|À vérifier sur ton téléphone|
|---|---|---|---|---|
|1 · Donner la place au canvas et sortir les messages|brEntrer, brTaille, brPeindre, brMsg, styles de salle, aucune|—|Mesurer les hauteurs C3, basculer portrait et plein écran sur demande, centre stable, ni double barre ni débordement.|Entre, tourne deux fois, vise le même objectif et quitte le plein écran.|
|2 · Séparer dessin, conduite et danger, renommer visuellement|brMajOutils, brMajPhase, brVueBougee, brHistorique, brExporter, aucune|1|Tester les huit outils, geste interrompu, rectangle inverse, gomme annulée, changement de carte annulé, export avec crédits.|Passe de A à B en deux touches, dessine et annule du pouce.|
|3 · Ranger couches, véhicules et sources|brcMenuPeindre, brcInspecter, briCharger, briVehicules, aucune|1|Comparer les 56 phases et 14 Occupations aux données validées. Deux clients, filtres indépendants. Tester Zenith Port et ancien calque.|Masque les véhicules, vérifie l’autre écran, touche un symbole puis chaque crédit.|
|4 · Voix, liste et pastille|brChargerLK, brMajVoix, brMicro, brMajPastille, brAfficherStats, aucune|1|Hôte ouvert après action, Parle coupé, Écoute sans micro, trois débits, lecture bloquée, pistes simultanées, compteur remis à zéro.|Rejoins, coupe, change de page, reviens et quitte. Vérifie que la capture cesse.|
|5 · Faire respecter l’accès pendant l’appel|briefing-voix, briefing_voix_acces, briefing_role_de, brVerifierSeance, brQuitterVoix, seances, visiteurs, invites, membres, parametres|4|Retirer en cours d’appel, suspendre, expirer une visite, fermer puis rouvrir, ancienne pastille et ancien jeton sans accès à la nouvelle ouverture. Simuler panne de retrait distant.|Sur deux appareils, retire un invité resté sur une autre page et vérifie la coupure dans les deux sens.|
|6 · Isoler le direct et stabiliser les références|briefing_envoyer, briefing_seance, brEnvoyer, brRecharger, brIntegrer, brViderHistorique, briPhase, icPhases, flux, seances, calques|2|A→B→A, Sans phase, Occupation, autre carte puis retour, événement tardif, deux effacements distincts, annulation par phase, accès direct interdit, ancien client toujours utilisable avec les seuls dessins de la phase active.|Dessine deux flèches différentes sur deux phases et retrouve chacune après rotation et changement de carte.|
|7 · Préparer, publier et conserver ses seuls dessins|rendreBriefing, brPeindre, brHistorique, br-fermer, briefing_menage, plans, plan_phases, calques, flux, seances, parametres|6 et validation F5|Refuser lecture de plan à tous les invités. Tester gomme de l’hôte sur trait invité puis annulation, deux onglets, quota, copie sur une seule phase, clôture automatique, suppression et restauration de sauvegarde.|Prépare hors séance, montre une phase, garde tes traits, ferme et retrouve le plan sans ceux de Joueur 1.|
|8 · Fiabiliser les envois|brTransmettre, brEnChaine, brAppliquer, brRecharger, briefing_envoyer, flux|6|Couper avant et après écriture, rejouer même clé, inverser retour et événement, saturer la file, changer de droit, répéter les 40 contrôles.|Coupe brièvement les données, rétablis-les, réessaie. Compte un seul trait.|
|9 · Réduire la liste de cartes|rendreBriefing, brPreparerCartes, brVignette, aucune|—|Filtre vide, accents, quinze cartes, vignettes différées, retour sans saut ni import en double.|Cherche Cyclone, ouvre chaque éditeur puis reviens à la même ligne.|
|10 · Garder le tracé et les réglages ensemble|rendreTraceur, tqOuvrir, tqBarre, tqSiEnregistre, tqDown/Move/Up, tqPoserRef, tqHist, tqPeindre, briefing_calque_enregistrer et suppression, calques|1 et 9, puis 6 pour protection des références|Contour de quatre coins fermé au premier, glissement sans point, pincement, lettre D1 puis D2, gomme puis annulation, copie, limites, changement pendant envoi et conflit sur deux appareils.|Aligne une capture, trace, annule un point, sauvegarde et reviens. Vérifie que la capture n’est pas publiée.|
|11 · Corriger les icônes sans quitter la carte|icCharger, icBarre, icPrendre, icGlisser, icToucher, icChange, icReprendre, ic-enregistrer, aucune, réutilise icones|1 et 9, 6 pour le rang stable|Tester tous les types, doublons officiels, rotation 360°, pas de flèche, phases multiples, brouillon compatible et périmé, refus de version, réinitialisation annulée et actualisation en salle.|Pose une icône, affine au zoom, change son angle, décoche une phase et retrouve-la dans l’autre.|
|12 · Prévoir une heure|rendreBriefing, br-creer, briefing_liste, briefing_creer, briefing_menage, seances, invites, notifications|5 et validation F5|Heure locale sur appareil réglé ailleurs, séance en retard, ouverture anticipée, impossible de joindre avant ouverture, purge des prévues non ouvertes.|Programme demain, modifie l’heure et vérifie l’invitation sur le second appareil.|
|13 · Inviter par lot et garder le parcours extérieur distinct|brModalInvites, br-inv-ajouter, br-guest, briefing_inviter, invites, seances, notifications, réutilise briefing-visiteur|—, retester après 12|Sélection filtrée, un échec, reprise sans doublon, double onglet à la dernière place, création visiteur séparée, accès de deux heures et attente anglaise.|Sélectionne trois membres en deux recherches et retire un invité.|
|14 · Donner la voix seule sur demande|brMajVoix, brMicro, briefing_voix_acces, briefing-voix, parole, invites, seances|4, 5 et validation F5|Demandes simultanées, refus, retour en écoute, appel falsifié visiteur rejeté, dessin refusé après accord même si dessin collectif actif, réouverture vierge.|Lève la main depuis un second téléphone, accepte, écoute, retire et vérifie que le stylo reste absent.|
|15 · Vérifier données, compatibilité et accessibilité|brMesurer, brVueBougee, brLireFond, brVerifierSeance, aucune|Mesure initiale avant 1 puis après chaque travail concerné|Comparer au scénario F4, clavier seul, lecteur d’écran, mouvements réduits, faible débit, site et application, contrôle de la mémoire après dix rotations.|Sur Android modeste, compare les données consommées en 30 minutes, navigateur puis application.|

**Règles de livraison de l’implémentation** · Garder HTML, CSS, JavaScript simple et canvas, sans dépendance ou origine nouvelle. Respecter la politique de sécurité du site, les actions déléguées et les conditions d’affichage existantes. Actualiser `entreesRecherche` et `SYN_TAB` selon droits, `VERSION` du service worker pour chaque modification du site. Les visuels H ne sont pas à charger dans le site.

Exécuter les tests Node du dépôt, puis les scénarios concernés de [briefing](../tests/e2e/briefing.e2e.js), [cartes](../tests/e2e/cartes-officielles.e2e.js) et [icônes](../tests/e2e/icones-carte.e2e.js) avec faux comptes. Adapter les sélecteurs déplacés sans perdre les assertions métier. Ajouter les refus en base dans les tests SQL, y compris accès direct par un non-invité et par le visiteur. Vérifier 320 × 568, 380 × 800, inverses, 1 280 × 800 et 800 × 1 280, zoom de texte et clavier ouvert. Aucun défilement horizontal de page. Ne pas confondre maquette et essai d’un écran fonctionnel.

## J. Plus tard

- Évaluer les raccourcis personnalisables dans les deux éditeurs après observation de l’usage réel.
- Étudier les rappels de séance dans l’agenda si les horaires prévus ne suffisent pas. Décider d’abord des notifications et de leur conservation.
- Garder l’actualisation des données du jeu dans la procédure existante du plan officiel. Cette refonte ne change ni les fonds ni les sources et ne prévoit aucun autre mode ou plateforme de jeu.

> **Relu par Claude Code le 22/12/2026 (PR 366).** Corrections intégrées dans le texte : le chef **et** les vice-chefs changent le logo et la couleur (décision de Katana du 22/12/2026), liste des matchs officiels gardée, rôle ajouté à `mes_clans`, retour après connexion par l’identifiant du clan, lien de l’accueil séparé du compteur.

# Ce que j'ai lu et compris

Lecture de main (a92734a), dans l’ordre demandé. Ce document prépare le travail de Claude Code après les deux audits des 23 et 24 décembre 2026. Aucun changement du site dans cette PR.

- AGENTS.md et CLAUDE.md pour les responsabilités, la confidentialité et les contraintes du site.
- docs/prompts/refonte-clan.md et « Règles du lancement » de docs/CLAN-PLAN.md. Les sept décisions de refonte remplacent les anciennes limites de visibilité uniquement pour les éléments précisés.
- index.html (dernière palette :root, en-tête, navigation, accueil, styles .clan-) et accueil public en ligne. Les écrans réservés ont été étudiés dans le code.
- js/app.js, fonctions et actions détaillées en C. Dans supabase/migrations, dernières définitions trouvées dans 0079_clans_annuaires.sql et 0087_clans_corrections2.sql.
- tests/e2e/clans.e2e.js et tests/e2e/clans-faux.js pour les parcours, les appels interdits et les exemples fictifs.

### Aujourd’hui en dix lignes

1. L’accueil contient déjà les compteurs de clans et la zone home-clans.
2. La navigation du modèle HTML prévoit aussi « Cagnotte », « Équipe nat. » et des accès conditionnels. Garder le menu réel tel quel.
3. Une ligne « Mon clan et les clans reconnus » mène à #compte-clans.
4. afficherClans charge mes_clans et réunit aide, gestion, dossiers et clans reconnus.
5. ouvrirAnnuaire ouvre une fenêtre et distingue clans et joueurs en recherche.
6. annuaire_clans renvoie les clans reconnus par nom aux inscrits seulement, sans fondation ni effectif.
7. Le filtre de mode actuel cherche la priorité 1 uniquement.
8. voirFicheClan place les détails et la candidature dans une autre fenêtre.
9. fiche_clan fournit effectif, résultats, autorisations et blocage, sans liste prête à afficher des responsables.
10. L’espace privé, les recrutements, les performances et l’effectif ont chacun leur propre écran et leurs contrôles.

**À garder.** Les règles côté serveur, les réglages, les formulaires, les textes validés, les liens internes et les fonctions de calcul. Les exemples de test et les anciens nombres du carnet ne décrivent pas les effectifs réels. Ne fixer aucun nombre de clans dans la page.

**À changer.** Séparer découverte, fiche et gestion. Aujourd’hui la modification passe par gestion, y compris le formulaire du logo. Le chef et les vice-chefs changent le logo et la nouvelle couleur, comme les autres champs de la fiche (décision de Katana du 22/12/2026), avec le contrôle `gestion_clan` déjà en place côté serveur. Préserver l’intérim prévu pour les décisions d’effectif et les exceptions de départ selon les droits retournés. Le raccourci actuel vers Général est dans le bloc chef, le rendre aussi accessible aux vice-chefs habilités.

## A. Idée générale en cinq lignes

1. Depuis l’accueil, une touche ouvre les clans, la suivante ouvre la fiche pour un inscrit connecté.
2. Un grand signe distinctif et le recrutement permettent de parcourir les cartes rapidement.
3. La fiche répond d’abord à « Comment jouent-ils ? » et « Puis-je les rejoindre ? ».
4. La carte du compte ouvre les tâches personnelles et la vie privée du clan.
5. Une silhouette de bouclier, des traits de carte et une coupe oblique donnent l’ambiance tactique.

## B. Parcours

**Entrées communes.** Dans l’accueil, juste après home-clans, ajouter « Voir les clans » avec chevron dans un élément séparé. Ne pas le placer dans home-clans : rendreNombreClans remplace son texte et le cache dès que les quatre totaux s’affichent. Le lien reste visible dans tous les cas où clans_actifs est à oui, même si le compteur tarde ou manque. Rendre aussi « Clans représentés » cliquable vers la même page, sans changer son calcul. Dans entreesRecherche, « Clans » et « Annuaire des clans » ouvrent #clans. Depuis Mon compte, voir C4. Aucun onglet ajouté. Respecter clans_actifs partout.

| Qui | Geste et destination |
|---|---|
| Visiteur | « Voir les clans » → carte → « Connecte-toi pour voir cette fiche » → « Se connecter » ou « S’inscrire ». « Annuler » revient à la carte. Après connexion et validation du compte, reprendre la fiche visée. |
| Inscrit connecté sans clan | #clans → recherche ou filtres → carte → #clans-identifiant → « Postuler » → confirmation → « Suivre ma candidature ». Mon compte → « Mon espace » pour les invitations, la recherche et la création. |
| Affilié | Mon compte → « Ouvrir mon clan » → « Discussions » → groupe choisi. Depuis sa fiche, « Ouvrir mon clan » mène au même endroit. |
| Chef ou vice-chef | Même parcours → « Gestion » → action choisie. Depuis la fiche adverse → « Défier ce clan » si autorisé → formulaire existant. |

Les adresses sont #clans et #clans-identifiant, avec un tiret comme les autres pages du routeur (#equipe-, #agenda-). Remplacer identifiant par l’id technique du clan. Ajouter « clans » à VUES. Garder #compte-clans pour l’espace personnel et les anciens liens. Un accès direct vérifie les mêmes droits. Retour Android et navigateur ferment d’abord le panneau actif, puis restaurent recherche, filtres, défilement et focus sur la carte. Depuis un lien direct, la flèche « Clans » ouvre l’annuaire. Ne conserver en mémoire que la navigation utile de la session.

## C. Écrans à construire

### Règles communes

Toutes les mesures sont en pixels CSS. Garder l’en-tête et la navigation actuels, sans flou. Mesures à partir du dessous de l’en-tête. Le contenu défile verticalement. Aucun défilement horizontal.

| Largeur | Marges latérales | Largeur utile | Intérieur des panneaux | Espace entre blocs |
|---|---:|---:|---:|---:|
| 320 | 12 | 296 | 12 | 12 |
| 380 | 16 | 348 | 16 | 12 |
| 1280 | 88 | 1104 maximum centré | 20 | 16 |

Jusqu’à 359 appliquer 320, dès 360 appliquer 380. À partir de 768, marges minimales 24 et deux colonnes lorsque prévu. Dès 1080, grille complète. Dans Mon compte, conserver la largeur du conteneur existant si plus étroite.

- Fond #0B0C10, panneaux #16181E, champs et panneau actif #1E2129, bordure décorative 1 #2A2D36. Rayon 12, boutons 10. Contour des champs #737B8A. Trait oblique rouge #E53935 de 4 × 18 avant « Mon clan ». Rouge réservé aux repères et contours de danger.
- DM Sans locale. Taille/interligne et graisse pour les titres de page 26/32 gras (32/38 sur ordinateur), titres de bloc 18/24 gras, corps 15/22, indications 14/20, saisie et boutons 16/22. Texte #FFFFFF et secondaire #C5CBD6. Titres et boutons peuvent revenir à la ligne.
- Bouton principal vert #35D66F, texte #0B0C10 gras, hauteur minimale 48. Secondaire sombre, texte blanc, contour gris. Liens soulignés. Toute cible au moins 44 × 44, 8 entre actions. Focus blanc 2 avec décalage 3. Icônes locales 20. Transition de fond 120 ms, aucune si réduction des animations demandée.
- Une seule action verte dominante par zone. Les petites étiquettes de recrutement ont un texte sombre sur vert si ouvert, sur #C5CBD6 si fermé, taille 14/20, marge interne 2 verticale et 8 horizontale. Elles ne sont pas des boutons.
- HTML, CSS, JavaScript et petits SVG locaux. Reprendre les actions déléguées du site, échapper les contenus et garder les sauts de ligne. Aucun script intégré, nouvelle bibliothèque, ressource graphique externe ou décor animé. Seuls les logos des clans utilisent le stockage existant. Aucun chargement de prévisualisation de liens.

### C1. Page « Clans »

Reprendre ouvrirAnnuaire(false) pour le contenu de page. Retirer la liste générale de afficherClans. Conserver ouvrirAnnuaire(true) pour les joueurs qui cherchent un clan.

**Téléphone, de haut en bas**

1. Après 16, titre « Clans ». À droite pour un inscrit, lien « Mon espace » vers #compte-clans.
2. Après 12, champ « Nom ou tag » avec loupe et bouton « Filtres » sur une ligne. Hauteur 48, espace 8, bouton large de 96 à 320, 108 à 380. Libellé accessible permanent du champ. Effacement par la croix native.
3. « Filtres » déplie sous la ligne un panneau #16181E. « Province » puis « Mode prioritaire » avec « Toutes les provinces » et « Tous les modes » par défaut. Proposer les provinces renseignées et Guerre, Extraction, Détonation. Case « Recrutement ouvert » décochée. Puis « Appliquer » et « Réinitialiser ». Champs pleine largeur, écart 8. Appliquer ferme le panneau et indique le nombre de filtres actifs sur le bouton. Retour annule les changements non appliqués.
4. Après 12, compteur « 1 clan » ou « 5 clans » selon le résultat, puis après 8 les cartes C2 en une colonne. Recherche immédiate locale, sans distinction de casse ou d’accents. Garder la recherche de tag avec symboles et sa variante simplifiée si la clé obtenue est non vide. Croiser tous les critères. Réinitialiser efface aussi la recherche.
5. Afficher 12 cartes à la fois puis « Voir plus de clans » par lots de 12. Filtrer et ordonner tout le jeu avant découpage. Charger les logos proches de l’écran uniquement, avec dimensions réservées. Aucun appel de fiche par carte.
6. Fin de liste, aide repliée « Comment utiliser les clans ? » pour les inscrits. Conserver le contenu utile actuel avec les nouvelles destinations.

**Visiteur.** Même grille, uniquement titre et cartes publiques. Retirer outils privés, détails et aide personnelle. L’invitation de connexion de B est une petite fenêtre avec retour du focus à la fermeture. Un compte connecté non validé reçoit l’information de statut existante au lieu d’une nouvelle inscription.

**Ordinateur.** Titre et lien sur une ligne, puis barre de recherche de 420, province 220, mode 200 et case dans l’espace restant, écarts 12. Filtres visibles à partir de 1080, appliqués immédiatement, « Réinitialiser » à droite du compteur. En dessous, conserver le panneau. Grille de 3 cartes de largeur égale (environ 357), espacement 16. À cinq clans, trois puis deux alignés à gauche.

### C2. Carte de clan

Reprendre la boucle de filtrage de ouvrirAnnuaire et imageClan avec une taille propre à l’annuaire. Garder les petites icônes ailleurs.

**Téléphone.** Un seul lien couvrant le panneau #16181E, ou un bouton unique pour le visiteur. Hauteur minimale 104 à 320 et 112 à 380. Intérieur 12, écart 10. À gauche, logo de 56 à 320 et 72 à 380. Au centre, empiler avec écart 4 le nom blanc 17/22 gras, « Recrutement ouvert » ou « Recrutement fermé », puis le mode de priorité 1 et la province séparés par un point médian si présents. Pour les inscrits, tag gris 14 à côté du nom si court, sinon dessous. À droite, chevron 16 décoratif.

Nom limité à deux lignes sur carte, tag et province à une chacun avec points de suspension. Nom complet accessible au lecteur d’écran. Autoriser la coupure des chaînes sans espaces. À 320, si le statut manque de place, le laisser sur deux lignes et augmenter la hauteur. Aucune ligne vide. Visiteur limité au logo ou emblème, au nom et au recrutement (l’identifiant technique sert seulement au lien). Aucun badge de qualité.

**Ordinateur.** Même ordre, logo 72, intérieur 16, hauteur minimale 120. Égaliser les hauteurs dans chaque rangée. Au survol, fond #1E2129, sans mouvement.

### C3. Fiche complète

Transformer voirFicheClan en page. Reprendre chiffresClan et amicauxClan en séparant les chiffres, les droits et les actions. Une seule lecture de fiche_clan à l’ouverture, actualisation après une modification.

**Téléphone, de haut en bas**

1. Retour « Clans » avec flèche, hauteur 44. Le nom du clan est le titre principal.
2. Panneau d’identité centré #16181E, intérieur 16. Quelques courbes fines de 1 dans les angles, couleur du clan à 16 % maximum. Dégradé vers le fond uni sous le texte. Logo 80 à 320, 96 à 380. Après 8, nom complet 24/30 gras, tag complet sur sa ligne, recrutement, nombre « 1 affilié » ou « 2 affiliés », devise en 15/22. Écart 4. La hauteur suit le contenu.
3. « Modes de jeu ». Une ligne par mode renseigné, numéro de priorité puis nom, dans l’ordre 1 à 3. À égalité garder Guerre, Extraction, Détonation. Finir par les modes explicitement « Non pratiqué ». Ne rien déduire d’une valeur absente.
4. « Conditions de recrutement » puis « Encadrement ». Chaque rôle à gauche et nom de gamer autorisé à droite, lignes de 44 minimum. « Chef », jusqu’à deux lignes « Vice-chef ». Si le chef manque, « Sans chef actif » lorsque confirmé, sinon omettre la ligne. Jamais de liste d’affiliés, même pour le chef sur cette page.
5. « Présentation » avec province, « Fondation » en texte libre, « Ancienneté DFMM » en jours selon cree_le, puis description. Ne pas confondre fondation et validation. Omettre une date inconnue. Pour les conditions et la description dépassant quatre lignes, garder quatre lignes puis « Lire la suite » et « Réduire ». « Règlement interne » replié, puis « Liens » avec une ligne par lien autorisé, texte pouvant se couper.
6. « Résultats officiels » uniquement si officiels contient un match. Trois lignes « Matchs officiels DFMM », « Taux de victoire », « Tournois gagnés », puis la liste déjà affichée aujourd’hui, une ligne par match avec date, adversaire, résultat et « Finale » s’il y a lieu. Conserver les calculs de chiffresClan. Aucune comparaison entre clans.
7. « Matchs amicaux ». Garder « Ouvert aux défis » ou « Défis ouverts désactivés ». Montrer les rencontres publiques aux inscrits si amicaux_publics et données disponibles. Date, adversaire et résultat confirmé. Historique privé accessible uniquement depuis l’espace interne. Garder « Relever le défi » selon defis_ouverts et ses contrôles propres. L’ouverture aux défis et le défi direct sont distincts.
8. Action visible dès l’arrivée. Barre opaque #16181E, ligne supérieure 1, intérieur 8 vertical et marges de page horizontales, bouton 48 pleine largeur. La placer au-dessus de la navigation basse existante et de la zone réservée par Android. Réserver sa hauteur réelle en fin de contenu pour ne rien masquer. Supprimer la barre si aucune action.

| Situation | Action de la barre |
|---|---|
| Son propre clan | « Ouvrir mon clan ». Si gestion, lien « Modifier la fiche » sous l’identité. |
| Autre clan, defier vrai | « Défier ce clan », même si le recrutement est fermé. |
| Candidature déjà envoyée | « Suivre ma candidature » vers les demandes personnelles. |
| Sans clan, recrutement ouvert, sans blocage et autorisé | « Postuler ». |
| Autre cas | Pas de candidature. Indiquer le statut ou la restriction personnelle renvoyée, sans exposer de motif privé. |

**Confirmation.** « Postuler » ouvre « Postuler à Clan Alpha » avec le nom réel du clan consulté à l’exécution. Case facultative décochée « J’autorise les responsables de ce clan à voir mes anciens clans, dates et rôles pendant cette candidature. » Afficher durée et limite sur 24 h depuis PARAM. « Envoyer ma candidature » appelle envoyerRecrutement avec le choix explicite, « Annuler » ferme sans envoi. Bloquer les doubles touches. Après succès, « Candidature envoyée » puis actualiser l’action. En cas d’échec, conserver le choix et montrer l’erreur.

**Ordinateur.** À partir de 768, retour en haut puis deux colonnes, écart 16. À gauche, panneau de 300 (344 à 1280) avec logo 112, identité, action juste dessous et encadrement. À droite, largeur restante (744 à 1280), modes, conditions, présentation, règlement, liens, résultats et amicaux. Bouton dans la colonne gauche sans barre basse. Garder ce panneau visible au défilement seulement s’il tient en hauteur.

### C4. Carte « Mon clan » dans Mon compte

Remplacer la ligne actuelle de carteCm, conserver les gardes du compte et SOUS_COMPTE.clans. Renommer le titre de la sous-page « Mon clan » pour un affilié et « Mon espace » sinon. Utiliser mes_clans. Aujourd’hui cette fonction ne renvoie pas le rôle du joueur connecté (etat vaut seulement chef ou membre) : la migration y ajoute son propre rôle et le logo de son clan, sans rien révéler sur les autres. Si le rôle précis manque malgré tout, afficher « Affilié » pour un membre confirmé, jamais déduire « Vice-chef » du seul droit de gestion.

**Téléphone.** Juste après l’identité du compte, avant « Mes matchs libres ». Panneau #16181E, intérieur 16, titre « Mon clan » avec trait rouge. Après 12, logo 56 à 320 ou 64 à 380, nom 18/24 et rôle 14/20 à droite, écart 12. Après 16, « Ouvrir mon clan » vert pleine largeur, puis « Voir les clans » centré sur 44. Ce sont deux liens distincts. Ne déplacer aucune autre fonction du compte.

Sans clan, remplacer l’identité par « Tu n’as pas encore de clan. » puis « Trouver un clan » vert vers #clans et « Mon espace » vers #compte-clans. En cas de dossier en cours, ajouter « Suivre ma demande » vers le dossier existant. Ne pas présenter une création en attente comme une affiliation.

**Ordinateur.** Premier panneau de la colonne c1, intérieur 20, logo 72. Même pile dans une colonne étroite. Dès 560 de largeur de carte, identité à gauche, actions empilées à droite sur 208. Garder les autres cartes dans leurs colonnes.

### C5. Espace personnel et espace « Mon clan »

Réorganiser afficherClans et intégrer voirEspaceClan à la sous-page. Conserver ACTIONS['recrutement-clan'], ACTIONS['effectif-clan'], performancesClan, editerFicheClan et les formulaires actuels. Charger le détail des outils à la demande.

**Téléphone.** Retour « Mon compte » sur 44 puis titre et lien « Voir les clans ». Panneaux #16181E séparés de 12, titres 18/24, lignes de 48 minimum, séparateurs #2A2D36, texte blanc, chevron à droite pour une destination.

**Sans clan, « Mon espace »**

1. « Trouver un clan » en vert. « Candidatures et invitations » lance recrutement-clan sans clan cible. Conserver suivi, réponses, retraits, compléments et préférence de refus. Mettre « Je cherche un clan » en tête de ce formulaire avec son explication de visibilité. Garder les incompatibilités et la condition de joueur libre.
2. « Créer un clan » reprend mes_dossiers_clan et htmlDossiersClan. « Demander la création d’un clan » seulement si autorisé. Garder confirmations, remplacement, dérogation et suivi du dossier avec les paramètres actuels.
3. « Mon parcours », « Joueurs qui cherchent un clan », « Défis et amicaux » selon les droits existants, puis « Comment utiliser les clans ? » replié.

**Affilié, « Mon clan »**

1. Identité compacte, logo 56 et nom, « Voir la fiche ». Pour chef et vice-chefs habilités, panneau « Gestion » juste dessous. Lignes « Modifier la fiche », « Candidatures et invitations » avec le clan cible, « Inviter un joueur » vers le formulaire existant, « Défis et amicaux », « Publier dans « Général » » vers #discussions-c-identifiant-general. Ouvrir la discussion sans envoyer de message automatiquement. Dans les défis, conserver « Ouvrir aux défis » ou « Fermer les défis », « Publier l’historique » ou « Rendre l’historique privé » selon gestion_defis.
2. « Discussions ». Conserver l’avertissement actuel sur la sauvegarde, les groupes renvoyés et leurs compteurs de non-lus. Aucune prévisualisation dans l’annuaire.
3. « Disponible pour jouer maintenant » en vert si agir, durée fournie par minutes. Une fois activé, heure de fin, « Je ne suis plus disponible » et disponibilités internes. Sinon « Personne n’est disponible pour le moment. »
4. « Vie du clan ». « Effectif et rôles » pour consulter. Les nominations, rétrogradations, exclusions et bannissements gardent les contrôles serveur du chef, de l’intérim et de l’administration. Conserver la demande spéciale pour un vice-chef. « Performances LEAGUE UV » ouvre uniquement l’outil interne existant avec ses règles de partage. Ne créer aucun palmarès. « Défis et amicaux » pour ceux qui n’ont pas déjà le raccourci.
5. « Mon parcours », « Mes candidatures et invitations » personnelles, dossiers résiduels et annuaire des joueurs selon droits. « Comment utiliser les clans ? » replié. « Quitter le clan » à part, contour rouge, texte blanc, confirmation et motif privés existants. Respecter depart, periode, les restrictions et la proposition de successeur. Si le départ est bloqué, montrer l’explication existante.
6. (Remplacé le 22/12/2026 : ces outils sont dans Administration > Clans.) Administration uniquement, garder un panneau séparé « Administration » pour créations, litiges, nomination, intérim, effectifs et autres contrôles actuels. Cela ne donne aucun accès supplémentaire aux discussions.

**Ordinateur.** À partir de 768, titre pleine largeur, deux colonnes avec écart 16. À 1280, 680 à gauche pour discussions et disponibilité, 408 à droite pour identité, gestion, vie du clan et départ. Sans clan, recherche et suivi à gauche, création et autres outils à droite. Administration en dessous sur toute la largeur.

**Modification.** « Modifier la fiche » ouvre editerFicheClan. Dans l’ordre, « Identité » (nom 60, tag 24 sans espaces avec symboles, logo carré centré 256 × 256, couleur, fondation 60), « Modes de jeu », « Recrutement ouvert », « Conditions de recrutement » 1 000, « Devise » 120, « Province ou zone d’origine » 60, « Description » 1 000, « Règlement interne » 5 000, « Liens » cinq HTTPS au plus, sans Messenger. « Enregistrer » et « Annuler ». Garder tags proches et pris, recadrage, limite de poids paramétrée, validation et notifications. Conserver les champs propres à la création. Une colonne sur téléphone, largeur maximale 680 sur ordinateur.

## D. États et messages

| État | Rendu et action |
|---|---|
| Chargement | « Chargement des clans… » et trois rectangles statiques de hauteur de carte. Pour une fiche, « Chargement de la fiche… ». Attendre les droits avant d’afficher une action. |
| Annuaire vide | « Aucun clan disponible pour le moment. » Masquer les filtres. Garder « Mon espace » si autorisé. |
| Aucun résultat | « Aucun clan ne correspond à ta recherche. » puis « Réinitialiser ». Conserver les critères jusqu’à cette action. |
| Logo absent ou illisible | Emblème E dans le même cadre. Une panne d’image ne change pas l’ordre. |
| Fiche incomplète | Garder identité, recrutement, nombre d’affiliés et action permise. Enlever les sections vides. « Fiche à compléter » avec « Modifier la fiche » pour la gestion seulement. |
| Recrutement fermé | « Recrutement fermé », aucun nouvel envoi. Garder le suivi et les défis autorisés. |
| Déjà envoyée | « Candidature déjà envoyée. » puis « Suivre ma candidature ». Ne jamais reproposer l’envoi tant que le blocage existe. |
| Visiteur ou session expirée | Revenir aux seules données publiques, effacer les contenus privés et demander la connexion avant la fiche. Aucun appel privé en arrière-plan. |
| Sans clan | Carte C4 et espace C5. Ne pas confondre une réponse en erreur avec une absence de clan. |
| Hors connexion | « Tu es hors connexion. » puis « Réessayer ». Garder les cartes publiques déjà visibles si disponibles. Suspendre les envois, aucun envoi automatique au retour du réseau. ~~Ne pas ajouter de copie locale des fiches ou des discussions.~~ Depuis le 22/12/2026 (demande de Katana), les fiches et les cartes sont lisibles hors connexion. |
| Erreur ou clan retiré | « Annuaire indisponible. » et « Réessayer », ou « Fiche indisponible. » et « Retour aux clans ». |
| Fonction désactivée | Masquer les entrées ordinaires, appliquer la restriction serveur et garder « Les clans sont momentanément indisponibles. » sur lien direct. Préserver les outils d’administration autorisés. |

Annoncer chargement, nombre de résultats et erreurs au lecteur d’écran sans déplacer le focus pendant la saisie. Au changement de page, placer le focus sur le titre. Vérifier la navigation au clavier et le retour Android.

## E. Emblème et palette

Logo présent, garder son carré entier sans filtre, sur fond #0B0C10 avec filet intérieur gris et contour extérieur discret. Ne jamais poser de texte dessus. Si le nom est adjacent, image décorative pour éviter une double lecture.

Sans logo, dessiner un bouclier SVG local dans un carré de 64. Sommets aux points (32,4), (58,12), (58,36), (49,49), (32,60), (15,49), (6,36), (6,12). Contour blanc de 2, fond #16181E. Deux traits obliques courts en bas à droite, coupés au contour. Initiales blanches DM Sans gras 22 centrées à (32,28). Adapter proportionnellement à chaque taille.

Extraire les groupes de lettres et chiffres Unicode du nom. Première lettre des deux premiers groupes, ou deux premiers caractères du seul groupe. Conserver les accents et passer en majuscules, deux caractères visibles au maximum. « Clan Bravo » donne CB, « Alpha » donne AL. Un seul caractère suffit si nécessaire. Sans lettre ni chiffre, garder les deux traits centrés. Ne jamais créer de tag avec ces initiales.

| Accent | Code | Accent | Code |
|---|---|---|---|
| Acier par défaut | #C5CFDD | Glace | #A8DFFF |
| Cyan | #54E5F5 | Océan | #71B4FF |
| Indigo | #A7AEFF | Violet | #C2A7FF |
| Turquoise | #59DED1 | Sauge | #ACD4BD |

Huit choix en deux colonnes sur téléphone, quatre sur ordinateur. Case de 48 minimum avec pastille, nom et coche de sélection. Aperçu immédiat. Stocker seulement une valeur autorisée. Appliquer aux traits, au cadre et aux courbes, jamais aux actions ni aux textes. Sur les cartes publiques, utiliser l’accent neutre pour l’emblème automatique, sans transmettre de champ supplémentaire. Pas de bannière.

## F. Ordre neutre

1. Conserver les clans reconnus. Fiche complète si nom, tag, logo enregistré et fondation sont renseignés après suppression des espaces de bord. Utiliser la date de validation si elle a effectivement été enregistrée comme fondation. Les champs facultatifs et la couleur ne comptent pas.
2. Deux groupes successifs, complets puis incomplets. Dans chacun, partir des identifiants techniques croissants. Chaque jour à minuit à Madagascar, déplacer la première carte en fin de groupe. Calcul reproductible sans stockage avec le nombre de jours depuis le 1er janvier 1970 en date malgache, modulo la taille du groupe. Ignorer les groupes vides.
3. À composition stable, chaque clan occupe chaque place de son groupe une fois par cycle. Appliquer les filtres en gardant cet ordre. Ne pas déplacer les cartes pendant la consultation. Même ordre public et connecté, calculé côté serveur avant retrait des champs privés. Aucun rang visible, aucun avantage lié aux victoires, à l’effectif ou à l’ouverture.

## G. Maquette téléphone

![Trois vues fictives, annuaire connecté, fiche de Clan Alpha et carte Mon clan du chef](refonte-clan/clans.webp)

De gauche à droite, un inscrit parcourt cinq clans, un joueur libre consulte une fiche et un chef retrouve son clan dans son compte. Les trois vues illustrent des situations distinctes. Les courbes sont décoratives. L’en-tête et le reste du compte sont simplifiés dans ce dessin. Au codage, garder les composants réels et les libellés de C, notamment « Mon espace ». Ne pas intégrer cette image dans le site.

## H. Quatre étapes de codage

**Suivi.** 22/12/2026 : Katana fait passer la refonte avant les audits. Étape 1 en ligne (PR 367, migration 0089, texte du chapitre 13 sur les cartes validé). `fiche_clan` renvoie déjà `affilie`. Étape 2 en ligne (PR 369, migration 0090, texte du chapitre 13 sur les responsables validé) : `fiche_clan` renvoie `responsables` et `couleur`, `mes_clans` renvoie `role` et `logo` (son propre clan seulement). Étape 3 en ligne (PR 371, sans migration ni texte du chapitre 13) : carte « Mon clan » dans Mon compte, espace « Mon clan » ou « Mon espace » (`#compte-clans`), panneau « Gestion », historique privé des amicaux déplacé de la fiche vers l'espace. Un compte suspendu garde son espace, sans la fiche ni les amicaux (refusés par la base). Étape 4 en ligne (PR 372, sans migration ni texte du chapitre 13) : contrôles à 320, 380 et 1 280 px, défauts corrigés (fenêtre vidée à la déconnexion, titres longs, boutons au-dessus du menu Android, logos illisibles). **Refonte terminée.**

**Avant publication.** Commencer le codage après les deux audits. Faire valider mot pour mot par le responsable du site les changements du chapitre 13 sur les cartes publiques et les responsables visibles aux inscrits avant toute mise en ligne concernée. Ne pas réécrire les autres textes validés.

1. **Trouver un clan et ouvrir sa fiche.** Construire les deux pages, l’entrée accueil, la recherche, les cartes et le retour. Préparer une migration distincte pour une lecture publique strictement limitée à l’identifiant technique, au nom, au logo et au recrutement. L’identifiant n’est pas une donnée privée : il figure déjà dans l’adresse publique des logos. Pour le retour après connexion, garder l’identifiant de la carte touchée et ouvrir #clans-identifiant. Si le clan n’est plus disponible, rouvrir l’annuaire. Ne jamais envoyer les champs privés pour ensuite les cacher à l’écran. Conserver annuaire_clans pour les inscrits et appliquer F aux deux lectures. Tester le lien direct visiteur et l’absence de requête privée.
2. **Décider et postuler.** Compléter fiche_clan par les seuls noms de gamer du chef et des vice-chefs en fonction, sans charger effectif_clan pour une fiche. Ajouter la couleur, limitée côté serveur aux huit valeurs de E et modifiable par le chef et les vice-chefs. Ajouter aussi le rôle et le logo à mes_clans pour l’étape 3. Vérifier les droits côté serveur même si le formulaire est contourné. Finaliser candidature, résultats, défis et modification. Tester case cochée et décochée, fermeture, expiration, suspension et double touche.
3. **Retrouver son clan.** Installer C4 et C5, conserver les anciennes destinations, dossiers et outils administratifs. Tester les rôles, l’intérim, le départ du chef, la visibilité des amicaux, l’absence de données internes sur les autres pages et le retour depuis une discussion.
4. **Vérifier sur téléphone et ordinateur.** Mettre à jour les faux scénarios et assertions de tests/e2e/clans-faux.js et tests/e2e/clans.e2e.js. Remplacer l’ancienne attente d’annuaire invisible au visiteur par le contrôle exact des cartes publiques. Garder les interdictions sur la fiche et les données privées. Tester à 320, 380 et 1280 avec 0, 5 et 50 clans, un nom de 60 caractères sans espaces, un tag de 24 avec symboles, un logo blanc, un noir et un cassé, 5 000 caractères de règlement, réseau lent et déconnexion.

À chaque étape future, vérifier les migrations sur base locale fictive, lancer les tests unitaires et le parcours clans, contrôler le cache du site et suivre les règles du dépôt pour les PR de code. Vérifier en particulier que le bas de la fiche reste accessible au-dessus du menu Android et que l’accueil mène à une fiche en deux touches pour un inscrit. Ces essais du futur site ne sont pas des résultats de cette PR documentaire.

## I. Plus tard

- **Favoris privés** pour retrouver des clans. Il faudrait enregistrer le choix du joueur et définir sa suppression.
- **Alerte de réouverture** sur demande. Elle suppose un abonnement, un consentement et un moyen de se désabonner.

Aucune de ces idées ne fait partie des quatre étapes.

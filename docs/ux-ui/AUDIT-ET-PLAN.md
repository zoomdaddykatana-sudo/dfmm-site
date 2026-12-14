# DFMM Community · Audit UX/UI et plan de refonte

**Lot 0b — 14 décembre 2026 · Mise à jour sur `main` (`1eb5a13`)**

Audit complété sur [main à 51f45bd](https://github.com/zoomdaddykatana-sudo/dfmm-site/tree/51f45bdaa04389bee6297d86b295aa3b136dcf3b). Première campagne et numéros de lignes sur [main à 7bbd09a](https://github.com/zoomdaddykatana-sudo/dfmm-site/tree/7bbd09abba551ddaa608ee2a05c2d0d7497830eb). Les mesures initiales précèdent les corrections ci-dessous.

## 1. Décision proposée

Les six améliorations mobiles du [relais](../RELAIS.md) ont leur propre numérotation, distincte des 48 constats et des lots de fond. Les deux premières ont rejoint `main` via la PR [#117](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/117).

| N° | Écran et objectif | État au 14 décembre |
|---|---|---|
| 1 | Contrastes des badges, compteurs, boutons et petits textes | **Fait** ([#112](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/112)) |
| 2 | Discussions · séparer « Supprimer » de l’heure et porter sa zone tactile à 44 px de haut | **Fait** ([#114](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/114)) |
| 3 | Classements · afficher la période et le délai de réclamation avant les cartes, regrouper les indications en l’absence de publication | PR [#115](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/115) ouverte |
| 4 | Accueil visiteur · montrer plus tôt le prochain rendez-vous sur téléphone | PR [#116](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/116) ouverte |
| 5 | Agenda · équilibrer les sept filtres sans couper leurs libellés | PR [#118](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/118) ouverte |
| 6 | Connexion et recherche · agrandir les zones tactiles de l’œil et de la loupe à 44 × 44 px | PR [#119](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/119) ouverte |

**Priorité recommandée pour la revue — n° 3.** Les joueurs peuvent vérifier la période et le délai de réclamation sans parcourir toutes les cartes. Les calculs et les textes réglementaires restent identiques.

### Constats de fond de l’audit initial

Conserver l’identité, les cinq accès mobiles et la séparation des rôles. Trois constats guident la suite.

1. **Un échec peut ressembler à une absence d’activité.** La même panne simulée donne « Rien d’annoncé » sur l’accueil et une erreur explicite dans l’agenda. Un joueur peut renoncer à consulter un rendez-vous. Faire valider le traitement du signal d’erreur par Katana et Claude Code.
2. **Le premier écran dépend du dernier script.** En retardant ce fichier de 2,5 s, l’écran reste sans texte à une seconde. En interrompant son téléchargement, il reste vide à quatre secondes. Afficher d’abord un repère DFMM léger et neutre.
3. **Le clavier sort de la recherche ouverte.** Corriger le parcours des fenêtres avant les animations. À 320 px, la priorité suivante est de rendre un rendez-vous et l’accès aux résultats plus faciles à repérer.

Gains attendus à vérifier avec des joueurs. Aucune preuve disponible d’une hausse de rétention. Aucun changement de calcul, éligibilité, contenu réglementaire, permission, requête, authentification, automatisation, sécurité ou collecte proposé dans le périmètre de réalisation.

[Preuves](#2-méthode-et-preuves) · [Architecture](#3-carte-du-produit) · [Recherche](#4-recherche-et-choix) · [Registre](#5-registre-des-améliorations) · [Design System](#6-design-system-proposé) · [Maquettes](#7-maquettes-de-principe) · [Lots](#8-ordre-de-réalisation) · [Recette](#9-protocole-de-non-régression)

## 2. Méthode et preuves

Lecture intégrale de `CLAUDE.md`, passages refonte du 06/12, navigation et essais de `docs/HISTORIQUE.md`, journal de liaison Drive sur la période du 07 au 14/12, puis confrontation au code, aux tests et au rendu. L’ancienne barre incluant Classements et Cagnotte a changé. La communauté fédère plusieurs activités. Les décisions récentes concernent notamment Équipe, Agenda, Discussions, Rencontres, codes conditionnels, connexion et cache. Ne jamais déduire les paramètres de production de leur valeur dans une migration.

**Coordination.** Aucun résultat à la recherche GitHub des PR ouvertes au premier contrôle. Les branches non fusionnées ne sont pas toutes des travaux actifs. Pendant l’audit, la salle de briefing repérée sur la branche Claude a rejoint main par #105 puis le texte validé du chapitre 13 par #106. Rapport replacé sur cette nouvelle base. Les repères de ligne antérieurs restent ceux de la première campagne, retrouver les fonctions par nom. Suivre particulièrement index.html, js/app.js, sw.js et les essais. PR récentes #102 connexion, #103 cache réseau, #104 documentation.

### Banc d’essai initial

Chromium local avec Playwright, fausse base du dépôt et rôles simulés. Pas de compte, secret ou donnée de production. Essais d’écran lancés pour établir le diagnostic. Le lanceur temporaire sélectionne le Chromium installé. Les scripts copient le site dans un dossier temporaire. Plusieurs neutralisent l’en-tête collant, d’où une seconde passe avec le CSS intact. Captures locales temporaires, aucune fiche ni image de test publiée.

| Passe indépendante | Contextes à chaque largeur | Contrôle et limite |
|---|---|---|
| Visiteur | Les 14 sections initiales, y compris accès direct à Administration | Rendu, navigation, géométrie et hauteur, état sans classement |
| Administrateur simulé | Tableau de bord et 21 onglets | Ouverture par adresse, dimensions des commandes, défilement |
| Membre simulé | Compte et ses 4 sous-vues, Agenda, Discussions | Routage et dimensions. Le jeu Agenda ne peuple pas tous les dossiers et fils, complété par les suites dédiées |
| Transversal | 320, 360, 390, 430, 768, 1024, 1440 px, hauteur 800 | 43 routes ou contextes × 7 = 301 relevés. Captures de ce balayage à 320, 390 et 1440, inspection visuelle ciblée |

Reproduction du balayage à partir de `tests/e2e/agenda.e2e.js` dans une copie temporaire. Reprendre ses scripts de simulation, le 13 décembre à 07 h UTC, les marqueurs locaux du rôle et la substitution du client. Bloquer les origines externes et le service worker, garder l’en-tête natif. Émulation tactile et viewport mobile y compris aux grandes largeurs, complétée par les essais ordinateur du dépôt. Ouvrir l’accueil, attendre 650 ms puis parcourir les fragments d’adresse, relever après 90 ms la section visible, les largeurs du document, la hauteur du corps et les rectangles des contrôles. Ces instantanés précoces ne prouvent pas la stabilité finale de chaque écran.

- Aucune largeur de document supérieure au viewport relevée. Le corps utilise `overflow-x:clip` et les tableaux ont des zones défilantes. Vérifier aussi chaque conteneur et chaque dernier bouton.
- À 320 px, cinq cases de navigation de 64 px. Logo et grand titre occupent presque tout le premier écran visiteur. « Rejoindre DFMM » reste visible, « Voir les activités » atteint la barre fixe. À 1440, logo à droite et texte à gauche, début du rendez-vous visible.
- À 390 px, toucher Accueil depuis Administration visiteur mène à `#accueil`. Ctrl+K puis Maj+Tab atteint « Données personnelles » derrière la recherche. Échap laisse le focus sur un lien. Avec 200 lettres W dans la recherche, la zone de résultats mesure 2 990 px pour 368 disponibles.
- À 320 px, l’écran Paramètres montre un bouton vert tronqué sur le bord droit de la zone. Le défilement interne peut le révéler. Cela ne prouve pas qu’il est inutilisable.

### Mesures avant travaux sur 7bbd09a

Accueil visiteur, 390 × 800, même environnement isolé, une observation par scénario dans un contexte neuf. Lecture à 4 s par PerformanceObserver du dernier candidat LCP (plus grand contenu affiché) et somme des déplacements sans interaction récente. Cette somme brute est un indice, pas le calcul final du CLS par fenêtres.

| Simulation | Texte à 1 s | LCP observé | Déplacements bruts | Résultat à 4 s |
|---|---|---:|---:|---|
| Locale normale | Oui | 1 016 ms | 0 | Rendez-vous fictif rendu |
| Réponse de js/app.js retardée de 2 500 ms | Non | 3 428 ms | 0 | Rendez-vous rendu |
| Erreur de lecture agenda_public simulée | Oui | 1 180 ms | 0 | « Rien d’annoncé pour le moment. Voir l’agenda » puis erreur dans #agenda |
| Transfert de js/app.js interrompu | Non | Aucun candidat | Non interprétable | 0 caractère visible dans le corps |

Pas de mesure INP représentative. Les scripts de simulation remplacent le client distant, les polices externes ne sont pas garanties et la machine exécute aussi des tests. Ne pas extrapoler à Madagascar. Les cibles au 75e percentile sont LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1, mobile et ordinateur séparés [S4]. Aucun seuil déclaré acquis. Pas de mesure terrain, de lecteur d’écran réel, de clavier logiciel physique, d’installation iOS/Android, de coupure radio réelle, de contrôle serveur ou d’étude auprès des membres. Les parcours profonds sont couverts à des degrés différents, pas toutes les combinaisons rôle × état × largeur.

## 3. Carte du produit

**Atouts à garder.** Le logo, la grille discrète, Exo 2 et les angles coupés donnent déjà une identité. Une grande action verte guide l’inscription. Les libellés accompagnent les icônes. Les messages réservés invitent le visiteur à se connecter. La recherche accepte des fautes et indique le chemin. Les classements expliquent le statut de publication et déplient les détails. L’agenda indique l’heure de Madagascar. Le tableau de bord groupe les tâches. Le sondage possède des noms accessibles et annonce son compteur. La colonne joueur des statistiques reste visible. Ces choix économisent de l’apprentissage.

### Frontière technique

- `index.html` contient le style, `#tpl`, les sections `data-view`, le règlement, les fenêtres et le pied. `demarrer` clone le modèle dans `#app`. Les scripts de configuration, client distant avec intégrité, règles, recherche et application sont ordonnés. Ne pas changer cet ordre. La CSP interdit le script en ligne.
- `router` (app.js vers 642) décode les fragments, garde l’alias participer, applique hidden, les classes du corps et la sélection. `rendre` (63) distribue le rendu. `lierEvenements`, ACTIONS, data-act, data-goto et les identifiants lient HTML et événements. Les remplacements par innerHTML peuvent détruire le focus. Préserver les attributs et les événements délégués.
- Présentation à cibler au plus près du balisage produit par `badgeStatut`, `champHtml`, `modal`, `toast`, `rendreRecherche`, `agLigne`, les cartes et les gabarits de tableau. Ne pas déplacer leurs rappels, valeurs, échappements ou décisions. Même une fonction nommée « rendre » peut charger des données.
- Zones mixtes à isoler strictement — `rendreAccueil` (98), `rendreClassementsPublic` (259), `rendreCompte` (771), `rendreInscription` (1016), `rendreEditeur` (2000), `rendreCagnotte` (2786), `rendreEvenements` (3603), `afficherStats` (4242), `rendreEquipe` (4328), `rendreAgenda` (4798), `rendreDiscussions` (5126). Ne modifier que le rendu déjà autorisé. Ne jamais rappeler une fonction pour animer un changement.
- Hors périmètre — `majSession`, ADMIN, SESSION, MOI, PRET, RECUP, conditions data-si/data-sinon, appels SB, promesses, données de publication, statsVue, actions et validations, temps réel, moteur `js/recherche.js`, calculs `js/regles.js`, config, fonctions et migrations. Garder les états visiteur, connecté sans dossier, en attente, précisions, actif, suspendu, administrateur hors concours, commandants et droits propres aux groupes. Aucun masquage CSS ne doit servir de contrôle d’accès.
- `sw.js` demande d’abord au réseau les fichiers locaux et utilise une copie en secours. Ni Supabase ni les dépendances externes ne font partie de cette précache locale. Inscription du worker sous HTTPS. À chaque future PR touchant le site, coordonner VERSION avec Claude Code et conserver la liste hors ligne. Pas de changement pour ce rapport.

## 4. Recherche et choix

Sources publiques consultées le 14/12, références numérotées en fin de rapport. Les standards fixent les exigences, les observations de plateformes donnent des pistes. Aucun résultat d’étude sur les membres DFMM n’est présumé.

| Principe et source | Traduction pour DFMM | Limite et arbitrage |
|---|---|---|
| Fitts [S18], WCAG 2.5.8 [S1] | Une cible large et proche du pouce réduit la précision nécessaire. Agrandir la surface des icônes, joindre toute la ligne au libellé des cases. | 44 px est la cible produit. AA demande généralement 24 × 24 px CSS ou l’une des exceptions, dont l’espacement. Ne pas conclure à un échec sur la seule taille du dessin. |
| Hick et Hyman [S19], divulgation progressive [S21] | Garder les choix familiers stables. Montrer d’abord date, activité et état, puis critères ou composition. Conserver les cinq familles admin. | Un niveau de plus ralentit les habitués. Garder les raccourcis et les liens directs. Ne jamais replier les obligations, délais ou alertes utiles à la décision. |
| Proximité de Gestalt [S20] | Rapprocher valeur et unité, heure et date, motif et décision. Séparer visuellement deux matchs davantage que deux lignes d’un match. | Trop de cartes fractionnent la comparaison. Garder un tableau dès que la comparaison par colonne est centrale. |
| Nielsen [S8] | État visible, langage des joueurs, retour clair, cohérence, prévention et récupération. Montrer le chemin dans la recherche, les libellés des erreurs et la portée des actions. Maintenir les raccourcis experts, les explications et une hiérarchie sobre. | Chaque explication augmente la longueur. Mettre l’aide au point de difficulté et tester sa compréhension. |
| Chargement [S9, S5] | Pour un bloc stable et lent, réserver le gabarit final. Pour une courte attente, garder la structure existante. Pour une durée inconnue, texte local. Progression chiffrée seulement si déjà mesurée. | Un squelette peut imiter un écran vide ou produire un saut. Pas de podium fictif, compte à rebours, délai artificiel ou squelette infini. |
| Mouvement [S6, S1] | Pression immédiate, chevron bref, transitions locales plutôt qu’un fondu de page. Tester un reflet unique seulement si utile. | Le reflet consomme du rendu et peut gêner. Option retenue par défaut, squelette fixe et aucun reflet. |
| Dialogues et recherche [S2, S3] | Focus dans la fenêtre, retour à la fermeture, nom de l’option active et instruction accessible. | Une liste de liens et une liste d’options ont des interactions différentes. Choisir un modèle cohérent, garder Entrée et les flèches. |
| Formulaires [S7, S22] | Libellés persistants au-dessus des champs, erreur liée au champ et synthèse accessible. Tester clavier numérique, collage et gestionnaire de mots de passe. | Baymard étudie surtout le commerce. Vérifier le bénéfice sur UID et captures. Ne jamais convertir un identifiant en quantité. |
| Tableaux [S25, S1] | En-têtes identifiables, légende, tri annoncé, débordement limité au tableau et accessibilité clavier. | Une colonne fixe peut masquer les scores. La limiter aux cas où la valeur reste lisible à 320 px. |
| Réseau et stabilité [S4, S5] | Texte utile avant images secondaires, dimensions réservées, repli système si police absente. Conserver l’accès aux contenus déjà disponibles. | Un cache de données périmées serait dangereux. N’ajouter ni cache privé ni nouvelle dépendance. |

### Comparaison de parcours publics

- **Discord** [S12] lie l’événement planifié à sa communauté. Regrouper dans la fiche l’heure, le contexte et les accès déjà autorisés. Ne pas suggérer un rappel inexistant ou exposer un groupe privé.
- **Steam Community** [S13] distingue les espaces dont Discussions. Garder une destination stable et une activité récente lisible, éviter la densité de sa navigation d’ordinateur sur téléphone.
- **FACEIT** [S14, S24] présente plusieurs formats compétitifs par objectif. Différencier ligue, tournoi et rencontre par intitulé et action. Éviter l’empilement d’appels commerciaux et les formules d’urgence.
- **Tracker Network** [S15] rend explicites périmètre, période et tri dans sa présentation des jeux. Placer la période près du classement et l’unité près du score. Aucun compteur décoratif ou nouveau suivi.
- **Riot Games** [S16] associe catégorie et date dans la liste d’actualités. Utiliser cette hiérarchie pour les nouvelles déjà accessibles. Une image par ligne alourdirait le chargement.
- **Strava** [S23] documente la découverte des clubs depuis la navigation et la recherche globale. Conserver ces deux modes d’accès pour les activités. Éviter de multiplier les destinations ou de rendre un groupe réservé découvrable.

Comparaison des contenus publics et guides, sans connexion ni inspection des espaces privés. [S17] redirige vers la connexion. [S10] et [S11] ont livré des coquilles nécessitant JavaScript, sans contenu exploitable dans la collecte. Aucune règle attribuée à ces deux pages. La source de Hick est une synthèse secondaire, sans validation expérimentale propre à DFMM.

## 5. Registre des améliorations

**Lecture.** O = observation navigateur, C = code, H = hypothèse à vérifier. G1 = risque important de blocage ou de mauvaise décision, G2 = friction répétée, G3 = finition. Après la gravité, impact attendu fort, moyen ou faible, charge indicative S (jusqu’à un jour), M (2 à 3 jours), L (4 à 6 jours), puis risque de régression faible, moyen ou élevé. Estimations par intervention avec tests ciblés, hors arbitrage et validation sur appareils. Ne pas les additionner mécaniquement. I = `index.html`, J = `js/app.js`, W = `sw.js` pour version et précache uniquement. Les repères renvoient aux fonctions et classes de la référence.

### Fondations, états, navigation

| ID · surface · preuve et conséquence | Gravité · impact · charge · risque | Proposition et gain | Fichiers · vérification |
|---|---|---|---|
| 01 Démarrage O/C · #app vide jusqu’au clonage, écran muet si script coupé | G1 fort M moyen | Repère statique dans #app, nom, texte d’attente et conseil de rechargement conditionnel en langage simple. Éviter le sentiment de panne et tout contenu privé. | I #app, J demarrer inchangé · retarder puis couper le dernier fichier, vérifier remplacement unique, sans flash de connexion |
| 02 Accueil O/C · rendreAVenir efface AG.err et annonce le vide après erreur. Risque de manquer une activité | G1 fort M élevé | Distinguer indisponible et vide avec le lien Agenda existant. **Décision préalable** si le signal doit être conservé ou transmis. | J 4788, 5007 · simuler erreur, zéro, programmation réelle fictive, échec partiel équipe, comparer nombre et ordre des lectures |
| 03 Recherche O · Maj+Tab sort sur le pied, orientation perdue | G1 fort M moyen | Encadrer Tab dans la fenêtre visible, rendre le focus au déclencheur ou à la destination. | J 588–640, I #cherche · loupe, /, Ctrl+K, Tab dans les deux sens, Échap, Entrée |
| 04 Fenêtres C · modal et fermerModal basculent hidden sans gestion générale du focus. Risque d’action en arrière-plan | G1 fort M élevé | Même gestion que 03, priorité à la fenêtre supérieure, focus initial non destructif, zone centrale défilante. Préserver MODE, ED et les fermetures permises. | I .modal, J 30–47 · ouvrir fiche, formulaire, confirmation et copie, fermer, contrôler focus et absence de double action |
| 05 Recherche O/C · texte sans espaces de 200 signes déborde, sélection visuelle sans identifiant d’option actif | G2 fort S moyen | Retour à la ligne dans le texte vide et les chemins. Relier champ et option active, annoncer le nombre sans répéter chaque frappe. | I .cherche-vide, J rendreRecherche · test W, accents, fautes, zéro, 8 résultats et flèches |
| 06 Alertes C · blanc sur rouge 4,23:1, petits badges et compteurs difficiles à lire | G1 fort S faible | **Fait (#112)** · texte #080A0A sur rouge, contraste de 4,70:1. | I .badge.r, .btn.danger, .cpt · mesurer chaque état normal, survol, focus et erreur |
| 07 Champs C · bord #2C3B34 sur panneau #0F1513 à 1,57:1. Le champ sombre peut se confondre avec le fond | G2 fort S faible | **Bordures renforcées (#112)** avec `--control`. Vérifier que l’on distingue le focus de l’erreur par la forme. | I 210–215 · contrôle au repos, erreur, autofill et couleurs forcées |
| 08 Navigation C/O · Équipe en 2e position visuelle mobile après Discussions dans le DOM, sélection .on parfois sur un lien masqué | G2 fort M moyen | Rapprocher ordre visuel et clavier, annoncer la page active visible, conserver une indication de contexte dans les pages sans onglet visible. | I .nav, J router · tester 899/900 px, Agenda/Événements, Activités/Ligue, inscription, retour navigateur |
| 09 Routage C · défilement en haut sans transfert général au titre. Une personne au clavier peut rester dans l’ancien contexte | G2 fort M moyen | Lien d’évitement, titre de document et focus sur titre lors des vraies navigations. Ne pas déplacer le curseur au rafraîchissement. | I #tpl, J router · parcourir liens profonds, formulaire, retour, mise à jour d’un fil |
| 10 Cibles O · loupe, œil et filtres de 40 px, retours compte de 25 px de haut. Précision supplémentaire | G2 moyen S faible | Étendre à 44 px au pouce, garder les icônes à leur taille. | I .top-cherche, .cx-oeil, .eq-chip, .cm-retour · 320 px, compte admin, toucher les bords |
| 11 Installation et alertes C/H · .inst et .toast se placent à 80 et 84 px du bas sur mobile. Recouvrement possible | G2 moyen M moyen | Empiler les surfaces visibles, préserver le dernier bouton et la zone sûre. Conserver les erreurs importantes près du champ après le toast. | I 351–354, J toast, proposerInstallation · installation proposée, erreur 7 s, succès 4 s, clavier et rotation |
| 12 Mouvement C · chevrons et repère de recherche sans règle reduced-motion dédiée | G3 moyen S faible | Couper transitions et reflets sur demande, garder un contour statique perceptible. | I .cl-chev, .ev-chev, .cherche-flash · émuler réduction, contrôler l’état final |
| 13 Chargements C/H · paragraphes remplacés par cartes de hauteur variable, repères instables possibles | G2 moyen M moyen | Réserver une seule zone proche de la taille attendue, texte de statut local et aria-busy, aucune ligne ressemblant à un résultat. | I/J #ag-zone, #di-zone, #home-avenir · comparer 0, 1, plusieurs éléments, erreur, délai et CLS |
| 14 PWA C/H · réseau prioritaire, dépendances externes hors cache local. Capacité hors ligne difficile à anticiper | G2 fort M élevé | Expliquer l’indisponibilité quand elle est connue, conserver la structure locale. Ne jamais suggérer une synchronisation ou une inscription réussie. | I/J, W · HTTPS isolé, cache froid puis chaud, coupure, retour en ligne, contrôle du stockage |

### Découverte, compétition et contenu

| ID · surface · preuve et conséquence | Gravité · impact · charge · risque | Proposition et gain | Fichiers · vérification |
|---|---|---|---|
| 15 Accueil visiteur O · 2 422 px à 320, première vue dominée par logo et titre, activités tardives | G2 fort M faible | Réduire les marges et la taille rendue du logo sans l’altérer. Rapprocher prochain rendez-vous et lien existant vers les activités. | I .hero, .hm-cartes · voir la première action et le début du prochain bloc à 320 × 800, 390 et 1440 |
| 16 Accueil membre C/H · zones conditionnelles de disponibilités, prochain match, actualités, agenda et discussions. Concurrence entre contenus | G2 fort M moyen | Donner priorité à l’engagement déjà affiché et à sa date, puis à la vie collective. Ne pas dupliquer un message privé. | I/J rendreAccueilMembre, rendreDiscRecentes · actif, attente, suspendu, déconnexion, zéro activité |
| 17 Activités et LEAGUE UV C/O · Classements absent de la barre mobile, page Ligue de 2 187 px à 320. Résultats moins directs | G2 fort M moyen | Remonter le lien Classements existant dans le groupe Ligue. Garder prochain match, distinctions, règles et cagnotte conditionnelle identifiables. | I #home-rdv, J rendreLeague · trouver le dernier classement depuis Accueil et depuis Activités sans loupe |
| 18 Classements O/C · deux explications de vide, trois boutons sous tablist sans rôle tab | G2 moyen M moyen | Regrouper visuellement le vide sans retirer de précision. Donner aux trois segments une sémantique cohérente et un choix audible. | I #cl-seg, J 259 · MOST, BEST Survivor, BEST, clavier, première publication |
| 19 Distinctions et résultats C/H · top 3 replié, place personnelle en vert, délai de recours parmi les métadonnées. Confusion possible d’archive | G1 fort M élevé | Associer statut, période et date, identifier la ligne personnelle autrement que par la couleur. Garder les ex æquo, unités, HC et recours intacts. | J cl-ouvrir, pubAffichee, I .cl-acc · comparer cellule par cellule, final, provisoire, archive et absence de rang |
| 20 Événements C/H · #evenements et #agenda partagent une sélection alors que les actions de salle diffèrent | G2 fort M élevé | Indiquer la provenance et grouper date, état, puis action déjà disponible. Garder les codes dans leur zone autorisée. | I/J rendreEvenements · visiteur, actif, suspendu, report, annulation, match libre, rappels |
| 21 Agenda O · sept filtres sur plusieurs lignes, première date repoussée. Risque de perdre le filtre choisi | G2 moyen M moyen | Laisser tous les libellés lisibles, resserrer les espaces entre groupes, souligner le filtre actif. Préserver l’heure locale. | I .ag-filtres, J agVueListe · filtres, retour détail, jour sans activité et intitulé long |
| 22 Rencontres C/H · lieu public, adresse réservée et affiche de tailles différentes. Risque de confusion sur le lieu disponible | G1 fort M élevé | Séparer le lieu public du bloc réservé déjà rendu, stabiliser le cadre photo sans rogner le texte d’affiche. | J agVueEvt, agVueForm · non inscrit, inscrit, complet, retrait, avec et sans affiche, contrôler DOM et annonces |
| 23 Extraction, Détonation et mini-tournoi C/H · places, squads, équipes et tableau à plusieurs états | G2 fort L élevé | Grouper par phase déjà indiquée, donner une légende au tableau et signaler le défilement. Distinguer complet, fermé et attente. | I/J agVueEvt · dernière place, changement de squad, limite, tableau non tiré puis résultats, aucune nouvelle action |
| 24 Équipe nationale C/H · accueil, liste, recherche, fiche, matchs et résultats se succèdent. Retour à la liste potentiellement coûteux | G2 moyen M moyen | Garder retour et contexte près du titre, présenter rôle et statut avant les statistiques existantes. | J eqVueAccueil, eqVueJoueurs, eqVueFiche, eqVueMatch · recherche, ancien joueur, nom long, retour et résultat sans UID |
| 25 Sélection et commandement C/H · candidatures, critères, propositions, ajout, sélection finale et saisie de match varient selon le rôle | G1 fort L élevé | Séparer en lecture les critères et les opérations permises, rapprocher motif et décision. | J eqVueRejoindre, Demandes, Ajout, Selection, Propositions, SaisieMatch, Commandants · rejouer les rôles admis et refusés, mêmes boutons |
| 26 Discussions C/H · catégorie et fermeture côtoient groupe et historique. Lecture seule parfois comprise tardivement | G2 fort M élevé | **Fait (#114)** · bouton « Supprimer » espacé. Reste à mettre l’état du groupe près du titre, préserver le brouillon et le repère de lecture au rendu. Annoncer sobrement les ajouts autorisés. | J rendreDiscussions, rendreDiscFil · visiteur, général, réservé, temporaire, fermé, anciens messages, arrivée pendant la frappe |
| 27 Cagnotte et Don C/H · total, lots, reste, contributeurs et confirmation manuelle peuvent être confondus | G1 fort M élevé | Lier montant et Ar, séparer progression publique et déclaration privée. Distinguer envoi et validation avec les états existants. | J rendreCagnotte, afficherCagnotteAdmin · fermé, ouvert, délai de grâce, don refusé ou confirmé, contrôle des données sensibles |
| 28 Règlement et Processus O/C · à 390 px, respectivement 1 990 et 5 868 px. Retour au passage difficile | G2 moyen M moyen | Renforcer titres, sommaire, chapitre actif et marge de défilement sous en-tête. Conserver le texte intégral. | I #toc, J initRegl, ouvrirChap · recherche, chapitre 13, précédent/suivant, textes comparés dans les deux états e-mail |

### Compte et opérations sensibles

| ID · surface · preuve et conséquence | Gravité · impact · charge · risque | Proposition et gain | Fichiers · vérification |
|---|---|---|---|
| 29 Inscription C/O · Identité, Compte de jeu, Origine, Règlement. Première page 1 726 px à 390, erreur globale #i-err sans retour ciblé dans ins-suite | G1 fort M élevé | Étape et titre toujours repérables, synthèse focalisable et lien au champ uniquement si connu. Garder le récapitulatif et toutes les cases. | J 966–1083, I formulaires · vide, erreur, capture, retour, brouillon, clavier, consentements et codes selon réglage |
| 30 Connexion et récupération C · mémorisation précochée, choix important pour appareil partagé. H risque de ne pas lire la précision | G1 fort S moyen | Regrouper case et avertissement existant, conserver mot de passe visible sur demande et libellé de l’œil. Isoler visuellement lien expiré et choix du nouveau mot de passe. | J rendreCompte, I .cx-form · comparer case cochée et décochée, collage, lien périmé, déconnexion, aucun changement de stockage |
| 31 Compte et informations C/H · demandes, état du dossier, code, second compte, changement, retrait et effacement proches des données courantes | G1 fort M élevé | État et prochaine démarche permise d’abord, décisions irréversibles séparées, déconnexion toujours visible en bas. | J #mon-dossier, afficherCodeEmail · attente, précisions, actif, suspendu, admin HC, Messenger seul et code e-mail conditionnel |
| 32 Disponibilités C · grille de hauteur minimale 44, largeur contrainte par les jours. H erreurs de case | G2 moyen M moyen | Renforcer le croisement jour/créneau et le symbole d’état, conserver libellés accessibles, compteur et confirmation réelle. | I .dp-c, .dpa-c, J afficherMesDispos, afficherDisposAdmin · navigation clavier et touche adjacente à 320, contrôle des valeurs sauvegardées fictives |
| 33 Notifications, messages et rappels C/H · cloche, messages avec Katana, rappels système et discussions ont des portées différentes | G2 fort M élevé | Identifier le canal dans son titre. Séparer les états de rappel de l’agenda téléchargeable et du fil privé. | J SOUS_COMPTE, afficherMesMessages, htmlRappels, W lecture seule · refus, indisponibilité, lecture, brouillon, calendrier et absence de code dans les rappels |
| 34 Matchs libres, sanctions et convocations C/H · état, motif, pièce et action peuvent s’éloigner sur téléphone | G1 fort M élevé | Regrouper sous le même identifiant visible le statut, le délai déjà calculé et le bouton permis. | J afficherMesMatchsLibres, afficherMesSanctions, afficherMesConvocations · report, suspension, pièce refusée, réponse et lecture seule |

### Administration, y compris les cinq rubriques

| ID · surface · preuve et conséquence | Gravité · impact · charge · risque | Proposition et gain | Fichiers · vérification |
|---|---|---|---|
| 35 Tableau de bord O/C · « À faire maintenant » aligne aussi les compteurs nuls, liens latéraux de 35 px à 1440. H priorité moins nette | G2 moyen S faible | Réduire le poids visuel des zéros sans masquer les tâches. Conserver alertes et semaine, ordre stable. | I/J tableauDeBord, pageRubrique · zéro, plusieurs urgences, menu actif, retour depuis chaque famille |
| 36 Joueurs · Inscriptions, Demandes, Membres, Accès des joueurs, Disponibilités C/H · contrôles, dossier, captures et décisions s’enchaînent | G1 fort L élevé | Séparer preuves, statut et barre d’actions, laisser les motifs avec leur décision. Garder le lien de récupération dans sa fenêtre. | J afficherMembres, ouvrirFiche, verifsInscription, TAB, 32 · accepter, préciser, refuser en simulation, aucun détail dans les vues publiques |
| 37 Matchs · Calendrier et Créneaux C/H · date, heure, report, carte, code, ouverture et rappels très liés | G1 fort M élevé | Regrouper résumé et commandes du même jour. Séparer les informations de salle autorisées des informations générales. | J afficherCalendrierAdmin, afficherCreneaux, afficherRappelsAdmin · report puis rétablissement et date inchangée, accès par rôle |
| 38 Matchs · éditeur, captures et contrôles C · tableLignes a de nombreuses colonnes de saisie. H confusion de ligne au défilement | G1 fort L élevé | Garder la matrice, rappeler la ligne au focus et dégager les contrôles bloquants. Préserver les colonnes, la consigne de lecture et les exceptions. | J ouvrirMatch, rendreEditeur, tableLignes, afficherCaptures · longue feuille, image manquante, écart, erreur et comparaison des valeurs envoyées |
| 39 Litiges et Sanctions C/H · historique, échanges, motif et décision dans le même parcours | G1 fort M élevé | Séparer chronologie et décision, accentuer le motif obligatoire déjà défini, focus sûr à l’ouverture. | J rendreDossier, nouvelleSanction, deciderSanctionUI · dossier ouvert/clos, refus, levée, aucune donnée d’un tiers |
| 40 Résultats · Classements, Titres et lots, Cagnotte C/H · aperçu, publication et attribution ont des conséquences distinctes | G1 fort L élevé | Différencier les états par intitulé et cadre. Ne signaler la réussite qu’après réponse. | J initClassements, afficherPubliees, afficherLots, afficherCagnotteAdmin · égalité, lot non attribué, changement de version, refus, comparaison des résultats |
| 41 Statistiques C/O · cases 20 px, colonne joueur fixe de 130 minimum, flèche sans aria-sort dans le th. H unité ou direction perdue | G2 fort M moyen | Conserver la colonne tant qu’une valeur reste visible. Annoncer le tri, grouper saison, total ou moyenne et filtres. | I .st-tab, J afficherStats · zéro valide, filtre sans résultat, HC, sens des tris, aucune exportation ni accès membre |
| 42 Communication · Messages et Actualités C/H · risque de confondre conversation et publication | G1 fort M élevé | Rappeler le destinataire déjà autorisé dans le titre et différencier les commandes. | J ouvrirConversation, afficherActualitesAdmin · changement de fil, brouillon, erreur de publication, visibilité visiteur/membre |
| 43 Système · Paramètres O · 12 815 px à 320, action partiellement hors cadre et application immédiate | G1 fort M élevé | Sur mobile, afficher le libellé au-dessus du couple champ et bouton. Garder l’avertissement et les ancres de recherche. | I/J TAB.parametres, champParam · 320, zoom, dernière ligne, raccourci recherche, même application d’un seul paramètre |
| 44 Système · Saison et Cartes disponibles C/H · cases, motif et période déterminent la lecture d’un état actif | G2 moyen M élevé | Aligner libellé, case et motif. Distinguer actif et historique sans modifier les valeurs ni l’ordre. | J afficherSaisons, resumeCartes, TAB.cartes · actif, indisponible, avertissement, sélection inchangée |
| 45 Système · Sauvegarde et Journal C/H · stockage, export et historique long. H confusion entre état et résultat d’une action | G2 fort M élevé | Séparer état du stockage, action existante et résultat confirmé. Légender les tables et conserver le défilement local. | J TAB.sauvegarde, afficherJournal · historique long, export fictif vérifié, erreur, aucune donnée dans le cache |

### Actualisation du 14 décembre · Salle de briefing

La quinzième vue, #briefing et ses séances #briefing-…, se découvre depuis Discussions. Le code ajoute aussi la recherche, la pastille de voix, les réglages et la gestion des cartes. L’entrée dans une séance et la connexion vocale sont distinctes. Garder les états d’hôte, d’invité pouvant parler, d’auditeur et de non-invité. L’autorisation de dessiner est une dimension supplémentaire. L’écran expose déjà un nom de canevas, des boutons de zoom nommés et aria-pressed sur le micro.

| ID · surface · preuve et conséquence | Gravité · impact · charge · risque | Proposition et gain | Fichiers · vérification |
|---|---|---|---|
| 46 Liste, cartes et invités C/H · miniatures carrées recadrées, choix de parole et invitation dans une fenêtre. Risque de confusion sur la portée | G2 fort M élevé | Garder le nom de carte lisible, associer chaque rôle à son destinataire et indiquer le choix actif sans couleur seule. | I .br-carte-l, J rendreBriefing, brModalInvites · vide, création, accès retiré, fin de séance et refus direct |
| 47 Voix et pastille C/H · pastille fixe à 76 px en bas, hauteur voisine de l’installation et du toast. L’état du micro peut être masqué | G1 fort M élevé | Réserver un emplacement pour les commandes de voix existantes, distinguer connexion, écoute, micro et sortie. Ne pas déduire l’état de l’icône. | I .br-pastille, J brMajVoix, brMajPastille · navigation hors salle, erreur, écoute, micro coupé, retour et fermeture |
| 48 Outils et carte C · couleurs de 30 px, icônes de 36 px de haut, zoom 40 px, canevas tactile sans défilement natif. H difficulté à sortir de la carte sur écran bas | G2 fort M élevé | Étendre les cibles, laisser une marge de défilement, noms et focus visibles. Conserver les couleurs fonctionnelles et le contenu de la carte. | I .br-scene, .br-c, .br-i, J brEntrer, brMajOutils · rotation, doigt, clavier, zoom, droit de dessin retiré. Toute alternative qui change les gestes ou le flux relève de Claude Code |

## 6. Design System proposé

**Intention.** Une interface noire mate avec un accent vert pour agir, une typographie sportive pour situer et une grille sobre pour comparer. Le logo officiel reste intact, avec ses proportions et sa zone de respiration. Le gris organise, le rouge attire l’attention sur un risque réel. Pas d’ambre, de jaune décoratif, de halo, de texture téléchargée ni de mouvement permanent. Les anciens alias amber pointent déjà vers le rouge. Les conserver pour compatibilité tant qu’un sélecteur en dépend.

### Jetons de référence

| Rôle | Valeur proposée | Emploi |
|---|---|---|
| bg, bg2 | #080A0A, #0B100E | fond et barre de navigation |
| panel, panel2 | #0F1513, #141C19 | carte, surface sélectionnée ou fenêtre, deux niveaux maximum |
| ink, mute, dim | #FFFFFF, #AAB5AF, #8C9692 | titre, métadonnée, complément tertiaire sur surface opaque |
| green | #35D66F | action principale avec texte #080A0A, sélection avec forme et libellé |
| red | #E53935 | filet, icône et danger. Texte d’erreur #FF6B66 sur surface sombre |
| line, line2, bord de champ | #1E2924, #2C3B34, #7B8781 | décor, séparation, limite interactive nécessaire |
| focus | #FFFFFF avec espace #080A0A | trait de 2 px décalé de 3 px, jamais coupé par un angle ou un parent |
| espace | 4, 8, 12, 16, 24, 32, 48, 64 px | 4 entre valeur et unité, 8 dans un groupe, 16 dans une carte, 24 entre groupes, 32 à 48 entre sections |
| formes | rectangle, rayon 4 px, coupe de 8 à 10 px | champs simples, coupe réservée aux cartes majeures. Conserver les silhouettes existantes des boutons |
| temps | pression immédiate, 120 ms état, 160 ms panneau, 200 ms maximum proposé | opacité ou déplacement de 2 à 4 px, fin immédiate avec réduction du mouvement |

Contrastes calculés par luminance relative sRGB, couleurs opaques, arrondis. Sur #080A0A, blanc 19,85:1, vert 10,40:1, rouge 4,70:1. Sur #141C19, gris secondaire 8,21:1, gris tertiaire 5,70:1, rouge 4,11:1, rouge clair 6,24:1. Blanc sur rouge 4,23:1. Pour les petits textes, exiger 4,5:1, pour les grands au sens WCAG et les repères graphiques nécessaires 3:1. Recalculer après transparence et survol. Ne jamais donner une information par la couleur seule.

**Typographie.** Garder Exo 2 italique 700/800 sur titres, système pour lecture, saisie et tableaux. Repli Arial Narrow puis système sur titres. Spécifications en px de référence à traduire en rem. Titre principal 28/34 à 320, 32/38 à 390, 44/50 sur ordinateur. Titre de section 22/28, carte 18/24, corps 16/24, règlement 16/26 sur 60 à 72 caractères, secondaire 14/20, badge 12/16. Chiffres tabulaires alignés à droite, dates non ambiguës et unités inséparables. Limiter les capitales aux sigles et repères courts.

**Grille.** Commencer à 320 px sur une colonne, gouttières de 16 px. Deux colonnes à partir de 768 si chaque carte reste lisible, barre basse jusqu’à 899 inclus. À 900, reprendre la navigation supérieure. À 1024, vérifier les libellés longs avant d’élargir les marges. À 1440, centrer sur environ 1200 px, 12 colonnes, 8 pour le contenu et 4 pour le contexte lorsque la lecture le permet. Pas de duplication du DOM selon l’écran. Respecter les insets des quatre côtés et laisser assez de place sous les barres fixes. Ne pas réintroduire de backdrop-filter sur l’en-tête mobile.

### Contrat des composants

| Famille | Anatomie et comportement attendu |
|---|---|
| En-tête, navigation, retour, pied | Logo, contexte, action déjà permise, loupe nommée. Icônes SVG existantes de 20–24 px, trait cohérent, décor ignoré par lecteur d’écran. Cinq destinations basses, icône et libellé, état actif marqué. Retour visible dans les sous-vues. |
| Boutons et liens | Une priorité verte par groupe de décision, secondaire contour, lien souligné dans un texte, danger distinct. Hauteur 44–48, espacement 8. Repos, survol si pointeur, focus, pression, attente, indisponibilité et résultat. Conserver la désactivation applicative et la raison déjà disponible. |
| Cartes et listes | Sur-titre d’activité, titre, valeur ou date, statut, action existante. Pas de bouton imbriqué dans un lien. Séparateurs fins entre éléments apparentés. Pas de carte flottante au survol sur tactile. |
| Badges, profil, distinctions | Forme courte, texte explicite, signe si utile. Position personnelle signalée sans dépendre du vert. Conserver les noms officiels et tous les co-lauréats. Aucun nouveau statut ou trophée. |
| Segments, filtres, accordéons | Choix visible et annoncé, relation au panneau, chevron discret. Pour un filtre d’adresse, préférer une navigation de liens cohérente. Pour de véritables onglets, flèches et panneau associé. Garder les identifiants et l’activation existante. |
| Formulaire et fichier | Libellé permanent, indication requise, aide, saisie 16 px, erreur liée. Conserver type, autocomplete, inputmode utile, validation et collage. Fichier choisi distinct de fichier envoyé. Boutons accessibles avec clavier ouvert. |
| Données et tableaux | Titre, saison ou période disponible, unités, th et scope, tri audible, lignes comparables. Défilement horizontal local nommé et accessible, indice visuel si suite hors champ. Retour à la ligne sur noms longs, pas de troncature d’une donnée décisive. |
| Fil et calendrier | Regrouper sans changer l’ordre. Date et contexte lisibles avant action, motif de fermeture visible. Préserver la position de lecture pendant la saisie et la zone sûre sous le composeur. |
| Fenêtre, recherche, confirmation | Nom accessible, fermeture identifiable, focus contenu et restauré. Panneau bas sur téléphone, centré au-delà du seuil existant de 700 px. Hauteur limitée au viewport dynamique, corps défilant et actions visibles, sans masquer le champ ciblé. |
| Notification et statut | Réserver role=status aux résultats non urgents, role=alert aux erreurs immédiates pertinentes. Ne pas relire le fil entier. Ne jamais annoncer de donnée masquée, motif privé ou secret dans une zone globale. |

**États à dessiner pour chaque composant de données.** Avant lecture, réserver uniquement l’espace justifié. Pendant l’attente, libellé local non chiffré, formes décoratives ignorées des aides techniques. Sur réponse vide confirmée, expliquer ce qui manque et proposer seulement le chemin existant. Sur échec, nommer la zone indisponible et laisser les autres lisibles. En lecture seule, conserver l’explication autorisée. Après succès réel, afficher le résultat et rendre le focus au bon endroit. Si l’état est indéterminé, ne déduire ni succès ni absence. Aucun changement du calendrier des appels.

## 7. Maquettes de principe

Schémas de lecture, sans données de joueur ni événement inventé. Les chevrons indiquent un accès déjà présent. Les éléments entre crochets représentent des emplacements conditionnels. Ne rien afficher à leur place si le rôle ne le permet pas.

### Accueil visiteur · 360 à 390 px

```text
 DFMM Community       Se connecter   ⌕
 ──────────────────────────────────────
 [logo officiel]      [saison visible]
 Jouer ensemble,
 à Madagascar
 [introduction actuelle]
 ┌───────────────────────────────────┐
 │          + Rejoindre DFMM         │
 └───────────────────────────────────┘
          Voir les activités

 LEAGUE UV
 [prochain rendez-vous autorisé]
 Prochain classement     [date connue]
 [carte cagnotte si ouverte]

 Nos activités                Tout voir
 LEAGUE UV                            ›
 Ligue, classements et cagnotte
 [autres activités existantes]

 À venir                         Agenda
 [heure]  [activité et titre]         ›
 ──────────────────────────────────────
 Accueil  Équipe  Agenda  Discussions  Mon compte
```

À 320 px, autoriser le retour du texte et empiler logo et saison. Le nom DFMM Community reste plus important que la promotion de la ligue. Pour un membre, garder le salut et les blocs personnels selon leur disponibilité, puis l’agenda et les discussions déjà visibles. Ne jamais afficher le contenu d’un autre rôle le temps de résoudre la session.

### Classements · smartphone

```text
 Classements
 [statut]  [publication et période]
 [coupure, volume et recours existants]
 [accès aux archives si disponible]

   MOST   │ BEST Survivor │ BEST
 ━━━━━━━━━
 [explication de la catégorie]

 [titre]     [place si disponible]   ⌄
 ────────────────────────────────────
 [titre ouvert]                      ⌃
 [rang]   [identité publique]  [valeur]
                               [unité]
 [suite existante, égalités incluses]
```

Sans publication, garder une zone explicative unique avec toutes les précisions. Pas de lignes vides numérotées. Sur grand écran, laisser la période et les contrôles au-dessus de la zone de comparaison.

### Agenda et fil · états locaux

```text
 Agenda                     [filtres]
 [jour]                 Heure de Madagascar
 [heure]   [type] [statut]
           [titre autorisé]             ›
           [information publique]

 Lecture en cours        Chargement de l’agenda…
 Lecture vide confirmée  Rien d’annoncé pour le moment.
 Lecture impossible      Agenda indisponible.  Voir l’agenda
                         (depuis l’accueil)

 ‹ Discussions
 [groupe]                  [portée autorisée]
 [fermeture éventuelle ou lecture seule]
 [historique autorisé]
 [zone de saisie si permise]    [envoyer]
```

Les trois états de lecture sont exclusifs. La ligne d’erreur est une proposition d’interface à valider, sans changement du texte du règlement.

### Administration · même paramètre sur deux écrans

```text
 320 px                           1024 à 1440 px
 ‹ [rubrique]                     [menu] │ Paramètres
 Paramètres                       [actif]│ [avertissement actuel]
 [avertissement actuel]                  │ [section]
 [section]                               │ libellé   champ   action
 Libellé complet                         │ aide
 [champ]  [action existante]             │ ───────────────────────
 [aide / erreur liée]                    │ libellé   champ   action
```

Ce modèle concerne des couples champ/action. Les matrices de scores gardent une structure de tableau. Pas de deuxième exemplaire du formulaire.

## 8. Ordre de réalisation

Après les améliorations mobiles de la section 1, réévaluer chaque lot sur la dernière version de `main`. Les estimations initiales incluent les essais locaux. Elles restent indicatives.

| Lot | Registre · ordre proposé | Impact · effort · risque | Critère de sortie |
|---|---|---|---|
| 0 | Recherche, audit, plan, schémas | Documentation seule | Relecture et tests par Claude Code |
| 1 | 07 (vérifications), 03–05, 10, 12. Cibles restantes, puis fenêtres dans une PR séparée | Fort · 4–7 j · moyen à élevé | Contrastes contrôlés, aucun focus perdu, recherche longue lisible |
| 2 | 01, 13, 11, 14. Traiter 02 à part dès arbitrage | Fort · 4–7 j · élevé | Démarrage compréhensible, panne et vide distingués là où le signal existe, retours fiables |
| 3 | 08, 09, 15–17, 28. Parcours mobile et lecture | Fort · 4–6 j · moyen | Navigation stable et résultat retrouvable, texte réglementaire identique |
| 4 | 18–20, 27, 41. Ligue, résultats et chiffres | Fort · 5–8 j · élevé | Comparaison exacte des publications et tableaux, accès privés inchangés |
| 5 | 21–26 et 46–48. Agenda et rencontres, puis équipe, puis discussions | Fort · 7–12 j · élevé | Matrice des rôles vérifiée, pas de perte de saisie, dates et états lisibles |
| 6 | 29–34, 35–40, 42–45. Séparer inscription, compte et chaque famille admin | Fort · 12–20 j · élevé | Simulations métier identiques et administration utilisable à 320 px |
| 7 | Reprendre tous les critères sur la version intégrée | Fort · 4–7 j · moyen | Rapport des écarts résiduels, parcours critiques rejoués et décision finale |

L’accessibilité, le contrôle des données et les performances font partie de chaque lot. Si le temps est limité, livrer en premier une correction de recherche, une d’attente initiale et le cas d’erreur d’agenda après décision. Différer les effets de mouvement et les adaptations de cartes à faible bénéfice.

### Choix réservés à Katana

- **Agenda.** Autoriser une distinction visuelle lorsque l’échec est connu. Si cela exige de conserver AG.err, de distinguer une réponse partielle, ou de changer une promesse, confier le contrat d’état à Claude Code. En attendant, aucune intervention dans le flux.
- **Priorité mobile.** Proposition de garder les cinq destinations et de tester d’abord la visibilité du parcours LEAGUE UV → Classements. Une modification de l’ordre des destinations serait une décision ultérieure fondée sur les essais.
- **Briefing.** Valider la place des commandes et confier toute modification du pilotage au clavier de la carte à Claude Code si elle nécessite de nouvelles interactions.

### Suggestions fonctionnelles séparées, non incluses

| Idée à examiner ultérieurement | Intérêt hypothétique | Coût et risque |
|---|---|---|
| Favoris d’activités ou raccourcis persistants | Réduire les étapes pour les habitués | Moyen, préférences et stockage sur appareil partagé |
| Reprise d’une opération interrompue | Éviter une ressaisie sur liaison instable | Élevé, double soumission, conservation privée et validation serveur |
| Rappels personnalisés supplémentaires | Aider les membres à retrouver certains rendez-vous | Élevé, consentement, fréquence, confidentialité et automatisation |

Aucune de ces pistes ne conditionne la refonte. Exclure séries de connexion, pression sociale, badges fictifs, compteurs d’urgence inventés et suivi comportemental.

## 9. Protocole de non-régression

### Avant de toucher au site

1. Relire les décisions récentes, comparer main, branches Claude et PR. Consigner SHA, chemins partagés, vues et états affectés. Partir de main actualisée, sans écraser une branche ni pousser de force. En cas de conflit métier, suspendre uniquement le morceau concerné.
2. Reproduire les scénarios sur une copie locale jetable avec les scripts fictifs du dépôt. Interdire les échanges avec les services réels. Capturer le même écran avant et après, même horloge, rôle, police, appareil et données fictives. Garder les captures hors dépôt.
3. Préférer des règles CSS isolées et nommées dans le style existant. Toute extraction future de fichier doit être locale, compatible CSP et hors ligne. Aucun gestionnaire en ligne, script dynamique, bibliothèque ou origine supplémentaire. Si JavaScript indispensable, limiter le diff aux attributs, focus, classes et textes d’interface non réglementaires. Ne pas modifier les événements métier.

### Comparer les comportements

| Parcours simulé | Invariant bloquant |
|---|---|
| Visiteur, connexion, compte en attente ou incomplet, actif, suspendu, hors concours, déconnexion | Même visibilité et mêmes refus avant et après, y compris URL directe, recherche, historique, texte accessible, notifications et DOM après déconnexion |
| Inscription, récupération, code e-mail activé puis désactivé | Mêmes champs, ordre, contrôles, libellés validés, consentements, brouillons, stockage et erreurs. Pas de mot de passe dans le brouillon |
| Accueil, agenda, rencontres, salle, discussions, commandants | Adresse exacte uniquement pour les inscrits autorisés. Aucun code de salle dans les rappels, groupe, adresse ou message privé révélé par un extrait, squelette ou attribut accessible |
| Ligue, archives, distinctions, calendrier et résultats | Comparer les sorties de référence exactes, unités, ordre, seuils, ex æquo, dates, HC, suspensions, recours et lots. Aucune formule recopiée dans la présentation |
| Don, contributions, profil, statistiques et administration | UID et statistiques individuelles administratives réservés. Aucune référence de paiement, identité réelle ni numéro expéditeur en public. Pas de téléchargement de statistiques |
| Actions sensibles et erreurs | Comparer en mémoire appels fictifs, ordre, arguments, nombre et effets. Échec ou double pression ne produit pas de confirmation anticipée. Aucune donnée de test personnelle dans les journaux livrés |
| Règlement et conditions | Comparer le texte exact des nœuds réglementaires avant/après, variantes incluses. Vérifier data-si, data-sinon, hidden, disabled, data-act, ids, liens, sélecteurs et ancres |

### Essais techniques et humains

- Lancer `node --test tests/*.test.js`, puis chaque `node tests/e2e/<nom>.e2e.js` en série. Certains utilisent les mêmes ports. Vérifier code retour, erreurs console et nombre d’étapes. Comparer les tests eux-mêmes à main. Ne pas adapter une attente pour cacher une régression.
- Rejouer 320, 360, 390, 430, 768, 1024 et 1440, plus 699/700 et 899/900. Portrait, paysage, hauteur courte, zoom texte 200 %, reflow équivalent 320 px, accents, chaînes sans espaces, pseudo long fictif, police de secours, clavier ouvert et barres système. Vérifier les bords des cibles et la dernière ligne sous chaque barre fixe.
- Parcourir clavier seul, Tab, Maj+Tab, Entrée, Espace, flèches, Échap. Vérifier ordre, focus non caché et retour. Contrôler les titres, noms accessibles, états, messages et tableaux avec TalkBack/Chrome, VoiceOver/Safari et NVDA/Firefox. Tester mouvement réduit et contraste forcé. Compléter par un analyseur local sur fausses données, sans l’intégrer au site. WCAG 2.2 AA reste à confirmer.
- Injecter attente courte puis longue, réponse vide réussie, erreur partielle, rupture de transfert et reconnexion. Contrôler HTTPS, installation et relance autonome, service worker déjà installé puis mis à jour, cache froid et chaud, mode avion. Vérifier que le cache reste limité aux fichiers publics. Ne pas tester l’envoi réel de rappels.
- Répéter au moins cinq chargements par configuration sur le même appareil, avant/après, processeur ralenti et réseau limité documentés. Mesurer LCP, élément responsable, décalages par fenêtres, durée des interactions ouverture/recherche/accordéon, tâches longues, volume transféré et nombre de requêtes. Publier médiane, étendue et conditions. Les mesures de laboratoire ne remplacent pas l’INP terrain. Si des données publiques agrégées existent, contrôler séparément le 75e percentile par type d’appareil, sans ajouter de traceur.
- Référence brute hors compression de 51f45bd — index 154 307 octets, app 568 331, règles 58 110, recherche 5 040. Éviter une seconde police, une image héroïque supplémentaire, les flous mobiles et les composants JS lourds. Réserver les dimensions d’images, différer seulement les images secondaires après mesure. Vérifier le poids transféré réel avant de conclure.
- Proposer à des volontaires, sur profils fictifs et sans enregistrement, de trouver le prochain rendez-vous, distinguer un résultat provisoire, rejoindre le bon groupe, comprendre un refus, corriger une inscription et retrouver une notification. Faire aussi retrouver un paramètre à Katana. Comparer réussite sans aide, erreurs, retours, temps approximatif et compréhension avant/après sur tâches équivalentes. Alterner l’ordre des versions. Inclure téléphones modestes et personnes utilisant les aides techniques. Ce protocole mesure la facilité, pas la fidélité à long terme.

### Résultats du lot 0

Sur 7bbd09a, huit fichiers de tests Node sur huit réussis (CSP, inscription, lot6, rappels, recherche, règles, sauvegarde, volsever). Les onze scripts d’écran ont terminé avec succès après relance des ports concurrents et de la suite longue initialement interrompue.

| Script | Étapes réussies | Parcours principal |
|---|---:|---|
| lot3a | 55 | Comptes, matchs, décisions, événements, inscription et cagnotte |
| administration | 12 | Tableau de bord, rubriques, navigation |
| agenda | 21 | Filtres, squads, tournoi et rencontres |
| code-email | 12 | Variantes conditionnelles |
| community | 13 | Accueil, activités, ligue |
| connexion | 11 | Connexion, mémoire et déconnexion |
| discussions | 15 | Visibilité, groupes et échanges |
| disponibilites | 27 | Sondage et administration |
| equipe | 23 | Fiches, candidatures, rôles et matchs |
| recherche | 13 | Raccourcis, tolérance et destinations |
| statistiques | 11 | Filtres et affichage réservé |

**Complément sur 51f45bd.** Neuf fichiers Node sur neuf réussis avec le nouveau test briefing. Discussions 15/15 et briefing 26/26, dont hôte, parole, écoute, refus, retrait des droits, pastille, voix indisponible et recherche. LiveKit et temps réel simulés, aucun appel vocal réel. Seconde passe briefing avec redimensionnement du même invité aux sept largeurs, 26/26 également. Pas de débordement horizontal du document. Sur les captures à 320 et 390 les commandes passent sur plusieurs rangées et le cadrage de la carte coupe une partie du texte de test, à distinguer du défilement de la page. Vérifier que chacun retrouve le recadrage. Les dix autres suites de la première campagne et le balayage des 301 contextes n’ont pas été intégralement relancés sur cette révision.

Nouvel essai réseau à 390 px sur cette révision. Candidats LCP local 2 100 ms, retardé 3 288 ms, erreur agenda 548 ms, sommes de déplacements observées nulles. Même message de vide erroné, même absence de texte à 4 s en cas de transfert interrompu. L’écart entre essais illustre la variabilité de ce banc, aucune comparaison de performance entre versions n’est justifiée.

Les tests SQL, les permissions serveur réelles et les services externes ne sont pas exécutés. La simulation vérifie ce que présente le client dans ses scénarios. Elle ne certifie pas la sécurité du serveur. Aucune comparaison après refonte à ce stade.

**Barrière de livraison.** Refaire la comparaison avec la dernière main et les PR avant chaque proposition. Examiner `git diff --check`, la liste des fichiers et chaque bloc modifié. Refuser toute exposition de données, variation de résultat, régression de navigation ou changement réglementaire. Livrer preuve avant/après, tests réussis, limites et procédure de retour par annulation du seul commit concerné avec version PWA coordonnée. Aucun changement fonctionnel accepté dans une PR visuelle. Codex ouvre la PR. Claude Code relit, relance les tests et fusionne.

## 10. Références

- S1 · [W3C · WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- S2 · [WAI APG · Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- S3 · [WAI APG · Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)
- S4 · [web.dev · Web Vitals](https://web.dev/articles/vitals)
- S5 · [web.dev · Optimize Cumulative Layout Shift](https://web.dev/articles/optimize-cls)
- S6 · [MDN · prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
- S7 · [GOV.UK Design System · Error summary](https://design-system.service.gov.uk/components/error-summary/)
- S8 · [NN/g · 10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
- S9 · [NN/g · Skeleton Screens 101](https://www.nngroup.com/articles/skeleton-screens/)
- S10 · [Material 3 · Navigation bar (accès limité)](https://m3.material.io/components/navigation-bar/overview)
- S11 · [Apple HIG · Loading (accès limité)](https://developer.apple.com/design/human-interface-guidelines/loading)
- S12 · [Discord · Scheduled Events](https://support.discord.com/hc/en-us/articles/4409494125719-Scheduled-Events)
- S13 · [Steam Community · accueil](https://steamcommunity.com/)
- S14 · [FACEIT · formats](https://www.faceit.com/en)
- S15 · [Tracker Network · accueil](https://tracker.gg/)
- S16 · [Riot · Actualités League of Legends](https://www.leagueoflegends.com/en-us/news/)
- S17 · [Strava · Clubs (connexion requise)](https://www.strava.com/clubs)
- S18 · [NN/g · Fitts’s Law and Its Applications in UX](https://www.nngroup.com/articles/fitts-law/)
- S19 · [Laws of UX · Hick’s Law](https://lawsofux.com/hicks-law/)
- S20 · [NN/g · Proximity Principle in Visual Design](https://www.nngroup.com/articles/gestalt-proximity/)
- S21 · [NN/g · Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- S22 · [Baymard · Place Labels Above the Field](https://baymard.com/blog/mobile-form-usability-label-position)
- S23 · [Strava · Clubs on Strava](https://support.strava.com/hc/en-us/articles/216918347-Clubs-on-Strava)
- S24 · [FACEIT · centre d’aide](https://support.faceit.com/hc/en-us)
- S25 · [WAI · Tables Tutorial](https://www.w3.org/WAI/tutorials/tables/)

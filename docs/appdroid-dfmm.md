# Application Android DFMM (APK hors ligne) — plan et relais

Fiche de reprise du projet d'application, pour Claude Code et Codex. **À lire au début de chaque session de ce projet, à la place de tout autre historique.** Plan validé dans la conversation du 18/12/2026 ; **aucun code écrit à cette date**.

## 1. Décisions de Katana (18/12/2026)

- Une **application Android (APK)** au contenu **identique au site**, qui marche **hors ligne** : le joueur l'installe et voit tout ; au retour d'Internet, les contenus se mettent à jour seuls.
- **Synchronisée avec le site** : même code et même base Supabase, rien n'est fait deux fois.
- **Distribution par un lien de téléchargement sur le site.** **Pas de Google Play pour l'instant.**
- **Outil de compatibilité des téléphones dans l'application seulement**, jamais sur le site : il lit le téléphone (comme CPU-Z ou CPU-X, pris comme référence de lecture), le compare au minimum et au recommandé de Delta Force Mobile (global), donne une note, une fourchette et les réglages graphiques conseillés.
- **Sur le site** : seulement un encadré qui annonce l'outil (« vérifiez si votre téléphone tient le jeu, et avec quels réglages, grâce à notre application ») et le bouton de téléchargement.
- Pas d'application iPhone : les joueurs iPhone gardent le site installable actuel.

## 2. Contraintes techniques à respecter

1. **Le service worker (`sw.js`) ne sert pas dans l'APK** : le hors ligne repose sur une copie locale des données gérée par `js/app.js` (même solution sur le site et dans l'application).
2. **Connexion séparée** : l'application et le site sont deux origines différentes ; le joueur se connecte une fois dans l'application. Les liens reçus (réinitialisation, confirmation de l'adresse) s'ouvrent dans le navigateur.
3. **Notifications** : celles du site (Web Push) ne marchent pas dans l'APK ; il faut Firebase Cloud Messaging (gratuit) et adapter la fonction `rappels` (session 8, obligatoire depuis le 19/12/2026 pour les bulles de discussion).
4. **Construction de l'APK uniquement par GitHub Actions** (gratuit, dépôt public) : l'environnement cloud de Claude n'atteint pas les outils Android de Google. Seul Katana essaie l'APK sur un téléphone.
5. **Clé de signature** : gardée par Katana seul (secret GitHub + copie de secours hors dépôt). **Perdue = tous les joueurs doivent désinstaller et réinstaller.** Jamais dans le dépôt.
6. **Lecture du processeur** : nom exact sur Android 12 et plus (`Build.SOC_MODEL`) ; sur les plus anciens, seulement un code (`Build.HARDWARE`, ex. `mt6768` = Helio G85) → table de correspondance codes ↔ puces. RAM totale par un petit module natif ; puce graphique lisible depuis le site (WebGL). CPU-Z ne peut pas être intégré (logiciel privé).
7. **Notes de puces** : CPU-Z et CPU-X lisent, ils ne notent pas. Une note par puce, avec sa source citée, jamais la copie d'une base entière (vérifier les règles d'utilisation du site choisi).
8. **Réglages graphiques conseillés** : jamais inventés ; d'après les minimums officiels et, si Katana le choisit, des retours réels de membres.
9. **Minimum et recommandé du jeu** : dans une table réglable dans Administration (rien en dur), mise à jour par Katana à chaque mise à jour du jeu. Source officielle relevée le 19/12/2026 (section 2 bis) ; les chiffres de presse du 18/12/2026 sont remplacés.
10. **Premier lancement sans Internet** : l'APK embarque une copie des données publiques prise à sa construction.
11. **Téléchargement depuis Facebook** : le navigateur intégré bloque souvent les APK → la page d'aide dit « ouvrir dans Chrome ».
12. **Règle Google d'identité des développeurs** pour les applications installées hors Play Store : vérifiée le 20/12/2026 (section 4) ; pas de compte payant pour le moment (choix 7), à reposer avant le lancement.
13. Règles habituelles du projet : CSP stricte, `VERSION` de `sw.js` à chaque PR du site, nouvelle table dans `TABLES_SAUVEGARDE`, prochaine migration = celle indiquée dans `CLAUDE.md`, rien de personnel dans le dépôt, APK taille réduite (5 à 10 Mo, données mobiles chères).

## 2 bis. Exigences officielles du jeu (mobile, lancement)

**Source** : image « Mobile Launch — System Requirement » publiée en avril 2025 par Delta Force sur sa page Facebook officielle : https://www.facebook.com/share/p/1GxPYhvTmV/ . Éditeurs indiqués sur l'image : TiMi Studio Group et Team Jade. Texte d'origine en anglais, traduit ici. Relevée le 19/12/2026. Sur l'image, la ligne iOS sans intitulé porte le même libellé que la ligne RAM d'Android : elle est donc traduite par « RAM » (« 2G » et « 4G » noté 2 Go et 4 Go).

**Android**

| Élément | Minimum | Recommandé |
|---|---|---|
| Système | Android 7.1 ou plus | Android 10 ou plus |
| RAM | 3 Go ou plus | 8 Go ou plus |
| Stockage | au moins 7 Go libres | au moins 15 Go libres |
| Processeur | Qualcomm Snapdragon 450 ou équivalent | Qualcomm Snapdragon 865 ou équivalent |

**iOS**

| Élément | Minimum | Recommandé |
|---|---|---|
| Système | iOS 12 | iOS 14 ou plus |
| Processeur | A10 | A13 ou plus |
| RAM | 2 Go | 4 Go |
| Stockage | 10 Go | 10 Go |
| Appareil de référence | iPhone 6s | iPhone 11 |

**À savoir**
- Ces chiffres priment sur ceux de la presse (session 1 du plan, section 2, point 9).
- Le jeu a pu changer depuis avril 2025 : vérifier la fiche officielle la plus récente avant la saisie dans Administration (session 10).

## 3. Plan : 15 sessions (une session = un numéro)

| N° | Phase | Session | Contenu | Katana fournit |
|---|---|---|---|---|
| 1 | Cadrage | Décisions et vérifications | Vérifier la règle Google (contrainte 12) ; trancher les choix de la section 4 ; noter les réponses ici. Aucun code. | Ses réponses |
| 2 | Prototype | APK d'essai | Site actuel emballé avec Capacitor, construit par GitHub Actions avec une clé d'essai. Rien d'autre. | — |
| — | Prototype | *Essai de Katana (15 min), entre 2 et 3* | Liste de contrôle : installation, connexion, envoi d'une capture, photo de profil, micro du briefing, liens Facebook et Messenger, téléchargement depuis Facebook. | Résultat de chaque point |
| 3 | Hors ligne | Données publiques | Copie locale (accueil, agenda, classements, règles, événements) ; bandeau « Hors connexion · informations du … ». | — |
| 4 | Hors ligne | Retour d'Internet | Mise à jour automatique au retour de la connexion ; tests e2e hors ligne ; message « Disponible quand vous serez connecté » sur les envois. | — |
| 5 | Hors ligne | Données du membre | Copie de « Mon compte », notifications, discussions ; effacement à « Se déconnecter ». | Validation du texte du chapitre 13 |
| 6 | Application | Clé et versions | Clé définitive, APK signé dans les Releases GitHub, données publiques embarquées. | Créer la clé, placer le secret (guide pas à pas) |
| 7 | Application | Mise à jour sans réinstaller | L'application télécharge les nouvelles versions du site ; bouton « Mettre à jour l'application » adapté à l'APK. | Essai sur son téléphone |
| 8 | Application | Notifications *(obligatoire depuis le 19/12/2026, nécessaire aux bulles)* | Firebase Cloud Messaging, adaptation de `rappels`. | Projet Firebase, secret |
| 8 bis | Application | Bulles de discussion Android | Bulles officielles d'Android 11 et plus, par-dessus les autres applications, nées des notifications de la session 8 ; contenu = la fenêtre de discussion du site (`docs/bulle-discussion.md`). Pas de bulles sur Android Go ni, souvent, pendant une partie en plein écran (mode jeu) : notification normale à la place. | Essai sur son téléphone |
| 9 | Outil | Lecture du téléphone | Module natif (RAM, puce, puce graphique, Android, espace libre, écran) ; écran brut « Mon téléphone ». | Comparaison avec CPU-X sur 3 téléphones |
| 10 | Outil | Tables dans Administration | Puces (note + source), exigences du jeu par version, réglages conseillés ; migration, sauvegarde, tests. | Capture officielle des minimums |
| 11 | Outil | Note et conseils | Note sur 100, fourchettes (« Ne tiendra pas », « Jouable », « Confortable », « Excellent »), réglages conseillés ; écran final, rien envoyé ni gardé. | Captures des options graphiques du jeu (+ retours de membres si choisi) |
| 12 | Lancement | Annonce sur le site | Encadré, bouton de téléchargement, page d'aide (Chrome, sources inconnues), mention « Android seulement ». | Validation des textes |
| 13 | Lancement | Test pilote | 5 à 10 membres testent ; corrections. | Recruter, transmettre les retours |
| 14 | Lancement | Publication | Lien en ligne, brouillon Facebook (tableur « File de publication »), notes CLAUDE.md, HISTORIQUE, journal de liaison. | Passer en « Validé » |

Ordre : phase 1 avant tout (tester les risques avant d'investir) ; phase hors ligne avant l'application définitive (elle sert aux deux) ; l'outil après l'application. La session 10 peut être avancée, elle ne dépend que de la session 1. Chaque PR de la phase hors ligne est en ligne sur le site dès sa fusion.

**Répartition Claude Code / Codex** (selon `AGENTS.md`) : `.github/workflows/`, `supabase/`, module natif, logique hors ligne = Claude Code. Codex peut prendre la mise en forme des écrans (bandeau hors connexion, écran de l'outil, encadré et page d'aide de la session 12), une fois la logique en place. En cas de doute : demander à Katana.

## 4. Choix à trancher en session 1

1. Envois hors ligne : bloqués avec un message (recommandé) ou file d'attente pour certains ?
2. Images hors ligne : affiches et logos seulement (recommandé) ?
3. Notifications dans l'application (session 8) : obligatoires depuis le 19/12/2026 (bulles de discussion, session 8 bis) ; au lancement ou plus tard ?
4. Source des notes de puces : quel site, après vérification de ses règles d'utilisation ?
5. Réglages conseillés : minimums officiels seuls, ou aussi retours volontaires de membres ?
6. Clé de signature : ordinateur disponible (Windows ?) ; emplacement de la copie de secours (clé USB ou Drive personnel, pas le Drive DFMM).

Réponses de Katana (session 1, 20/12/2026) :

1. **Envois hors ligne** : bloqués avec un message.
2. **Images hors ligne** : affiches, logos et images de l'interface générale (photos des rubriques, logo, etc.). Elles se téléchargent **une seule fois** puis restent sur le téléphone, pour économiser les données ; Katana accepte un total d'environ 100 Mo. **Validé par Katana le 20/12/2026** : l'APK reste petit (contrainte 13) et ces images se téléchargent au premier lancement, de préférence en Wi-Fi ; seules les images changées sont retéléchargées ensuite.
3. **Notifications dans l'application** : confirmées, prévues dès le lancement de l'application (session 8 avant la session 14).
4. **Notes des puces** : **réglé**. On utilise la base déjà faite le 18/12/2026, **DFMM HARDWARE DATABASE V1** (Drive de Katana, `DFMM_HARDWARE_DATABASE_V1_original.zip`) : 309 puces, 143 puces graphiques, 244 téléphones, méthode de notation `DFMM-SCORE-1.0-provisoire` (notes calculées à partir des caractéristiques publiques, sources citées, aucun score de benchmark copié), moteur `16_DFMM_SCORING.js`, base embarquée `13_DFMM_DATABASE_OFFLINE.json` (66 Ko, 15 Ko compressée), schéma Supabase `11_DFMM_DATABASE.sql`, 55 scénarios de test réussis. Sessions 9 à 11 : partir de cette archive (lire d'abord son `24_DFMM_README.md`, `15_DFMM_SCORING.md`, `18_DFMM_VALIDATION.md`), ne pas refaire la recherche. Notes provisoires (estimations, aucun téléphone testé) : toujours affichées comme estimations.
5. **Réglages conseillés** : d'après les **minimums officiels du jeu seulement** (les retours des membres ne sont pas jugés fiables).
6. **Clé de signature** : copie de secours sur le **Google Drive personnel de Katana** (pas le Drive DFMM). Ordinateur de Katana : **Windows 11** (Thunderobot), pour créer la clé en session 6.
7. **Compte développeur Google** : **pas de paiement pour le moment** (20/12/2026). On avance sans le compte à 25 $ ; compte gratuit « distribution limitée » (20 appareils) possible pour le test pilote ; à reposer à Katana avant le lancement (session 14) ou avant l'application de la règle en 2027, sinon les joueurs devront activer l'option avancée d'Android (à expliquer dans la page d'aide de la session 12).

### Règle Google d'identité des développeurs (vérifiée le 20/12/2026)

- À partir de 2027 dans le monde entier (déjà en place depuis le 30/09/2026 au Brésil, en Indonésie, à Singapour et en Thaïlande), un téléphone Android certifié n'installe plus normalement une application dont le développeur n'est pas vérifié par Google, **même hors Play Store**.
- Trois voies : **compte « distribution complète »** dans l'Android Developer Console (pièce d'identité, 25 $ une fois) ; **compte « distribution limitée »** gratuit, sans pièce d'identité, **20 appareils au plus** (suffit pour le test pilote de la session 13, pas pour le lancement) ; ou **sans compte**, chaque joueur doit activer une fois une option avancée d'Android (« applications de développeurs non vérifiés »), compliqué pour des joueurs débutants.
- Recommandation de Claude : compte « distribution complète » avant la session 6 (la clé définitive y est enregistrée). Katana a choisi de ne pas payer pour le moment (choix 7). Le plan reste valable.
- Sources : [blog Android Developers, mars 2026](https://android-developers.googleblog.com/2026/03/android-developer-verification-rolling-out-to-all-developers.html), [FAQ officielle](https://developer.android.com/developer-verification/guides/faq), [aide Android Developer Console](https://support.google.com/android-developer-console/answer/16561738).

## 5. Règles d'économie (Claude Code et Codex)

1. **Lire ce fichier en premier**, puis seulement `CLAUDE.md` (ou `AGENTS.md` pour Codex). Ne pas relire la conversation d'origine ni `docs/HISTORIQUE.md` pour ce projet.
2. **Une session = un numéro du plan.** Ne pas mélanger deux étapes, ne pas déborder sur la suivante.
3. **Fichiers énormes** (`js/app.js`, `index.html`, `docs/HISTORIQUE.md`) : jamais en entier ; chercher avec Grep, lire par morceaux.
4. **Une seule PR ouverte à la fois**, moins de 300 lignes changées si possible, repartie de `main` à jour.
5. **Tests ciblés** : `node --test tests/*.test.js` et seulement les e2e des écrans touchés ; pas d'essai d'écran pour une PR de notes.
6. **Tâches de Katana regroupées** entre deux sessions (colonne « Katana fournit ») : ne pas ouvrir une session juste pour attendre sa réponse ; poser toutes les questions en un seul message, avec la recommandation.
7. **Modèle conseillé** : puissant pour les sessions techniques 2, 6, 7, 8, 9, 11 ; plus léger pour 1, 12 et 14.
8. **Fin de session** : cocher la session ci-dessous (date, PR, une ligne de résultat) et ajouter une entrée de quatre lignes dans `docs/RELAIS.md`. Le détail reste dans la PR.

## 6. Avancement

| N° | Date | PR | Résultat |
|---|---|---|---|
| 0 | 18/12/2026 | (cette fiche) | Plan validé, aucun code. |
| 0 bis | 19/12/2026 | (cette PR) | Exigences officielles relevées (section 2 bis) ; l'élément « capture officielle » de la session 10 est fait. |
| 1 | 20/12/2026 | PR 270, 271 et suivante | Session terminée : sept choix tranchés (section 4), règle Google vérifiée, base DFMM HARDWARE DATABASE V1 retenue pour les notes des puces. Prochaine : session 2. |
| 2 | 20/12/2026 | PR 273 | APK d'essai construit par GitHub Actions (« APK d'essai », environ 19 Mo). Prochaine étape : essai de Katana (section 7), puis session 3. |
| 3 | 20/12/2026 | PR 275 | Copie locale des données publiques (réglages, classements, agenda) et bandeau « Hors connexion · informations du … » (section 8). Prochaine : session 4. |
| 4 | 20/12/2026 | PR 276 | Relecture seule au retour d'Internet et message « Disponible quand vous serez connecté. » sur les envois (section 9). Prochaine : session 5. |
| 5 | 20/12/2026 | PR 277 | Copie de « Mon compte » (notifications comprises) et des discussions, effacée à « Se déconnecter » (section 10). Texte du chapitre 13 validé par Katana. Prochaine : session 6. |
| 6 | 20/12/2026 | (cette PR) | Construction signée « APK DFMM (version signée) », données publiques embarquées, APK allégé (section 11). **En attente de Katana** : créer la clé et placer les deux secrets ([guide](../outils/cle-android.md)), puis lancer la construction. Prochaine : session 7. |
| 7 | 20/12/2026 | PR 280 | Mise à jour sans réinstaller : l'application télécharge seulement les fichiers changés du site, les installe à la prochaine ouverture ou tout de suite avec « Mettre à jour l'application » (section 12). **Essai de Katana** à faire (section 12). Prochaine : session 8. |
| 8 | 20/12/2026 | PR 281 | Notifications par Firebase Cloud Messaging (migration 0064 exécutée, fonction `rappels` adaptée, module `@capacitor/push-notifications` 9.0.2), section 13. **En attente de Katana** : projet Firebase et deux secrets ([guide](../outils/firebase-notifications.md)), puis essai. Prochaine : session 8 bis. |
| 8 bis | 20/12/2026 | PR 282 | Bulles de discussion : messages de discussion en données seules, notification de conversation et bulle fabriquées par l'application (`app-android/natif/`), fenêtre de la bulle = discussion du site en mode « bulle » (section 14). Aucune migration. **Essai de Katana** après Firebase (section 14). Prochaine : session 9. |
| 9 | 20/12/2026 | PR 283 | Lecture du téléphone : module natif `DfmmTelephone` et écran brut « Mon téléphone » (application seulement), section 15. Aucune migration. **Katana** : comparaison avec CPU-X sur 3 téléphones (section 15). Prochaine : session 10. |
| 11 | 20/12/2026 | PR 286 | Note sur 100, catégorie et réglages conseillés dans « Mon téléphone » (migration 0066 exécutée), section 17. **Essai de Katana** (section 17). Prochaine : session 12. |
| 10 | 20/12/2026 | PR 284 | Tables dans Administration > Téléphones (migration 0065 exécutée) : 309 puces avec codes Android, note et sources, exigences du jeu par version, 12 réglages conseillés, 47 sources (section 16). Prochaine : session 11. |
| 12 | 20/12/2026 | (cette PR) | Annonce sur le site : encadré de l'accueil, page d'aide « Installer l'application » (`#appli`), bouton de téléchargement, « Android seulement » (migration 0067 exécutée), section 18. Textes validés par Katana ; **éteinte** tant que l'APK signé n'est pas publié. Prochaine : session 13. |
| 13 | 20/12/2026 | (cette PR) | Kit du test pilote : écran « Test de l'application » (`#avis-appli`, bouton « Donner mon avis » dans Mon compte) qui envoie le compte rendu du testeur dans la messagerie de l'administration, sans migration ; message de recrutement (section 19). Katana a choisi l'APK d'essai, validé les textes et mis Firebase après le test ; « apk_lien » sur l'APK d'essai. **Katana** : recruter 5 à 10 membres, envoyer le message, transmettre les retours. Corrections ensuite, puis session 14. |
| 14 (préparation) | 20/12/2026 | (cette PR) | Publication **préparée sans rien allumer** (choix de Katana, prérequis absents) : brouillon Facebook (ligne 19, « À fixer »), prompt d'affiche, étape Google de 2027 dans la page d'aide ; décisions : pas de compte Google, Firebase avant la publication (section 20). **Reste** la publication elle-même. |

## 7. APK d'essai (session 2, 20/12/2026)

**Comment c'est fait** (détail dans le dossier `app-android/` et `.github/workflows/apk-essai.yml`) :
- Le site, compacté comme pour GitHub Pages, est emballé avec **Capacitor 9.2.0**. Le dossier `android/` n'est pas gardé dans le dépôt : `app-android/preparer.sh` le recrée à chaque construction (décision de la session 9 : il reste hors du dépôt ; le code natif propre à DFMM est rangé dans `app-android/natif/` et recopié à chaque construction).
- Dans l'application, l'adresse est **exactement celle du site** (`https://zoomdaddykatana-sudo.github.io/dfmm-site/`), mais les fichiers viennent du téléphone. Les fonctions Supabase (limitées au site depuis l'audit) acceptent donc l'application sans changement, et les liens des e-mails pointent vers le vrai site.
- L'application ajoute « DFMMAndroid » à l'agent du navigateur ; `js/app.js` s'en sert (`DANS_APK`) pour ne pas installer le service worker ni proposer les notifications Web Push (Firebase en session 8).
- Identifiant de l'application : **`mg.dfmm.community`** (ne plus le changer après la session 6). Icône et écran de démarrage : maki DFMM sur fond noir pur. Micro autorisé pour le briefing.
- **Android 8 au minimum** (exigence de Capacitor 9), alors que le jeu accepte Android 7.1 : un téléphone sous Android 7 garde le site.
- **Clé d'essai** (clé « debug » d'Android, gardée par le cache de GitHub) : ne pas diffuser l'APK aux joueurs. Si GitHub vide le cache (7 jours sans construction), désinstaller l'essai avant d'installer le suivant.
- **Taille** : environ 19 Mo, surtout à cause des fonds de cartes du briefing (`cartes/`, 10 Mo). À réduire en session 6 (objectif 5 à 10 Mo, contrainte 13).
- Le bouton « Mettre à jour l'application » ne servait à rien dans l'APK avant la session 7 : depuis, voir section 12.

**Depuis le 24/12/2026, l'APK d'essai n'est plus proposé** (décision de Katana) : GitHub contrôle seulement que la construction marche ; tous les essais se font avec la version signée. Ancien lien, pour mémoire : https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/download/apk-essai/DFMM-Community-essai.apk . Reconstruire : GitHub > Actions > « APK d'essai » > Run workflow (branche main).

**Essai de Katana (environ 15 min), sur son téléphone Android** — noter pour chaque point : OK, ou ce qui se passe.

1. Installation : ouvrir le lien ci-dessus dans Chrome, télécharger, autoriser « sources inconnues » si Android le demande, installer. L'icône DFMM apparaît.
2. Démarrage : maki sur fond noir, puis l'accueil du site.
3. Connexion avec son compte (case « Se souvenir de moi » cochée) ; fermer complètement l'application et la rouvrir : toujours connecté ?
4. Envoi d'une capture (un match d'essai, à annuler ensuite) : le choix de l'image s'ouvre-t-il ?
5. Photo de profil : le choix de l'image s'ouvre-t-il ? (remplacer par la même photo).
6. Micro de la salle de briefing : Android demande-t-il l'autorisation du micro ? la voix passe-t-elle ?
7. Liens Facebook et Messenger (page, groupe, bouton de contact) : s'ouvrent-ils dans l'application Facebook ou Messenger ?
8. Téléchargement depuis Facebook : envoyer le lien de l'APK dans Messenger, le toucher : le téléchargement marche-t-il, ou faut-il « Ouvrir dans Chrome » ?

**Retour de Katana du 20/12/2026** : APK installé sur son téléphone, tout semble marcher jusqu'à preuve du contraire (points non tous essayés). Deux corrections faites tout de suite :
- **Plus de proposition d'installer le raccourci**, ni dans l'application ni sur le site (le petit bandeau de Chrome est aussi empêché). L'invitation à télécharger l'APK viendra à la **session 12**, une fois l'application finalisée. **Remise sur le site le 21/12/2026** (demande de Katana, APK pas encore finalisé), jamais dans l'APK : à retirer de nouveau à la publication de l'APK signé.
- **Onglets instantanés** : un onglet déjà ouvert (agenda, discussions et chaque discussion, équipe nationale, salle de briefing, Mon compte) s'affiche tout de suite avec sa dernière copie, puis se met à jour en arrière-plan ; « Chargement… » ne reste qu'à la première ouverture. Dans l'application, plus d'animation à l'ouverture d'un onglet. Vaut aussi pour le site. La session 3 (copie locale gardée hors ligne) prolongera ce travail.

## 8. Copie locale des données publiques (session 3, 20/12/2026)

- **Ce qui est gardé** sur l'appareil (localStorage, clés `dfmm-copie|parametres`, `dfmm-copie|classements`, `dfmm-copie|agenda`), à chaque lecture réussie : les réglages (textes du règlement compris), les classements publiés et la saison active (accueil, LEAGUE UV, Classements), l'agenda public et les matchs de l'équipe nationale. Le règlement et les pages sont déjà sur le téléphone (APK) ou dans le service worker (site).
- **Rien de personnel** : l'agenda est gardé sans l'adresse exacte des rencontres, sans l'inscription ni l'équipe du membre, sans la liste des inscrits de Katana (`agendaSansPerso`, `js/app.js`). La copie reste après « Se déconnecter » : elle ne contient que du public.
- **Sans connexion** (ou si Supabase ne répond pas) : la page affiche la copie et le bandeau « Hors connexion · informations du 20/12/2026 à 14 h 05 » (date de la plus ancienne copie affichée). Une lecture réussie retire le bandeau. Sans copie (premier lancement hors ligne), rien ne change : message d'erreur comme avant.
- Au démarrage hors connexion, la lecture de la connexion du membre attend 4 secondes au plus (au lieu de 30 si elle a expiré).
- **Pas encore** : « Événements », actualités, Mon compte, discussions (données du membre, avec le code de la salle) → session 5 ; mise à jour seule au retour d'Internet et message « Disponible quand vous serez connecté » sur les envois → session 4. Hors connexion, un membre voit l'agenda public, sans ses propres inscriptions.
- Essai : `node tests/e2e/hors-ligne.e2e.js` (« faux-hors-ligne » imite l'absence d'Internet dans la fausse base).

## 9. Retour d'Internet (session 4, 20/12/2026)

- **Relecture seule** (`retourInternet`, `js/app.js`) : quand Internet revient (événement « online » d'Android ou du navigateur), quand le joueur revient sur l'application alors que le bandeau est affiché, et toutes les minutes tant que le bandeau reste (cas où Internet marche mais Supabase ne répond pas), les copies affichées sont relues. Si la lecture réussit : bandeau retiré, copies remises à jour, page redessinée (sauf si le joueur est en train d'écrire), connexion du membre reprise si elle n'avait pas pu être lue au démarrage, onglets restés en erreur (équipe, discussions, briefing, agenda) rechargés.
- **Envois** : tout envoi raté faute d'Internet (inscription, message, capture, etc.) affiche **« Disponible quand vous serez connecté. »** à la place du message technique (`SANS_INTERNET`, appliqué dans `texteSysteme`). Rien n'est mis en attente : le joueur refait l'envoi une fois connecté. Hors connexion, l'agenda copié ne montre de toute façon aucun bouton d'inscription.
- Essai : `node tests/e2e/hors-ligne.e2e.js` (11 étapes, dont le retour sans rechargement et l'envoi raté).

## 10. Données du membre (session 5, 20/12/2026)

- **Ce qui est gardé** (localStorage, clés `dfmm-perso|dossier` et `dfmm-perso|discussions`, `js/app.js`, `persoGarder`) : « Mon compte » tel que lu (fiche, comptes de jeu, demandes, 20 dernières notifications) et les discussions (liste des groupes, 10 discussions au plus, 50 derniers messages chacune). Chaque copie porte l'identifiant du membre : jamais affichée à une autre personne.
- **Rien n'est gardé** si « Se souvenir de moi » est décoché (appareil partagé). **Effacement** : « Se déconnecter », fin de connexion annoncée par Supabase, ou connexion d'une autre personne sur l'appareil. Les copies publiques (session 3) restent.
- **Affichage** : copie montrée tout de suite à l'ouverture de Mon compte, des notifications ou des discussions, puis relue ; sans connexion, la copie reste avec le bandeau « Hors connexion · informations du … ». Sous-écrans non copiés (messages avec Katana, disponibilités, clans, réglages des notifications) : message habituel.
- **Connexion expirée hors connexion** (jeton d'une heure, non renouvelable sans Internet) : la connexion gardée sur l'appareil sert à lire les copies seulement (`SESSION_HORS`), sans aucune requête ; au retour d'Internet, la vraie connexion est reprise (ou le formulaire de connexion s'affiche si elle n'est plus valable).
- **Chapitre 13** : deux lignes ajoutées (« Ce qui est gardé » et « Combien de temps »), **validées mot pour mot par Katana le 20/12/2026**.
- Essai : `node tests/e2e/hors-ligne.e2e.js` (17 étapes, dont 6 pour cette session).

## 10 bis. Tout lisible hors connexion (22/12/2026, demande de Katana)

- **Cause** : seuls les réglages, les classements, l'agenda, « Mon compte » et les discussions ouvertes étaient copiés. L'équipe restait sur « Chargement » (connexion expirée : réponse au bout de 30 secondes), les clans et le reste étaient en erreur.
- **Copie générale** : les lectures citées dans `LECTURES` (`js/app.js`) passent par `lectureGardee` : gardées à chaque réussite, resservies avec le bandeau quand Internet manque, ou au bout de 8 secondes si le réseau ne répond pas. Clés `dfmm-copie|l|…` (public, sans rien de personnel) et `dfmm-perso|l|…` (membre, effacées à « Se déconnecter »).
- **Préparation** : 4 secondes après l'ouverture, puis au retour sur l'application (30 minutes au moins entre deux), les pages jamais ouvertes sont lues une par une (équipe, clans et 30 fiches au plus, agenda, événements, cagnotte, joueurs, messages, sanctions, 10 discussions). Les discussions passent par `discussions_copie` (migration 0093) : rien n'est marqué comme lu.
- **Images** : affiches et logos des clans gardés dans le cache `dfmm-images` (150 au plus).
- **Premier lancement sans Internet** : l'APK embarque aussi l'équipe, les cartes des clans et la cagnotte (au prochain APK construit).
- **Jamais gardés** : l'administration, le code et le mot de passe d'une salle, la salle de briefing (en direct), les captures. Les envois demandent toujours Internet.
- **Connexion** : dans l'application, le membre reste connecté et ses copies sont gardées, case « Se souvenir de moi » cochée ou non ; la case garde l'e-mail et laisse le téléphone proposer le mot de passe (jamais gardé par le site). Sur le site, la case décide comme avant. Remplace la règle de la section 10 pour l'application, et la ligne « Hors connexion » de `docs/REFONTE-CLAN.md`.
- Essai : `node tests/e2e/hors-ligne.e2e.js` (24 étapes).

### Affichage immédiat (22/12/2026, retour d'essai de Katana)

- **Panne reproduite** avec la vraie bibliothèque Supabase, en mode avion : 21 secondes avant tout affichage. À l'ouverture, `majSession` enchaînait trois lectures (fiche, notifications, messages) que la bibliothèque relance chacune pendant 7 secondes (1 + 2 + 4). Une connexion expirée ajoutait jusqu'à 30 secondes. La fausse base des essais répondait tout de suite par une erreur et cachait ces attentes.
- **Équipe en rouge** : non reproduite avec le code de la PR 381. C'est ce qui s'affiche quand le téléphone n'a encore aucune copie de l'équipe (version d'avant la PR 381, ou première ouverture de la nouvelle version sans Internet). Le message rouge est remplacé par « Disponible quand vous serez connecté. ».
- **État du réseau** (`RESEAU`, `js/app.js`) : `attente`, `ok`, `panne` ou `muet`, renseigné par chaque échange (`echangeSuivi`) et chaque lecture (`suivre`). Au premier échec, ou après une seconde sans réponse à l'ouverture, les copies s'affichent sans attendre ; `navigator.onLine` n'est plus nécessaire. Sans réseau, le membre garde ses copies, connexion valable ou expirée (`SESSION_HORS`).
- **Retour d'Internet** : dès qu'une réponse arrive, la connexion est reprise, puis la page affichée est relue sans écran « Chargement… ». Un réseau seulement lent ne montre pas le bandeau.
- **Préparation** : une demi-seconde après l'ouverture (au lieu de 4), par petits groupes ; tout est relu à chaque ouverture, sauf les copies de moins de 2 minutes ; une lecture ratée n'arrête plus les autres, et la préparation reprend (5 fois au plus, toutes les 20 secondes). Remplace les délais ci-dessus.
- Essai : `node tests/e2e/hors-ligne-immediat.e2e.js` (199 étapes : 22 ou 23 onglets, avion ou réseau muet, connexion valable ou expirée, administrateur, Internet lent puis coupé) ; `SEUL=<mot>` ne lance que les cas dont le nom contient ce mot.

## 11. Clé et versions (session 6, 20/12/2026)

- **Construction signée** : `.github/workflows/apk.yml`, lancée à la main seulement (GitHub > Actions > « APK DFMM (version signée) » > Run workflow, branche main). Signature par `apksigner` avec la clé définitive (secrets `APK_CLE` en base64 et `APK_CLE_MOT_DE_PASSE`, alias `dfmm`, format PKCS12), jamais dans le dépôt. L'empreinte SHA-256 du certificat s'affiche dans le journal de la construction.
- **Versions** : `versionCode` = nombre de commits de main (augmente toujours), `versionName` = `1.0.<ce nombre>`. Chaque construction crée la Release `android-1.0.<n>`, marquée « dernière ». **Lien fixe** : https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/latest/download/DFMM-Community.apk (la pré-version `apk-essai` n'est jamais « dernière »).
- **Essai et version signée** : même identifiant `mg.dfmm.community`, signatures différentes → désinstaller l'un avant d'installer l'autre. L'APK d'essai reste pour les essais de Katana.
- **Données publiques embarquées** (contrainte 10) : `outils/donnees-embarquees.mjs` lit, comme un visiteur (clé publishable), réglages, classements publiés, saison active, agenda public et matchs de l'équipe nationale, et écrit `donnees-embarquees.json` dans l'APK (environ 60 Ko). Au démarrage de l'application, `semerCopiesEmbarquees` (`js/app.js`) en fait la copie locale **seulement si l'appareil n'en a pas** (l'agenda passe par `agendaSansPerso`). Premier lancement sans Internet : pages remplies avec le bandeau « Hors connexion · informations du <date de construction> ». Construction refusée si Supabase ne répond pas.
- **Taille** (contrainte 13) : fonds de cartes du briefing (`cartes/tacforcehub/*.webp`, 10 Mo) et images de partage Facebook laissés hors de l'APK ; l'application lit les fonds sur `raw.githubusercontent.com` (`BR_FONDS`, ajouté à la CSP de la copie embarquée seulement, le site garde la sienne) ; icône en une seule taille (512 px). Contenu du site embarqué : environ 3 Mo au lieu de 13. APK d’essai de cette session : **7,0 Mo** (au lieu de 19 Mo).
- Essai : `node tests/e2e/hors-ligne.e2e.js` (18 étapes, dont le premier lancement de l'application sans Internet).

## 12. Mise à jour sans réinstaller (session 7, 20/12/2026)

- **Principe** : l'APK garde sa copie du site, mais peut en utiliser une plus récente rangée sur le téléphone. À chaque publication du site, GitHub écrit `version-appli.json` (liste des fichiers utiles à l'application avec leur empreinte SHA-256 ; la « version » est l'empreinte de cette liste) et une copie de chaque fichier sous `appli/<empreinte>.txt` ou `.bin` (`outils/version-appli.mjs`, lancé par `publier-site.yml` avec `--copies`, et par `preparer.sh` pour la copie de l'APK). Les pages `e/<n°>.html`, les fonds de cartes et les images de partage n'en font pas partie : une nouvelle page d'événement ne déclenche pas de mise à jour.
- **Dans l'application** (`js/app.js`, `apkDemarrage`, `preparerMajApk`, `mettreAJourApk`) : à l'ouverture, au retour sur l'application et toutes les 30 min, elle lit `version-appli.json` en ligne (par Android, module `CapacitorHttp`, car l'adresse du site est servie par le téléphone). Si la version a changé, elle prépare en arrière-plan un dossier complet (`maj-a` ou `maj-b`, en alternance, module `@capacitor/filesystem` 9.0.0) : fichiers inchangés recopiés depuis l'application (rien de téléchargé), fichiers changés téléchargés puis vérifiés par leur empreinte (mise à jour abandonnée si un fichier est abîmé). `index.html` reçoit la même retouche de CSP que dans `preparer.sh`. Puis l'avis « Nouvelle version disponible » apparaît dans Mon compte.
- **Installation** : à la **prochaine ouverture** de l'application (le module « WebView » de Capacitor sert alors le nouveau dossier et le garde pour les ouvertures suivantes ; l'ancien dossier est effacé), ou **tout de suite** avec « Mettre à jour l'application » (redémarrage de quelques secondes). Connexion, copies hors ligne et réglages ne sont pas touchés (même adresse). « L'application est déjà à jour. » si rien n'a changé. Sans Internet : « Disponible quand vous serez connecté. ».
- **Données mobiles** : seulement les fichiers changés (le plus souvent `js/app.js`, compressé par GitHub) ; aucune image retéléchargée si elle n'a pas changé.
- **Nouvel APK installé** : Android reprend toujours la copie du nouvel APK (règle de Capacitor : `versionCode` différent), puis la mise à jour reprend normalement.
- **APK trop ancien** : quand une version du site a besoin d'un nouveau module natif (par exemple les notifications, session 8), mettre dans `app-android/version-minimale.txt` le `versionCode` du premier APK qui le contient. Un APK plus ancien ne télécharge pas cette version et affiche « Nouvelle application à installer » avec le bouton « Télécharger » (lien fixe des Releases). Le numéro de l'APK est lu dans l'agent du navigateur (`DFMMAndroid/<versionCode>`, ajouté par `preparer.sh`) ; l'APK d'essai n'a pas de numéro et n'est jamais bloqué.
- Essai : `node tests/e2e/mise-a-jour-apk.e2e.js` (7 étapes, faux Capacitor qui imite le téléphone).

**Essai de Katana (10 min)**, avec l'APK d'essai reconstruit après la fusion (lien de la section 7 ; désinstaller l'ancien d'abord si Android refuse) ou la version signée :
1. Ouvrir l'application, Mon compte : noter la date sous « Application DFMM » (« version du … »).
2. Attendre la prochaine mise à jour du site (n'importe quelle PR fusionnée qui change le site), puis rouvrir l'application et aller dans Mon compte : l'avis « Nouvelle version disponible » apparaît-il ?
3. Toucher « Mettre à jour l'application » : l'application redémarre-t-elle en quelques secondes, toujours connectée, avec une date plus récente ?
4. (Autre jour) Sans toucher le bouton : fermer complètement l'application, la rouvrir deux fois : la date a-t-elle changé ?

## 13. Notifications (session 8, 20/12/2026)

- **Principe** : l'application reçoit les mêmes notifications que le site (rappels de match, cases de « Réglage notifications », essai), mais par **Firebase Cloud Messaging** (FCM) au lieu du Web Push. Le jeton Firebase de l'appareil est rangé dans `abonnements_push` avec `type = 'fcm'` (migration 0064, **exécutée le 20/12/2026**) : mêmes choix (`sujets_telephone`), même limite de 5 appareils, jeton oublié si Google répond 404. Jeton renouvelé par Firebase : `renouveler_jeton_rappels` garde les choix.
- **Envoi** (`supabase/functions/rappels`) : pour les téléphones de l'application, jeton d'accès Google signé avec le compte de service (secret Supabase **`FCM_COMPTE_SERVICE`**, JSON complet), puis API FCM v1 : titre et texte, page à ouvrir (`data.url`), canal `dfmm`, petite icône `ic_stat_dfmm` (maki blanc, `icons/badge-96.png`), couleur #E53935. Sans le secret, ces téléphones sont sautés sans compter d'échec.
- **APK** : module `@capacitor/push-notifications` 9.0.2 ; `preparer.sh` écrit `android/app/google-services.json` depuis le secret GitHub **`FIREBASE_GOOGLE_SERVICES`** (vérifie le package `mg.dfmm.community`), ajoute l'icône, la couleur et le canal par défaut, et « DFMMFCM » à l'agent du navigateur. Sans le secret, l'APK est construit sans notifications.
- **Site dans l'application** (`js/app.js`, `PUSH_APK`, `apkNotifs`) : « Recevoir les rappels » demande l'autorisation d'Android (Android 13 et plus), puis le jeton ; notification touchée = la page annoncée ; application ouverte = la notification s'affiche quand même. Un APK sans « DFMMFCM » (plus ancien) affiche « installez la nouvelle version » et le bouton « Télécharger l'application » : `version-minimale.txt` n'a **pas** été relevé (le reste du site marche dans l'ancien APK).
- **Fait par Katana le 21/12/2026** ([guide](../outils/firebase-notifications.md)) : projet Firebase « dfmm-community », secrets `FIREBASE_GOOGLE_SERVICES` (GitHub) et `FCM_COMPTE_SERVICE` (Supabase) placés, APK signé **1.0.604** construit avec Firebase (vérifié : même signature que 1.0.602, projet Firebase présent), essai réussi : notification reçue application fermée, avec le maki. Titre de l'essai encore « LEAGUE UV — essai » (texte de fin novembre, fonction `rappels_matchs_dus`) : mise à jour des textes notée dans le registre.
- Essais : `supabase/tests/0064_notifications_application_test.sql` (11), `tests/rappels.test.js` (signature RS256, message FCM), `node tests/e2e/notifications-apk.e2e.js` (7 étapes, faux Capacitor).

## 14. Bulles de discussion (session 8 bis, 20/12/2026)

- **Principe** : les trois sujets de discussion des notifications (« Discussions réservées », « Général DFMM », « LEAGUE UV », migration 0057) partent de la fonction `rappels` **sans bloc « notification »** (données seules : `type = discussion`, titre, texte, page, sujet ; `TAGS_DISCUSSION`). L'application fabrique alors elle-même la notification. Les autres sujets ne changent pas. Texte inchangé : jamais le contenu des messages. Aucune migration, rien de plus gardé sur le téléphone (chapitre 13 inchangé).
- **Code natif** (`app-android/natif/`, copié par `preparer.sh` dans `mg/dfmm/community`, toujours, même sans Firebase, pour que chaque construction le vérifie) :
  - `DfmmMessagingService` remplace le service Firebase du module de Capacitor (`tools:node="remove"` dans le manifeste) ; tout message qui n'est pas une discussion lui est rendu tel quel. Pour une discussion : canal « Discussions » (`dfmm-discussions`, importance haute, bulles permises), raccourci de conversation `disc-<sujet>` (exigé par Android 11 pour une bulle), notification de conversation (maki DFMM, rouge #E53935) avec sa bulle. Toucher la notification ouvre la page comme avant (`google.message_id` et `url`, lus par le module de Capacitor).
  - `BulleActivity` : fenêtre de la bulle, une seconde fenêtre Capacitor (même site, même connexion, mêmes copies) ouverte sur `dfmm-site/index.html?bulle=1#<page>`. Elle laisse le module des notifications à la fenêtre principale.
- **Site** (`js/app.js`, `MODE_BULLE`, seulement dans l'APK) : classe `bulle` sur la page : ni en-tête, ni menu du bas, ni pied de page ; pas de recherche de mise à jour, pas d'inscription aux notifications dans la bulle. Dans le navigateur, `?bulle=1` est ignoré.
- **Quand il n'y a pas de bulle** (Android 8 à 10, Android Go, mode jeu en plein écran, bulles refusées par le joueur) : Android montre la notification de conversation normale. Sur Android 11 et plus, la première fois, le joueur touche la petite icône de bulle de la notification (ou Paramètres > Applications > DFMM Community > Notifications > Bulles) ; ensuite les nouvelles notifications de cette discussion arrivent en bulle.
- **Pas d'APK à relever** : aucun APK avec Firebase n'existait (secret pas encore placé), `version-minimale.txt` inchangé.
- Essais : `tests/rappels.test.js` (message en données seules), `node tests/e2e/notifications-apk.e2e.js` (9 étapes, dont la fenêtre de la bulle). Compilation du code natif vérifiée par la construction « APK d'essai » de la PR (réussie, APK de 8,7 Mo).

**Essai de Katana (10 min)**, après le guide Firebase (`outils/firebase-notifications.md`, étape 6), sur un téléphone Android 11 ou plus :
1. Dans l'application : Mon compte > Notifications > Réglage notifications : cocher « Discussion Général DFMM » (notifications déjà activées).
2. Fermer l'application. Depuis un autre compte (ou demander à un membre), écrire un message dans « Général DFMM ».
3. Une notification « Général DFMM » arrive-t-elle (dans les 2 minutes) ? Toucher la petite icône de bulle en bas à droite de la notification : une bulle ronde avec le maki apparaît-elle ?
4. Toucher la bulle : la discussion s'ouvre-t-elle en petite fenêtre, sans menu, connectée ? Peut-on écrire un message ?
5. Ouvrir Delta Force pendant ce temps : la bulle reste-t-elle par-dessus le jeu (ou disparaît-elle en mode jeu) ?

**21/12/2026 — essai de Katana, partie 1** (APK signé 1.0.604, Android 11 ou plus) :
- Notification « Général DFMM » reçue (message d'un autre compte, application en arrière-plan) : envoi par `rappels` une minute après le message, sans erreur.
- Deuxième message écrit moins de 15 minutes après : aucune notification. Ce n'était pas l'application fermée : c'était la pause de 15 minutes par discussion (0057). **Décision de Katana** : une alerte à chaque nouveau message, le joueur choisit ses discussions dans « Réglage notifications ». **Migration 0078** : un message déjà annoncé ne l'est jamais deux fois (sa clé dans `rappels_envoyes`), la pause de 3 minutes des autres sujets ne change pas ; textes des cases mis à jour.
- Pas de bulle : normal, l'icône de bulle de la notification n'avait pas été touchée (Android ne crée jamais la première bulle seul). **Reste à faire** : étapes 3 à 5 ci-dessus, après la réparation de l'application en cours dans une autre session.
- Question de Katana : après un redémarrage du téléphone, inutile d'ouvrir l'application (Google la réveille) ; à vérifier sur les marques qui bloquent une application glissée hors des récentes (Tecno, Infinix, Xiaomi, Oppo).
- **Idée de Katana** (registre, P2) : « Ouvrir en bulle » dans le menu d'une discussion, comme Messenger (Android permet d'ouvrir la bulle tout de suite quand l'application est à l'écran).

**21/12/2026 — « Ouvrir en bulle » codé** (sans migration, rien de plus gardé ni envoyé, chapitre 13 inchangé) :
- **Site** (`js/app.js`, `bulleDispo`, `ACTIONS['di-bulle']`) : bouton rond « Bulle » à droite du titre d'une discussion, seulement dans l'APK qui contient le module, jamais dans la bulle elle-même ni sur le site. Réponse d'Android expliquée sous le titre (`#di-bulle-info`).
- **Module natif `DfmmBulle`** (`app-android/natif/BullePlugin.java`, enregistré par `MainActivity`) : `ouvrir { cle, titre }` publie la notification de conversation de la discussion avec `setAutoExpandBubble` et `setSuppressNotification` (bulle ouverte tout de suite, sans son), puis regarde après 0,9 s si Android l'a bien mise en bulle (`FLAG_BUBBLE`). Réponses : `ouverte` ; `icone` (Android veut l'accord une première fois : la notification reste, avec son icône de bulle à toucher ; ensuite « Bulle » ouvre directement) ; `refusees` (bulles coupées : bouton « Autoriser les bulles » = `reglages`, écran d'Android des bulles de l'application) ; `notifications` (notifications coupées) ; `ancien` (Android 10 ou moins). `reglages` ouvre l'écran des bulles.
- **Raccourcis** : « Général DFMM » et « LEAGUE UV » gardent ceux de leurs notifications (`disc-disc_general`, `disc-disc_league` : même bulle) ; un groupe réservé a le sien (`disc-g-<clé>`). Code commun dans `DfmmMessagingService.notifier`.
- **APK plus ancien** : pas de bouton (module détecté par `Capacitor.PluginHeaders`) ; `version-minimale.txt` **non relevé**.
- Essais : `node tests/e2e/bulle-apk.e2e.js` (10 étapes, faux module) ; compilation par « APK d'essai » de la PR.

**Essai de Katana (5 min)**, avec l'APK signé suivant, Android 11 ou plus : ouvrir Discussions > Général DFMM, toucher « Bulle » en haut à droite. Soit la bulle s'ouvre ; soit un message demande de toucher l'icône de bulle de la notification (une seule fois), puis toucher « Bulle » de nouveau. Vérifier qu'on peut écrire dans la bulle.

**21/12/2026 — essai de Katana réussi** (APK signé 1.0.614) : la bulle s'ouvre. **Améliorations demandées pour plus tard** (registre, P2) : bulle ronde au lieu de carrée, sans le petit rond collé en bas à droite ; le message reçu lui-même dans la notification et la bulle (décision de contenu à prendre, chapitre 13) ; recherche sur Messenger (notification, bulle, son, clignotement) avant de coder ; design revu.

**22/12/2026** — Suite des bulles : [plan en 4 étapes](BULLE-ANDROID-PLAN.md), accepté par Katana ; étapes 1 à 3 avant la publication (section 20).

## 15. Lecture du téléphone (session 9, 20/12/2026)

- **Module natif** `DfmmTelephone` (`app-android/natif/TelephonePlugin.java`, méthode `lire`), enregistré par notre `MainActivity` (même dossier, remplace celle du modèle de Capacitor ; `preparer.sh` vérifie l'enregistrement). Il lit, sans aucune autorisation demandée au joueur :
  - appareil : fabricant, marque, modèle, nom de code ; Android (version et API), Android Go (« appareil à faible mémoire ») ;
  - processeur : nom exact sur Android 12 et plus (`Build.SOC_MANUFACTURER` et `SOC_MODEL`) ; sur tous : codes `Build.HARDWARE`, `Build.BOARD`, `ro.board.platform`, `ro.chipname` (Samsung Exynos), ligne « Hardware » de `/proc/cpuinfo` (souvent absente) ; nombre de cœurs, fréquence maximale de chaque cœur, architectures ;
  - puce graphique : nom, fabricant et version OpenGL ES lus par un petit contexte OpenGL hors écran ; version Vulkan déclarée ; plus, pour comparaison, le nom vu par le navigateur (WebGL, `js/app.js`) ;
  - mémoire vive totale et libre ; stockage interne total et libre ; écran (définition réelle, densité, fréquence actuelle et la plus haute).
- **Écran « Mon téléphone »** (`#telephone`, `js/app.js`, `rendreTelephone`) : **application seulement** (sur le site, l'adresse renvoie à l'accueil ; ni bouton, ni recherche). Accès : bouton « Mon téléphone » dans Mon compte (bloc « Application DFMM »), et la recherche de l'application. Valeurs brutes par groupes, boutons « Relire » et « Copier les valeurs ». **Rien n'est envoyé ni gardé** (chapitre 13 inchangé).
- **Unités** : RAM en Go de 1 024³ octets, comme CPU-X, avec la capacité annoncée la plus proche (« 7,45 Go (environ 8 Go annoncés) ») ; stockage en Go de 10⁹ octets, comme les Paramètres d'Android.
- **Codes des anciens téléphones** (Android 8 à 11, par exemple `mt6768` = Helio G85) : affichés tels quels ici ; leur correspondance avec les puces de la base DFMM HARDWARE DATABASE V1 et la note viennent en sessions 10 et 11.
- **APK plus ancien** (sans le module) : l'écran propose « Télécharger l'application » ; `version-minimale.txt` **n'a pas** été relevé (le reste du site marche dans l'ancien APK). Le module est détecté par `Capacitor.PluginHeaders`.
- Essai : `node tests/e2e/telephone-apk.e2e.js` (8 étapes, faux Capacitor). Compilation du code natif vérifiée par la construction « APK d'essai » de la PR.

**Essai de Katana (15 min)** — sur 3 téléphones Android différents si possible (dont un ancien, Android 11 ou moins), avec l'APK d'essai reconstruit après la fusion (lien de la section 7) et l'application **CPU-X** (Play Store, gratuite) :
1. Ouvrir l'application DFMM, se connecter, Mon compte > « Mon téléphone ». Les groupes Appareil, Système, Processeur, Puce graphique, Mémoire, Stockage et Écran s'affichent-ils ?
2. Ouvrir CPU-X et comparer : modèle, nom de la puce (onglet SoC), nombre de cœurs et fréquences, puce graphique (GPU), RAM totale, stockage, définition de l'écran. Noter toute valeur différente ou « non lu ».
3. Dans DFMM, toucher « Copier les valeurs », puis coller le texte dans la conversation avec Claude (une fois par téléphone) : il servira à vérifier la correspondance des codes en session 10.

## 16. Tables dans Administration (session 10, 20/12/2026)

- **Migration 0065** (`0065_telephones_tables.sql`, test 20 essais) : quatre tables, **lecture publique** (rien de personnel ; l'outil marche aussi avant connexion), **écriture par Katana seul** (RLS `est_admin`), date `maj_le` tenue par la base, toutes dans la sauvegarde.
  - `tel_puces` : les **309 puces** de la base DFMM HARDWARE DATABASE V1, reprises telles quelles (`25_DFMM_BUILD_DATABASE.py` non relancé) : fabricant, nom, cœurs, GPU, 64 bits, `note_soc` sur 100 et ses composantes, `nature_note` (`estimation`, ou `correction` quand Katana change une note), version de la méthode, confiances, sources, et **`codes`** (codes Android connus, en majuscules ; un code présent sur plusieurs puces = ambiguïté, à départager en session 11 par fréquences et GPU).
  - `tel_sources` : les 46 sources de la base V1 (titre, lien, licence) et `DF-FB-2025` (image officielle de la section 2 bis).
  - `tel_exigences` : minimum et recommandé **par version du jeu**, avec origine (classes A à F), source, état (`retenu`, `historique`, `a_verifier`, `non_retenu`) et « bloquant ». **Une seule valeur retenue** par élément et niveau (index unique) : c'est elle que lira l'outil. Données : les 8 valeurs officielles du lancement (classe A, section 2 bis) ; pour la version 4.202.1035.202 : APK en API 24 et arm64 obligatoires (bloquants), 120 images/s (information), stockage 26/40 Go « à vérifier » (non utilisés). Codes `type` et `niveau` gardés comme dans la base V1 (`ram_physical`, `recommended`…), pour le moteur `16_DFMM_SCORING.js`.
  - `tel_reglages` : les 12 réglages conseillés de la base V1 (catégorie, profil, qualité, images/s, autres), tous « À confirmer » (`verifie` faux) jusqu'aux captures des options graphiques du jeu (session 11).
- **Administration > Système > Téléphones** (`#admin-telephones`, `TAB.telephones` dans `js/app.js`) : exigences (ajouter, modifier, supprimer ; une nouvelle valeur retenue fait passer l'ancienne en « Historique » après confirmation ; source obligatoire), réglages (modifier, « Confirmé »), puces (recherche par nom, code ou fabricant, tolère espaces et tirets ; modifier codes, sources, remarque, note : une note changée exige une nouvelle source et passe en « corrigée »). Chaque changement est noté au journal (type « Téléphones »).
- **Code `MT6768`** : la base V1 le donne au seul Helio P65, alors que la session 9 citait `mt6768` = Helio G85 (de nombreux Helio G70 à G88 renvoient ce code dans `Build.HARDWARE`). Laissé tel quel : à confirmer avec les valeurs copiées par Katana (section 15), puis ajouter le code aux bonnes puces dans l'onglet (l'outil départagera).
- **Pour la session 11** : l'outil part de `13_DFMM_DATABASE_OFFLINE.json` embarqué (Drive, archive V1) et **remplace** par les tables Supabase quand elles sont lisibles (exigences retenues, notes, codes, réglages), avec copie locale pour le hors-ligne. Mentionner « Données techniques en partie issues de Wikipedia (contributeurs de Wikipedia, CC BY-SA 4.0) » sur l'écran de l'outil.
- Essais : SQL 0065 20/20 en local et dans le vrai projet ; node 140/140 ; écrans `administration` 19/19 (nouvelle étape « Téléphones »).

### 16 bis. Relevés de Katana (20/12/2026)

**Options graphiques du jeu** (captures de Katana, jeu en français, version de décembre 2026, menu Réglages > Graphismes et son > Graphismes). Elles remplacent les noms anglais rapportés par la base V1 (« Smooth », « HD », « Ultimate ») ; à reporter dans `tel_reglages` en session 11.
- **Qualité** : Lisse, Standard, Exquis, HD, Ultime, Max.
- **FPS** : Bas, Moyen, Haut, Ultra, Extrême, 90 FPS, 120 FPS, 144 FPS, 165 FPS, 185 FPS. Les niveaux trop élevés pour le téléphone sont grisés (sur le téléphone de l'essai, 120 FPS et plus étaient grisés, avec un écran jusqu'à 120 Hz) : l'outil ne doit jamais promettre un niveau.
- **Style graphique** : Réaliste, Cinématique, Doux, Vif (apparence seulement).
- **Autres** (oui / non) : Consommation d'énergie adaptative, Profondeur de champ, Rayonnement, Anti-aliasing, Reflet de l'eau (activé / désactivé), Éclairage volumétrique, Activer le Ray Tracing, Mode de confort oculaire. Certaines options sont grisées selon la qualité choisie ou le téléphone.
- **Écran** (sans effet sur la fluidité) : Afficher les noms des joueurs, Marges d'écran, Style de roue ; Effets des coups (couleur).

**Premier téléphone relevé** (valeurs de « Mon téléphone ») : téléphone vivo sous Android 15. Puce lue `MT6983Z/CZA`, code matériel `mt6983`, 1 × 3,05 + 3 × 2,85 + 4 × 1,8 GHz, Mali-G710 MC10, 11,15 Go de RAM (12 Go annoncés). Reconnu sans ambiguïté par `tel_puces` : **Dimensity 9000** (`MT-D9000`, note 71 ; le Dimensity 9000+ a un autre code et 3,2 GHz). Comparaison avec CPU-X et deux autres téléphones, dont un ancien : encore à faire.

**Deuxième téléphone relevé** (20/12/2026, valeurs de « Mon téléphone » collées par Katana) : HONOR `ARE-L22HN` (fabricant HUAWEI) sous **Android 8.1 (API 27)**, le premier ancien téléphone. Nom exact de la puce « non lu » (normal avant Android 12) ; code matériel `qcom` (générique, ignoré), plateforme `sdm660`, ligne Hardware « Qualcomm Technologies, Inc SDM660 » ; 8 cœurs, 4 × 1,96 + 4 × 1,84 GHz ; Adreno (TM) 512, OpenGL ES 3.2, Vulkan 1.0 ; 5,59 Go de RAM (6 Go annoncés) ; 49,85 Go libres ; 1080 × 2244, 60 Hz. Reconnu sans ambiguïté par la plateforme : **Snapdragon 660** (`QC-SD660`, note 31, puce graphique concordante). Résultat de l'outil : 31 − 1 (6 Go) = **30/100, « Jouable »** (seuils 10 et 52 ; Android 8.1 est au-dessus du minimum 7.1 mais sous le recommandé 10, ce qui plafonnerait de toute façon à « Jouable »). Essai ajouté dans `tests/telephone.test.js`.
- **Constat** : la fréquence la plus haute lue (1,96 GHz) est plus basse que celle de la fiche de la puce (2,2 GHz) : le fabricant bride ce modèle. Sans effet ici (un seul candidat), mais le départage par fréquence (± 0,05 GHz) peut échouer sur un téléphone bridé : il garde alors toutes les variantes et compte la moins puissante, sans erreur. Rien à changer pour l'instant.
**Troisième téléphone relevé** (20/12/2026) : realme `RMX3751` sous **Android 13 (API 33)**. Nom de la puce lu : `MT6833` (aussi code matériel, plateforme et ligne Hardware) ; carte `k6833v1_64_k419` ; 2 × 2,2 + 6 × 2 GHz ; Mali-G57 MC2, Vulkan 1.1 ; 7,46 Go de RAM (8 Go annoncés) ; 36,3 Go libres ; 1080 × 2400, 60 Hz (jusqu'à 90 Hz). Le code `MT6833` seul appartient à deux puces de `tel_puces` : **Dimensity 700** et **Dimensity 6020** (même note 38, même puce graphique, mêmes fréquences) ; le nom exact du modèle de puce (`MT6833V/ZA`…) n'est pas donné par ce téléphone. Résultat : 38 + 0 (8 Go) = **38/100, « Jouable »**, sûr quelle que soit la variante.
- **Correction** (même PR) : quand plusieurs puces possibles ont la même note, l'écran affichait seulement la première (« Dimensity 700 ») ; il affiche maintenant « Dimensity 700 ou Dimensity 6020 », toujours sans le signaler comme ambigu (la note ne change pas). Essai ajouté dans `tests/telephone.test.js`.
- **Bilan des trois téléphones** : les trois sont reconnus (Android 15, 8.1 et 13 ; MediaTek et Qualcomm). Reste la comparaison avec CPU-X (étape 2 de l'essai de la section 15).

**Quatrième téléphone relevé** (20/12/2026) : POCO `M2007J20CG` (Xiaomi, nom de code `surya`) sous **Android 12 (API 31)**. Nom de la puce lu : « QTI SM7150 » (sans variante -AA, -AB ou -AC) ; code matériel `qcom`, plateforme `sm6150`, ligne Hardware « Qualcomm Technologies, Inc SDMMAGPIE » ; 2 × 2,3 + 6 × 1,8 GHz ; Adreno (TM) 618, Vulkan 1.1 ; 5,5 Go de RAM (6 Go annoncés) ; **4,32 Go libres** ; 1080 × 2400, 120 Hz. Reconnu : `SM7150` = Snapdragon 730, 730G ou 732G, départagé par la fréquence (2,3 GHz) : **Snapdragon 732G** (note 41). Note 41 − 1 (6 Go) = **40/100**. Catégorie **« Incompatible »** seulement parce qu'il reste moins de 7 Go libres (raison « corrigeable » : libérer de la place puis « Relire » ; avec assez de place : « Jouable »).
- **Défaut trouvé et corrigé, migration 0068** (exécutée le 20/12/2026, test 6/6 en local et dans le vrai projet) : la plateforme `sm6150` est commune aux Snapdragon 675, 730, 730G et 732G, mais la base V1 ne la donnait qu'au 675. Ici sans effet (le nom de la puce passe en premier), mais le même téléphone sous Android 11 ou moins aurait été lu « Snapdragon 675 ou Snapdragon 678 » (vérifié). Code `SM6150` ajouté aux trois Snapdragon 730 (journal « Téléphones ») ; l'outil départage par la puce graphique puis la fréquence. Aucune note changée. Essai ajouté dans `tests/telephone.test.js`.
- **À surveiller** : d'autres plateformes Qualcomm peuvent être communes à plusieurs puces de la base (même cas). Chaque nouveau relevé est vérifié ainsi.

**Cinquième téléphone relevé** (20/12/2026) : motorola edge plus 5G UW (2022), nom de code `hiphi`, sous **Android 14 (API 34)**. Nom de la puce lu : « QTI SM8450 » ; code matériel `qcom`, plateforme `taro`, `ro.chipname` et ligne Hardware « non lu » (normal sur ce téléphone, le nom exact suffit) ; 1 × 3 + 3 × 2,5 + 4 × 1,79 GHz ; Adreno (TM) 730 ; 11,01 Go de RAM (12 Go annoncés) ; 165,51 Go libres ; 1080 × 2400, 60 Hz (jusqu'à 144 Hz). Reconnu sans ambiguïté : **Snapdragon 8 Gen 1** (`QC-SD8G1`, note 69 ; le 8+ Gen 1 a le code `SM8475` et 3,2 GHz). Résultat : 69 + 1 (12 Go) = **70/100, « Confortable »** (sous le seuil Excellent de 75), comme affiché par l'outil. Essai ajouté dans `tests/telephone.test.js`.
- **Vulkan 1.1** affiché alors que l'Adreno 730 sait faire mieux : c'est la version **déclarée par le système** (téléphone sorti sous Android 12), pas celle du pilote. Sans effet sur la note (Vulkan n'y entre pas). Rien à changer.
- **Plateforme `taro`** absente des codes de `tel_puces` : sans effet, puisque toutes les puces de cette famille sont sorties avec Android 12 ou plus (nom exact toujours lu).
- La copie collée n'avait pas la ligne « Jeu déjà installé » : l'application de ce téléphone n'avait pas encore reçu la mise à jour du 20/12/2026 (PR 297 et 298). Elle arrive à la prochaine ouverture (section 12).
- **Bilan** : 5 téléphones reconnus (Android 8.1 à 15, MediaTek et Qualcomm, du Snapdragon 660 au Dimensity 9000). Reste la comparaison avec CPU-X (étape 2 de l'essai de la section 15).

**Sixième téléphone relevé** (20/12/2026) : realme RMX3840 (realme 12 Pro 5G), nom de code `RE5C82L1`, sous **Android 14 (API 34)**. Nom de la puce lu : « QTI SM7435 » ; code matériel `qcom`, plateforme et carte `parrot`, `ro.chipname` et ligne Hardware « non lu » (normal, le nom exact suffit) ; 4 × 2,4 + 4 × 1,96 GHz ; Adreno (TM) 710 ; 11,14 Go de RAM (12 Go annoncés) ; 410,54 Go libres ; 1080 × 2412, 120 Hz. Reconnu sans ambiguïté : **Snapdragon 7s Gen 2** (`QC-SD7sG2`, code `SM7435-AB`, note 51). Résultat : 51 + 1 (12 Go) = **52/100, « Confortable »** (pile sur le seuil Confortable de 52), comme affiché par l'outil. Essai ajouté dans `tests/telephone.test.js`.
- **Jeu « non lu »** alors que la case « déjà installé » est cochée : l'APK de ce téléphone date d'avant la détection automatique (PR 298), son module natif ne renvoie pas encore `jeuInstalle`. Comportement prévu (la case reste). À revérifier avec un APK reconstruit depuis `main` : la ligne doit devenir « installé, version … », ce qui confirmera aussi le nom de paquet `com.proxima.dfm`.
- **Plateforme `parrot`** commune aux Snapdragon 6 Gen 1, 6 Gen 3, 6s Gen 4 et 7s Gen 2 : sans le nom de la puce, l'outil donnerait les quatre et la note la plus basse (51 à 52, essai ajouté). Cas théorique : ces puces sortent toutes avec Android 12 ou plus, où le nom exact est toujours lu. Rien à changer.
- **Vulkan 1.1** : version déclarée par le système, comme au cinquième relevé. Sans effet sur la note.
- **Bilan** : 6 téléphones reconnus. Reste la comparaison avec CPU-X (étape 2 de l'essai de la section 15).

**Septième téléphone relevé** (21/12/2026) : HUAWEI `VOG-AL10` (P30 Pro, modèle chinois), nom de code `HWVOG`, sous **Android 10 (API 29)**, le premier HiSilicon. Nom de la puce et `ro.chipname` « non lu » (normal avant Android 12) ; code matériel et plateforme `kirin980`, carte `VOG`, ligne Hardware « vendor Kirin980 » ; 2 × 2,6 + 2 × 1,92 + 4 × 1,81 GHz ; Mali-G76, OpenGL ES 3.2, Vulkan 1.1 ; 7,43 Go de RAM (8 Go annoncés) ; 81,04 Go libres ; 1080 × 2340, 60 Hz. Reconnu sans ambiguïté par le code : **Kirin 980** (`HS-980`, note 53, estimation de confiance C/D). Résultat : 53 + 0 (8 Go) = **53/100, « Confortable »** (juste au-dessus du seuil de 52 ; Android 10 = recommandé, sans plafond), comme affiché par l'outil. Essai ajouté dans `tests/telephone.test.js`.
- **Défaut trouvé et corrigé** (même PR, sans migration) : HUAWEI donne la puce graphique sans son nombre de cœurs (« Mali-G76 » au lieu de « Mali-G76 MP10 ») ; l'outil ajoutait à tort « La puce graphique lue (Mali-G76) ne correspond à aucun processeur possible : vérification conseillée. ». Une puce graphique lue sans « MP »/« MC » est maintenant comparée à la famille (`telGpuEgal`, `js/regles.js`). Note inchangée (53).
- **Copie des valeurs** : premier relevé copié avec le bouton depuis la correction de la PR 307 (« Copie impossible » dans l'APK, méthode de secours) : marche.
- **Jeu « non lu »** : APK d'avant la détection automatique (PR 298), comme au sixième relevé. Revérifier avec un APK reconstruit depuis `main`.
- **À surveiller (notifications)** : un modèle chinois `-AL` de HUAWEI n'a en général pas les services Google ; les notifications Firebase (section 13) n'y arriveraient pas. À vérifier sur ce téléphone quand Firebase sera en place.
- **Bilan** : 7 téléphones reconnus (Android 8.1 à 15 ; MediaTek, Qualcomm et HiSilicon). Reste la comparaison avec CPU-X (étape 2 de l'essai de la section 15).

## 17. Note et conseils (session 11, 20/12/2026)

- **Moteur** `L.telEvaluer(valeurs lues, base)` dans `js/regles.js` (testé par `tests/telephone.test.js`, 14 essais, avec les 309 puces de la migration 0065) : méthode **DFMM-SCORE-1.0-provisoire** reprise de `16_DFMM_SCORING.js` et `15_DFMM_SCORING.md` (archive V1), adaptée aux tables de la session 10 au lieu de `13_DFMM_DATABASE_OFFLINE.json` :
  - **identification** : nom exact (Android 12 et plus), puis codes `hardware`, `ro.board.platform`, `ro.chipname`, carte, ligne Hardware ; départage par la puce graphique, la fréquence maximale (± 0,05 GHz) et le nombre de cœurs ; à défaut, puce graphique seule (approximatif). Un code partagé n'est jamais attribué au hasard : « X ou Y », note la plus basse pour la catégorie. Table des modèles de téléphones de la V1 non reprise (absente des tables) ;
  - **note du téléphone** = note de la puce + RAM physique (< 2 Go −15, 2 Go −10, 3 Go −5, 4 Go −3, 6 Go −1, 8 Go 0, 12 Go et plus +1), jamais la RAM virtuelle ;
  - **catégories** (les « fourchettes » du plan) : Incompatible (32 bits, Android sous le minimum de l'APK, stockage libre sous le minimum : corrigeable), Très limité (sous un minimum officiel ou note < Jouable), Jouable, Confortable, Excellent, Données insuffisantes (puce non reconnue) ; plafonds : Android < 10 = au plus Jouable, RAM < 8 Go = au plus Confortable ;
  - **seuils tirés des exigences retenues** dans Administration : Jouable = puce minimum + RAM minimum (10), Confortable = puce recommandée + RAM recommandée − 8 (52), Excellent = 75 (choix DFMM). Changer une référence dans Administration déplace les seuils.
- **Données** : tables lues en lecture publique (`chargerTelOutil`), gardées sur l'appareil (copie « telephones ») ; hors connexion, la copie sert avec « Données de l’outil du … » ; premier lancement sans Internet : copie embarquée dans l'APK (`outils/donnees-embarquees.mjs`, champ `telephones`).
- **Écran** (`rendreTelephone`) : carte du résultat (catégorie, note sur 100 ou fourchette « 38 à 39 », explication, « estimation, pas une mesure », repères des seuils), processeur reconnu et fiabilité (toutes les notes V1 : « faible », confiance D), « À savoir » (raisons), réglages conseillés de la catégorie (profils Fluidité, Équilibre, Qualité, Économie), « aucun FPS promis », valeurs brutes repliées, mention Wikipedia (CC BY-SA 4.0). « Copier les valeurs » ajoute la ligne du résultat. Rien n'est envoyé ni gardé.
- **Migration 0066** (test 6 essais, local et vrai projet) : les 12 réglages prennent les noms des options du jeu relevés par Katana (section 16 bis : Qualité Lisse à Max, FPS Bas à 185 FPS) ; catégories, profils et justifications inchangés ; `verifie` à vrai (noms confirmés), confiance inchangée (propositions non testées).
- Essais : node 154/154 ; écrans `telephone-apk` 10/10, `hors-ligne` 18/18, `administration` 19/19.

**Essai de Katana (10 min)** — APK d'essai reconstruit après la fusion (lien de la section 7) :
1. Mon compte > « Mon téléphone » : le téléphone vivo (Dimensity 9000, 12 Go) doit afficher **72/100, « Confortable »** et les réglages Fluidité et Équilibre.
2. Les noms des réglages correspondent-ils à ce que le jeu propose (Qualité, FPS, options) ? Un réglage proposé est-il grisé dans le jeu ?
3. Mode avion, puis rouvrir l'écran : la note s'affiche encore, avec « Données de l’outil du … ».
4. Sur les deux autres téléphones (dont un ancien) : « Copier les valeurs » et coller dans la conversation (la ligne « Résultat » en tête permet de vérifier la puce reconnue).

### 17 bis. Outil ouvert à tous et jeu déjà installé (demandes de Katana, 20/12/2026)

- **Pour tous dans l'application** : l'objectif de l'outil est de permettre à une personne qui vient d'installer l'application de vérifier si son téléphone fait tourner le jeu, **sans compte**. Encadré « Ton téléphone peut-il faire tourner Delta Force Mobile ? » et bouton « Tester mon téléphone » en tête de l'accueil (`#tel-accueil`, classe `appli-seul` : visible seulement dans l'application, jamais sur le site). L'écran `#telephone` et les tables de l'outil ne demandaient déjà aucune connexion ; le bouton de Mon compte et la recherche restent.
- **Jeu déjà installé** : case « Delta Force Mobile est déjà installé sur ce téléphone » sous le résultat, décochée par défaut, réponse gardée sur l'appareil (`dfmm-tel-jeu-installe`, rien d'envoyé). Cochée : l'espace libre demandé (7 Go) n'est plus exigé, puisque le jeu occupe déjà sa place ; « À savoir » indique l'espace restant pour les mises à jour. `L.telEvaluer` lit `jeuInstalle`. « Copier les valeurs » ajoute « Jeu déjà installé : oui / non ». Détection automatique du jeu non faite (elle demanderait un nouveau module natif et le nom exact du paquet du jeu).
- **Détection automatique du jeu** (demande de Katana, 20/12/2026) : le module natif cherche les paquets `com.proxima.dfm` (version mondiale, Level Infinite ; identifiant relevé sur une fiche de téléchargement, à confirmer avec un téléphone où le jeu est installé) puis `com.tencent.tmgp.dfm` (version chinoise), déclarés dans `<queries>` du manifeste (`preparer.sh`) : aucune liste des autres applications, aucune permission en plus. Il renvoie `jeuInstalle`, `jeuPaquet` et `jeuVersion`. Jeu trouvé : ligne verte « Delta Force Mobile est installé sur ce téléphone (version …) », pas de case, l'espace libre demandé ne compte plus ; jeu non trouvé ou APK plus ancien : la case reste (autre version du jeu possible). Groupe « Jeu » dans les valeurs lues ; « Copier les valeurs » dit « oui (détecté) », « oui (coché) » ou « non ». `version-minimale.txt` **non relevé** : un APK plus ancien garde la case. Actif après reconstruction de l'APK (essai : automatique sur `main`).
- Essais : node 157/157 ; écrans `telephone-apk` 12/12 (visiteur sans compte, case cochée gardée), `hors-ligne` 18/18, `annonce-apk` 7/7, `avis-appli-apk` 9/9, `community` 13/13.

## 18. Annonce sur le site (session 12, 20/12/2026)

- **Migration 0067** (test 9/9, local et vrai projet, rien gardé) : deux réglages dans Administration > Paramètres, section Site :
  - « apk_annonce » (oui/non, **non** par défaut) : affiche l'encadré de l'accueil et le bouton de téléchargement ;
  - « apk_lien » : adresse du fichier, par défaut le lien fixe de la dernière version signée (`releases/latest/download/DFMM-Community.apk`) ; https seulement (contrainte de la base). Pendant le test pilote (session 13), il peut pointer vers l'APK d'essai : `https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/download/apk-essai/DFMM-Community-essai.apk`.
- **Accueil** (`#apk-annonce`, avant « Rejoindre DFMM ») : badge « Android seulement », titre, phrase sur le hors ligne et l'outil « Mon téléphone », boutons « Télécharger l'application » et « Comment l'installer », ligne « Gratuite · moins de 10 Mo · pas sur Google Play ».
- **Page d'aide** `#appli` (« Installer l'application », site seulement) : 5 étapes (avant de commencer : Android 8 et environ 100 Mo ; télécharger dans Chrome, « Télécharger quand même » ; installer : « Autoriser cette source », Play Protect ; première ouverture : connexion une fois, notifications ; mises à jour sans réinstaller) et « À savoir » (gratuite, télécharger depuis ce site seulement, « Mon téléphone » n'envoie rien). Avertissements automatiques : navigateur de Facebook ou Messenger (« Ouvrir dans Chrome ») ; iPhone (« continue avec ce site »). Réglage à non : la page reste lisible par lien, avec « Le téléchargement ouvrira bientôt. ».
- **Android 7 et moins** (21/12/2026, demande de Katana) : un joueur a eu « Can not install for apk abnormity » sur un Oppo R9sk (Android 6). L'APK d'essai a été vérifié : fichier intact, signature valide (schéma v2), minimum Android 8 (API 26). La page d'aide montre alors « **Ton téléphone a Android X.** L'application demande Android 8 ou plus récent : elle ne s'installera pas sur ce téléphone. Continue avec ce site, il contient les mêmes informations. » et cache le bouton de téléchargement ; celui de l'accueil mène à la page d'aide. Version lue dans l'agent du navigateur, ou par `userAgentData` (Chrome récent fige l'agent à « Android 10 »). Rien dans l'APK.
- **Dans l'APK** : ni encadré, ni page d'aide, ni entrée de recherche. Recherche du site : « Application Android » (mots apk, appli, installer…) quand l'annonce est allumée.
- Pas de texte sur l'option Android « développeurs non vérifiés » (règle Google de 2027) : à ajouter à la page d'aide si Katana garde l'absence de compte développeur (section 4, choix 7).
- Essais : node 154/154 ; écrans `annonce-apk` 7/7 (et 2/2 réglage à non, `ANNONCE_NON=1`), `community` 13/13, `recherche` 16/16, `hors-ligne` 18/18.

**Textes de l'encadré et de la page d'aide validés mot pour mot par Katana le 20/12/2026.**

**À faire par Katana, avant d'allumer** :
1. ~~Valider les textes~~ : fait le 20/12/2026.
2. Créer la clé et lancer « APK DFMM (version signée) » ([guide](../outils/cle-android.md)) : sans cela, le lien par défaut ne mène à rien.
3. Puis Administration > Paramètres > Site > « Application Android : afficher l'encadré… » à **oui**.


## 19. Test pilote (session 13, 20/12/2026)

**Fait dans le code (sans migration)** : écran « Test de l'application » (`#avis-appli`, application seulement, membres connectés), bouton « Donner mon avis » dans Mon compte (à côté de « Mon téléphone »), entrée de recherche « Test de l'application ».
- 12 points (installation, démarrage, connexion gardée, sans Internet, retour d'Internet, notifications, bulles, photos et captures, Facebook et Messenger, Mon téléphone, mise à jour, vitesse), chacun « Pas essayé », « Oui, ça marche » ou « Non, problème », et une zone libre (1 500 caractères).
- « Envoyer à l'administration » : le compte rendu arrive dans la **messagerie de l'administration** (fonction `ecrire_a_katana` existante, limite habituelle par 24 h), commençant par « [Test de l’application] » et la version de l'application. Katana répond comme à tout message.
- Case **décochée par défaut** « Joindre le résultat de Mon téléphone » : ajoute une ligne (marque, modèle, Android, RAM, puce reconnue, catégorie et note). Sans la case, rien du téléphone n'est envoyé.
- Réponses gardées sur l'appareil jusqu'à l'envoi (brouillon habituel, 7 jours). Hors connexion : « Disponible quand vous serez connecté. ».
- Essais : node 154/154 ; écrans `avis-appli-apk` 9/9, `telephone-apk` 10/10, `annonce-apk` 7/7.

**Avant le test (Katana)** :
1. Choisir l'APK du test (question 1 ci-dessous). Avec l'APK d'essai : Administration > Paramètres > Site > « apk_lien » = `https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/download/apk-essai/DFMM-Community-essai.apk` ; laisser « apk_annonce » à non (le lien est envoyé en privé aux testeurs).
2. Choisir 5 à 10 membres de confiance, si possible avec des téléphones différents (un ancien, un récent, un Android 11 ou plus pour les bulles).
3. Leur envoyer le message ci-dessous par Messenger.

**Message de recrutement (à copier, à valider par Katana)** :

```
Salut ! Tu fais partie des premiers à tester l'application Android DFMM Community 🎮
1. Ouvre ce lien dans Chrome (pas dans Messenger) pour télécharger l'application : [LIEN DE L'APK]
2. Installe-la en suivant les étapes de cette page : https://zoomdaddykatana-sudo.github.io/dfmm-site/#appli
3. Connecte-toi avec ton compte DFMM.
4. Utilise-la normalement pendant quelques jours : agenda, discussions, classements, et « Mon téléphone » dans Mon compte.
5. Essaie aussi en mode avion pour voir ce qui reste lisible.
6. Puis : Mon compte > « Donner mon avis », réponds aux points et touche « Envoyer ».
Merci ! Ton avis aide toute la communauté.
```

**24/12/2026 (décision de Katana)** : le test se fait avec l'**APK signé**. `[LIEN DE L'APK]` = `https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/latest/download/DFMM-Community.apk` (« apk_lien » y pointe déjà). Un testeur qui a l'APK d'essai le désinstalle d'abord.

`[LIEN DE L'APK]` : avant cette date, celui de la question 1 (la page `#appli` n'affiche pas de bouton tant que « apk_annonce » est à non).

**Réponses de Katana (20/12/2026)** : 1. **APK d'essai** pour le test ; 2. **textes validés** (écran « Test de l'application » et message de recrutement) ; 3. **Firebase après le test** (notifications et bulles : « Pas essayé » pendant le test). Fait par Claude Code le 20/12/2026 : « apk_lien » pointe vers l'APK d'essai (« apk_annonce » reste à non). Le lien à mettre dans le message à la place de `[LIEN DE L'APK]` : `https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/download/apk-essai/DFMM-Community-essai.apk`. À la sortie de l'APK signé : remettre « apk_lien » sur `releases/latest/download/DFMM-Community.apk`.

Questions posées (pour mémoire) :
1. Quel APK pour le test ? **Recommandé : l'APK d'essai** (déjà construit, environ 9 Mo), car la clé définitive n'est pas encore créée. Inconvénient : quand l'APK signé sortira, les testeurs devront désinstaller l'essai puis installer la version signée (une fois). Autre choix : créer d'abord la clé ([guide](../outils/cle-android.md)) et tester directement la version signée.
2. Valides-tu les textes de l'écran « Test de l'application » (12 points, tutoiement comme la page d'aide) et le message de recrutement ?
3. Notifications et bulles ne marchent qu'après le projet Firebase ([guide](../outils/firebase-notifications.md)) : test sans elles (points marqués « Pas essayé »), ou Firebase avant le test ?

**Pendant le test** : Claude Code relit les messages « [Test de l’application] » (nombres et problèmes seulement, jamais de nom), regroupe les problèmes et les corrige, une PR par problème. Fin du test conseillée : 7 jours ou 5 comptes rendus reçus.

**Après le test** : session 14 (publication).


## 20. Publication préparée (session 14, 20/12/2026)

**Constat au début de la session** : aucun APK signé (pas de version « DFMM-Community.apk » dans les Releases : clé et secrets `APK_CLE`, `APK_CLE_MOT_DE_PASSE` absents), test pilote commencé sans compte rendu (0 message « [Test de l’application] »), Firebase pas en place. La publication ne pouvait pas se faire.

**Réponses de Katana (20/12/2026)** :
1. **Préparer sans allumer** : tout ce qui peut l'être est prêt, rien n'est visible des joueurs (« apk_annonce » reste à non).
2. **Compte développeur Google : toujours pas** (choix 7 confirmé). La page d'aide explique donc l'étape d'Android prévue en 2027.
3. **Firebase avant la publication** : notifications et bulles en service avant d'allumer l'annonce (choix 3 de la session 1 maintenu).

**Fait** :
- Page d'aide `#appli`, « À savoir » : une ligne sur l'étape « développeur non vérifié » de 2027 (mode développeur, confirmation que personne ne guide, redémarrage, attente de 24 heures, empreinte ou code, « 7 jours » ou « toujours », « Installer quand même »), d'après la [FAQ officielle](https://developer.android.com/developer-verification/guides/faq) lue le 20/12/2026. **Texte validé mot pour mot par Katana le 20/12/2026.**
- Tableur « File de publication », **ligne 19** : annonce de l'application, **Brouillon**, date « À fixer », sans affiche. Modèle et prompt d'affiche : [`docs/prompts/annonce-application-android.md`](prompts/annonce-application-android.md).
- Vérifié dans la FAQ Google : la règle s'appliquera « dans le monde » en 2027 sans date précise ni mention de Madagascar ; installation par ADB non concernée ; le compte gratuit « distribution limitée » va désormais jusqu'à **50 appareils** (section 4 : 20).

**Ordre pour publier (Katana, puis une courte session de Claude Code)** :
1. Finir le test pilote (7 jours ou 5 comptes rendus) ; Claude Code corrige les problèmes.
2. Créer la clé et placer les deux secrets ([guide](../outils/cle-android.md)), puis Actions > « APK DFMM (version signée) » > Run workflow.
3. Projet Firebase et deux secrets ([guide](../outils/firebase-notifications.md)), puis essai des notifications et des bulles (sections 13 et 14).
4. Claude Code : « apk_lien » remis sur `https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/latest/download/DFMM-Community.apk`, « apk_annonce » à oui, vérification du téléchargement, date de la ligne 19, notes CLAUDE.md, HISTORIQUE, journal.
5. Katana : affiche dans ChatGPT, rangée dans « Affiches (partagées par lien) », lien en colonne E, ligne 19 en **Validé**.
6. Prévenir les testeurs : désinstaller l'APK d'essai, puis installer la version signée (une fois).

Le modèle « classement provisoire » (`docs/prompts/affiche-classement-provisoire.md`) parle encore du raccourci, retiré le 20/12/2026 : à remplacer par l'application à la publication (noté dans le registre).

**21/12/2026 — clé définitive créée par Katana** (guide `outils/cle-android.md`, étapes 1 à 9) : secrets `APK_CLE` et `APK_CLE_MOT_DE_PASSE` placés, premier APK signé construit (version **1.0.602**, Releases `android-1.0.602`, 4,3 Mo, lien fixe vérifié). Certificat : « CN=DFMM Community, O=DFMM Community, C=MG », valable jusqu'en 2126, empreinte SHA-256 `37:75:2A:84:44:17:C5:1D:5E:DC:63:01:AD:C0:3C:E6:5D:3D:05:1A:F0:1E:02:BE:27:FB:E7:89:5A:48:66:76` (publique, sert à reconnaître la vraie application). Ordre de publication : étape 2 faite ; restent le test pilote (1), Firebase (3), puis 4 à 6. « apk_annonce » reste à non.

**21/12/2026 — icône de l'application recadrée** (retour de Katana : maki coupé sur les bords, contrairement au raccourci du site) : Android 8 et plus ne montre que les 72 dp du centre du premier plan de 108 dp ; l'image du raccourci (`icone-maskable-512.png`) y était posée en entier, donc rognée d'un tiers. Nouveau premier plan `app-android/icone-premier-plan.png` (432 px : la même image réduite aux deux tiers, centrée sur fond noir), copié par `preparer.sh`. La nouvelle icône n'apparaît qu'après installation d'un nouvel APK (la mise à jour sans réinstaller ne change pas l'icône).

**21/12/2026 — page « 404 » de GitHub après une mise à jour** (retour de Katana, APK 1.0.608, mise à jour sans réinstaller puis redémarrage) : le dossier de mise à jour utilisé n'avait plus sa page de départ ; le serveur local de Capacitor laisse alors partir la demande vers le vrai site GitHub, vide à la racine. Cause exacte non reproduite. Filet de sécurité natif `app-android/natif/Secours.java` (fenêtre principale et bulles) : au démarrage, un dossier retenu incomplet est oublié ; pendant l'usage, une page principale introuvable dans le dossier ramène à la copie de l'APK. `apkDemarrage` vérifie aussi `index.html` et `dfmm-site/index.html` avant de basculer. `version-minimale.txt` relevé à 610 : un APK plus ancien affiche « Nouvelle application à installer ». Remède pour un APK bloqué : installer le nouvel APK (Capacitor reprend alors toujours sa propre copie).

**22/12/2026 — cause trouvée : « l'application n'est pas à jour même après le bouton »** (retour de Katana) : le module Filesystem rend l'adresse d'un dossier avec une barre à la fin (`…/maj-a/`, ionfilesystem 2.0.0) ; `apkDemarrage` cherchait `/maj-a` sans barre, ne reconnaissait pas le dossier utilisé et l'effaçait juste après l'installation. Avant le filet de sécurité `Secours.java` : page « 404 » ; depuis : retour silencieux à la copie de l'APK. Corrigé dans `js/app.js` (`dossierMaj`), aucun nouvel APK à installer : l'ancien code télécharge la nouvelle version, qui reconnaît elle-même son dossier. Corrigé aussi : liste en ligne plus ancienne (cache de 10 min de GitHub Pages) ignorée, ménage fini avant une nouvelle préparation. Le faux Capacitor de l'essai rend maintenant la barre comme le vrai module (la panne y est reproduite sans la correction). À savoir : juste après une publication, l'application peut répondre « déjà à jour » pendant 10 minutes au plus.

## 21. Corrections après l'audit (24/12/2026)

[Rapport](AUDIT-APPLI.md), décisions de Katana du 24/12/2026. Lot 1 (site) : PR 426. Lot 2 (application) : PR 427, APK signé **1.0.704** (même certificat que les précédents). Contenu :

- **Bouton Retour** : `app-android/natif/Retour.java` demande à la page (`window.dfmmRetour`, `retourAppli` dans `js/app.js`). Une fenêtre ouverte se ferme ; sinon la page précédente revient ; ouverte sur une page par une notification, retour à l'accueil. **Sur l'accueil, deux appuis en moins de 5 secondes pour quitter** ; ouvrir une autre page remet le compte à zéro. Quitter = application en arrière-plan, rien de perdu. Dans une bulle, Retour la replie. Nouvelle fenêtre du site avec sa propre étape d'historique : la prévoir dans `retourAppli`.
- **Moteurs web anciens** : à la publication, `outils/compacter.sh` convertit les scripts pour le moteur 69 (esbuild) et contrôle le résultat (acorn, écriture de 2019). `js/ancien.js`, chargé en premier et écrit à l'ancienne, ajoute les fonctions absentes ; il affiche un message (mettre à jour Android System WebView et Chrome) si le moteur est trop vieux, et un message avec « Réessayer » si le site ne démarre pas. Une fonction du navigateur plus récente que 2018 utilisée dans `js/app.js` = l'ajouter à `js/ancien.js`. La bibliothèque Supabase garde son empreinte officielle dans le dépôt ; la copie publiée est convertie et son empreinte recalculée.
- **Mise à jour qui ne démarre pas** : `Secours.java` attend 10 s après le chargement ; si `window.dfmmPret` n'est pas posé, retour à la copie de l'APK, et cette version n'est plus installée (module `DfmmAppli`, méthode `etat`). Le secours ne réagit plus qu'à la page de départ, plus à une page facultative absente.
- **Partage des fichiers** : module `@capacitor/share` ; sauvegarde, images et exports passent par la fenêtre de partage d'Android.
- **Barres d'Android** noires avec icônes claires, même en mode clair. Notification déjà ouverte : plus rejouée quand l'application est rouverte. Capacitor 9.2.1.
- `version-minimale.txt` reste à 610 : le site marche encore avec un APK plus ancien (sans ces améliorations).
- Essai : `node tests/e2e/retour-apk.e2e.js` (11 étapes).
- **Essayé sur téléphones virtuels le 24/12/2026** (Android 8, 10, 11 et 13, moteurs 69, 74, 83 et 109, fausse base) : pages, Retour, partage, notification touchée puis non rejouée, barres noires, grande police, paysage. Mise à jour cassée abandonnée seule sur Android 10, 11 et 13 ; sur Android 8, seul le refus d'un dossier incomplet a été vérifié. Bulle et Retour dans la bulle : Android 13 seulement. Pas essayé : notifications réelles, voix du briefing, Android 14 et plus. Sur les moteurs les plus anciens, présentation un peu plus simple (espaces entre icônes et textes, titres sans italique).

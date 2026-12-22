# Bulle de discussion Android « comme Messenger » — plan

Plan proposé par Claude Code et **accepté par Katana le 22/12/2026** (« Oui tout »). But : une bulle qui montre le vrai message et arrive vite. Une session = une étape. Existant : [fiche de l'application](appdroid-dfmm.md), section 14. La bulle du site et les messages privés restent dans [bulle-discussion.md](bulle-discussion.md).

## Décisions de Katana (22/12/2026)

1. **Contenu** : auteur et début du texte dans la notification, avec une case pour masquer le texte. Application Android seulement. Chapitre 13 à modifier, **textes ci-dessous validés mot pour mot le 22/12/2026**.
2. **Écran verrouillé** : « Nouveau message », sans le texte.
3. **Image de la bulle** : celle de la discussion (maki pour Général, logo LEAGUE UV, logo du clan), pas la photo du dernier auteur.
4. **Étapes 1 à 3 avant la publication de l'application** (`apk_annonce` reste à non) : elles changent le code natif, donc l'APK à installer.

5. **Apparence, décision plus récente** (22/12/2026, après essai) : la bulle **reste carrée** avec le **logo actuel** (maki) ; remplace la bulle ronde et l'image par discussion (point 3). Reste à enlever le petit rond, si possible.
6. **Sonnerie des messages** : petite mélodie (plusieurs notes), **composée par Katana**. Fichier : `app-android/son-message.ogg` (ou `.mp3`, `.wav`), un seul. **Validée le 22/12/2026** : air fredonné par Katana (d'après l'emote « Victory Dance » du jeu), rejoué avec un son de synthèse, sans l'enregistrement du jeu ; Fa, Ré#, Do, Ré#, Do, une note toutes les 0,13 s, 1,1 s en tout. À remplacer si l'air pose un problème de droits. Nouvelle sonnerie = nouveau canal Android : le choix « importance » du joueur est gardé, mais il peut devoir toucher une fois de plus l'icône de bulle.

7. **Pastille rouge** (22/12/2026, demande de Katana) : nombre de messages non lus en haut à droite de la bulle (« 9+ » au-delà de 9).

## Pastille qui s'efface et messages supprimés (22/12/2026, constats de Katana)

- **Pastille bloquée** : reproduite sur Android 13 et 15 simulés (GitHub Actions, essai temporaire de la PR). Android ne dessine l'image d'une bulle qu'à sa création : une mise à jour de la notification ou du raccourci ne la change pas.
- **Correction** : quand le nombre change, la bulle est retirée puis remise au même endroit (`notifier`, sans son pour une lecture). Bulle ouverte : attendu jusqu'à sa fermeture (`LUES`, `Ecran.cachee`), sinon elle se fermerait pendant la lecture.
- **Message supprimé ailleurs** (migration 0096) : chaque discussion compte ses suppressions (`retraits`) ; si le nombre a changé, `diSynchroRetraits` retire les messages disparus, sans perdre le message en cours d'écriture.
- **Essai** : ouvrir la bulle, lire, refermer : la pastille disparaît environ une seconde après ; supprimer un message sur le site : il disparaît de l'application ouverte en 8 secondes au plus.

## Messages instantanés et vibreur (22/12/2026, étape 3)

- Constat de Katana (APK 1.0.664) : sonnerie et pastille marchent, mais 30 secondes à 1 minute de délai (la base regardait une fois par minute).
- **Migration 0095** : le déclencheur `disc_reveil` appelle la fonction `rappels` dès l'enregistrement du message ; une erreur ne bloque jamais l'envoi ; la tâche de chaque minute reste en secours, jamais de double (`rappels_prendre`).
- Message Firebase sans `collapse_key` : Google freine les messages « remplaçables » (20 d'affilée, puis un toutes les 3 minutes).
- Discussion à l'écran (application ou bulle ouverte) : ni notification ni son, elle est relue tout de suite (`Ecran.java`, champ `groupe`, événement `dfmmMessage`). Sur le site ouvert : notification sans son (`sw.js`).
- **Vibreur** : deux vibrations courtes ; réglage figé par Android à la création du canal, d'où un nouveau canal (« -v »).
- **Essai** : application fermée, message reçu en quelques secondes avec son et vibreur ; bulle ouverte sur la discussion, le message apparaît sans sonner.

## Pastille rouge (22/12/2026, essai réussi de Katana, APK 1.0.664)

- Dessinée dans l'image de la bulle (`DfmmMessagingService.icone`) ; Android prend celle du raccourci de conversation, mise à jour en même temps. Nombre calculé par la base (`disc_non_lus`, migration 0094, même calcul que la liste des discussions), envoyé par `rappels` (`nombre`) ; jamais le contenu.
- Discussion lue dans la bulle ou l'application : `bulleLue` (`js/app.js`) appelle le module `DfmmBulle`, `lue { tag, reste }` ; sans bulle affichée, la notification lue est retirée (partie de l'étape 3).
- Groupes réservés : une seule bulle, total de ces groupes. Clans : pas de notification de discussion (inchangé).
- Limite : application en arrière-plan, Android peut freiner les changements d'image après une dizaine de messages ; l'ouverture de l'application remet à zéro.
- **Essai** : bulle affichée et fermée, faire écrire deux messages : « 1 » puis « 2 » (2 minutes au plus). Ouvrir la bulle, la refermer : la pastille disparaît.

## Petit rond : vérifié le 22/12/2026

C'est la marque de l'application, posée par Android sur toute bulle de discussion ; aucun réglage public ne l'enlève. **Décision de Katana (22/12/2026) : laissé pour le moment.** Deux contournements possibles plus tard : (a) icône générale de l'application transparente (celle de l'écran d'accueil resterait le maki, mais l'icône serait vide dans les Paramètres et à l'installation ; résultat selon la marque, à essayer) ; (b) bulle dessinée par l'application, comme les anciennes de Messenger (forme libre, mais autorisation « Superposition aux autres applications » et session dédiée).

## Constat (code du 22/12/2026)

- Bulle carrée : icône adaptative (`createWithAdaptiveBitmap`), sans doute découpée selon la forme d'icônes du téléphone. À confirmer par un essai.
- Petit rond en bas à droite : très probablement l'icône de l'application ajoutée par Android ; peut-être impossible à retirer. Ne rien promettre.
- Texte fixe, écrit par `rappels_dus()` (0078) ; seul le dernier message non lu de chaque sujet part (`distinct on (id, sujet)`), au passage de la tâche de chaque minute.
- Toutes les discussions réservées, clans compris, partagent le sujet `discussions` : une seule notification, une seule bulle, qui ouvre la liste.
- Dans la bulle, la discussion est relue toutes les 8 secondes (`setInterval(diRelire, 8000)`).

## Étapes

| N° | Étape | Contenu | Statut |
|---|---|---|---|
| 1 | Apparence et son | Bulle carrée et logo gardés ; petit rond ; sonnerie. Natif seulement, sans migration. | Code de la sonnerie prêt ; pastille rouge et sonnerie essayées avec succès le 22/12/2026 |
| 2 | Vrai message | Auteur, photo de profil, début du texte, derniers messages non lus ; une bulle par discussion réservée ; case « Afficher le texte des messages » (par appareil) ; version sans texte sur l'écran verrouillé. Migration, fonction `rappels`, natif, chapitre 13. | À faire après l'étape 1 (textes validés) |
| 3 | Rapidité | Alerte dès l'envoi au lieu d'une fois par minute (la tâche reste en secours, jamais deux fois le même message) ; notification effacée quand la discussion est lue. | Codé le 22/12/2026 (migration 0095), à essayer |
| 4 | Intérieur de la bulle | Design d'après les propositions de ChatGPT, messages affichés tout de suite (Realtime). | Attend les propositions |

Ordre conseillé : étape 1 après l'audit de l'application du 24/12/2026 ([plan](AUDIT-PLAN.md)), pour ne pas modifier le même code en même temps.

Règles : la fonction n'envoie un message qu'à un membre qui a encore accès à la discussion au moment de l'envoi ; texte masqué = le texte ne part pas chez Google ; un APK plus ancien doit continuer à afficher la notification actuelle. Après chaque étape : essai de 5 minutes de Katana.

**Plus tard** : répondre depuis la notification, « En train d'écrire… », messages privés.

**Katana fournit** : trois captures de Messenger (notification, bulle fermée, bulle ouverte) et les propositions de design de ChatGPT (étape 4).

## Textes du chapitre 13 — validés mot pour mot par Katana le 22/12/2026

À ajouter tels quels, sans retirer de texte existant, à la mise en ligne de l'étape 2 (pas avant). Tout changement de mot demande une nouvelle validation.

**« Ce qui est gardé »**, nouvelle ligne après « Rappels sur le téléphone » :

> **Notifications des discussions dans l’application Android** : si vous les activez, elles affichent le nom de gamer de l’auteur, sa photo de profil et le début de son message. Sur l’écran verrouillé, seul « Nouveau message » apparaît. Vous pouvez masquer le texte des messages dans « Réglage notifications ».

**« Qui peut les voir »**, nouvelle ligne après « Les services techniques » :

> **Google** transmet les notifications de l’application Android. Le nom de l’auteur et le début du message passent donc par son service. Si vous masquez le texte des messages, il n’est pas envoyé à Google pour vos notifications. Un message supprimé dans une discussion peut rester visible dans une notification déjà reçue.

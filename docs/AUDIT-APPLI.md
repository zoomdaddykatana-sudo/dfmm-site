# Audit de l'application Android DFMM (23/12/2026)

Audit seulement, demandé par Katana : **rien n'a été corrigé**. Plan suivi : [`AUDIT-PLAN.md`](AUDIT-PLAN.md), sections 2, 3, 5 et 6.
Version contrôlée : APK signé **1.0.666** (dernière Release) et site en ligne du 23/12/2026.

## État des corrections (24/12/2026)

- **Lot 1 fait** (PR 426) : n° 4, 6, 8, 10, 14, 21, et la partie du n° 3 qui dépend du site.
- **Lot 2 fait** : n° 1, 2, 3, 5, 7, 9, 12 et 13, avec un essai pour chacun ; dans l'APK signé construit après cette date.
- Reste : lot 3 (essais de Katana, test pilote), lot 4 (publication), puis n° 11, 15 et remarques.
- Le reste de ce rapport décrit l'application **avant** les corrections.

## Résumé

- **Application pas encore prête à publier.** Aucun problème critique, 4 élevés, 4 moyens, 7 faibles, 7 remarques.
- Sur un téléphone à jour, l'application marche bien : démarrage, connexion, hors connexion, bulles et mise à jour réelle essayés sur émulateur.
- À corriger avant de publier : le bouton Retour ferme l'application ; écran noir si le moteur web du téléphone est ancien ; fichiers « téléchargés » qui n'existent pas, dont la sauvegarde de l'administration ; un point de sécurité élevé (document privé).
- **En attendant : faire la sauvegarde hebdomadaire sur le site, jamais dans l'application.**
- Un nouvel APK signé sera nécessaire après les corrections.
- Restent à essayer sur de vrais téléphones : notifications, bulle à l'arrivée d'un message, voix du briefing.

## Avancement

| Bloc | Sujet | État |
|---|---|---|
| A1 | Départ et essais automatiques | fait |
| A2 | Construction et signature | fait |
| A3 | Mise à jour sans réinstaller | fait |
| A4 | Hors connexion et connexion gardée | fait |
| A5 | Notifications Firebase | fait, sauf réception sur un vrai téléphone |
| A6 | Bulles | fait, sauf bulle réelle avec Firebase |
| A7 | Module natif et sécurité | fait |
| A8 | « Mon téléphone » | fait, sauf comparaison sur vrais téléphones |
| A9 | Émulateur | fait : Android 13 en entier ; 14 et 16 en partie (émulateur arrêté) ; 8, 10 et 11 limités par l'écran noir (n° 2) |
| A10 | Vitesse et poids | fait |
| A11 | Page d'aide et publication | fait |

## Problèmes

Gravité : Critique, Élevée, Moyenne, Faible, Info. Effort : S (moins d'une heure), M (une session), L (plusieurs sessions). « APK » : nouvel APK signé nécessaire.

### Élevée

**1. Bouton Retour d'Android : il ferme l'application** (Élevée, effort M, APK : oui)
- Où : `app-android/package.json` (module `@capacitor/app` absent), aucun code natif pour Retour. Le site, lui, compte sur Retour (`popstate` dans `js/app.js` : clans, briefing, traceur).
- Pour le joueur : après avoir ouvert plusieurs pages ou une fenêtre, Retour quitte l'application au lieu de revenir à la page d'avant. Dans le briefing ou le traceur, la question « travail non enregistré » n'est jamais posée.
- Preuve : émulateurs Android 11, 13 et 16 : Agenda puis Classements ouverts, une pression sur Retour, l'écran d'accueil du téléphone s'affiche. Même résultat depuis la recherche (premier Retour : clavier, deuxième : sortie). Pour le briefing et le traceur : lu dans le code, à confirmer sur téléphone.
- Correction : gérer Retour dans l'application (page précédente s'il y en a une, sinon passage en arrière-plan), bulles comprises, avec un essai automatique.

**2. Écran noir si le moteur web du téléphone est ancien** (Élevée, effort M, APK : oui)
- Où : `js/app.js`, `demarrer()` (première ligne, `replaceChildren`, moteur 86 ou plus) ; ailleurs `Object.hasOwn` (93) et `?.` (80). Aucun `minWebViewVersion` ni page d'erreur dans la configuration Capacitor.
- Pour le joueur : écran noir pour toujours, sans message. Le moteur web (« Android System WebView » ou Chrome) se met à jour par le Play Store ; un téléphone sans Play Store, sans place ou jamais mis à jour est concerné. La page `#appli` promet « Android 8 ou plus récent ». La mise à jour sans réinstaller ne peut pas réparer ces téléphones, car elle dépend du même code.
- Preuve : émulateurs avec leur moteur d'origine, APK d'essai et APK signé 1.0.666 : Android 8 (moteur 69) et Android 10 (74) `SyntaxError: Unexpected token`, Android 11 (83) `replaceChildren is not a function` ; captures noires à chaque ouverture. Avec un moteur récent (109, 113, 133), tout s'affiche. Nombre de joueurs concernés : inconnu.
- Correction : choisir un moteur minimum, remplacer les quelques fonctions trop récentes, et afficher un message en français (« Mets à jour Android System WebView et Chrome ») au lieu de l'écran noir. À signaler aussi à l'audit du site (vieux Chrome).

**3. Fichiers « téléchargés » qui n'existent pas** (Élevée pour Katana, effort M, APK : oui)
- Où : `js/app.js` lignes 4123 à 4127 (sauvegarde de l'administration), 6729 à 6733 (fichier agenda), 6418 (tableau des disponibilités), 11847 (image du briefing). Capacitor n'a aucun gestionnaire de téléchargement.
- Ce qui arrive : le bouton annonce un fichier, mais rien n'est enregistré sur le téléphone. **Le plus grave est la sauvegarde hebdomadaire** : le site écrit « Sauvegarde complète téléchargée » au journal et remet la date à jour, sans aucun fichier.
- Preuve : émulateurs Android 13 et 14 : un fichier demandé exactement comme le fait la sauvegarde n'existe ensuite nulle part sur le téléphone. Les boutons eux-mêmes n'ont pas été touchés (sauvegarde réservée à Katana), leur code est identique.
- Correction : dans l'application, écrire le fichier avec le module Filesystem puis ouvrir le partage d'Android ; ne noter la sauvegarde au journal qu'après l'écriture réussie. En attendant : **faire la sauvegarde sur le site, jamais dans l'application**.

**4. Point de sécurité, voir Drive (S1)** (Élevée, effort S à M, APK : non)

### Moyenne

**5. Une mise à jour défectueuse ne peut pas être annulée** (Moyenne, effort M, APK : oui)
- Où : `app-android/natif/Secours.java:30` (`dossierComplet` contrôle trois fichiers, pas `js/app.js`) ; `js/app.js:7304` (`apkDemarrage`).
- Pour le joueur : si une version publiée plante au démarrage, ou si `app.js` manque dans le dossier de mise à jour, l'écran reste noir à chaque ouverture ; il faut réinstaller l'application.
- Preuve : émulateur Android 13, APK signé 1.0.666 : mise à jour réelle installée, puis `js/app.js` retiré de son dossier : écran noir, encore noir à la deuxième ouverture, dossier toujours utilisé. Avec `index.html` retiré, le secours marche. Aucun cas réel connu.
- Correction : l'application confirme « démarrage réussi » ; sans cette confirmation à l'ouverture suivante, le code natif revient à la copie de l'APK.

**6. Le lien de téléchargement mène encore à l'APK d'essai** (Moyenne, effort S, APK : non)
- Où : réglage `apk_lien` (lu, non modifié) ; `apk_annonce` est bien à non.
- Pour le joueur : si l'annonce était allumée maintenant, il installerait l'essai, sans notifications, impossible à remplacer par la version signée sans désinstaller.
- Preuve : valeur lue dans `parametres` ; certificats différents ; agent `DFMMFCM` absent de l'essai.
- Correction : remettre `apk_lien` sur `releases/latest/download/DFMM-Community.apk` **avant** `apk_annonce` à oui (déjà prévu, fiche, section 20).

**7. Point de sécurité, voir Drive (S2)** (Moyenne, effort S, APK : oui)

**8. Point de sécurité, voir Drive (S3)** (Moyenne, effort S, APK : non)

### Faible

**9. Barres blanches en haut et en bas** (Faible, effort S, APK : oui)
- Où : thème Android de l'application (modèle Capacitor `DayNight`), `app-android/preparer.sh`.
- Pour le joueur : téléphone en mode clair = barre d'état et barre de navigation blanches autour d'une application noire. En mode sombre, elles sont gris foncé.
- Preuve : captures Android 8 à 16. Correction : barres noires et icônes claires fixées dans le thème.

**10. Grande police : menu du bas illisible** (Faible, effort S, APK : non)
- Où : menu du bas (`index.html`). L'application suit la taille de police du téléphone, contrairement à Chrome.
- Pour le joueur : police à 130 % = « Mon compte » passe sur deux lignes et sort de l'écran ; à 200 %, les noms se recouvrent. Le reste de l'accueil reste lisible.
- Preuve : captures Android 13. Correction : limiter la taille de ces cinq noms.

**11. Notification perdue si Google ne répond pas** (Faible, effort M, APK : non, à confirmer)
- Où : `supabase/functions/rappels/index.ts` : les messages sont pris avant l'envoi et un échec de Firebase (jeton refusé, erreur 5xx) n'est pas repris.
- Pour le joueur : une alerte peut manquer ; le message reste visible dans l'application.
- Preuve : lecture du code ; aucun échec enregistré aujourd'hui. Correction : reprendre une ou deux fois les envois ratés.

**12. Retour à l'ancienne copie de l'APK sans vraie panne** (Faible, effort S, APK : oui, à confirmer)
- Où : `app-android/natif/Secours.java:66`. Une page absente de l'application (par exemple `e/<n°>.html`) ou une bulle restée sur l'ancien dossier peut faire oublier la mise à jour installée, qui est ensuite retéléchargée.
- Preuve : lecture du code. Correction : ne réagir que si la page de départ manque.

**13. Mauvaise page au retour après une notification** (Faible, effort S, APK : oui, à confirmer)
- Où : ouverture de l'application par Capacitor. Si Android a fermé l'application en arrière-plan, l'ancienne notification peut être rejouée et ouvrir sa page.
- Preuve : lecture du code ; l'essai sur émulateur n'a rien donné d'exploitable. Correction : oublier la notification une fois traitée.

**14. Point de sécurité, voir Drive (S4)** (Faible, effort S, APK : non)

**15. Point de sécurité, voir Drive (S5)** (Faible, effort L)

### Info

- **16.** Téléphone sans aucun moteur web : message en anglais « This app requires a WebView to work » (Android 8 sans WebView). Rare.
- **17.** Première ouverture sans Internet : au retour du réseau, la recherche de mise à jour attend l'ouverture suivante (ou 30 minutes).
- **18.** Les liens des e-mails (confirmation, mot de passe) s'ouvrent dans Chrome, pas dans l'application. Cela marche.
- **19.** Briefing : la voix se coupe probablement quand l'application passe en arrière-plan (aucun service pour la garder), à confirmer sur téléphone.
- **20.** Construction : `setup-java@v4` annoncé comme bientôt abandonné par GitHub ; petites mises à jour de Capacitor disponibles (0 faille connue).
- **21.** Texte des rappels, `js/app.js:6657` : « match du mercredi ou du **samedi** », alors que les matchs sont le mercredi et le dimanche. Écran commun, à transmettre à l'audit du site.
- **22.** Les APK signés sont déjà téléchargeables par toute personne qui a l'adresse des Releases, même avec `apk_annonce` à non.

## Ce qui va bien

- **Essais automatiques**, au début et à la fin : 43 essais de calcul et 9 séries d'écrans (293 étapes), tous réussis.
- **Signature** : même certificat sur 1.0.602, 1.0.604 et 1.0.666, numéros de version croissants, APK signé de 4,3 Mo. Le lien fixe de téléchargement donne bien 1.0.666. Aucun secret trouvé dans l'APK ni dans les journaux de construction. Permissions limitées à l'utile.
- **Mise à jour sans réinstaller** : essayée pour de vrai avec l'APK signé (Android 13), 157 fichiers installés et utilisés à la troisième ouverture. Chaque fichier est contrôlé par son empreinte. Une page de départ manquante ramène à la copie de l'APK.
- **Hors connexion** : premier lancement sans Internet lisible, avec le bandeau « Hors connexion » et sa date ; les copies privées sont effacées à la déconnexion.
- **Android récent** : recherche avec clavier, lien externe ouvert dans Chrome, choix d'image, demande et refus du micro, bulle ouverte puis fermée. Aucun plantage relevé.
- **Notifications** : aucun échec enregistré (un seul téléphone abonné par l'application à ce jour), aucun contenu privé dans le texte.
- **« Mon téléphone »** : lecture correcte sur cinq versions d'Android, puce inconnue annoncée sans note inventée, rien d'envoyé sans la case.
- **Page d'aide** : étapes complètes, message pour Android 7 et moins, étape Google de 2027 présente. `apk_annonce` est à non.

## Vitesse et poids

- Mesures sur émulateur, plus lent qu'un vrai téléphone : ouverture 1 à 2,7 s, première page visible environ 3 s, mémoire 95 à 120 Mo.
- Contenu du site : 3,6 Mo pour 154 fichiers. `app.js` pèse 267 Ko compressé et il est retéléchargé en entier à presque chaque mise à jour : acceptable, à surveiller.

## Non vérifié

| Quoi | Pourquoi |
|---|---|
| Réception d'une notification, son, vibreur, pastille | Interdiction de notifier un vrai joueur ; émulateur sans compte Firebase d'essai |
| Bulle ouverte par un vrai message | Même raison (bulle ouverte par le bouton : vérifiée) |
| Téléphones Xiaomi, Tecno, Infinix, Samsung (économie de batterie) | Aucun appareil réel |
| Voix du briefing dans l'application | Il faut une vraie séance |
| Affichage en paysage | Capture prise pendant la rotation, moitié droite noire : à regarder sur un téléphone |
| Reprise après une ancienne notification (n° 13) | Résultat vide sur émulateur |
| Android 14 et 16 jusqu'au bout | L'émulateur s'est arrêté ou bloqué ; trois séries d'essais faites |
| Fiabilité des notes de « Mon téléphone » | Notes estimées, jamais mesurées |

## Questions pour Katana

1. As-tu déjà fait la sauvegarde hebdomadaire **depuis l'application** ? Si oui, ces sauvegardes n'existent pas. Conseillé : en refaire une sur le site.
2. Téléphones au moteur web ancien : adapter le code et afficher un message pour les plus vieux, ou seulement le message ? **Conseillé : les deux.**
3. Retour depuis l'accueil : quitter tout de suite ou demander « Appuie encore pour quitter » ? **Conseillé : quitter tout de suite**, comme la plupart des applications.
4. Test pilote avec l'APK signé au lieu de l'APK d'essai ? **Conseillé : oui**, après les lots 1 et 2.
5. Retirer l'APK d'essai des Releases ? **Conseillé : oui.**

**Réponses de Katana (24/12/2026)** : 1. jamais fait dans l'application ; 2. les deux ; 3. deux appuis en moins de 5 secondes sur l'accueil pour quitter, ouvrir une autre page remet le compte à zéro ; 4, 5 et 6. oui.

## Plan de correction

| Lot | Contenu | Effort | Nouvel APK |
|---|---|---|---|
| 1. Site, sans nouvel APK | n° 4, 6, 8, 10, 14 et 21 ; empêcher la sauvegarde dans l'application en attendant le lot 2 (n° 3) | M | non |
| 2. Application | n° 1, 2, 3, 5, 7, 9, 12 et 13, chacun avec son essai | L | **oui, un seul** |
| 3. Vérification | émulateur de nouveau, puis essais sur téléphone de Katana et test pilote (5 à 10 membres) | M | non |
| 4. Publication | `apk_lien`, puis `apk_annonce`, affiche et annonce (fiche, section 20) | S | non |
| Plus tard | n° 11, 15 et remarques | M à L | selon le cas |

## Conclusion

**L'application n'est pas prête à publier.** Sa base est solide, mais le bouton Retour gênerait tous les joueurs dès le premier jour, et ceux dont le moteur web est ancien n'auraient qu'un écran noir. Elle le sera après les lots 1 et 2, un nouvel APK signé et les essais du lot 3.

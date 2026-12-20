# Notifications de l'application Android (Firebase) — guide pour Katana

Session 8 du projet d'application (20/12/2026). Durée : environ 20 minutes, sur l'**ordinateur** (Chrome), connecté au **compte Google de DFMM**. Firebase est gratuit pour les notifications.

Il faut créer un projet Firebase, puis placer **deux secrets** : un fichier pour l'APK (dans GitHub) et une clé pour l'envoi (dans Supabase). Rien ne va dans le dépôt ni dans le chat.

---

## Étape 1 — Créer le projet Firebase

1. Ouvre **https://console.firebase.google.com/**
2. Clique sur **Créer un projet** (ou **Commencer avec un projet Firebase**).
3. Nom du projet : `DFMM Community`. Accepte les conditions, **Continuer**.
4. Google Analytics : **désactive-le** (inutile), puis **Créer le projet**. Attends, puis **Continuer**.

**Résultat attendu** : la page d'accueil du projet « DFMM Community ».

## Étape 2 — Ajouter l'application Android et télécharger son fichier

1. Sur l'accueil du projet, clique sur l'icône **Android** (robot vert) « Ajouter une application ».
2. **Nom du package Android** : `mg.dfmm.community` (exactement, sans espace). Surnom : `DFMM Community`. Laisse le reste vide.
3. Clique sur **Enregistrer l'application**.
4. Clique sur **Télécharger google-services.json**. Le fichier arrive dans **Téléchargements**.
5. Clique sur **Suivant**, **Suivant**, puis **Accéder à la console** (ignore les instructions pour développeurs).

**Résultat attendu** : un fichier `google-services.json` dans Téléchargements.

## Étape 3 — Secret GitHub pour l'APK

1. Ouvre le fichier `google-services.json` avec le **Bloc-notes** (clic droit > **Ouvrir avec** > **Bloc-notes**).
2. **Ctrl + A** puis **Ctrl + C** (tout copier).
3. Va sur **https://github.com/zoomdaddykatana-sudo/dfmm-site/settings/secrets/actions**
4. Clique sur **New repository secret**. Name : `FIREBASE_GOOGLE_SERVICES`. Secret : **Ctrl + V**. Clique sur **Add secret**.

**Résultat attendu** : `FIREBASE_GOOGLE_SERVICES` apparaît dans la liste, à côté de `APK_CLE`.

## Étape 4 — Clé d'envoi pour Supabase

1. Dans Firebase, clique sur la **roue dentée** en haut à gauche (à côté de « Vue d'ensemble du projet ») > **Paramètres du projet**.
2. Onglet **Comptes de service**. Clique sur **Générer une nouvelle clé privée**, puis **Générer la clé**.
3. Un fichier `dfmm-community-….json` arrive dans Téléchargements. **C'est un secret** : ne l'envoie à personne.
4. Ouvre-le avec le **Bloc-notes**, **Ctrl + A**, **Ctrl + C**.
5. Va sur **https://supabase.com/dashboard/project/ijpbplzbjohfrqwnvrqv/functions/secrets**
6. Dans **Add new secret** : Name `FCM_COMPTE_SERVICE`, Value **Ctrl + V**. Clique sur **Save**.
7. **Supprime** ensuite les deux fichiers de Téléchargements (et vide la corbeille).

**Résultat attendu** : `FCM_COMPTE_SERVICE` apparaît dans la liste des secrets, à côté de `VOLSEVER_API_KEY`.

## Étape 5 — Construire l'APK et essayer

1. GitHub > **Actions** > **APK d'essai** > **Run workflow** (branche main) > **Run workflow**. Attends la coche verte (environ 10 min). Dans le journal, l'étape « Préparer le projet Android » doit dire : **« Firebase : notifications activées dans l'APK. »**
2. Sur ton téléphone : désinstalle l'ancienne application DFMM, puis installe l'APK d'essai (lien de la fiche, section 7).
3. Ouvre l'application, connecte-toi, **Mon compte** > **Notifications** > **Réglage notifications** > **Recevoir les rappels**. Android demande l'autorisation : **Autoriser**.
4. Touche **Envoyer un essai**, puis **ferme l'application**.

**Résultat attendu** : dans les 2 minutes, une notification « DFMM Community » avec le petit maki. En la touchant, l'application s'ouvre.

Note ce qui se passe à chaque point (OK, ou ce que tu vois) et dis-le à Claude.

Pour la version signée (« APK DFMM (version signée) »), rien de plus à faire : elle prend le même secret.

## Étape 6 — Bulles de discussion (Android 11 et plus)

Suivre l'« Essai de Katana » de la fiche `docs/appdroid-dfmm.md`, section 14 (environ 10 min).

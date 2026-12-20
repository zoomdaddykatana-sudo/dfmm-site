# Clé définitive de l'application Android DFMM — guide pour Katana

Session 6 du projet d'application (20/12/2026). Durée : environ 20 minutes, sur l'**ordinateur Windows 11**.

**Pourquoi cette clé est précieuse** : chaque version de l'application est signée avec elle. Android n'accepte une mise à jour que si elle porte la même signature. **Clé perdue = tous les joueurs doivent désinstaller puis réinstaller l'application.** Elle ne va jamais dans le dépôt, ni dans le chat, ni sur le Drive DFMM.

Il faut : le fichier de la clé et son mot de passe. Tu en gardes une copie sur ton **Google Drive personnel** et le mot de passe **sur papier**.

---

## Étape 1 — Installer Java (une seule fois)

1. Sur l'ordinateur, ouvre Chrome et va sur **https://adoptium.net/fr/temurin/releases/**
2. Choisis : Système d'exploitation **Windows**, Architecture **x64**, Type de paquet **JDK**, Version **21 - LTS**.
3. Clique sur le fichier **.msi** pour le télécharger, puis ouvre-le.
4. Clique sur **Suivant** à chaque écran, puis **Installer**, puis **Terminer**.

**Résultat attendu** : l'installation se termine sans message d'erreur.

## Étape 2 — Créer le dossier de la clé

1. Ouvre l'**Explorateur de fichiers** (icône dossier jaune dans la barre des tâches).
2. Clique sur **Ce PC**, puis double-clique sur **Disque local (C:)**.
3. Clic droit dans un espace vide > **Nouveau** > **Dossier**. Nomme-le exactement : `DFMM-cle`

**Résultat attendu** : un dossier `C:\DFMM-cle` vide.

## Étape 3 — Choisir le mot de passe

- Au moins **12 caractères**, seulement des **lettres sans accent et des chiffres** (pas d'espace, pas de symbole : plus simple à recopier).
- **Écris-le sur papier** tout de suite et range ce papier avec tes codes de secours.

## Étape 4 — Créer la clé

1. Clique sur le bouton **Démarrer** de Windows, tape `PowerShell`, clique sur **Windows PowerShell**.
2. Copie cette ligne, colle-la dans la fenêtre bleue (clic droit pour coller) et appuie sur **Entrée** :

```
cd C:\DFMM-cle
```

3. Puis copie, colle et appuie sur **Entrée** :

```
keytool -genkeypair -v -storetype PKCS12 -keystore dfmm-community.p12 -alias dfmm -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=DFMM Community, O=DFMM Community, C=MG"
```

4. PowerShell demande le mot de passe (« Enter keystore password ») : tape ton mot de passe et appuie sur **Entrée**. **Rien ne s'affiche pendant que tu tapes : c'est normal.**
5. Il le redemande (« Re-enter new password ») : retape-le, **Entrée**.

**Résultat attendu** : quelques secondes plus tard, une ligne qui se termine par `dfmm-community.p12`, et le fichier `dfmm-community.p12` apparaît dans `C:\DFMM-cle`.

Si PowerShell répond « keytool n'est pas reconnu » : ferme PowerShell, rouvre-le (étape 4.1) et recommence. Si cela continue, redémarre l'ordinateur.

## Étape 5 — Copie de secours sur ton Google Drive personnel

1. Dans Chrome, ouvre **https://drive.google.com** avec ton **compte Google personnel** (pas le compte du Drive DFMM).
2. Clique sur **+ Nouveau** > **Nouveau dossier**, nomme-le `Clé Android DFMM - ne pas partager`, **Créer**.
3. Ouvre ce dossier, clique sur **+ Nouveau** > **Importer un fichier**, choisis `C:\DFMM-cle\dfmm-community.p12`.

**Résultat attendu** : le fichier `dfmm-community.p12` est dans ce dossier. Ne le partage avec personne. Le mot de passe reste **sur papier**, jamais à côté du fichier.

## Étape 6 — Copier la clé pour GitHub

Dans PowerShell, copie, colle et appuie sur **Entrée** :

```
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\DFMM-cle\dfmm-community.p12")) | Set-Clipboard
```

**Résultat attendu** : rien ne s'affiche, mais la clé (un long texte) est maintenant dans le presse-papiers. Ne la colle nulle part ailleurs qu'à l'étape 7.

## Étape 7 — Placer les deux secrets dans GitHub

1. Dans Chrome, ouvre **https://github.com/zoomdaddykatana-sudo/dfmm-site/settings/secrets/actions**
2. Clique sur le bouton vert **New repository secret**.
3. **Name** : `APK_CLE` — **Secret** : clic dans la case puis **Ctrl + V** — clique sur **Add secret**.
4. Clique encore sur **New repository secret**.
5. **Name** : `APK_CLE_MOT_DE_PASSE` — **Secret** : tape ton mot de passe — **Add secret**.

**Résultat attendu** : la liste « Repository secrets » montre `APK_CLE` et `APK_CLE_MOT_DE_PASSE` (GitHub ne remontre jamais leur contenu, c'est normal).

## Étape 8 — Vider le presse-papiers

Appuie sur **Windows + V**, puis clique sur **Effacer tout** (si la fenêtre de l'historique s'ouvre). Sinon, copie n'importe quel mot pour remplacer la clé.

## Étape 9 — Construire le premier APK signé

1. Ouvre **https://github.com/zoomdaddykatana-sudo/dfmm-site/actions/workflows/apk.yml**
2. Clique sur **Run workflow** (à droite), laisse **Branch: main**, clique sur le bouton vert **Run workflow**.
3. Attends environ **5 minutes** : la ligne passe au **rond vert coché**.

**Résultat attendu** : la page **Releases** du dépôt montre « Application Android DFMM Community 1.0.… » avec le fichier `DFMM-Community.apk`.

Lien fixe, toujours la dernière version : **https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/latest/download/DFMM-Community.apk**

Si la ligne devient **rouge** : clique dessus et envoie une capture à Claude. Le message « Secrets … absents » veut dire que l'étape 7 n'est pas faite.

## Étape 10 — Installer sur ton téléphone

1. **Désinstalle d'abord l'application d'essai** (appui long sur l'icône DFMM > Désinstaller) : l'essai et la version signée n'ont pas la même signature, Android refuse de mettre l'une sur l'autre.
2. Ouvre le lien fixe ci-dessus dans **Chrome** sur le téléphone, télécharge, puis installe (autorise « sources inconnues » si Android le demande).
3. Ouvre l'application, coupe le Wi-Fi et les données mobiles, ferme et rouvre l'application : l'accueil, les classements et l'agenda doivent s'afficher avec le bandeau « Hors connexion · informations du … ».

Ensuite, dis à Claude : « clé faite, APK signé installé » (et ce que tu as vu à l'étape 10.3).

## À ne jamais faire

- Envoyer le fichier `.p12` ou le mot de passe par Messenger, e-mail ou dans le chat de Claude.
- Recréer une clé « pour voir » une fois des joueurs équipés : ce serait une autre signature.
- Supprimer la copie du Drive personnel. Tu peux supprimer `C:\DFMM-cle` de l'ordinateur une fois l'étape 9 réussie, si tu veux.

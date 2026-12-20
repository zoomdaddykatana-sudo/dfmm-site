#!/usr/bin/env bash
# Application Android DFMM : prépare le projet Android à partir du site (session 2, complété en session 6).
# Lancé par GitHub Actions (« APK d'essai » et « APK DFMM (version signée) ») depuis le dossier app-android, après « npm ci ».
# Facultatif : APK_VERSION_CODE (nombre entier qui augmente à chaque version) et APK_VERSION_NOM (texte montré au joueur).
# Le dossier android/ n'est pas gardé dans le dépôt : il est recréé à chaque construction.
set -euo pipefail
cd "$(dirname "$0")"
TERSER_VERSION="${TERSER_VERSION:?Version de Terser manquante}"

# 1. Copie du site, comme pour GitHub Pages (mêmes fichiers exclus, mêmes scripts compactés).
#    Elle est rangée dans www/dfmm-site/ : dans l'application, l'adresse est alors exactement
#    celle du site (https://zoomdaddykatana-sudo.github.io/dfmm-site/), servie depuis le téléphone.
#    Les fonctions Supabase acceptent donc l'application sans changement, et les liens envoyés
#    par e-mail (mot de passe, confirmation) pointent vers le vrai site.
rm -rf www && mkdir -p www/dfmm-site
git -C .. archive HEAD -- . ':(exclude).*' ':(exclude)supabase' ':(exclude)tests' \
  ':(exclude)docs' ':(exclude)outils' ':(exclude)*.md' ':(exclude)app-android' \
  ':(exclude)cartes/tacforcehub/*.webp' ':(exclude)icons/og-*' | tar -x -C www/dfmm-site
bash ../outils/compacter.sh www/dfmm-site "$TERSER_VERSION"
# Session 7 : liste des fichiers et leurs empreintes (même calcul qu'à la publication du site, avant la retouche
# de la CSP ci-dessous) : l'application la compare à celle du site pour se mettre à jour sans réinstaller.
node ../outils/version-appli.mjs www/dfmm-site
# Taille (session 6, contrainte 13) : les fonds de cartes du briefing (10 Mo) et les images de partage Facebook
# restent hors de l'APK. L'application lit les fonds en ligne sur GitHub (BR_FONDS, js/app.js) : on l'autorise
# dans la CSP de la copie embarquée seulement (le site garde la sienne).
sed -i 's#img-src '"'"'self'"'"' data: blob:#& https://raw.githubusercontent.com#' www/dfmm-site/index.html
grep -q "img-src 'self' data: blob: https://raw.githubusercontent.com" www/dfmm-site/index.html
# Premier lancement sans Internet (contrainte 10) : lectures publiques du jour de la construction.
node ../outils/donnees-embarquees.mjs www/dfmm-site/donnees-embarquees.json ..
# Page de départ : renvoie tout de suite vers le site (sans script, rien à autoriser).
cat > www/index.html <<'HTML'
<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>DFMM Community</title>
<meta http-equiv="refresh" content="0;url=dfmm-site/index.html">
<style>html,body{background:#000;margin:0}</style></head><body></body></html>
HTML

# 2. Projet Android tiré du modèle de Capacitor.
# Session 7 : le numéro de l'APK (versionCode) est ajouté à l'agent du navigateur (« DFMMAndroid/123 ») :
# js/app.js sait ainsi si l'APK est trop ancien pour une version du site (version-minimale.txt).
if [ -n "${APK_VERSION_CODE:-}" ]; then
  node -e 'const f="capacitor.config.json",c=JSON.parse(require("fs").readFileSync(f));c.appendUserAgent="DFMMAndroid/"+process.argv[1];require("fs").writeFileSync(f,JSON.stringify(c,null,2))' "$APK_VERSION_CODE"
fi
rm -rf android
npx cap add android

# Numéro de version (version signée) : versionCode doit augmenter à chaque APK, sinon Android refuse la mise à jour.
GRADLE=android/app/build.gradle
if [ -n "${APK_VERSION_CODE:-}" ]; then
  sed -i -E "s/versionCode [0-9]+/versionCode ${APK_VERSION_CODE}/; s/versionName \"[^\"]*\"/versionName \"${APK_VERSION_NOM:?Nom de version manquant}\"/" "$GRADLE"
  grep -q "versionCode ${APK_VERSION_CODE}$" "$GRADLE"
fi

# 3. Micro de la salle de briefing : autorisations demandées au joueur par Android.
MANIFESTE=android/app/src/main/AndroidManifest.xml
sed -i 's#</manifest>#    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n</manifest>#' "$MANIFESTE"
grep -q RECORD_AUDIO "$MANIFESTE"

# 4. Icône DFMM (maki sur fond noir pur) à la place de celle de Capacitor.
RES=android/app/src/main/res
# Une seule taille (512 px, dossier xxxhdpi) : Android la réduit pour les autres écrans (session 6 : 2 Mo de moins).
rm -f "$RES"/mipmap-*dpi/ic_launcher*.png
cp ../icons/icone-512.png "$RES/mipmap-xxxhdpi/ic_launcher.png"
cp ../icons/icone-512.png "$RES/mipmap-xxxhdpi/ic_launcher_round.png"
cp ../icons/icone-maskable-512.png "$RES/mipmap-xxxhdpi/ic_launcher_foreground.png"
sed -i 's#<color name="ic_launcher_background">[^<]*</color>#<color name="ic_launcher_background">\#000000</color>#' "$RES/values/ic_launcher_background.xml"
# Démarrage : grand maki centré sur fond noir pur (logo du 15/12/2026), à la place de l'écran de Capacitor.
find "$RES" -name 'splash.png' -delete
mkdir -p "$RES/drawable-nodpi"
cp ../icons/demarrage-512.png "$RES/drawable-nodpi/dfmm_demarrage.png"
cat > "$RES/drawable/splash.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@android:color/black" />
    <item><bitmap android:gravity="center" android:src="@drawable/dfmm_demarrage" /></item>
</layer-list>
XML
# Android 12 et plus : écran de démarrage du système, fond noir pur.
sed -i 's#<item name="android:background">@drawable/splash</item>#&\n        <item name="windowSplashScreenBackground">\#000000</item>#' "$RES/values/styles.xml"
grep -q windowSplashScreenBackground "$RES/values/styles.xml"

# 5. Copie du site dans le projet Android.
npx cap sync android
echo "Projet Android prêt."

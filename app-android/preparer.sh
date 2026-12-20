#!/usr/bin/env bash
# Application Android DFMM, session 2 (APK d'essai) : prépare le projet Android à partir du site.
# Lancé par GitHub Actions (« APK d'essai ») depuis le dossier app-android, après « npm ci ».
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
  ':(exclude)docs' ':(exclude)outils' ':(exclude)*.md' ':(exclude)app-android' | tar -x -C www/dfmm-site
bash ../outils/compacter.sh www/dfmm-site "$TERSER_VERSION"
# Page de départ : renvoie tout de suite vers le site (sans script, rien à autoriser).
cat > www/index.html <<'HTML'
<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>DFMM Community</title>
<meta http-equiv="refresh" content="0;url=dfmm-site/index.html">
<style>html,body{background:#000;margin:0}</style></head><body></body></html>
HTML

# 2. Projet Android tiré du modèle de Capacitor.
rm -rf android
npx cap add android

# 3. Micro de la salle de briefing : autorisations demandées au joueur par Android.
MANIFESTE=android/app/src/main/AndroidManifest.xml
sed -i 's#</manifest>#    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n</manifest>#' "$MANIFESTE"
grep -q RECORD_AUDIO "$MANIFESTE"

# 4. Icône DFMM (maki sur fond noir pur) à la place de celle de Capacitor.
RES=android/app/src/main/res
for d in "$RES"/mipmap-*dpi; do
  cp ../icons/icone-512.png "$d/ic_launcher.png"
  cp ../icons/icone-512.png "$d/ic_launcher_round.png"
  cp ../icons/icone-maskable-512.png "$d/ic_launcher_foreground.png"
done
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

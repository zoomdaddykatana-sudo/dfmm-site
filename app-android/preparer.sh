#!/usr/bin/env bash
# Application Android DFMM : prépare le projet Android à partir du site (session 2, complété en session 6).
# Lancé par GitHub Actions (« APK d'essai » et « APK DFMM (version signée) ») depuis le dossier app-android, après « npm ci ».
# Facultatif : APK_VERSION_CODE (nombre entier qui augmente à chaque version) et APK_VERSION_NOM (texte montré au joueur).
# Le dossier android/ n'est pas gardé dans le dépôt : il est recréé à chaque construction ; le code natif propre à DFMM
# (app-android/natif/) y est recopié.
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
# Session 8 : « DFMMFCM » en plus quand l'APK contient Firebase (notifications) : js/app.js ne propose les notifications
# que dans ce cas (un APK sans Firebase planterait à l'activation).
UA="DFMMAndroid${APK_VERSION_CODE:+/$APK_VERSION_CODE}${FIREBASE_GOOGLE_SERVICES:+ DFMMFCM}"
node -e 'const f="capacitor.config.json",c=JSON.parse(require("fs").readFileSync(f));c.appendUserAgent=process.argv[1];require("fs").writeFileSync(f,JSON.stringify(c,null,2))' "$UA"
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
sed -i 's#</manifest>#    <uses-permission android:name="android.permission.VIBRATE" />\n    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />\n</manifest>#' "$MANIFESTE"
# Outil « Mon téléphone » : Delta Force Mobile déjà installé ? Android 11 et plus ne montre que les paquets déclarés ici
# (liste JEUX de natif/TelephonePlugin.java ; pas de permission « toutes les applications »).
sed -i 's#</manifest>#    <queries>\n        <package android:name="com.proxima.dfm" />\n        <package android:name="com.tencent.tmgp.dfm" />\n    </queries>\n</manifest>#' "$MANIFESTE"
grep -q RECORD_AUDIO "$MANIFESTE"

# 4. Icône DFMM (maki sur fond noir pur) à la place de celle de Capacitor.
RES=android/app/src/main/res
# Une seule taille (512 px, dossier xxxhdpi) : Android la réduit pour les autres écrans (session 6 : 2 Mo de moins).
rm -f "$RES"/mipmap-*dpi/ic_launcher*.png
cp ../icons/icone-512.png "$RES/mipmap-xxxhdpi/ic_launcher.png"
cp ../icons/icone-512.png "$RES/mipmap-xxxhdpi/ic_launcher_round.png"
# Icône adaptative (Android 8 et plus) : le lanceur ne montre que les 72 dp du centre d'un premier plan de 108 dp.
# icone-premier-plan.png (432 px) = l'icône du raccourci du site réduite aux deux tiers et centrée sur fond noir :
# même cadrage que le raccourci, rien de coupé (retour de Katana du 21/12/2026).
cp icone-premier-plan.png "$RES/mipmap-xxxhdpi/ic_launcher_foreground.png"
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

# Barres d'Android noires et icônes claires, même si le téléphone est en mode clair (24/12/2026 ; « SystemBars » dans capacitor.config.json).
STYLES="$RES/values/styles.xml"
sed -i 's#parent="Theme.AppCompat.DayNight.NoActionBar"#parent="Theme.AppCompat.NoActionBar"#; s#<item name="android:background">@null</item>#&\n        <item name="android:windowBackground">@android:color/black</item>\n        <item name="android:statusBarColor">@android:color/black</item>\n        <item name="android:navigationBarColor">@android:color/black</item>\n        <item name="android:windowLightStatusBar">false</item>#' "$STYLES"
grep -q 'parent="Theme.AppCompat.NoActionBar"' "$STYLES" && grep -q windowLightStatusBar "$STYLES"
# Données de l'application gardées sur ce téléphone seulement (24/12/2026).
mkdir -p "$RES/xml"
{
  echo '<?xml version="1.0" encoding="utf-8"?>'
  echo '<data-extraction-rules>'
  for bloc in cloud-backup device-transfer; do
    echo "    <$bloc>"
    for d in root file database sharedpref external device_root device_file device_database device_sharedpref; do echo "        <exclude domain=\"$d\" path=\".\" />"; done
    echo "    </$bloc>"
  done
  echo '</data-extraction-rules>'
} > "$RES/xml/dfmm_donnees.xml"
sed -i 's#android:allowBackup="true"#android:allowBackup="false"\n        android:fullBackupContent="false"\n        android:dataExtractionRules="@xml/dfmm_donnees"#' "$MANIFESTE"
grep -q 'android:allowBackup="false"' "$MANIFESTE" && grep -q dataExtractionRules "$MANIFESTE"

# 5. Notifications (session 8) : Firebase Cloud Messaging. Le fichier google-services.json du projet Firebase vient du
#    secret GitHub FIREBASE_GOOGLE_SERVICES (jamais dans le dépôt) ; le modèle de Capacitor active alors Firebase.
#    Petite icône des notifications : le maki blanc (badge-96), couleur rouge DFMM, canal « dfmm » par défaut.
if [ -n "${FIREBASE_GOOGLE_SERVICES:-}" ]; then
  printf '%s' "$FIREBASE_GOOGLE_SERVICES" > android/app/google-services.json
  node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1]));if(!(j.client||[]).some(c=>c.client_info&&c.client_info.android_client_info&&c.client_info.android_client_info.package_name==="mg.dfmm.community")){console.error("google-services.json : application mg.dfmm.community absente.");process.exit(1)}' android/app/google-services.json
  cat > "$RES/values/dfmm_notifications.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="dfmm_rouge">#E53935</color>
    <string name="dfmm_canal">dfmm</string>
</resources>
XML
  sed -i 's#</application>#    <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_dfmm" />\n        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@color/dfmm_rouge" />\n        <meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="@string/dfmm_canal" />\n    </application>#' "$MANIFESTE"
  grep -q default_notification_channel_id "$MANIFESTE"
  echo "Firebase : notifications activées dans l'APK."
else
  echo "Firebase : secret FIREBASE_GOOGLE_SERVICES absent, APK construit sans notifications."
fi

# 5 bis. Bulles de discussion (session 8 bis) : code natif d'app-android/natif (toujours ajouté, pour que la construction
#    le vérifie même sans Firebase). DfmmMessagingService remplace le service Firebase du module de Capacitor ;
#    BulleActivity est la fenêtre d'une bulle (réglages exigés par Android : allowEmbedded, resizeableActivity, documentLaunchMode).
cp ../icons/badge-96.png "$RES/drawable/ic_stat_dfmm.png"
# Sonnerie des messages (22/12/2026), facultative : un seul fichier son-message.ogg, .mp3 ou .wav dans app-android/.
#    Son empreinte donne le nom du canal (DfmmMessagingService.canal) : remplacer le fichier suffit pour changer de sonnerie.
SONS=()
for ext in ogg mp3 wav; do if [ -f "son-message.$ext" ]; then SONS+=("son-message.$ext"); fi; done
if [ "${#SONS[@]}" -gt 1 ]; then echo "Une seule sonnerie possible : ${SONS[*]}" >&2; exit 1; fi
if [ "${#SONS[@]}" -eq 1 ]; then
  mkdir -p "$RES/raw"
  cp "${SONS[0]}" "$RES/raw/son_message.${SONS[0]##*.}"
  printf '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="dfmm_son_version" translatable="false">s%s</string>\n</resources>\n' \
    "$(sha256sum "${SONS[0]}" | cut -c1-8)" > "$RES/values/dfmm_son.xml"
  echo "Sonnerie des messages : ${SONS[0]}"
fi
# Session 9 : TelephonePlugin (module « DfmmTelephone », lecture du téléphone pour l'outil de compatibilité), enregistré par
#    notre MainActivity, qui remplace celle du modèle de Capacitor.
JAVA=android/app/src/main/java/mg/dfmm/community
cp natif/*.java "$JAVA/"
grep -q 'registerPlugin(TelephonePlugin.class)' "$JAVA/MainActivity.java"
sed -i 's#implementation project(.:capacitor-android.)#&\n    implementation "com.google.firebase:firebase-messaging:25.0.1"#' "$GRADLE"
grep -q 'firebase-messaging:25.0.1' "$GRADLE"
node -e '
const fs = require("fs"), f = process.argv[1];
let m = fs.readFileSync(f, "utf8");
m = m.replace("<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\"",
  "<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\" xmlns:tools=\"http://schemas.android.com/tools\"");
const ajout = `        <service android:name="com.capacitorjs.plugins.pushnotifications.MessagingService" tools:node="remove" />
        <service android:name=".DfmmMessagingService" android:exported="false">
            <intent-filter><action android:name="com.google.firebase.MESSAGING_EVENT" /></intent-filter>
        </service>
        <activity android:name=".BulleActivity" android:exported="false" android:label="DFMM Community"
            android:theme="@style/AppTheme.NoActionBar" android:allowEmbedded="true" android:resizeableActivity="true"
            android:documentLaunchMode="always" android:windowSoftInputMode="adjustResize"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation|density" />
    </application>`;
m = m.replace("</application>", ajout);
fs.writeFileSync(f, m);' "$MANIFESTE"
grep -q 'xmlns:tools' "$MANIFESTE" && grep -q 'BulleActivity' "$MANIFESTE" && grep -q 'tools:node="remove"' "$MANIFESTE"

# 6. Copie du site dans le projet Android.
npx cap sync android
echo "Projet Android prêt."

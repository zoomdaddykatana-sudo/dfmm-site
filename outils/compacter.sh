#!/usr/bin/env bash
set -euo pipefail

# Travailler uniquement sur la copie destinée à GitHub Pages ou à l'APK (jamais sur les sources).
ESBUILD_VERSION='0.28.2'
CIBLE='chrome69'   # moteurs web anciens (24/12/2026) : écriture convertie ici, fonctions absentes ajoutées par js/ancien.js
cd "${1:?Dossier du site manquant}/js"
for fichier in app.js regles.js recherche.js; do
  npx --yes "esbuild@$ESBUILD_VERSION" "$fichier" --target="$CIBLE" --charset=utf8 --log-level=error --outfile="$fichier" --allow-overwrite
  npx --yes "terser@${2:?Version de Terser manquante}" "$fichier" --compress --mangle --output "$fichier"
  node --check "$fichier"
  node -e '
    const code = require("node:fs").readFileSync(process.argv[1], "utf8");
    if (/\beval\s*\(|\bnew\s+Function\b/.test(code)) throw Error("CSP : " + process.argv[1]);
  ' "$fichier"
done
# Bibliothèque Supabase : la source garde l'empreinte officielle (tests/csp.test.js) ; sa copie publiée est convertie de la même
# façon, et l'empreinte écrite dans la page publiée suit.
for fichier in vendor/supabase-*.js; do
  node -e '
    const fs = require("node:fs"), h = f => "sha384-" + require("node:crypto").createHash("sha384").update(fs.readFileSync(f)).digest("base64");
    if (!fs.readFileSync("../index.html", "utf8").includes(h(process.argv[1]))) throw Error("Empreinte de départ différente : " + process.argv[1]);
    fs.writeFileSync(process.argv[1] + ".avant", h(process.argv[1]));
  ' "$fichier"
  npx --yes "esbuild@$ESBUILD_VERSION" "$fichier" --target="$CIBLE" --minify --charset=utf8 --log-level=error --outfile="$fichier" --allow-overwrite
  node --check "$fichier"
  node -e '
    const fs = require("node:fs"), f = process.argv[1], h = "sha384-" + require("node:crypto").createHash("sha384").update(fs.readFileSync(f)).digest("base64");
    const page = fs.readFileSync("../index.html", "utf8"), avant = fs.readFileSync(f + ".avant", "utf8");
    fs.writeFileSync("../index.html", page.split(avant).join(h)); fs.unlinkSync(f + ".avant");
  ' "$fichier"
done
# Contrôle : rien de plus récent que l'écriture de 2019 ne doit rester (sinon écran noir sur un moteur ancien).
for fichier in ancien.js app.js regles.js recherche.js vendor/supabase-*.js; do
  npx --yes "acorn@8.19.2" --ecma2019 --silent "$fichier"
done

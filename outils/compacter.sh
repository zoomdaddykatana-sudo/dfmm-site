#!/usr/bin/env bash
set -euo pipefail

# Travailler uniquement sur la copie destinée à GitHub Pages.
cd "${1:?Dossier du site manquant}/js"
for fichier in app.js regles.js recherche.js; do
  npx --yes "terser@${2:?Version de Terser manquante}" "$fichier" --compress --mangle --output "$fichier"
  node --check "$fichier"
  node -e '
    const code = require("node:fs").readFileSync(process.argv[1], "utf8");
    if (/\beval\s*\(|\bnew\s+Function\b/.test(code)) throw Error("CSP : " + process.argv[1]);
  ' "$fichier"
done

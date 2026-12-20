// Application Android DFMM, session 7 (20/12/2026) : mise à jour sans réinstaller.
// Dresse la liste des fichiers du site utiles à l'application, avec l'empreinte SHA-256 de chacun,
// et l'écrit dans <dossier>/version-appli.json. La « version » est l'empreinte de cette liste :
// elle ne change que si un de ces fichiers change (pas pour les pages e/<n°>.html des événements).
//   node outils/version-appli.mjs <dossier du site compacté> [--copies]
// --copies (publication du site) : chaque fichier est aussi recopié sous appli/<empreinte>.txt (textes)
// ou appli/<empreinte>.bin (images, polices). L'application télécharge ces copies : une adresse qui change
// avec le contenu (jamais une ancienne copie gardée en cache), et jamais lue comme JSON par Android.
// Lancé par .github/workflows/publier-site.yml (avec --copies) et par app-android/preparer.sh (sans).
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const dossier = process.argv[2];
const copies = process.argv.includes('--copies');
if (!dossier) throw Error('Dossier du site manquant');

// Laissés hors de l'application : fonds de cartes et images de partage (lus en ligne, session 6),
// pages des événements (changent toutes les 10 min), fichiers du site seul.
const EXCLUS = [/^e\//, /^appli\//, /^cartes\/tacforcehub\/[^/]+\.webp$/, /^icons\/og-/, /^version-appli\.json$/,
  /^donnees-embarquees\.json$/, /^sw\.js$/, /^sitemap\.xml$/, /^google[^/]*\.html$/];
export const TEXTES = /\.(html|js|css|json|svg|txt|webmanifest|xml)$|^LICENSE$/;

function lister(d, base = '') {
  return readdirSync(join(d, base), { withFileTypes: true }).flatMap(x => {
    const r = base ? base + '/' + x.name : x.name;
    return x.isDirectory() ? lister(d, r) : [r];
  });
}
const noms = lister(dossier).filter(n => !EXCLUS.some(e => e.test(n))).sort();
const fichiers = {};
for (const n of noms) {
  const octets = readFileSync(join(dossier, n));
  fichiers[n] = { h: createHash('sha256').update(octets).digest('hex'), t: statSync(join(dossier, n)).size };
}
if (!fichiers['index.html'] || !fichiers['js/app.js']) throw Error('index.html ou js/app.js absent');
const version = createHash('sha256').update(noms.map(n => n + ' ' + fichiers[n].h).join('\n')).digest('hex').slice(0, 16);
// Plus petit numéro d'APK (versionCode) capable de lancer cette version du site : à relever quand le site
// a besoin d'un nouveau module natif (ex. notifications, session 8). Plus ancien = réinstaller l'APK.
let apkMin = 0;
try { apkMin = parseInt(readFileSync(new URL('../app-android/version-minimale.txt', import.meta.url), 'utf8'), 10) || 0; } catch (e) { /* absent : 0 */ }
writeFileSync(join(dossier, 'version-appli.json'), JSON.stringify({ version, date: new Date().toISOString(), apk_min: apkMin, fichiers }));
if (copies) {
  mkdirSync(join(dossier, 'appli'), { recursive: true });
  for (const n of noms) copyFileSync(join(dossier, n), join(dossier, 'appli', fichiers[n].h + (TEXTES.test(n) ? '.txt' : '.bin')));
}
console.log('version-appli.json : version ' + version + ', ' + noms.length + ' fichiers' + (copies ? ', copies dans appli/' : '') + '.');

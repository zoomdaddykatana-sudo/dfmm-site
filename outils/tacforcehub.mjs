// Zones et phases TacForce Hub (Warfare) → format de la salle de briefing. Suivi : docs/tagforce/NOTES.md.
//   node outils/tacforcehub.mjs <clé> [<clé>…]               convertit, écrit puis vérifie
//   node outils/tacforcehub.mjs --verifier [<clé>…]          compare seulement (sans clé : toutes les cartes du dépôt)
// Écrit cartes/tacforcehub/<clé>.json et, s'ils manquent, les fichiers d'icônes VIDES cartes/icones/<clé>/.
// Rien n'est corrigé : l'ordre, les doublons et les points hors du fond sont gardés. Type inconnu, taille ou fond
// différent = arrêt sans rien écrire. Les icônes de TacForce Hub (markers, vehicles) ne sont jamais reprises.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://tacforcehub.com/';
const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', 'cartes');
const TAILLE = 4096;
const TYPES = { attack: 'verte', defend: 'rouge', neutral: 'grise', objective: 'objectif' };
const PLATEFORMES = ['mobile', 'pc'], VERSION_JEU = 'aurora';

const fichierZones = cle => join(RACINE, 'tacforcehub', cle + '.json');
// Arrondi à 5 décimales sur la valeur exacte ; pile à mi-chemin, vers le chiffre pair (comme la première reprise, 16/12/2026).
const arrondi = px => {
  const v = px / TAILLE, haut = Number(v.toFixed(5));
  const milieu = /^-?\d+\.\d{5}50*$/.test(v.toFixed(60));
  return milieu && Math.round(haut * 1e5) % 2 ? Math.round(haut * 1e5 - Math.sign(v)) / 1e5 : haut;
};
const md5 = octets => createHash('md5').update(octets).digest('hex');
async function lire(chemin) {
  const r = await fetch(SOURCE + chemin);
  if (!r.ok) throw Error(chemin + ' : réponse ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

export function convertir(cle, source) {
  if (source.width !== TAILLE || source.height !== TAILLE) throw Error('taille différente de ' + TAILLE);
  const phases = source.sectors.map((secteur, i) => {
    const objectifs = secteur.zones.filter(z => z.kind === 'objective').map(z => z.label);
    if (!objectifs.length || objectifs.some(n => !n)) throw Error('phase ' + (i + 1) + ' : objectif sans nom');
    const z = secteur.zones.map(zone => {
      if (!Object.hasOwn(TYPES, zone.kind)) throw Error('type de zone inconnu : ' + zone.kind);
      return { t: TYPES[zone.kind], n: zone.label || '', p: zone.points.map(q => q.map(arrondi)) };
    });
    return { carte: cle, nom: 'TFH · ' + objectifs.join(' / '), ordre: i + 1, donnees: { src: 'tfh', z, m: [] } };
  });
  if (new Set(phases.map(p => p.nom)).size !== phases.length) throw Error('deux phases portent le même nom');
  return phases;
}

// Comparaison faite dans l'autre sens (fichier DFMM → pixels de la source), sans passer par « convertir ».
export function ecarts(phases, source) {
  const E = [];
  const voir = (ok, quoi) => { if (!ok) E.push(quoi); };
  voir(phases.length === source.sectors.length, 'nombre de phases');
  source.sectors.forEach((s, i) => {
    const p = phases[i], ou = 'phase ' + (i + 1);
    if (!p) return;
    const Z = p.donnees.z;
    voir(p.ordre === i + 1, ou + ' : ordre');
    voir(p.donnees.src === 'tfh' && !p.donnees.m.length, ou + ' : source ou icônes');
    voir(p.nom === 'TFH · ' + s.zones.filter(z => z.kind === 'objective').map(z => z.label).join(' / '), ou + ' : nom');
    voir(Z.length === s.zones.length, ou + ' : nombre de zones');
    s.zones.forEach((z, j) => {
      const d = Z[j], la = ou + ', zone ' + (j + 1);
      if (!d) return;
      voir(d.t === TYPES[z.kind], la + ' : type');
      voir(d.n === (z.label || ''), la + ' : nom');
      voir(d.p.length === z.points.length, la + ' : nombre de points');
      // Cinq décimales : moins de 0,021 pixel d'arrondi sur 4096.
      z.points.forEach((q, k) => voir(d.p[k] && q.every((c, a) => Math.abs(d.p[k][a] * TAILLE - c) < .021), la + ', point ' + (k + 1)));
    });
  });
  return E;
}

async function traiter(cle, verifier) {
  if (!/^[a-z]+$/.test(cle)) throw Error('clé de carte invalide');
  const [json, fond] = await Promise.all([lire('data/warfare/' + cle + '.json'), lire('bilder/Warfare/maps/' + cle + '.webp')]);
  if (md5(fond) !== md5(readFileSync(join(RACINE, 'tacforcehub', cle + '.webp')))) throw Error('fond différent du nôtre : revoir le calage');
  const source = JSON.parse(json);
  if (!verifier) {
    const phases = convertir(cle, source);
    writeFileSync(fichierZones(cle), '[\n' + phases.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
    mkdirSync(join(RACINE, 'icones', cle), { recursive: true });
    for (const plateforme of PLATEFORMES) {
      const f = join(RACINE, 'icones', cle, plateforme + '-' + VERSION_JEU + '.json');
      if (!existsSync(f)) writeFileSync(f, JSON.stringify({ carte: cle, plateforme, version: VERSION_JEU, icones: [] }, null, 2) + '\n');
    }
  }
  const phases = JSON.parse(readFileSync(fichierZones(cle), 'utf8')), E = ecarts(phases, source);
  const zones = phases.flatMap(p => p.donnees.z), points = zones.flatMap(z => z.p);
  const doubles = phases.reduce((n, p) => n + p.donnees.z.length - new Set(p.donnees.z.map(z => JSON.stringify(z))).size, 0);
  console.log(cle + ' : ' + phases.length + ' phases, ' + zones.length + ' zones (dont ' + doubles + ' doublons), ' + points.length + ' points, '
    + points.filter(q => q.some(c => c < 0 || c > 1)).length + ' hors du fond, ' + E.length + ' écart(s)');
  E.slice(0, 10).forEach(e => console.log('  - ' + e));
  return !E.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), verifier = args[0] === '--verifier';
  let cles = verifier ? args.slice(1) : args;
  if (verifier && !cles.length) cles = readdirSync(join(RACINE, 'tacforcehub')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  if (!cles.length) { console.error('Indiquer une carte, par exemple : ascension'); process.exitCode = 1; }
  for (const cle of cles) {
    try { if (!await traiter(cle, verifier)) process.exitCode = 1; }
    catch (e) { console.error(cle + ' : ARRÊT, ' + e.message); process.exitCode = 1; }
  }
}

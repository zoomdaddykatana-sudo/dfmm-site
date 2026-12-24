// La sauvegarde complète (Administration > Sauvegarde) doit lire toutes les tables créées par les migrations.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const racine = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(racine, 'js', 'app.js'), 'utf8');   // code de l'application (sorti de index.html le 13/12/2026)
const liste = html.match(/const TABLES_SAUVEGARDE = \[([^\]]*)\]/);
const sauvegardees = liste ? [...liste[1].matchAll(/'([a-z_]+)'/g)].map(m => m[1]) : [];

const dossier = path.join(racine, 'supabase', 'migrations');
// Table de passage, volontairement hors sauvegarde : demandes de parole d'un briefing, effacées à la fermeture (migration 0104).
const passage = ['briefing_parole'];
const creees = fs.readdirSync(dossier).filter(f => f.endsWith('.sql')).sort()
  .flatMap(f => [...fs.readFileSync(path.join(dossier, f), 'utf8').matchAll(/create table (?:if not exists )?public\.([a-z_]+)/gi)].map(m => m[1])).filter(t => !passage.includes(t));

test('la liste des tables sauvegardées est lisible', () => {
  assert.ok(sauvegardees.length > 0);
});

test('chaque table créée par une migration est dans la sauvegarde', () => {
  const oubliees = creees.filter(t => !sauvegardees.includes(t));
  assert.deepEqual(oubliees, [], 'Tables absentes de TABLES_SAUVEGARDE : ' + oubliees.join(', '));
});

test('la sauvegarde ne cite que des tables qui existent', () => {
  const inconnues = sauvegardees.filter(t => !creees.includes(t));
  assert.deepEqual(inconnues, [], 'Tables inconnues : ' + inconnues.join(', '));
});

test('la sauvegarde lit toutes les colonnes de chaque table (dont membres.hors_concours, migration 0021)', () => {
  assert.ok(sauvegardees.includes('membres'));
  assert.match(html, /SB\.from\(t\)\.select\('\*', \{ count: 'exact' \}\)/);
  const mig = fs.readFileSync(path.join(dossier, '0021_hors_concours.sql'), 'utf8');
  assert.match(mig, /alter table public\.membres add column hors_concours boolean not null default false/);
});

/* ----- Lecture complète et contrôlée (audit, problème 22) ----- */
const debutLecture = html.indexOf('const CLES_SAUVEGARDE'), finLecture = html.indexOf('async function telechargerSauvegarde');
const morceau = html.slice(debutLecture, finLecture);
const { CLES_SAUVEGARDE, lireTableEntiere, brancher } = new Function('let SB; ' + morceau + '; return { CLES_SAUVEGARDE, lireTableEntiere, brancher: x => { SB = x; } };')();
// Fausse table : une page à la fois, dans l'ordre demandé ; « gene » agit entre deux lectures.
const fausse = (lignes, gene) => {
  let lectures = 0; const ordres = [];
  brancher({ from: () => ({ select: () => { const q = { order: c => { ordres.push(c); return q; }, range: async (a, b) => { const r = { data: lignes.slice(a, b + 1), error: null, count: lignes.length }; lectures++; if (gene) gene(lignes, lectures, r); return r; } }; return q; } }) });
  return { ordres, lectures: () => lectures };
};
const suite = n => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));

test('une table de plus de 1 000 lignes est lue en entier, dans un ordre fixe', async () => {
  for (const n of [0, 1, 999, 1000, 1001, 2500]) {
    const f = fausse(suite(n)), r = await lireTableEntiere('journal');
    assert.equal(new Set(r.map(x => x.id)).size, n);
    assert.ok(f.ordres.length && f.ordres.every(c => c === 'id'));
  }
});
test('une ligne ajoutée pendant la lecture : la table est relue', async () => {
  const f = fausse(suite(1500), (l, k) => { if (k === 1) l.unshift({ id: 0 }); });
  const r = await lireTableEntiere('journal');
  assert.equal(new Set(r.map(x => x.id)).size, 1501); assert.equal(f.lectures(), 4);
});
test('une lecture incomplète est refusée, jamais donnée pour bonne', async () => {
  fausse(suite(1500), (l, k, r) => { r.data = r.data.slice(0, 0); });
  await assert.rejects(lireTableEntiere('journal'), /journal : lecture incomplète/);
  fausse(suite(5), (l, k, r) => { r.count = null; });
  await assert.rejects(lireTableEntiere('journal'), /incomplète/);
});
test('chaque table est lue dans l’ordre d’une colonne qui existe', () => {
  const sql = fs.readdirSync(dossier).filter(f => f.endsWith('.sql')).map(f => fs.readFileSync(path.join(dossier, f), 'utf8')).join('\n');
  for (const t of sauvegardees) {
    const corps = (sql.match(new RegExp('create table (?:if not exists )?public\\.' + t + '\\s*\\(([\\s\\S]*?)\\n\\);', 'i')) || sql.match(new RegExp('create table (?:if not exists )?public\\.' + t + '\\s*\\(([^;]*)\\);', 'i')) || [])[1];
    assert.ok(corps, t);
    const ajouts = [...sql.matchAll(new RegExp('alter table public\\.' + t + '\\s([^;]*);', 'gi'))].map(m => ' ' + m[1]).join('');
    for (const c of CLES_SAUVEGARDE[t] || ['id']) assert.match(corps + ajouts, new RegExp('(^|[\\s,(])' + c + '\\s', 'i'), t + '.' + c);
  }
  assert.deepEqual(Object.keys(CLES_SAUVEGARDE).filter(t => !sauvegardees.includes(t)), []);
});

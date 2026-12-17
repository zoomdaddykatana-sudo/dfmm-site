// Règle de sécurité CSP de la page (audit de décembre 2026, n° 12).
// Ces tests échouent si un script est de nouveau écrit dans index.html (il serait bloqué par la CSP
// et le site ne marcherait plus), ou si l'adresse Supabase de config.js n'est plus autorisée.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const racine = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(racine, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(racine, 'js', 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(racine, 'sw.js'), 'utf8');
const config = fs.readFileSync(path.join(racine, 'config.js'), 'utf8');

const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
const csp = {};
if (m) m[1].split(';').map(x => x.trim()).filter(Boolean).forEach(d => { const [nom, ...v] = d.split(/\s+/); csp[nom] = v; });

test('la page a une règle CSP, placée avant tout script', () => {
  assert.ok(m, 'balise CSP absente');
  assert.ok(html.indexOf(m[0]) < html.indexOf('<script'), 'la CSP doit être avant le premier script');
  assert.deepEqual(csp['script-src'], ["'self'", 'https://cdn.jsdelivr.net']);
  assert.deepEqual(csp['object-src'], ["'none'"]);
  assert.deepEqual(csp['base-uri'], ["'self'"]);
  assert.ok(!csp['script-src'].includes("'unsafe-inline'") && !csp['script-src'].includes("'unsafe-eval'"));
});

test('aucun script écrit dans la page (seulement des fichiers, ou des données JSON)', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length >= 4);
  for (const [, attrs, contenu] of scripts) {
    if (/\bsrc=/.test(attrs)) { assert.equal(contenu.trim(), '', 'un script avec src ne doit rien contenir'); continue; }
    assert.match(attrs, /(?:^|\s)type="application\/(?:ld\+)?json"(?:\s|$)/, 'script écrit dans la page : à mettre dans js/app.js');
    assert.doesNotThrow(() => JSON.parse(contenu), 'données JSON invalides');
  }
});

test('aucun gestionnaire d’événement écrit dans le HTML (onclick=…) ni lien javascript:', () => {
  for (const [nom, src] of [['index.html', html], ['js/app.js', app]]) {
    assert.doesNotMatch(src, /<[a-z][^>]*\son[a-z]+\s*=/i, nom);
    assert.doesNotMatch(src, /href\s*=\s*["']?\s*javascript:/i, nom);
  }
});

test('les scripts du site sont chargés dans l’ordre et gardés par le service worker', () => {
  const locaux = [...html.matchAll(/<script src="([^"]+)"/g)].map(x => x[1]).filter(s => !/^https?:/.test(s));
  assert.deepEqual(locaux, ['config.js', 'js/regles.js', 'js/recherche.js', 'js/app.js']);
  for (const f of locaux) assert.ok(sw.includes("'./" + f + "'"), f + ' absent de sw.js');
});

test('l’adresse Supabase de config.js est autorisée pour les échanges et les images', () => {
  const url = (config.match(/supabaseUrl:\s*'([^']+)'/) || [])[1];
  assert.ok(url);
  const hote = new URL(url).host;
  assert.ok(csp['connect-src'].includes('https://' + hote));
  assert.ok(csp['connect-src'].includes('wss://' + hote));
  assert.ok(csp['img-src'].includes('https://' + hote));
});

test('la bibliothèque jsDelivr garde son empreinte d’intégrité', () => {
  const cdn = html.match(/<script src="https:\/\/cdn\.jsdelivr\.net[^>]*>/);
  assert.ok(cdn);
  assert.match(cdn[0], /integrity="sha384-[A-Za-z0-9+/=]+"/);
  assert.match(cdn[0], /crossorigin="anonymous"/);
});

test('les fonctions appelées par le navigateur n’acceptent que l’adresse du site (CORS, audit n° 17)', () => {
  const site = new URL((html.match(/<meta property="og:url" content="([^"]+)"/) || [])[1]).origin;
  for (const f of ['inscription', 'pseudo-volsever', 'effacer-donnees', 'lien-reinitialisation', 'equipe-pseudos', 'code-email', 'briefing-voix']) {
    const src = fs.readFileSync(path.join(racine, 'supabase', 'functions', f, 'index.ts'), 'utf8');
    const o = [...src.matchAll(/'Access-Control-Allow-Origin':\s*'([^']+)'/g)].map(x => x[1]);
    assert.deepEqual(o, [site], f);
    assert.match(src, /'Vary': 'Origin'/, f);
  }
});

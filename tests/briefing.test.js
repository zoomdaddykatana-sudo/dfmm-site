// Salle de briefing (migration 0045) : règles de sécurité de la page et de la fonction « briefing-voix ».
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const racine = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(racine, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(racine, 'js', 'app.js'), 'utf8');
const fn = fs.readFileSync(path.join(racine, 'supabase', 'functions', 'briefing-voix', 'index.ts'), 'utf8');
const wf = fs.readFileSync(path.join(racine, '.github', 'workflows', 'fonctions-supabase.yml'), 'utf8');
const csp = {};
(html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/) || [, ''])[1]
  .split(';').map(x => x.trim()).filter(Boolean).forEach(d => { const [nom, ...v] = d.split(/\s+/); csp[nom] = v; });

test('la CSP autorise LiveKit Cloud pour les échanges seulement (pas pour les scripts)', () => {
  assert.ok(csp['connect-src'].includes('wss://*.livekit.cloud'));
  assert.ok(csp['connect-src'].includes('https://*.livekit.cloud'));
  assert.ok(!csp['script-src'].some(h => /livekit/.test(h)));
});

test('la bibliothèque LiveKit vient de jsDelivr, version fixée, avec son empreinte d’intégrité', () => {
  const src = (app.match(/const LK_SRC = '([^']+)'/) || [])[1];
  const sri = (app.match(/const LK_SRI = '([^']+)'/) || [])[1];
  assert.match(src, /^https:\/\/cdn\.jsdelivr\.net\/npm\/livekit-client@\d+\.\d+\.\d+\/dist\/livekit-client\.umd\.js$/);
  assert.match(sri, /^sha384-[A-Za-z0-9+/=]{64}$/);
  assert.match(app, /s\.integrity = LK_SRI; s\.crossOrigin = 'anonymous'/);
});

test('« briefing-voix » : micro seulement, spectateurs sans micro, adresse LiveKit contrôlée', () => {
  assert.match(fn, /canPublish: p\.parle, canPublishSources: p\.parle \? \['microphone'\] : \[\]/);
  assert.match(fn, /canPublishData: false/);
  assert.match(fn, /const parle = a\.role === 'hote' \|\| a\.role === 'parle';/);
  assert.match(fn, /\^wss:\\\/\\\/\[a-z0-9-\]\+\\\.livekit\\\.cloud\$/);
  assert.match(fn, /briefing_voix_acces/);
});

test('« briefing-voix » garde « Verify JWT » activé (joueur connecté)', () => {
  assert.match(wf, /inscription\|rappels\|equipe-pseudos\) option="--no-verify-jwt"/);
  assert.doesNotMatch(wf, /briefing-voix\)[^\n]*no-verify-jwt/);
});

test('la salle est dans la recherche rapide', () => {
  assert.match(app, /aj\('Salle de briefing', 'Discussions'/);
});

// ---------- Phases reprises de TacForce Hub (migration 0048, accord du 15/12/2026) ----------
const L = require('../js/regles.js');
const TFH = { cyclone: 5, trenchlines: 5, cracked: 3 };
const ICONES = new Set(fs.readdirSync(path.join(racine, 'cartes', 'tacforcehub', 'icons')).map(f => f.replace(/\.png$/, '')));

test('TacForce Hub : une phase par secteur, nommée d’après la lettre de son objectif', () => {
  for (const [k, n] of Object.entries(TFH)) {
    const ph = L.tfhPhases(JSON.parse(fs.readFileSync(path.join(racine, 'cartes', 'tacforcehub', k + '.json'), 'utf8')));
    assert.equal(ph.length, n, k);
    assert.deepEqual(ph.map(p => p.nom), ['Phase A', 'Phase B', 'Phase C', 'Phase D', 'Phase E'].slice(0, n), k);
    assert.deepEqual(ph.map(p => p.ordre), [1, 2, 3, 4, 5].slice(0, n));
  }
});

test('TacForce Hub : les phases respectent les limites des calques (0046, 0048)', () => {
  for (const k of Object.keys(TFH)) {
    for (const ph of L.tfhPhases(require('../cartes/tacforcehub/' + k + '.json'))) {
      const d = ph.donnees;
      assert.equal(d.src, 'tfh');
      assert.ok(d.z.length <= 80 && d.m.length <= 300 && d.v.length <= 40);
      assert.ok(d.z.reduce((a, z) => a + z.p.length, 0) <= 12000);
      for (const z of d.z) {
        assert.ok(['verte', 'rouge', 'grise', 'objectif'].includes(z.t));
        assert.ok(z.p.length >= 3 && z.p.length <= 600 && z.n.length <= 4);
        for (const [x, y] of z.p) assert.ok(x >= -0.1 && x <= 1.1 && y >= -0.1 && y <= 1.1);
      }
      assert.ok(d.z.some(z => z.t === 'objectif' && z.n), k + ' : zone d’objectif nommée');
      for (const m of d.m) {
        assert.equal(m.t, 'tfh');
        assert.ok(ICONES.has(m.i), 'icône copiée : ' + m.i);
        assert.ok(m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1 && m.n.length <= 12);
        if ('r' in m) assert.ok(Math.abs(m.r) <= 1000);
      }
      for (const v of d.v) {
        assert.ok(['attaque', 'defense'].includes(v.s));
        assert.ok(v.n.length >= 1 && v.n.length <= 40);
        assert.ok(v.cd == null || (v.cd >= 0 && v.cd <= 3600));
      }
    }
  }
});

test('TacForce Hub : couleurs des zones, repères retenus, noms anglais, doublons retirés', () => {
  const carre = (x) => [[x, 0], [x + 100, 0], [x + 100, 100]];
  const d = { width: 1000, height: 1000, sectors: [{
    zones: [{ kind: 'attack', points: carre(0) }, { kind: 'attack', points: carre(0) }, { kind: 'defend', points: carre(200) },
      { kind: 'neutral', points: carre(400) }, { kind: 'objective', label: 'B1', points: carre(600) }, { kind: 'autre', points: carre(800) }],
    markers: [{ type: 'base', icon: 'g_jdbsd_g', x: 100, y: 200 }, { type: 'objective', icon: 'q_jd_b1', label: 'B1', x: 650, y: 50 },
      { type: 'vehicle', icon: 'q_cfz', rotate: 150.62779, x: 10, y: 10 }, { type: 'weapon', icon: 'q_gdjq', x: 20, y: 20 },
      { type: 'ammo', icon: 'q_gddyx', x: 1, y: 1 }, { type: 'vehicleSupply', icon: 'q_zjbjz', x: 2, y: 2 }, { type: 'base', icon: '../x', x: 3, y: 3 }],
    vehicles: [{ side: 'attack', name: { en: 'Jet Ski', de: 'Wassermotorrad' }, cd: 5 }, { side: 'defend', name: { en: 'LAV-AA', de: 'LAV-AA' } }, { side: 'autre', name: { en: 'X' } }]
  }] };
  const [ph] = L.tfhPhases(d);
  assert.equal(ph.nom, 'Phase B');
  assert.deepEqual(ph.donnees.z.map(z => z.t + ':' + z.n), ['verte:', 'rouge:', 'grise:', 'objectif:B1']);
  assert.deepEqual(ph.donnees.z[0].p, [[0, 0], [0.1, 0], [0.1, 0.1]]);
  assert.deepEqual(ph.donnees.m.map(m => m.i), ['g_jdbsd_g', 'q_jd_b1', 'q_cfz', 'q_gdjq']);
  assert.equal(ph.donnees.m[1].n, 'B1');
  assert.equal(ph.donnees.m[2].r, 150.6);
  assert.deepEqual(ph.donnees.v, [{ s: 'attaque', n: 'Jet Ski', cd: 5 }, { s: 'defense', n: 'LAV-AA' }]);
  assert.deepEqual(L.tfhPhases(null), []);
});

test('TacForce Hub : leur nom et leur lien accompagnent leurs données, 3 cartes seulement', () => {
  assert.match(app, /const TFH_DONNEES = \['cyclone', 'trenchlines', 'cracked'\];/);
  assert.match(app, /TFH_CREDIT_DONNEES = 'Phases, repères et véhicules : <a href="https:\/\/tacforcehub\.com\/"[^']*>TacForce Hub<\/a>, repris avec leur accord\.'/);
  assert.match(app, /d\.src === 'tfh' \? '<p class="mute small"[^']*' \+ TFH_CREDIT_DONNEES/);
  for (const k of Object.keys(TFH)) assert.ok(fs.existsSync(path.join(racine, 'cartes', 'tacforcehub', k + '.json')));
  const lis = fs.readFileSync(path.join(racine, 'cartes', 'tacforcehub', 'LISEZMOI.md'), 'utf8');
  assert.match(lis, /cyclone\.json/);
});

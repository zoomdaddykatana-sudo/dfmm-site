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
  assert.match(wf, /inscription\|rappels\|equipe-pseudos\|mdp-oublie\) option="--no-verify-jwt"/);
  assert.doesNotMatch(wf, /briefing-voix\)[^\n]*no-verify-jwt/);
});

test('la salle est dans la recherche rapide', () => {
  assert.match(app, /aj\('Salle de briefing', 'Discussions'/);
});

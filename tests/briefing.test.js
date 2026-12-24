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

test('la bibliothèque LiveKit est rangée dans le site, version fixée, avec son empreinte d’intégrité', () => {
  const src = (app.match(/const LK_SRC = '([^']+)'/) || [])[1];
  const sri = (app.match(/const LK_SRI = '([^']+)'/) || [])[1];
  assert.match(src, /^js\/vendor\/livekit-client-\d+\.\d+\.\d+\.js$/);
  assert.match(sri, /^sha384-[A-Za-z0-9+/=]{64}$/);
  assert.match(app, /s\.integrity = LK_SRI/);
  assert.equal(sri, 'sha384-' + require('node:crypto').createHash('sha384').update(fs.readFileSync(path.join(__dirname, '..', src))).digest('base64'));
});

test('« briefing-voix » : micro seulement, spectateurs sans micro, adresse LiveKit contrôlée', () => {
  assert.match(fn, /canPublish: p\.parle, canPublishSources: p\.parle \? \['microphone'\] : \[\]/);
  assert.match(fn, /canPublishData: false/);
  assert.match(fn, /: a\.parle === true, duree = Math\.min\(60,/);
  assert.match(fn, /exp: maintenant \+ p\.duree/);
  assert.match(fn, /\^wss:\\\/\\\/\[a-z0-9-\]\+\\\.livekit\\\.cloud\$/);
  assert.match(fn, /briefing_voix_acces/);
});

test('« briefing-voix » garde « Verify JWT » activé (joueur connecté)', () => {
  assert.match(wf, /inscription\|rappels\|equipe-pseudos\|mdp-oublie\|briefing-coupure\) option="--no-verify-jwt"/);
  assert.doesNotMatch(wf, /briefing-voix\)[^\n]*no-verify-jwt/);
});

// « briefing-coupure » (migration 0104) : appelée par la base seule, elle ne retire que ceux qui ont un droit en trop.
const coupure = fs.readFileSync(path.join(racine, 'supabase', 'functions', 'briefing-coupure', 'index.ts'), 'utf8');
const { egal, aRetirer } = new Function(coupure.split('// DEBUT-AIDES')[1].split('// FIN-AIDES')[0].replace(/^.*\n/, '') + 'return { egal, aRetirer };')();

test('« briefing-coupure » : retirer seulement les droits en trop', () => {
  const permis = { hote: true, m1: true, m2: false, 'v-a': false };
  const p = (identity, micro, plus) => ({ identity, state: 'ACTIVE', permission: { can_publish: micro }, ...plus });
  assert.deepEqual(aRetirer([p('hote', true), p('m1', true), p('m2', false), p('v-a', false)], permis), []);
  assert.deepEqual(aRetirer([p('m2', true), p('m3', false), p('v-b', false)], permis), ['m2', 'm3', 'v-b']);
  assert.deepEqual(aRetirer([p('m1', false)], permis), [], 'un droit en plus ne coupe personne');
  assert.deepEqual(aRetirer([{ identity: 'm2', state: 'ACTIVE', permission: { canPublish: true } }], permis), ['m2'], 'autre écriture de LiveKit');
  assert.deepEqual(aRetirer([p('m3', true, { state: 'DISCONNECTED' })], permis), [], 'déjà parti');
  assert.deepEqual(aRetirer([p('constructor', true)], permis), ['constructor']);
  assert.deepEqual(aRetirer(undefined, permis), []);
});

test('« briefing-coupure » : mot de passe vérifié avant tout, réponse sans nom ni numéro', () => {
  assert.ok(egal('abc', 'abc')); assert.ok(!egal('abc', 'abd')); assert.ok(!egal('', '')); assert.ok(!egal(null, 'a'));
  assert.ok(coupure.indexOf("reponse({ erreur: 'refusé' }, 401)") < coupure.indexOf("Deno.env.get('LIVEKIT_URL')"));
  assert.doesNotMatch(coupure, /Access-Control-Allow-Origin/);
  assert.match(coupure, /return reponse\(\{ ok: !bilan\.echecs, \.\.\.bilan \}\)/);
});

test('la salle est dans la recherche rapide', () => {
  assert.match(app, /aj\('Salle de briefing', 'Discussions'/);
});

const cartesTfh = [...app.match(/const TFH_CARTES = \{([^}]+)\}/)[1].matchAll(/(\w+):/g)].map(m => m[1]);
const lireJson = f => JSON.parse(fs.readFileSync(path.join(racine, 'cartes', f), 'utf8'));

test('cartes TacForce Hub : fond, zones et phases présents, jamais d’icône dans une phase', () => {
  assert.ok(cartesTfh.includes('ascension'));
  for (const cle of cartesTfh) {
    assert.ok(fs.existsSync(path.join(racine, 'cartes/tacforcehub', cle + '.webp')), cle);
    assert.ok(fs.statSync(path.join(racine, 'cartes/tacforcehub', cle + '-vignette.webp')).size < 40000, cle + ' : vignette');
    lireJson('tacforcehub/' + cle + '.json').forEach((p, i) => {
      assert.equal(p.carte, cle); assert.equal(p.ordre, i + 1); assert.match(p.nom, /^TFH · /);
      assert.equal(p.donnees.src, 'tfh'); assert.deepEqual(p.donnees.m, []);
      for (const z of p.donnees.z) {
        assert.ok(['verte', 'rouge', 'grise', 'objectif'].includes(z.t));
        assert.equal(!!z.n, z.t === 'objectif');
        assert.ok(z.p.length >= 3 && z.p.flat().every(c => c >= -.1 && c <= 1.1), cle + ' ' + p.nom);
      }
    });
  }
});

test('ménage du 22/12/2026 : outil « Objets » et listes d’icônes vides retirés, occupation sans rang TFH', () => {
  for (const d of ['cartes/icones', 'icons/briefing']) assert.ok(!fs.existsSync(path.join(racine, d)), d);
  assert.doesNotMatch(app, /BRC_OBJETS|tqPoserObjet|data-act="tq-objet"/);
  assert.match(app, /const BR_OCCUPATION = 'Occupation';/);
  // La partie PC des fichiers officiels n'est jamais lue (décision de Katana).
  assert.doesNotMatch(app, /\bd\.pc\b/);
});

test('outil TacForce Hub : ordre et doublons gardés, type inconnu refusé, écart détecté', async () => {
  const { convertir, ecarts } = await import('../outils/tacforcehub.mjs');
  const p = [[0, 0], [4096, 0], [-100, 2048.5]];
  const source = { width: 4096, height: 4096, sectors: [{ zones: [{ kind: 'attack', points: p }, { kind: 'attack', points: p },
    { kind: 'objective', points: p, label: 'A' }, { kind: 'neutral', points: p }], markers: [{ type: 'ammo' }], vehicles: [] }] };
  const phases = convertir('essai', source);
  assert.deepEqual(phases[0].donnees.z.map(z => z.t + z.n), ['verte', 'verte', 'objectifA', 'grise']);
  assert.deepEqual(phases[0].donnees.m, []);
  assert.deepEqual(ecarts(phases, source), []);
  phases[0].donnees.z[1].p[0][0] += .001;
  assert.deepEqual(ecarts(phases, source), ['phase 1, zone 2, point 1']);
  source.sectors[0].zones[0].kind = 'autre';
  assert.throws(() => convertir('essai', source), /type de zone inconnu/);
});

test('Phases fournies : même liste et même ordre dans le site, la base (0102) et les fichiers des cartes', () => {
  const lire = f => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', f), 'utf8');
  const bloc = lire('js/app.js').match(/const TFH_PHASES = \{([\s\S]*?)\};/)[1], sql = lire('supabase/migrations/0102_briefing_phases.sql');
  const site = [...bloc.matchAll(/(\w+): '([^']+)'/g)];
  assert.equal(site.length, 15);
  for (const [, cle, noms] of site) {
    const fournies = JSON.parse(lire('cartes/tacforcehub/' + cle + '.json')).map(p => p.nom);
    assert.deepEqual(noms.split(' | ').map(n => 'TFH · ' + n), fournies, cle);
    const base = [...sql.match(new RegExp("\\('" + cle + "', '[^']+', array\\[([^\\]]+)\\]"))[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
    assert.deepEqual(base, cle === 'zenithport' ? fournies : [...fournies, 'Occupation'], cle);
  }
});

test('un dessin illisible est ignoré à l’écran, les autres restent affichés (migration 0111)', () => {
  const code = app.slice(app.indexOf('function brTracer('), app.indexOf('// Icônes originales DFMM'));
  const brTracer = new Function('brIcone', code + '; return brTracer;')(() => {});
  const arcs = [], x = new Proxy({}, { get: (o, k) => k === 'arc' ? (a, b, r) => { if (r < 0) throw new RangeError('rayon'); arcs.push(r); } : () => {}, set: () => true });
  for (const d of [{ o: 'cercle', p: [[0.5, 0.5]], r: -1 }, { o: 'stylo', p: [null] }, { o: 'icone', p: null }, { o: 'texte', p: 'x' }]) assert.doesNotThrow(() => brTracer(x, d, 100, 100, 1));
  brTracer(x, { o: 'cercle', p: [null, [0.5, 0.5]], r: 0.2 }, 100, 100, 1);
  assert.deepEqual(arcs, [0, 20]);
});

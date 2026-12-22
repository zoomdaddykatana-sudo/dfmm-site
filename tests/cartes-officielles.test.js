// Données de l'outil de cartes officiel (docs/CARTES-OFFICIELLES-PLAN.md) : fichiers de cartes/officiel/.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const cartes = path.join(__dirname, '..', 'cartes'), dossier = path.join(cartes, 'officiel');
const lire = f => JSON.parse(fs.readFileSync(path.join(dossier, f), 'utf8'));
const cles = fs.readdirSync(dossier).filter(f => f.endsWith('.json') && f !== 'noms.json').map(f => f.slice(0, -5));
const noms = lire('noms.json');
const modes = d => ['mobile', 'pc'].flatMap(p => [['attaque', d[p].attaque], ['occupation', d[p].occupation]].filter(([, m]) => m).map(([nom, m]) => ({ ou: d.carte + ' ' + p + ' ' + nom, nom, m })));
const seulement = (o, champs, ou) => assert.deepEqual(Object.keys(o).filter(k => !champs.includes(k)), [], ou);

test('quinze cartes, les mêmes que les zones, avec autant de phases', () => {
  const zones = fs.readdirSync(path.join(cartes, 'tacforcehub')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  assert.equal(cles.length, 15);
  assert.deepEqual(cles, zones);
  for (const cle of cles) {
    const d = lire(cle + '.json');
    seulement(d, ['carte', 'source', 'phases', 'mobile', 'pc'], cle);
    assert.equal(d.carte, cle);
    assert.equal(d.phases, JSON.parse(fs.readFileSync(path.join(cartes, 'tacforcehub', cle + '.json'), 'utf8')).length, cle);
    // Zenith Port seule vient de TacForce Hub, et seule n'a pas l'occupation.
    assert.equal(d.source, cle === 'zenithport' ? 'tfh' : 'officiel');
    for (const p of ['mobile', 'pc']) assert.equal(d[p].occupation === null, cle === 'zenithport', cle);
  }
});

test('icônes : type connu, sur la carte, phases existantes, jamais deux fois au même endroit dans une phase', () => {
  for (const cle of cles) {
    const d = lire(cle + '.json');
    for (const { ou, nom, m } of modes(d)) {
      assert.ok(m.icones.length >= 10, ou);
      const vues = new Set();
      for (const i of m.icones) {
        seulement(i, ['type', 'x', 'y', 'r', 'cond', ...(nom === 'attaque' ? ['phases'] : [])], ou);
        assert.ok(Object.hasOwn(noms.types, i.type), ou + ' ' + i.type);
        assert.ok([i.x, i.y].every(c => c >= 0 && c <= 1), ou + ' ' + JSON.stringify(i));
        if ('r' in i) assert.ok(i.r > 0 && i.r < 360, ou);
        if ('cond' in i) assert.match(i.cond, /^[A-ZÀ-Ý][^\u4e00-\u9fff]+$/, ou);
        if (nom === 'attaque') {
          assert.ok(i.phases.length && i.phases.every((p, k) => Number.isInteger(p) && p >= 1 && p <= d.phases && (!k || p > i.phases[k - 1])), ou);
        }
        for (const p of i.phases || [0]) {
          const k = [i.type, i.x, i.y, p].join();
          assert.ok(!vues.has(k), ou + ' : deux fois ' + k);
          vues.add(k);
        }
      }
    }
  }
});

test('chaque phase a les objectifs de nos zones, dans ces zones ou à côté', () => {
  for (const cle of cles) {
    const d = lire(cle + '.json'), phases = JSON.parse(fs.readFileSync(path.join(cartes, 'tacforcehub', cle + '.json'), 'utf8'));
    for (const p of ['mobile', 'pc']) phases.forEach((phase, n) => {
      const O = d[p].attaque.icones.filter(i => i.type.startsWith('objectif_') && i.phases.includes(n + 1)), Z = phase.donnees.z.filter(z => z.t === 'objectif');
      assert.equal(O.length, Z.length, cle + ' ' + phase.nom);
      for (const z of Z) {
        const nom = z.n.toLowerCase();
        const o = O.find(i => i.type === 'objectif_' + nom) || O.find(i => i.type.startsWith('objectif_' + nom[0]));
        assert.ok(o, cle + ' ' + phase.nom + ' ' + z.n);
        const [X, Y] = [0, 1].map(a => z.p.map(q => q[a]));
        assert.ok(o.x > Math.min(...X) - .02 && o.x < Math.max(...X) + .02 && o.y > Math.min(...Y) - .02 && o.y < Math.max(...Y) + .02, cle + ' ' + phase.nom + ' ' + z.n);
      }
    });
  }
});

test('véhicules à déployer et zones de l’occupation', () => {
  for (const cle of cles) {
    const d = lire(cle + '.json');
    for (const { ou, nom, m } of modes(d)) {
      for (const v of m.vehicules) {
        seulement(v, ['camp', 'objectif', 'type', 'nombre', 'delai', ...(nom === 'attaque' ? ['phase'] : [])], ou);
        assert.ok(Object.hasOwn(noms.vehicules, v.type), ou);
        if (nom === 'attaque') assert.ok(v.phase >= 1 && v.phase <= d.phases && v.camp, ou);
        assert.ok(v.camp ? ['attaque', 'defense'].includes(v.camp) && !v.objectif : /^[A-G]\d?$/.test(v.objectif), ou);
        // TacForce Hub ne donne pas le nombre.
        assert.ok(d.source === 'tfh' ? !('nombre' in v) : v.nombre >= 1, ou);
        if ('delai' in v) assert.ok(v.delai > 0, ou);
      }
      assert.equal(!!m.zones, nom === 'occupation', ou);
      // Limites de la base (migration 0045) : 80 zones, 600 points, nom de 4 caractères, de -0,1 à 1,1.
      if (m.zones) assert.ok(m.zones.length >= 5 && m.zones.length <= 80, ou);
      for (const z of m.zones || []) {
        assert.ok(['verte', 'rouge', 'grise', 'objectif'].includes(z.t), ou);
        assert.equal(!!z.n, z.t === 'objectif', ou);
        assert.ok(z.n.length <= 4 && z.p.length >= 3 && z.p.length <= 600 && z.p.flat().every(c => c >= -.1 && c <= 1.1), ou);
      }
    }
  }
});

test('noms français et images : tous présents, légers, aucun en trop', () => {
  const images = new Set();
  for (const [t, n] of [...Object.entries(noms.types), ...Object.entries(noms.vehicules)]) {
    assert.ok(n.nom && !/[\u4e00-\u9fff]|[a-z][A-Z]/.test(n.nom), t);
    if (Object.hasOwn(noms.types, t)) assert.ok(Object.hasOwn(noms.familles, noms.types[t].famille), t);
    // L'Osprey n'a pas d'image chez la source.
    if (n.image === null) { assert.equal(t, 'helico_osprey'); continue; }
    images.add(n.image);
    const f = fs.readFileSync(path.join(dossier, n.image));
    assert.equal(f.toString('latin1', 0, 4) + f.toString('latin1', 8, 12), 'RIFFWEBP', n.image);
    assert.ok(f.length < 10000, n.image + ' : ' + f.length);
  }
  assert.deepEqual(fs.readdirSync(path.join(dossier, 'icones')).map(f => 'icones/' + f).sort(), [...images].sort());
  const poids = fs.readdirSync(dossier, { recursive: true }).map(f => fs.statSync(path.join(dossier, f))).filter(s => s.isFile()).reduce((t, s) => t + s.size, 0);
  assert.ok(poids < 600000, 'poids total : ' + poids);
  for (const cle of cles) assert.ok(fs.statSync(path.join(dossier, cle + '.json')).size < 50000, cle);
});

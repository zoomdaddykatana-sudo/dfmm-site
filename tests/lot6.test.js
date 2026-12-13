// Lot 6 de l'audit de décembre 2026 (n° 15, 21, 22).
// Échouent si une image est de nouveau intégrée dans index.html, si un logo manque au service worker,
// si la vérification de version avant publication disparaît, ou si l'ancien stockage local revient.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const racine = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(racine, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(racine, 'js', 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(racine, 'sw.js'), 'utf8');

test('index.html : aucune image intégrée (data:image)', () => {
  assert.equal(/src="data:image/.test(html), false);
});

test('Logos : fichiers présents, utilisés par la page et gardés par le service worker', () => {
  for (const f of ['logo-entete.webp', 'logo-complet.webp']) {
    assert.ok(fs.statSync(path.join(racine, 'icons', f)).size > 1000, f);
    assert.ok(html.includes('src="icons/' + f + '"'), 'page : ' + f);
    assert.ok(sw.includes("'./icons/" + f + "'"), 'service worker : ' + f);
  }
});

test('Publication d’un classement : version du site vérifiée avant', () => {
  const debut = app.indexOf('async function publierClassementSB');
  const fin = app.indexOf("SB.from('publications').insert", debut);
  assert.ok(debut > 0 && fin > debut);
  assert.ok(/empreinteSite\(\)[\s\S]*VERSION_SITE/.test(app.slice(debut, fin)));
  assert.ok(/empreinteSite\(\)\.then\(v => \{ VERSION_SITE = v; \}\)/.test(app));
});

test('Ancien stockage local retiré', () => {
  for (const re of [/\bCAP\.db\b/, /\bconst ACT_MB\b/, /\bfunction noter\(/, /\basync function ecrire\(/, /\bconst COLS\b/]) {
    assert.equal(re.test(app), false, String(re));
  }
});

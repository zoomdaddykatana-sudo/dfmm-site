const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');

test('Publication : les trois scripts restent valides, plus légers et compatibles avec la CSP', t => {
  const racine = path.resolve(__dirname, '..');
  const workflow = fs.readFileSync(path.join(racine, '.github/workflows/publier-site.yml'), 'utf8');
  const [, version] = workflow.match(/TERSER_VERSION: '(\d+\.\d+\.\d+)'/);
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-publication-'));
  t.after(() => fs.rmSync(site, { recursive: true, force: true }));
  fs.cpSync(path.join(racine, 'js'), path.join(site, 'js'), { recursive: true });

  fs.copyFileSync(path.join(racine, 'index.html'), path.join(site, 'index.html'));

  execFileSync('bash', ['outils/compacter.sh', site, version], { cwd: racine, stdio: 'inherit' });
  for (const nom of ['app.js', 'regles.js', 'recherche.js']) {
    const code = fs.readFileSync(path.join(site, 'js', nom), 'utf8');
    assert.ok(code.length && Buffer.byteLength(code) < fs.statSync(path.join(racine, 'js', nom)).size, nom);
    assert.doesNotMatch(code, /\beval\s*\(|\bnew\s+Function\b/, nom);
  }
  // Moteurs web anciens (24/12/2026) : plus aucun « ?. » ni « ?? », et l'empreinte de Supabase suit la copie convertie.
  const vendor = 'js/vendor/' + fs.readdirSync(path.join(site, 'js/vendor')).find(n => /^supabase-.*\.js$/.test(n));
  const empreinte = 'sha384-' + createHash('sha384').update(fs.readFileSync(path.join(site, vendor))).digest('base64');
  assert.ok(fs.readFileSync(path.join(site, 'index.html'), 'utf8').includes('src="' + vendor + '" integrity="' + empreinte + '"'));
  assert.deepEqual(fs.readdirSync(path.join(site, 'js/vendor')), fs.readdirSync(path.join(racine, 'js/vendor')));
});

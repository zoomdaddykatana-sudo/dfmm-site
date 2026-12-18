const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

test('Publication : les trois scripts restent valides, plus légers et compatibles avec la CSP', t => {
  const racine = path.resolve(__dirname, '..');
  const workflow = fs.readFileSync(path.join(racine, '.github/workflows/publier-site.yml'), 'utf8');
  const [, version] = workflow.match(/TERSER_VERSION: '(\d+\.\d+\.\d+)'/);
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-publication-'));
  t.after(() => fs.rmSync(site, { recursive: true, force: true }));
  fs.cpSync(path.join(racine, 'js'), path.join(site, 'js'), { recursive: true });

  execFileSync('bash', ['outils/compacter.sh', site, version], { cwd: racine, stdio: 'inherit' });
  for (const nom of ['app.js', 'regles.js', 'recherche.js']) {
    const code = fs.readFileSync(path.join(site, 'js', nom), 'utf8');
    assert.ok(code.length && Buffer.byteLength(code) < fs.statSync(path.join(racine, 'js', nom)).size, nom);
    assert.doesNotMatch(code, /\beval\s*\(|\bnew\s+Function\b/, nom);
  }
});

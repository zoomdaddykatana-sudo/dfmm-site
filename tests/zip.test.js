// Copie des images : le fichier .zip écrit par L.zip est relu par Python (contrôle des sommes compris).
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const L = require('../js/regles.js');
const octets = t => new Uint8Array(Buffer.from(t));

test('CRC-32 connu', () => assert.equal(L.crc32(octets('123456789')), 0xCBF43926));
test('zip : relu à l’identique', t => {
  const f = [{ nom: 'captures/a/é1.jpg', octets: octets('image 1') }, { nom: 'clans/2.webp', octets: new Uint8Array(70000).map((_, i) => i * 7) }, { nom: 'vide.txt', octets: octets('') }];
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-')), z = path.join(d, 'x.zip');
  t.after(() => fs.rmSync(d, { recursive: true }));
  fs.writeFileSync(z, Buffer.concat(L.zip(f).map(b => Buffer.from(b))));
  const code = 'import sys,zipfile,hashlib\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nfor n in z.namelist(): print(n,hashlib.md5(z.read(n)).hexdigest())';
  const r = spawnSync('python3', ['-X', 'utf8', '-c', code, z], { encoding: 'utf8' });
  if (r.error) return t.skip('python3 absent');
  assert.equal(r.status, 0, r.stderr);
  const md5 = b => require('node:crypto').createHash('md5').update(b).digest('hex');
  assert.equal(r.stdout.trim(), f.map(x => x.nom + ' ' + md5(x.octets)).join('\n'));
});

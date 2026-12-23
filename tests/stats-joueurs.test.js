// Tests des aides de la fonction « stats-joueurs » (migration 0107).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'stats-joueurs', 'index.ts'), 'utf8');
const aides = src.slice(src.indexOf('// DEBUT-AIDES'), src.indexOf('// FIN-AIDES'));
const { resultatHttp, codeTotp } = new Function(aides + '; return { resultatHttp, codeTotp };')();

test('réponses du service : utilisable, inconnu, limite, clé, panne', () => {
  assert.deepEqual([200, 404, 429, 401, 403, 500, 0].map(resultatHttp), [null, 'introuvable', 'limite', 'cle', 'cle', 'erreur', 'erreur']);
});
test('code TOTP : valeurs de la norme RFC 6238 (SHA-1)', async () => {
  const s = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(await codeTotp(s, 59), '287082');
  assert.equal(await codeTotp(s, 1111111109), '081804');
  assert.equal(await codeTotp(s, 1234567890), '005924');
});
test('la clé ne sort jamais de la fonction', () => {
  assert.doesNotMatch(src, /console\./);
  assert.doesNotMatch(src, /reponse\([^)]*(cle|secret)\b/);
});

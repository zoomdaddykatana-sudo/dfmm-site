// Mot de passe oublié en libre-service et changement du mot de passe (migration 0056, demande de Katana du 18/12/2026).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const racine = path.join(__dirname, '..');
const lire = f => fs.readFileSync(path.join(racine, f), 'utf8');
const fn = lire('supabase/functions/mdp-oublie/index.ts');
const app = lire('js/app.js');
const gs = lire('outils/envoi-code-email.gs');
const mig = lire('supabase/migrations/0056_mdp_oublie.sql');

test('1 demande par adresse et par jour par défaut, réglable', () => {
  assert.match(mig, /'mdp_oubli_par_jour',\s*'1'/);
  assert.match(mig, /'mdp_oubli_actif',\s*'false'/);
  assert.match(fn, /rpc\('reserver_mdp_oubli'/);
});

test('la fonction ne garde ni n’écrit l’adresse, et ne dit pas si un compte existe', () => {
  assert.doesNotMatch(fn, /console\.\w+\([^)]*adr\b/);
  assert.match(fn, /empreinte\('mdp:' \+ adr\)/);
  assert.match(fn, /if \(place === 'limite'\) return reponse\(\{ ok: true \}\)/);
  assert.match(fn, /if \(error \|\| !\/\^\[0-9a-f\]\{40,128\}\$\/\.test\(jeton\)\) return reponse\(\{ ok: true \}\)/);
});

test('le script Google n’envoie que le message prévu, vers le site', () => {
  assert.match(gs, /d\.type === 'mdp'/);
  assert.match(gs, /SITE \+ '\?mdp=' \+ jeton/);
});

test('le site ouvre le lien par verifyOtp et propose les deux boutons', () => {
  assert.match(app, /verifyOtp\(\{ token_hash: LIEN_MDP, type: 'recovery' \}\)/);
  assert.match(app, /data-act="mdp-oublie"/);
  assert.match(app, /data-act="moi-mdp"/);
  assert.match(app, /ACTIONS\['moi-mdp'\][\s\S]{0,1500}signInWithPassword/);
});

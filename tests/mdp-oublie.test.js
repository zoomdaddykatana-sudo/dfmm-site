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
  assert.match(fn, /if \(place === 'limite'\) return reponse\(\{ ok: true, limite: true \}\)/);
  assert.match(fn, /if \(error \|\| !\/\^\[0-9a-f\]\{40,128\}\$\/\.test\(jeton\)\) return;/);
  // Tout ce qui dépend de l'adresse se fait après la réponse (migration 0111).
  assert.match(fn, /const envoyer = async[\s\S]*generateLink[\s\S]*EdgeRuntime\.waitUntil\(envoyer\(\)[^\n]*\n\s*return reponse\(\{ ok: true \}\);/);
});

test('le script Google n’envoie que le message prévu, vers le site', () => {
  assert.match(gs, /d\.type === 'mdp'/);
  assert.match(gs, /SITE \+ '\?mdp=' \+ jeton/);
});

test('le site n’utilise le lien qu’à l’enregistrement (robot de Gmail, 20/12/2026) et propose les deux boutons', () => {
  assert.doesNotMatch(app, /verifyOtp\(\{ token_hash: LIEN_MDP/);
  assert.match(app, /async function changerMdp[\s\S]{0,900}verifyOtp\(\{ token_hash: JETON_MDP, type: 'recovery' \}\)[\s\S]{0,900}updateUser/);
  assert.match(app, /data-act="mdp-oublie"/);
  assert.match(app, /data-act="moi-mdp"/);
  assert.match(app, /ACTIONS\['moi-mdp'\][\s\S]{0,1500}signInWithPassword/);
});

test('envoi raté : la demande est rendue, le joueur peut réessayer (migration 0058)', () => {
  const m58 = lire('supabase/migrations/0058_mdp_oubli_echec_rendu.sql');
  assert.match(m58, /create function public\.liberer_mdp_oubli\(p_empreinte text\)/);
  assert.match(m58, /interval '15 minutes'/);
  assert.match(m58, /grant execute on function public\.liberer_mdp_oubli\(text\) to service_role/);
  assert.match(fn, /rpc\('liberer_mdp_oubli'/);
  assert.match(fn, /if \(!envoye\) \{[^\n]*\n\s*await rendre\(\);[\s\S]{0,120}mdp_envoi/);
  // Adresse inconnue (generateLink refusé) : la demande reste comptée, pour ne pas dire si un compte existe.
  assert.doesNotMatch(fn, /test\(jeton\)\) \{ await rendre/);
});

test('le lien de l’administration (Messenger) mène au site avec le jeton, sans lien Supabase direct', () => {
  const fn = lire('supabase/functions/lien-reinitialisation/index.ts');
  assert.doesNotMatch(fn, /action_link/);
  assert.match(fn, /SITE \+ '\?mdp=' \+ jeton/);
});

test('récupération simplifiée (20/12/2026) : un seul champ avec l’œil, faute de frappe proposée, lien en un appui depuis la fiche', () => {
  assert.match(app, /data-act="voir-mdp" data-champ="n-mdp"/);
  assert.doesNotMatch(app, /id="n-mdp2"/);
  assert.match(app, /function adresseProposee\(email\)/);
  assert.match(app, /ACTIONS\['fiche-lien-mdp'\]/);
  assert.match(app, /if \(data\.limite\)/);
});

// Essai de bout en bout du mot de passe (demande de Katana du 18/12/2026, migration 0056) : « Mot de passe oublié ? »
// sur la page de connexion (1 demande par jour, lien envoyé par e-mail), ouverture du lien ?mdp=… de l’e-mail,
// et « Changer mon mot de passe » dans « Mon compte » > « Mes informations ».
// Fausse base en mémoire (tests/e2e/faux-supabase.js) et fausse connexion qui écrit dans le stockage choisi par le site.
// Lancer : node tests/e2e/connexion.e2e.js [dossier des captures]   (Playwright et Chromium requis)
// Lancer : node tests/e2e/mdp.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-mdp-')), WWW = path.join(ICI, 'www');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !s.includes('/.git') && !s.includes('/tests') && !s.includes('/docs') });
const PARAMS = {}; const dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)\)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
PARAMS.inscriptions_ouvertes.valeur = true; PARAMS.version_test.valeur = false; PARAMS.mdp_oubli_actif.valeur = true;
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [] };
// Le joueur connecté (« admin-faux » dans la fausse base, joué ici comme simple membre actif).
base.membres.push({ id: 1, user_id: 'admin-faux', matricule: 99001, nom_gamer: 'Faux Joueur', statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
base.periodes.push({ id: 101, membre_id: 1, debut: '2026-11-17T21:00:00Z', fin: null });
base.comptes_jeu.push({ id: 11, membre_id: 1, uid: '9944001', pseudo: 'FauxJoueur', statut: 'actif' });
base.comptes_periodes.push({ id: 201, compte_id: 11, debut: '2026-11-17T21:00:00Z', fin: null });
base.pseudos_historique.push({ id: 301, compte_id: 11, pseudo: 'FauxJoueur', debut: '2026-11-17T21:00:00Z', fin: null });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
// Fausse connexion : garde la session dans le stockage donné par le site (options auth.storage), comme la vraie bibliothèque.
fs.writeFileSync(path.join(WWW, 'fausse-connexion.js'), `(() => {
  const creer = window.supabase.createClient, CLE = 'sb-faux-auth-token';
  window.supabase.createClient = (u, k, o) => {
    const c = creer(u, k, o), S = o.auth.storage, ecoutes = [];
    window.FAUX_DECONNEXIONS = [];
    c.auth.onAuthStateChange = f => { ecoutes.push(f); return { data: { subscription: { unsubscribe() {} } } }; };
    c.auth.getSession = async () => ({ data: { session: JSON.parse(S.getItem(CLE) || 'null') } });
    c.auth.signInWithPassword = async ({ email, password }) => {
      if (password !== 'bon-mot-de-passe') return { data: {}, error: { message: 'Invalid login credentials' } };
      const s = { user: { id: 'admin-faux', email } }; S.setItem(CLE, JSON.stringify(s));
      ecoutes.forEach(f => f('SIGNED_IN', s)); return { data: { session: s }, error: null };
    };
    window.FAUX_MDP = [];
    c.auth.verifyOtp = async ({ token_hash, type }) => {
      window.FAUX_VERIF = (window.FAUX_VERIF || 0) + 1;
      if (type !== 'recovery' || token_hash !== 'a'.repeat(56)) return { data: {}, error: { message: 'Token has expired or is invalid' } };
      const s = { user: { id: 'admin-faux', email: 'joueur@test.invalid' } }; S.setItem(CLE, JSON.stringify(s));
      ecoutes.forEach(f => f('PASSWORD_RECOVERY', s)); return { data: { session: s }, error: null };
    };
    c.auth.updateUser = async ({ password }) => { window.FAUX_MDP.push(password); return { data: {}, error: null }; };
    c.auth.signOut = async opts => { window.FAUX_DECONNEXIONS.push(opts || null); S.removeItem(CLE); ecoutes.forEach(f => f('SIGNED_OUT', null)); return { error: null }; };
    return c;
  };
})();`);
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="fausse-connexion.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8781, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  async function fenetre(opts) {
    const c = await b.newContext(opts);
    await c.addInitScript(() => localStorage.setItem('faux-membre', '1'));
    await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); }));
    return c;
  }
  async function page(c) {
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return p;
  }
  try {
    const c = await fenetre(TELEPHONE); const p = await page(c);
    await etape('Connexion : bouton « Mot de passe oublié ? »', async () => {
      await p.goto(URL0 + '#compte'); await p.waitForSelector('#f-connexion [data-act="mdp-oublie"]');
      await cap(p, 'mdp-1-connexion');
    });
    await etape('Mot de passe oublié : adresse reprise, appel de « mdp-oublie », message neutre', async () => {
      await p.evaluate(() => { window.FAUX_INVOKE = () => ({ data: { ok: true }, error: null }); });
      await p.fill('#c-email', 'Joueur@Test.invalid');
      await p.click('[data-act="mdp-oublie"]');
      await p.waitForSelector('#mo-email');
      if (await p.inputValue('#mo-email') !== 'Joueur@Test.invalid') throw new Error('adresse non reprise');
      await cap(p, 'mdp-2-demande');
      await p.click('#modal-f button:last-child');
      await p.waitForFunction(() => /Regarde tes e-mails/.test(document.querySelector('#modal-t').textContent));
      const a = await p.evaluate(() => window.APPELS.filter(x => x[0] === 'fonction:mdp-oublie'));
      if (JSON.stringify(a) !== '[["fonction:mdp-oublie",{"email":"joueur@test.invalid"}]]') throw new Error(JSON.stringify(a));
      if (!/spams/.test(await p.textContent('#modal-b'))) throw new Error('spams non rappelés');
      await cap(p, 'mdp-3-envoye');
      await p.click('#modal-f button:first-child');   // « Corriger l'adresse » : la demande revient avec l'adresse
      await p.waitForFunction(() => document.querySelector('#mo-email') && document.querySelector('#mo-email').value === 'joueur@test.invalid');
    });
    await etape('Faute de frappe : correction proposée en un appui, puis envoi', async () => {
      await p.fill('#mo-email', 'joueur@gmial.com');
      await p.click('#modal-f button:last-child');
      await p.waitForSelector('#mo-oui');
      await cap(p, 'mdp-3a-faute');
      await p.click('#mo-oui');
      if (await p.inputValue('#mo-email') !== 'joueur@gmail.com') throw new Error('adresse non corrigée');
      await p.evaluate(() => { window.FAUX_INVOKE = () => ({ data: { ok: true, limite: true }, error: null }); });
      await p.click('#modal-f button:last-child');
      await p.waitForFunction(() => /Déjà demandé/.test(document.querySelector('#modal-t').textContent));
      if (!/dernier e-mail/.test(await p.textContent('#modal-b'))) throw new Error('consigne absente');
      await p.click('#modal-f button');
    });
    await etape('Mot de passe oublié : refus de la fonction affiché', async () => {
      await p.evaluate(() => { window.FAUX_INVOKE = () => ({ data: { erreur: 'Trop de demandes depuis cette connexion internet aujourd’hui.' }, error: { message: 'x' } }); });
      await p.click('[data-act="mdp-oublie"]');
      await p.click('#modal-f button:last-child');
      await p.waitForFunction(() => /Trop de demandes/.test(document.querySelector('#mo-err').textContent));
      await p.click('#modal-f button');
    });
    await etape('Lien périmé de l’e-mail : jeton utilisé seulement à l’enregistrement, puis message et bouton', async () => {
      await p.goto(URL0 + '?mdp=' + 'b'.repeat(56) + '#accueil'); await p.waitForSelector('#f-mdp');
      if (/mdp=/.test(await p.evaluate(() => location.href))) throw new Error('jeton resté dans l’adresse');
      await p.fill('#n-mdp', 'nouveau-mdp-0');
      await p.click('#f-mdp button[type=submit]');
      await p.waitForSelector('#f-connexion');
      if (!/plus valable/.test(await p.textContent('#compte-zone'))) throw new Error('pas de message');
      if (!await p.locator('.cx-perime [data-act="mdp-oublie"]').count()) throw new Error('pas de bouton « Recevoir un nouveau lien »');
      await cap(p, 'mdp-3b-perime');
      if (JSON.stringify(await p.evaluate(() => window.FAUX_MDP)) !== '[]') throw new Error('mot de passe enregistré sans lien valable');
    });
    await etape('Lien valable : la page seule n’utilise pas le jeton (robot de Gmail)', async () => {
      await p.goto(URL0 + '?mdp=' + 'a'.repeat(56)); await p.waitForSelector('#f-mdp');
      if (await p.evaluate(() => sessionStorage.getItem('dfmm-jeton-mdp')) !== 'a'.repeat(56)) throw new Error('jeton non gardé');
      await p.waitForTimeout(500);
      if (await p.evaluate(() => window.FAUX_VERIF || 0)) throw new Error('jeton utilisé sans clic');
    });
    await etape('Lien valable de l’e-mail : « Choisir un nouveau mot de passe » puis enregistrement', async () => {
      await p.goto(URL0 + '?mdp=' + 'a'.repeat(56)); await p.waitForSelector('#f-mdp');
      if (/mdp=/.test(await p.evaluate(() => location.href))) throw new Error('jeton resté dans l’adresse');
      await cap(p, 'mdp-4-nouveau');
      await p.click('[data-champ="n-mdp"]');
      if (await p.getAttribute('#n-mdp', 'type') !== 'text') throw new Error('œil inactif');
      await p.fill('#n-mdp', 'court'); await p.click('#f-mdp button[type=submit]');
      if (!/tu en as tapé 5/.test(await p.textContent('#n-err'))) throw new Error('longueur non expliquée');
      await p.fill('#n-mdp', 'nouveau-mdp-1');
      await p.click('#f-mdp button[type=submit]');
      await p.waitForSelector('#mon-dossier');
      if (JSON.stringify(await p.evaluate(() => window.FAUX_MDP)) !== '["nouveau-mdp-1"]') throw new Error('non enregistré');
    });
    await etape('Mes informations : « Changer mon mot de passe » vérifie le mot de passe actuel', async () => {
      await p.goto(URL0 + '#compte-infos'); await p.waitForSelector('[data-act="moi-mdp"]');
      await p.click('[data-act="moi-mdp"]');
      await p.fill('#mm-actuel', 'faux'); await p.fill('#mm-n1', 'encore-nouveau'); await p.fill('#mm-n2', 'encore-nouveau');
      await p.click('#modal-f button:last-child');
      await p.waitForFunction(() => /incorrect/.test(document.querySelector('#mm-err').textContent));
      await cap(p, 'mdp-5-changer');
      await p.fill('#mm-actuel', 'bon-mot-de-passe');
      await p.click('#modal-f button:last-child');
      await p.waitForSelector('#modal', { state: 'hidden' });
      if (JSON.stringify(await p.evaluate(() => window.FAUX_MDP)) !== '["nouveau-mdp-1","encore-nouveau"]') throw new Error(JSON.stringify(await p.evaluate(() => window.FAUX_MDP)));
    });
    await etape('Service éteint : ancien texte Messenger', async () => {
      const c2 = await fenetre(ORDINATEUR); const p2 = await page(c2);
      await p2.addInitScript(() => { const t = setInterval(() => { const b = window.FAUSSE_BASE; if (b) { b.parametres.find(x => x.cle === 'mdp_oubli_actif').valeur = false; clearInterval(t); } }, 0); });
      await p2.goto(URL0 + '#compte'); await p2.waitForSelector('#f-connexion');
      if (await p2.locator('[data-act="mdp-oublie"]').count() || !/Messenger/.test(await p2.textContent('.cx-oubli'))) throw new Error('bouton visible');
      await c2.close();
    });
  } finally {
    await b.close(); srv.close();
  }
  if (erreurs.length) { echecs++; console.log('ERREURS JS : ' + erreurs.join(' | ')); }
  console.log((n - echecs) + ' / ' + n + ' étapes réussies. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

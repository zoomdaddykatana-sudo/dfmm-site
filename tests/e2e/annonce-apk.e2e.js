// Essai de bout en bout de l'annonce de l'application Android (session 12, migration 0067) :
// encadré de l'accueil caché tant que « apk_annonce » est à non, visible à oui avec le lien « apk_lien » ;
// page d'aide « Installer l'application » (#appli) ; avertissements Facebook et iPhone ; rien dans l'APK.
// Lancer : node tests/e2e/annonce-apk.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-annonce-apk-')), WWW = path.join(ICI, 'www');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !s.includes('/.git') && !s.includes('/tests') && !s.includes('/docs') });
const PARAMS = {}; const dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)\)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
PARAMS.inscriptions_ouvertes.valeur = true; PARAMS.version_test.valeur = false;
const ANNONCE = process.env.ANNONCE_NON ? false : true; PARAMS.apk_annonce.valeur = ANNONCE;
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
const scripts = ['faux-supabase.js', 'equipe-faux.js', 'agenda-faux.js', 'discussions-faux.js'];
for (const f of scripts) fs.copyFileSync(path.join(__dirname, f), path.join(WWW, f));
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
    c.auth.signOut = async opts => { window.FAUX_DECONNEXIONS.push(opts || null); S.removeItem(CLE); ecoutes.forEach(f => f('SIGNED_OUT', null)); return { error: null }; };
    return c;
  };
})();`);
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script>' + scripts.map(f => '<script src="' + f + '"></script>').join('') + '<script src="fausse-connexion.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);


const PORT = 8783, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => {
  let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.css') ? 'text/css' : 'application/octet-stream' });
    r.end(d);
  });
});
const TEL = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const UA_FB = UA_ANDROID + ' [FB_IAB/FB4A;FBAV/450.0.0.0;]';
const UA_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const UA_APK = UA_ANDROID + ' DFMMAndroid/400';
const chercher = async (p, t) => { await p.click('.top-cherche'); await p.waitForSelector('#cherche-q'); await p.fill('#cherche-q', t); await p.waitForTimeout(200);
  const r = await p.$$eval('#cherche-res .cherche-r b', a => a.map(x => x.textContent)); await p.keyboard.press('Escape'); return r; };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const page = async ua => {
    const c = await b.newContext(Object.assign({ userAgent: ua }, TEL)); const p = await c.newPage();
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erreurs.push('console : ' + m.text()); });
    return p;
  };
  try {
    const p = await page(UA_ANDROID);
    await p.goto(URL0 + '#accueil'); await p.waitForSelector('.foot'); await p.waitForTimeout(600);
    if (!ANNONCE) {
      await etape('Réglage à non : encadré caché, pas de bouton sur la page d’aide', async () => {
        if (await p.isVisible('#apk-annonce')) throw new Error('encadré visible');
        await p.goto(URL0 + '#appli'); await p.waitForSelector('[data-view="appli"]:not([hidden])');
        if (await p.locator('[data-view="appli"] a[data-apk-lien]:visible').count()) throw new Error('bouton visible');
        if (!(await p.isVisible('[data-view="appli"] [data-sinon="apk_annonce"]'))) throw new Error('« bientôt » absent');
      });
    } else {
      await etape('Accueil : encadré « Android seulement » avec le lien de l’APK', async () => {
        await p.waitForSelector('#apk-annonce:not([hidden])');
        const h = await p.getAttribute('#apk-annonce a[data-apk-lien]', 'href');
        if (!/^https:\/\/github\.com\/.+\/releases\/latest\/download\/DFMM-Community\.apk$/.test(h)) throw new Error('lien : ' + h);
        if (!(await p.textContent('#apk-annonce')).includes('Android seulement')) throw new Error('mention absente');
        await p.locator('#apk-annonce').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(CAPTURES, 'annonce-1-accueil.png') });
      });
      await etape('« Comment l’installer » ouvre la page d’aide', async () => {
        await p.click('#apk-annonce a[href="#appli"]'); await p.waitForSelector('[data-view="appli"]:not([hidden])');
        const t = await p.textContent('[data-view="appli"]');
        for (const m of ['Chrome', 'Autoriser cette source', 'Android 8', 'Mettre à jour l’application']) if (!t.includes(m)) throw new Error('manque : ' + m);
        if (await p.isVisible('#apk-fb') || await p.isVisible('#apk-ios') || await p.isVisible('#apk-ancien')) throw new Error('avertissement affiché à tort');
        if ((await p.locator('[data-view="appli"] a[data-apk-lien]:visible').count()) !== 1) throw new Error('bouton absent');
        await p.screenshot({ path: path.join(CAPTURES, 'annonce-2-aide.png'), fullPage: true });
      });
      await etape('Recherche : « apk » trouve la page d’aide', async () => {
        await p.goto(URL0 + '#accueil'); await p.waitForTimeout(300);
        const r = await chercher(p, 'apk');
        if (!r.includes('Application Android')) throw new Error('résultats : ' + r.join(', '));
      });
      await etape('Navigateur de Facebook : « Ouvrir dans Chrome »', async () => {
        const q = await page(UA_FB); await q.goto(URL0 + '#appli'); await q.waitForSelector('#apk-fb:not([hidden])');
        await q.screenshot({ path: path.join(CAPTURES, 'annonce-3-facebook.png') }); await q.context().close();
      });
      await etape('iPhone : application réservée à Android', async () => {
        const q = await page(UA_IOS); await q.goto(URL0 + '#appli'); await q.waitForSelector('#apk-ios:not([hidden])');
        if (await q.isVisible('#apk-fb')) throw new Error('avertissement Facebook en plus'); await q.context().close();
      });
      await etape('Android 6 : message à la place du téléchargement', async () => {
        const q = await page('Mozilla/5.0 (Linux; Android 6.0.1; OPPO R9sk) AppleWebKit/537.36 Chrome/106.0 Mobile Safari/537.36');
        await q.goto(URL0 + '#accueil'); await q.waitForSelector('#apk-annonce:not([hidden])'); await q.waitForTimeout(300);
        if ((await q.getAttribute('#apk-annonce a[data-apk-lien]', 'href')) !== '#appli') throw new Error('accueil : lien de l’APK proposé');
        await q.goto(URL0 + '#appli'); await q.waitForSelector('#apk-ancien:not([hidden])');
        if (!(await q.textContent('#apk-ancien')).includes('Ton téléphone a Android 6.')) throw new Error('version absente');
        if (await q.locator('[data-view="appli"] a[data-apk-lien]:visible').count()) throw new Error('bouton visible');
        await q.screenshot({ path: path.join(CAPTURES, 'annonce-4-android6.png') }); await q.context().close();
      });
      await etape('Android 8 : pas de message', async () => {
        const q = await page('Mozilla/5.0 (Linux; Android 8.1.0; ARE-L22HN) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36');
        await q.goto(URL0 + '#appli'); await q.waitForSelector('[data-view="appli"]:not([hidden])'); await q.waitForTimeout(300);
        if (await q.isVisible('#apk-ancien')) throw new Error('message affiché à tort');
        if ((await q.locator('[data-view="appli"] a[data-apk-lien]:visible').count()) !== 1) throw new Error('bouton absent'); await q.context().close();
      });
      await etape('Dans l’APK : ni encadré ni page d’aide', async () => {
        const q = await page(UA_APK); await q.goto(URL0 + '#accueil'); await q.waitForSelector('.foot'); await q.waitForTimeout(600);
        if (await q.isVisible('#apk-annonce')) throw new Error('encadré visible dans l’APK');
        await q.goto(URL0 + '#appli'); await q.waitForTimeout(400);
        if (await q.isVisible('[data-view="appli"]')) throw new Error('page d’aide ouverte dans l’APK');
        await q.goto(URL0 + '#accueil'); await q.waitForTimeout(300);
        if ((await chercher(q, 'apk')).includes('Application Android')) throw new Error('entrée de recherche dans l’APK');
        await q.context().close();
      });
    }
    await p.context().close();
    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 3).join(' | ')); });
  } catch (e) { echecs++; console.log('ÉCHEC général : ' + e.message); }
  await b.close(); srv.close();
  console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

// Essai de bout en bout du bouton « Mettre à jour l’application » (demande de Katana du 15/12/2026) :
// le raccourci installé n'a pas de bouton « Actualiser ». Vérifie : bouton uniquement dans Mon compte
// avec la date de la version, bandeau « Nouvelle version disponible » quand le site change en ligne, et rechargement.
// Lancer : node tests/e2e/mise-a-jour.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-mise-a-jour-')), WWW = path.join(ICI, 'www');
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
html = html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^>]*><\/script>/, '<script src="base.js"></script>' + scripts.map(f => '<script src="' + f + '"></script>').join('') + '<script src="fausse-connexion.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

// Serveur avec ETag et Last-Modified (comme GitHub Pages), y compris pour les requêtes HEAD.
const crypto = require('crypto');
const PORT = 8781, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => {
  let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); r.end(); return; }
    const st = fs.statSync(f);
    r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream',
      'ETag': '"' + crypto.createHash('md5').update(d).digest('hex') + '"', 'Last-Modified': st.mtime.toUTCString() });
    r.end(q.method === 'HEAD' ? undefined : d);
  });
});
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png') });
  try {
    // Le site affiche la date la plus récente des 3 fichiers surveillés (FICHIERS_MAJ de js/app.js) : les fixer tous les trois.
    const VERSION_FIXE = new Date('2026-12-15T11:30:00Z');
    for (const f of ['index.html', 'js/app.js', 'js/regles.js']) fs.utimesSync(path.join(WWW, f), VERSION_FIXE, VERSION_FIXE);
    const c = await b.newContext(TELEPHONE);
    await c.addInitScript(() => localStorage.setItem('faux-membre', '1'));
    const p = await c.newPage();
    await p.clock.install({ time: new Date('2026-12-15T12:00:00Z') });   // pour avancer de 30 minutes (vérification régulière)
    const trenteMinutes = async () => { await p.clock.runFor(30 * 60 * 1000 + 1000); await p.waitForTimeout(800); };
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });

    const bouton = '.cm-appli [data-act=maj-appli]';
    const verifierBouton = async nombre => {
      const n = await p.locator('[data-act=maj-appli]:visible').count();
      if (n !== nombre) throw new Error(p.url() + ' : ' + n + ' bouton(s) au lieu de ' + nombre);
    };
    await etape('Aucun bouton de mise à jour sur l’accueil', async () => {
      await p.goto(URL0 + '#accueil'); await p.waitForSelector('.foot');
      await verifierBouton(0);
    });
    await etape('Mon compte : bloc Application avec la date de la version', async () => {
      await p.evaluate(() => { const s = { user: { id: 'admin-faux', email: 'joueur@test.invalid' } }; localStorage.setItem('sb-faux-auth-token', JSON.stringify(s)); });
      await p.goto(URL0 + '#compte'); await p.reload(); await p.waitForSelector('.cm-appli [data-act=maj-appli]');
      await p.waitForTimeout(800); await p.goto(URL0 + '#accueil'); await p.goto(URL0 + '#compte'); await p.waitForSelector('.cm-appli .maj-version');
      const t = await p.textContent('.cm-appli .maj-version');
      if (!/version du \d\d\/\d\d\/\d{4} à \d\d h \d\d/.test(t)) throw new Error('texte : ' + t);
      if (!t.includes('15/12/2026 à 14 h 30')) throw new Error('heure de Madagascar attendue, lu : ' + t);
      await verifierBouton(1);
      await p.locator('.cm-appli').scrollIntoViewIfNeeded(); await cap(p, 'maj-1-mon-compte');
    });
    await etape('Pas de bandeau tant que le site n’a pas changé', async () => {
      await trenteMinutes();
      if (await p.isVisible('#maj')) throw new Error('bandeau affiché à tort');
    });
    await etape('Nouvelle version en ligne : bandeau « Nouvelle version disponible »', async () => {
      fs.appendFileSync(path.join(WWW, 'js/app.js'), '\n// nouvelle version\n');
      await trenteMinutes();
      await p.waitForSelector('#maj:not([hidden])'); await verifierBouton(1);
    });
    await etape('Ni bouton ni avis hors de la page principale de Mon compte', async () => {
      for (const onglet of ['accueil', 'agenda', 'equipe', 'discussions', 'compte-infos']) {
        await p.goto(URL0 + '#' + onglet);
        await p.waitForSelector(onglet === 'compte-infos' ? '#mon-dossier .cm-sortie' : '[data-view="' + onglet + '"]');
        await verifierBouton(0);
        if (await p.isVisible('#maj')) throw new Error('avis visible sur ' + onglet);
      }
      await p.goto(URL0 + '#compte'); await p.waitForSelector(bouton);
      await p.waitForSelector('#maj'); await verifierBouton(1);
    });
    await etape('« Plus tard » cache le bandeau pour cette version', async () => {
      await p.click('#maj [data-act=maj-plus-tard]'); await p.waitForTimeout(300);
      await trenteMinutes();
      if (await p.isVisible('#maj')) throw new Error('bandeau revenu');
    });
    await etape('« Mettre à jour » vide les copies et recharge la page', async () => {
      await p.evaluate(async () => { window.ANCIENNE_PAGE = true; const k = await caches.open('essai'); await k.put('x', new Response('x')); });
      await Promise.all([p.waitForNavigation(), p.click(bouton)]);
      await p.waitForSelector(bouton);
      const r = await p.evaluate(async () => ({ ancienne: !!window.ANCIENNE_PAGE, caches: await caches.keys() }));
      if (r.ancienne) throw new Error('page non rechargée');
      if (r.caches.includes('essai')) throw new Error('copies non vidées');
    });
    await c.close();
    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 3).join(' | ')); });
  } catch (e) { echecs++; console.log('ÉCHEC général : ' + e.message); }
  await b.close(); srv.close();
  console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

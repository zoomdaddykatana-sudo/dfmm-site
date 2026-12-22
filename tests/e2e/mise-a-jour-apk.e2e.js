// Essai de bout en bout de la mise à jour sans réinstaller (application Android, session 7, 20/12/2026).
// Un faux Capacitor imite le téléphone : CapacitorHttp (lectures sur le « site en ligne »), Filesystem (dossier DATA)
// et WebView (dossier servi, gardé pour les ouvertures suivantes). Vérifie : préparation discrète des seuls fichiers
// changés, installation à la prochaine ouverture, bouton « Mettre à jour l’application », CSP de l'application,
// « déjà à jour », APK trop ancien, nettoyage des anciens dossiers.
// Lancer : node tests/e2e/mise-a-jour-apk.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), { execFileSync } = require('child_process');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-maj-apk-'));
const EN_LIGNE = path.join(ICI, 'en-ligne'), APK = path.join(ICI, 'apk'), DATA = path.join(ICI, 'data');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true }); fs.mkdirSync(DATA);
fs.cpSync(SITE, EN_LIGNE, { recursive: true, filter: s => !/\/(\.git|tests|docs|supabase|outils|app-android|node_modules)(\/|$)/.test(s.slice(SITE.length)) });
const PARAMS = {}; const dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)\)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [] };
base.membres.push({ id: 1, user_id: 'admin-faux', matricule: 99001, nom_gamer: 'Faux Joueur', statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
base.periodes.push({ id: 101, membre_id: 1, debut: '2026-11-17T21:00:00Z', fin: null });
fs.writeFileSync(path.join(EN_LIGNE, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
const scripts = ['faux-supabase.js', 'equipe-faux.js', 'agenda-faux.js', 'discussions-faux.js'];
for (const f of scripts) fs.copyFileSync(path.join(__dirname, f), path.join(EN_LIGNE, f));
let html = fs.readFileSync(path.join(EN_LIGNE, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script>' + scripts.map(f => '<script src="' + f + '"></script>').join(''));
fs.writeFileSync(path.join(EN_LIGNE, 'index.html'), html);
const publier = () => execFileSync('node', [path.join(SITE, 'outils/version-appli.mjs'), EN_LIGNE, '--copies']);
const manifeste = d => JSON.parse(fs.readFileSync(path.join(d, 'version-appli.json'), 'utf8'));
// APK : copie du site (comme app-android/preparer.sh) : liste des fichiers, puis CSP retouchée, page de départ.
publier();
fs.cpSync(EN_LIGNE, path.join(APK, 'dfmm-site'), { recursive: true, filter: s => !s.includes('/appli') });
execFileSync('node', [path.join(SITE, 'outils/version-appli.mjs'), path.join(APK, 'dfmm-site')]);
const idx = path.join(APK, 'dfmm-site/index.html');
fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace(/img-src 'self' data: blob:/, '$& https://raw.githubusercontent.com'));
fs.writeFileSync(path.join(APK, 'index.html'), '<meta http-equiv="refresh" content="0;url=dfmm-site/index.html">');

// Téléphone imité : dossier servi (WebView), dossier gardé pour la prochaine ouverture, téléchargements comptés.
const ETAT = { servi: APK, garde: null, telecharges: [] };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const dansData = p => { const f = path.resolve(DATA, p); if (!f.startsWith(DATA + path.sep)) throw Error('hors de DATA'); return f; };
const NATIF = {
  'WebView.getServerBasePath': () => ({ path: ETAT.servi }),
  'WebView.setServerBasePath': o => { ETAT.servi = o.path; return {}; },
  'WebView.persistServerBasePath': () => { ETAT.garde = ETAT.servi; return {}; },
  'Filesystem.writeFile': o => { const f = dansData(o.path); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, o.encoding ? o.data : Buffer.from(o.data, 'base64')); return { uri: 'file://' + f }; },
  'Filesystem.rmdir': o => { const f = dansData(o.path); if (!fs.existsSync(f)) throw Error('absent'); fs.rmSync(f, { recursive: true }); return {}; },
  'Filesystem.stat': o => { const f = dansData(o.path); if (!fs.existsSync(f)) throw Error('absent'); return { size: fs.statSync(f).size }; },
  // Comme le vrai module (ionfilesystem 2.0.0, resolveAsLocalFile) : barre oblique à la fin pour un dossier (22/12/2026).
  'Filesystem.getUri': o => { const f = dansData(o.path); return { uri: 'file://' + f + (fs.existsSync(f) && fs.statSync(f).isDirectory() ? '/' : '') }; }
};
const PORT = 8782, URL0 = 'http://localhost:' + PORT + '/dfmm-site/index.html';
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0].split('#')[0]);
  if (u === '/__natif') {
    let corps = ''; q.on('data', x => { corps += x; }); q.on('end', () => {
      const { plugin, methode, options } = JSON.parse(corps);
      // Refus du module rendu en 200 avec « erreur » (le vrai pont Android ne passe pas par le réseau).
      let res; try { res = NATIF[plugin + '.' + methode](options); } catch (e) { res = { erreur: e.message }; }
      r.writeHead(200, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(res));
    });
    return;
  }
  const enLigne = u.startsWith('/__enligne/');
  let f = enLigne ? path.join(EN_LIGNE, u.slice(11)) : path.join(ETAT.servi, u);
  if (enLigne && u.includes('/appli/')) ETAT.telecharges.push(u.split('/').pop());
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    r.end(d);
  });
});
// Faux Capacitor (window.Capacitor.nativePromise, comme native-bridge.js) : CapacitorHttp lit le « site en ligne »,
// en rendant le JSON déjà lu et le reste en base64 (comme Android) ; setServerBasePath recharge l'application.
const FAUX_CAPACITOR = () => {
  if (location.protocol !== 'http:') return;   // page vide entre deux ouvertures
  const SITE_REEL = 'https://zoomdaddykatana-sudo.github.io/dfmm-site/';
  const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  window.Capacitor = { nativePromise: async (plugin, methode, options) => {
    if (plugin === 'CapacitorHttp') {
      if (!options.url.startsWith(SITE_REEL)) throw Error('adresse inattendue ' + options.url);
      const r = await fetch('/__enligne/' + options.url.slice(SITE_REEL.length));
      const ct = r.headers.get('content-type') || '';
      const data = ct.includes('application/json') ? await r.json() : options.responseType === 'arraybuffer' ? b64(await r.arrayBuffer()) : await r.text();
      return { status: r.status, data };
    }
    const r = await fetch('/__natif', { method: 'POST', body: JSON.stringify({ plugin, methode, options }) });
    const res = await r.json();
    if (res.erreur) throw Error(res.erreur);
    if (plugin === 'WebView' && methode === 'setServerBasePath') setTimeout(() => location.reload(), 50);
    return res;
  } };
  localStorage.setItem('faux-membre', '1');
  localStorage.setItem('sb-faux-auth-token', JSON.stringify({ user: { id: 'admin-faux', email: 'joueur@test.invalid' } }));
};
// APK installé : juste le minimum exigé par le dépôt (un numéro écrit en dur devenait « trop ancien » à chaque relèvement).
const APK_NUMERO = parseInt(fs.readFileSync(path.join(SITE, 'app-android/version-minimale.txt'), 'utf8'), 10);
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile DFMMAndroid/' + APK_NUMERO };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png') });
  const attendre = async (fn, ms = 8000) => { const t = Date.now(); while (!(await fn())) { if (Date.now() - t > ms) throw Error('délai dépassé'); await new Promise(ok => setTimeout(ok, 100)); } };
  try {
    const c = await b.newContext(TELEPHONE);
    await c.addInitScript(FAUX_CAPACITOR);
    const p = await c.newPage();
    p.on('pageerror', e => erreurs.push('page : ' + e.message));
    // Fichier facultatif absent de l'essai (données embarquées) : refus attendu, pas une erreur.
    p.on('console', m => { if (m.type() === 'error' && !/donnees-embarquees\.json/.test(m.location().url)) erreurs.push('console : ' + m.text() + ' ' + m.location().url); });
    await p.clock.install();
    const verifier = async () => { await p.clock.runFor(30 * 60 * 1000 + 1000); await p.waitForTimeout(300); };
    // Ouverture de l'application : Android reprend le dossier gardé (Bridge.java), sinon la copie de l'APK.
    const ouvrir = async () => { ETAT.servi = ETAT.garde || APK; await p.goto('about:blank'); await p.goto(URL0 + '#compte'); await p.waitForSelector('.cm-appli [data-act=maj-appli]'); await p.waitForTimeout(600); };

    await etape('Ouverture : version de l’APK, aucun bandeau', async () => {
      await ouvrir(); await verifier();
      if (await p.isVisible('#maj')) throw Error('bandeau affiché à tort');
      if (ETAT.telecharges.length || fs.existsSync(path.join(DATA, 'maj-a'))) throw Error('préparation inutile');
      if (!/version du \d\d\/\d\d\/\d{4}/.test(await p.textContent('.cm-appli .maj-version'))) throw Error('date absente');
    });
    await etape('Nouvelle version en ligne : seul le fichier changé est téléchargé, bandeau affiché', async () => {
      fs.appendFileSync(path.join(EN_LIGNE, 'js/app.js'), '\n// nouvelle version 2\n'); publier();
      await verifier();
      await p.waitForSelector('#maj:not([hidden])');
      if (ETAT.telecharges.length !== 1) throw Error(ETAT.telecharges.length + ' téléchargement(s)');
      const pret = path.join(DATA, 'maj-a/dfmm-site');
      if (!fs.readFileSync(path.join(pret, 'js/app.js'), 'utf8').endsWith('// nouvelle version 2\n')) throw Error('app.js non mis à jour');
      if (fs.readFileSync(path.join(pret, 'icons/icone-512.png')).compare(fs.readFileSync(path.join(EN_LIGNE, 'icons/icone-512.png')))) throw Error('image abîmée');
      if (!fs.existsSync(path.join(DATA, 'maj-a/index.html'))) throw Error('page de départ absente');
      if (ETAT.servi !== APK) throw Error('dossier changé sans attendre');
      await cap(p, 'maj-apk-1-prete');
    });
    await etape('Prochaine ouverture : la nouvelle version est installée et gardée', async () => {
      await ouvrir();
      await attendre(async () => ETAT.servi.endsWith('/maj-a') && ETAT.garde && ETAT.garde.endsWith('/maj-a') && await p.$('.cm-appli'));
      if (await p.evaluate(() => localStorage.getItem('dfmm-maj-prete'))) throw Error('mise à jour préparée non effacée');
    });
    await etape('Bouton « Mettre à jour » : index.html changé, CSP de l’application gardée, redémarrage', async () => {
      const f = path.join(EN_LIGNE, 'index.html'); fs.appendFileSync(f, '\n<!-- version 3 -->\n'); publier();
      ETAT.telecharges = [];
      await p.evaluate(() => { window.ANCIENNE_PAGE = true; });
      await p.click('.cm-appli [data-act=maj-appli]');
      await attendre(async () => ETAT.servi.endsWith('/maj-b') && !(await p.evaluate(() => window.ANCIENNE_PAGE).catch(() => true)));
      await p.waitForSelector('.cm-appli [data-act=maj-appli]');
      if (ETAT.telecharges.length !== 1) throw Error(ETAT.telecharges.length + ' téléchargement(s)');
      const h = fs.readFileSync(path.join(DATA, 'maj-b/dfmm-site/index.html'), 'utf8');
      if (!h.includes('<!-- version 3 -->') || !h.includes("img-src 'self' data: blob: https://raw.githubusercontent.com")) throw Error('index.html incorrect');
      await attendre(async () => !fs.existsSync(path.join(DATA, 'maj-a')) && ETAT.garde.endsWith('/maj-b'));
    });
    await etape('Déjà à jour : rien de téléchargé', async () => {
      ETAT.telecharges = [];
      await p.click('.cm-appli [data-act=maj-appli]');
      await attendre(async () => /déjà à jour/.test(await p.textContent('#toast')));
      if (ETAT.telecharges.length) throw Error('téléchargement inutile');
    });
    await etape('Adresse avec une barre à la fin (préparée par un ancien APK) : dossier utilisé gardé', async () => {
      ETAT.garde = path.join(DATA, 'maj-b') + '/';
      await ouvrir(); await p.waitForTimeout(500);
      if (!fs.existsSync(path.join(DATA, 'maj-b/dfmm-site/index.html'))) throw Error('dossier utilisé effacé');
      ETAT.garde = path.join(DATA, 'maj-b');
    });
    await etape('Liste en ligne plus ancienne (cache de GitHub) : pas de retour en arrière', async () => {
      const f = path.join(EN_LIGNE, 'version-appli.json'), bon = fs.readFileSync(f), m = manifeste(EN_LIGNE);
      m.version = 'ancienne'; m.date = '2026-01-01T00:00:00Z'; fs.writeFileSync(f, JSON.stringify(m));
      ETAT.telecharges = [];
      await verifier();
      if (await p.isVisible('#maj') || fs.existsSync(path.join(DATA, 'maj-a'))) throw Error('ancienne version préparée');
      await p.click('.cm-appli [data-act=maj-appli]');
      await attendre(async () => /déjà à jour/.test(await p.textContent('#toast')));
      fs.writeFileSync(f, bon);
    });
    await etape('APK trop ancien pour la version en ligne : lien de la nouvelle application', async () => {
      const m = manifeste(EN_LIGNE); m.version = 'essai-apk-min'; m.apk_min = APK_NUMERO + 1;
      fs.writeFileSync(path.join(EN_LIGNE, 'version-appli.json'), JSON.stringify(m));
      await verifier();
      await p.waitForSelector('#maj a[href$="DFMM-Community.apk"]');
      if (fs.existsSync(path.join(DATA, 'maj-a'))) throw Error('préparée malgré un APK trop ancien');
      await cap(p, 'maj-apk-2-trop-ancien');
    });
    await c.close();
    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 3).join(' | ')); });
  } catch (e) { echecs++; console.log('ÉCHEC général : ' + e.message); }
  await b.close(); srv.close();
  console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

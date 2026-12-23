// Essai de bout en bout de l'onglet Administration > Système > Outil privé : la page vient de la base, le site ne fait que
// l'afficher et enchaîner les appels. Fausse page, fausse base.
// Lancer : node tests/e2e/outil.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-outil-')), WWW = path.join(ICI, 'www');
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
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8797, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  async function fenetre(opts) {
    const c = await b.newContext(Object.assign({ acceptDownloads: true }, opts));
    await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); }));
    const p = await c.newPage(); p.setDefaultTimeout(5000);
    await p.clock.setFixedTime(new Date('2026-12-06T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const egal = (a, b, quoi) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(quoi + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b)); };
  const FAUX = page => {
    window.RECUS = []; window.LUS = [];
    const html = (n, txt) => page || '<textarea id="t" data-op-c="texte">' + (txt || '') + '</textarea><select id="s" data-op-c="tri" data-op-change="voir"><option>a</option><option>b</option></select>'
      + '<button class="btn" type="button" data-act="op" data-a="lancer">Lancer</button><button class="btn" type="button" data-act="op" data-a="stop">Arrêter</button><p id="n">' + n + '</p>'
      + '<details data-op-id="7"><summary>Détail</summary><button class="btn" type="button" data-act="op" data-a="oter" data-id="7" data-confirme="Ôter <7> ?">Ôter</button></details>';
    window.FAUX_RPC = { outil_prive: ({ p }) => {
      window.RECUS.push(p);
      if (p.a === 'lancer') return { html: html(0, 'reste'), toast: 'Parti.', appel: { fonction: 'f', corps: { x: 1 } }, puis: { a: 'suite', n: 1 } };
      if (p.a === 'suite' && p.n < 3 && !p.erreur && !p.stop) return { html: html(p.n, p.champs.texte), appel: { fonction: 'f', corps: { x: p.n + 1 } }, puis: { a: 'suite', n: p.n + 1 } };
      return { html: html(p.erreur || 'fin ' + (p.n || p.a), p.champs.texte) };
    } };
    window.FAUX_INVOKE = async (f, o) => { window.LUS.push(o.body.x); await new Promise(r => setTimeout(r, window.DELAI || 100)); return window.RATE ? { data: { erreur: 'Panne.' }, error: null } : { data: { resultat: 'ok' }, error: null }; };
  };
  const dit = (p, t) => p.waitForFunction(x => document.querySelector('#n').textContent === x, t);
  try {
    for (const [nom, opts] of [['telephone', TELEPHONE], ['ordinateur', ORDINATEUR]]) {
      const { c, p } = await fenetre(opts);
      await p.addInitScript(FAUX, process.env.OUTIL_PAGE ? fs.readFileSync(process.env.OUTIL_PAGE, 'utf8') : '');
      await p.goto(URL0 + '#admin-r-systeme'); await p.waitForTimeout(1000);
      await p.click('a[href="#admin-outil"]:visible');
      if (process.env.OUTIL_PAGE) {
        await p.click('.op-j summary'); await cap(p, 'outil-' + nom);
        await etape(nom + ' : largeur', async () => { if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('la page dépasse'); });
        await c.close(); continue;
      }
      await etape(nom + ' : page rendue par la base', () => dit(p, 'fin voir'));
      await etape(nom + ' : appels enchaînés, champs et détail ouvert gardés', async () => {
        await p.click('details summary'); await p.click('[data-a="lancer"]'); await dit(p, 'fin 3');
        egal(await p.evaluate(() => window.LUS), [1, 2, 3], 'appels'); egal(await p.inputValue('#t'), 'reste', 'champ');
        egal(await p.evaluate(() => document.querySelector('details').open), true, 'détail');
      });
      await etape(nom + ' : arrêt demandé', async () => { await p.evaluate(() => { window.LUS = []; window.DELAI = 1000; }); await p.click('[data-a="lancer"]'); await p.waitForFunction(() => window.LUS.length === 1); await p.click('[data-a="stop"]'); await dit(p, 'fin 1'); await p.evaluate(() => { window.DELAI = 100; }); });
      await etape(nom + ' : panne de la fonction transmise', async () => { await p.evaluate(() => { window.RATE = true; }); await p.click('[data-a="lancer"]'); await dit(p, 'Panne.'); });
      await etape(nom + ' : liste modifiée', async () => { await p.selectOption('#s', 'b'); await dit(p, 'fin voir'); egal(await p.evaluate(() => window.RECUS.at(-1).champs.tri), 'b', 'tri'); });
      await etape(nom + ' : confirmation', async () => { await p.click('[data-a="oter"]'); egal(await p.textContent('#modal-b'), 'Ôter <7> ?', 'question'); await p.click('#modal-f .danger'); await dit(p, 'fin oter'); egal(await p.evaluate(() => [window.RECUS.at(-1).id, document.querySelector('#modal').hidden]), ['7', true], 'demande'); });
      await c.close();
    }
  } catch (e) { echecs++; console.log('ÉCHEC : ' + e.message); }
  if (erreurs.length) { echecs++; console.log('Erreurs : ' + erreurs.join(' | ')); }
  console.log(echecs ? echecs + ' échec(s)' : n + ' étapes réussies'); await b.close(); srv.close(); process.exit(echecs ? 1 : 0);
});

// Essai de bout en bout de l'étape 2 de « DFMM Community » (12/12/2026) : nom affiché, accueil de la communauté
// (« Nos activités »), page « Activités » et page « LEAGUE UV » (prochain match, liens, distinctions).
// Fausse base en mémoire (tests/e2e/faux-supabase.js) : aucune donnée réelle.
// Lancer : node tests/e2e/community.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-comm-')), WWW = path.join(ICI, 'www');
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
  jours_match: [{ id: 1, jour: '2026-12-16', debut: '2026-12-16T13:00:00Z', carte: 'Craqué', statut: 'prevu' }],
  salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [] };
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
fs.copyFileSync(path.join(__dirname, 'equipe-faux.js'), path.join(WWW, 'equipe-faux.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="equipe-faux.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8770, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  async function fenetre(opts, visiteur) {
    const c = await b.newContext(opts);
    await c.addInitScript(v => { if (v) localStorage.setItem('faux-visiteur', '1'); window.FAUX_ROLE = v ? 'visiteur' : 'admin';
      document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); }); }, !!visiteur);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const vue = async (p, v) => (await p.textContent('section[data-view="' + v + '"]')).replace(/\s+/g, ' ');
  const contient = (t, mots) => { for (const m of mots) if (t.indexOf(m) < 0) throw new Error('« ' + m + ' » absent : ' + t.slice(0, 300)); };
  const visible = async (p, sel) => p.$eval(sel, e => !!(e.offsetWidth || e.offsetHeight));
  try {
    let { c, p } = await fenetre(TELEPHONE, true);
    await p.goto(URL0 + '#accueil'); await p.waitForTimeout(1200);
    await etape('Téléphone, visiteur : nom affiché « DFMM Community » en haut', async () => {
      const t = await p.textContent('.brand'); contient(t, ['DFMM Community', 'Delta Force Mobile Madagascar']);
      if (t.indexOf('LEAGUE UV') >= 0) throw new Error('ancien nom encore en haut');
    });
    await etape('Accueil : titre de la communauté, bouton « Rejoindre DFMM » vers le guide', async () => {
      const t = await vue(p, 'accueil');
      contient(t, ['DELTA FORCE MOBILE MADAGASCAR', 'UNE ÎLE. UNE PASSION.', 'UNE COMMUNAUTÉ.', 'Rejoindre DFMM']);
      if (!await visible(p, '.hm-invitation a[href="rejoindre-dfmm.html"]')) throw new Error('invitation absente');
      if (await visible(p, '#home-chiffres')) throw new Error('chiffres sans source');
    });
    await etape('Accueil : « Nos activités » avec les 5 activités (depuis l’étape 5, plus aucune « Bientôt » : Extraction, Détonation et Rencontres mènent à l’agenda)', async () => {
      const t = await vue(p, 'accueil');
      contient(t, ['Nos activités', 'Tout voir', 'LEAGUE UV', 'Équipe nationale', 'Extraction', 'Détonation', 'Rencontres']);
      const nb = await p.$$eval('section[data-view="accueil"] .act-carte', l => l.length); if (nb !== 5) throw new Error(nb + ' cartes');
      const bt = await p.$$eval('section[data-view="accueil"] .act-bientot', l => l.length); if (bt !== 0) throw new Error(bt + ' « Bientôt »');
      if (!(await p.$('section[data-view="accueil"] a.act-carte[href="#agenda-f-rencontre"]'))) throw new Error('carte Rencontres sans lien');
    });
    await etape('Accueil : les échéances restent dans leurs rubriques ; « Comment ça marche » et les distinctions ont quitté l’accueil', async () => {
      const t = await vue(p, 'accueil');
      if (/PROCHAIN RENDEZ-VOUS|Prochain classement|Cagnotte|À venir|Discussions récentes/i.test(t)) throw new Error('ancien bloc');
      if (t.indexOf('Comment ça marche') >= 0 || t.indexOf('Les distinctions') >= 0) throw new Error('blocs LEAGUE UV encore sur l’accueil');
      await cap(p, 'community-1-accueil-telephone');
    });
    await etape('Téléphone : barre du bas sans « Activités » (depuis l’étape 4 : Accueil, Équipe, Agenda, Discussions, Mon compte)', async () => {
      if (await visible(p, '#nav a[data-nav="activites"]')) throw new Error('Activités visible dans la barre du bas');
      for (const k of ['accueil', 'equipe', 'agenda', 'discussions', 'compte']) if (!(await visible(p, '#nav a[data-nav="' + k + '"]'))) throw new Error(k + ' absent');
    });
    await p.click('section[data-view="accueil"] a[href="#activites"]'); await p.waitForTimeout(600);
    await etape('« Tout voir » ouvre la page Activités : 5 cartes, saison affichée sur la LEAGUE UV', async () => {
      if (!(await p.evaluate(() => location.hash === '#activites'))) throw new Error('adresse ' + await p.evaluate(() => location.hash));
      const t = await vue(p, 'activites');
      contient(t, ['Activités', 'LEAGUE UV', 'Saison Aurora', 'Équipe nationale', 'Opérations · Extraction', 'Détonation', 'Rencontres', 'En vrai']);
      await cap(p, 'community-2-activites-telephone');
    });
    await p.click('section[data-view="activites"] a[href="#league-uv"]'); await p.waitForTimeout(900);
    await etape('Page LEAGUE UV : texte de la ligue, prochain match (date et carte), liens', async () => {
      const t = await vue(p, 'league-uv');
      contient(t, ['LEAGUE UV · Saison Aurora', 'Victory Unite, saison après saison', 'PROCHAIN MATCH', 'Craqué', 'Classements', 'Événements', 'Matchs libres', 'Règlement']);
    });
    await etape('Page LEAGUE UV : « Comment ça marche » et les 6 familles de distinctions', async () => {
      const t = await vue(p, 'league-uv');
      contient(t, ['Comment ça marche', 'Je m’inscris', 'Les distinctions', 'Eliminator', 'Medic', 'Survivor']);
      const nb = await p.$$eval('#home-board .dist-t', l => l.length); if (nb !== 6) throw new Error(nb + ' familles');
      await cap(p, 'community-3-league-telephone');
    });
    await p.click('section[data-view="league-uv"] a[href="#classements"]'); await p.waitForTimeout(600);
    await etape('Le lien Classements mène à la page Classements, inchangée', async () => {
      if (!(await visible(p, '#cl-seg'))) throw new Error('page Classements non affichée');
    });
    await p.evaluate(() => { location.hash = '#accueil'; }); await p.waitForTimeout(800);
    await p.click('section[data-view="accueil"] .act-carte[href="#equipe"]', { timeout: 5000 }); await p.waitForTimeout(900);
    await etape('La carte « Équipe nationale » de l’accueil ouvre l’onglet de l’équipe', async () => {
      if (!(await p.evaluate(() => location.hash === '#equipe'))) throw new Error('adresse ' + await p.evaluate(() => location.hash));
    });
    await c.close();

    ({ c, p } = await fenetre(ORDINATEUR, false));
    await p.goto(URL0 + '#accueil'); await p.waitForTimeout(1200);
    await etape('Ordinateur : « Activités » dans le menu du haut, et allumé sur la page LEAGUE UV', async () => {
      if (!(await visible(p, '#nav a[data-nav="activites"]'))) throw new Error('Activités absent du menu');
      await p.click('#nav a[data-nav="activites"]'); await p.waitForTimeout(500);
      await p.click('section[data-view="activites"] a[href="#league-uv"]'); await p.waitForTimeout(800);
      if (!(await p.$eval('#nav a[data-nav="activites"]', a => a.classList.contains('on')))) throw new Error('lien non allumé');
      await cap(p, 'community-4-league-ordinateur');
    });
    await p.goto(URL0 + '#accueil'); await p.waitForTimeout(1000);
    await etape('Ordinateur : accueil avec les activités sur 3 colonnes', async () => {
      const cols = await p.$eval('section[data-view="accueil"] .act-grille', e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
      if (cols !== 3) throw new Error(cols + ' colonnes');
      await cap(p, 'community-5-accueil-ordinateur');
    });
    await c.close();
    await etape('Aucune erreur dans la console', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 3).join(' | ')); });
  } catch (e) { echecs++; console.log('ERREUR ' + e.message); }
  await b.close(); srv.close();
  console.log((n - echecs) + ' étape(s) réussie(s) sur ' + n + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

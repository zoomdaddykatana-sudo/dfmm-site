// Essai de bout en bout de l'onglet Administration > Résultats > Joueurs malagasy (migration 0107) : ajout d'UID, lecture
// joueur par joueur, aperçu Guerre, tri, recherche, arrêt à la limite du service, retrait. Faux joueurs et fausse base.
// Lancer : node tests/e2e/suivi-joueurs.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-suivi-')), WWW = path.join(ICI, 'www');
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
  const noms = p => p.$$eval('.sj-j .sj-nom b', a => a.map(x => x.textContent));
  const fini = p => p.waitForFunction(() => /sur \d+\.$/.test(document.querySelector('#sj-avance').textContent));
  // Fausse base : mêmes réponses que suivi_ajouter, suivi_liste, suivi_retirer et la fonction stats-joueurs.
  const FAUX = () => {
    const J = window.SUIVI = []; let n = 0; window.LUS = []; window.REPONSES = {};
    const G = (m, k, pts) => ({ matchesPlayed: m, winRate: 0.614, totalKills: k, score: String(k * 300), playTime: '36000', rankedPoints: pts, rankedPointsMax: pts + 900, scoreShoot: 79, scoreSurvive: 72, scoreTeam: 64, scoreTarget: 51, scoreVehicle: 62,
      capturePoints: 1343, assists: 1759, bulletDischargedHitRatio: 0.2311, headshotRatio: 0.1026, vehicleUseTime: '7200', vehicleKills: 26, damageToVehicle: '27006', vehiclesDestroyed: 16 });
    window.FAUX_RPC = {
      suivi_liste: () => JSON.parse(JSON.stringify(J)),
      suivi_ajouter: ({ p_uids }) => { const r = { ajoutes: [], deja: 0, refuses: [] }; new Set(p_uids).forEach(u => { if (!/^\d{5,25}$/.test(u)) r.refuses.push(u); else if (J.some(j => j.uid === u)) r.deja++; else { J.push({ id: ++n, uid: u, pseudo: null, matricule: null, niveau: null, guerre: null, guerre_le: null, resultat: null, essai_le: null }); r.ajoutes.push(n); } }); return r; },
      suivi_retirer: ({ p_id }) => { J.splice(J.findIndex(j => j.id === p_id), 1); }
    };
    window.FAUX_INVOKE = async (f, o) => {
      const j = J.find(x => x.id === o.body.joueur), res = window.REPONSES[j.uid] || 'ok'; window.LUS.push(j.id);
      j.essai_le = new Date(Date.now() + window.LUS.length * 1000).toISOString(); j.resultat = res;
      if (res === 'ok') Object.assign(j, { pseudo: j.id === 1 ? '<b>Zoky' : 'Faux ' + j.id, matricule: j.id === 1 ? 7 : null, niveau: 50, guerre: G(100 * j.id, 6000 / j.id, 3000 + j.id), guerre_le: '2026-12-06T06:00:00Z' });
      return { data: { resultat: res }, error: null };
    };
  };
  try {
    for (const [nom, opts] of [['telephone', TELEPHONE], ['ordinateur', ORDINATEUR]]) {
      const { c, p } = await fenetre(opts);
      await p.addInitScript(FAUX);
      await p.goto(URL0 + '#admin-r-resultats'); await p.waitForTimeout(1000);
      await etape(nom + ' : onglet dans la rubrique Résultats, liste vide', async () => {
        await p.click('a[href="#admin-suivi"]:visible'); await p.waitForSelector('#sj-liste');
        await p.waitForFunction(() => /Aucun joueur enregistré/.test(document.querySelector('#sj-liste').textContent));
      });
      await etape(nom + ' : sans UID, message', async () => { await p.click('[data-act="sj-ajouter"]'); egal(await p.textContent('#sj-aj-err'), 'Colle au moins un UID.', 'message'); });
      await etape(nom + ' : plusieurs UID ajoutés puis lus, le mauvais reste à corriger', async () => {
        await p.evaluate(() => { window.REPONSES['9900003'] = 'introuvable'; });
        await p.fill('#sj-uids', '9900001\n9900002, 9900003\nabc'); await p.click('[data-act="sj-ajouter"]'); await fini(p);
        egal(await p.inputValue('#sj-uids'), 'abc', 'reste'); egal(await p.evaluate(() => window.LUS), [1, 2, 3], 'lectures');
        egal(await noms(p), ['<b>Zoky', 'Faux 2', 'UID 9900003'], 'noms'); egal(await p.textContent('#sj-avance'), '2 joueurs lus sur 3.', 'bilan');
      });
      await etape(nom + ' : aperçu Guerre comme dans le jeu', async () => {
        await p.click('.sj-j[data-sj="1"] summary');
        const t = (await p.textContent('.sj-j[data-sj="1"]')).replace(/[\s\u202f\u00a0]+/g, ' ');
        for (const x of ['DFMM-7', 'Record en carrière3 901 pts', 'Temps de jeu10 h', 'Score/min3 000', '% de victoire61,4 %', 'Sauvetages1 759', 'Éliminations/min10,0', 'Précision23,1 %', 'Par tir à la tête10,3 %', 'Conduite2,0 h']) if (!t.includes(x)) throw new Error('absent : ' + x + ' dans ' + t);
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('la page dépasse en largeur');
        await cap(p, 'suivi-' + nom);
      });
      await etape(nom + ' : ranger et rechercher', async () => {
        await p.selectOption('#sj-tri', 'matchs'); egal((await noms(p))[0], 'Faux 2', 'plus de matchs');
        await p.selectOption('#sj-tri', 'elim'); egal((await noms(p))[0], '<b>Zoky', 'plus d’éliminations');
        await p.fill('#sj-rech', 'dfmm-7'); egal(await noms(p), ['<b>Zoky'], 'matricule');
        await p.fill('#sj-rech', '9900003'); egal(await noms(p), ['UID 9900003'], 'uid'); await p.fill('#sj-rech', '');
      });
      await etape(nom + ' : limite atteinte, lecture arrêtée, chiffres gardés, reprise par les plus anciens', async () => {
        await p.evaluate(() => { window.LUS = []; window.REPONSES['9900002'] = 'limite'; });
        await p.click('[data-act="sj-tout"]'); await fini(p);
        egal(await p.evaluate(() => window.LUS), [1, 2], 'lectures');
        if (!/Limite du service/.test(await p.textContent('#sj-avance')) || !/Faux 2/.test(await p.textContent('#sj-liste'))) throw new Error('bilan');
      });
      await etape(nom + ' : retrait confirmé', async () => {
        await p.click('.sj-j[data-sj="2"] summary'); await p.click('.sj-j[data-sj="2"] [data-act="sj-retirer"]');
        await p.click('.modal button.danger, #modal button.danger, [role="dialog"] button.danger'); await p.waitForFunction(() => !document.querySelector('.sj-j[data-sj="2"]'));
      });
      await c.close();
    }
  } catch (e) { echecs++; console.log('ÉCHEC : ' + e.message); }
  if (erreurs.length) { echecs++; console.log('Erreurs : ' + erreurs.join(' | ')); }
  console.log(echecs ? echecs + ' échec(s)' : n + ' étapes réussies'); await b.close(); srv.close(); process.exit(echecs ? 1 : 0);
});

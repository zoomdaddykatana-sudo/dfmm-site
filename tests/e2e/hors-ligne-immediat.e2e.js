// Essai « hors connexion : tout afficher immédiatement » (demande de Katana du 22/12/2026, docs/prompts/hors-connexion-immediat.md).
// Différence avec hors-ligne.e2e.js : ici la page utilise la VRAIE bibliothèque Supabase (ses relances et le renouvellement de la
// connexion font partie de l'attente) ; les requêtes sont interceptées et la fausse base, ouverte dans une page à part, y répond.
// 1. application ouverte avec Internet sur l'accueil, aucun autre onglet touché ; 2. fermée ; 3. rouverte sans Internet : chaque onglet.
// Coupures imitées : « coupe » (mode avion : échec immédiat) et « muet » (réseau annoncé, aucune réponse) ; connexion valable ou expirée.
// Lancer : node tests/e2e/hors-ligne-immediat.e2e.js [dossier des captures]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-immediat-')), WWW = path.join(ICI, 'www');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !s.includes('/.git') && !s.includes('/tests') && !s.includes('/docs') });
const PARAMS = {}, dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)\)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
PARAMS.clans_actifs.valeur = true; PARAMS.inscriptions_ouvertes.valeur = true; PARAMS.version_test.valeur = false;
PARAMS.cagnotte_ouverte.valeur = true; PARAMS.cagnotte_numero_mvola.valeur = '0000000000'; PARAMS.cagnotte_titulaire_mvola.valeur = 'Titulaire fictif';
const vides = {}; for (const t of ['periodes', 'comptes_periodes', 'pseudos_historique', 'sanctions', 'dossiers', 'convocations', 'messages_litige', 'lots', 'messages', 'matchs', 'matchs_exceptions', 'match_lignes', 'captures', 'registre', 'journal', 'demandes', 'volsever_appels', 'parametres_historique', 'membres_prives', 'participations', 'evenements', 'contributions', 'creneaux', 'disponibilites', 'equipe_joueurs', 'equipe_compositions', 'equipe_propositions', 'equipe_commandants', 'equipe_demandes', 'agenda_equipes', 'agenda_inscrits', 'agenda_rencontres']) vides[t] = [];
const base = Object.assign(vides, { parametres: Object.values(PARAMS), cagnotte_compteur: [{ id: 1, dernier: 0 }],
  membres: [1, 2, 3, 4].map(i => ({ id: i, matricule: 99350 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00', user_id: i === 2 ? 'admin-faux' : null })),
  comptes_jeu: [{ id: 1, membre_id: 2, uid: '990000000000000002', pseudo: 'FauxPseudo2', statut: 'actif' }],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }],
  publications: [{ id: 1, saison_id: 1, type: 'provisoire', numero: 1, publie_le: '2026-12-06T13:00:00Z', coupure: '2026-12-05T13:00:00Z', contenu: { nb_matchs: 3, categories: [], recours_jusqu: '2026-12-09T13:00:00Z' } }],
  jours_match: [{ id: 1, jour: '2026-12-16', debut: '2026-12-16T13:00:00Z', carte: 'Craqué', statut: 'prevu' }], salles: [{ id: 1, jour_id: 1, code: 'CODE-SALLE-ESSAI', mot_de_passe: 'MDP-SALLE-ESSAI' }],
  equipe_matchs: [{ id: 1, type: 'match', adversaire: 'Adversaire A', format: 'Best of 3', debut: '2026-12-20T19:00:00Z', statut: 'prevu', composition_le: null, notes: null, manches: [] }],
  agenda_evenements: [{ id: 3, activite: 'detonation', type: 'soiree', titre: 'Soirée Détonation', debut: '2026-12-18T17:00:00Z', carte: 'Carte B', inscriptions: true }],
  actualites: [{ id: 1, titre: 'Actualité d’essai', texte: 'Texte', publie_le: '2026-12-12T08:00:00Z', retire_le: null }],
  notifications: [{ id: 1, membre_id: 2, texte: 'Notification d’essai', lu: false, cree_le: '2026-12-12T09:00:00Z' }],
  discussions_messages: [{ id: 1, cle: 'general', membre_id: 3, texte: 'Message d’essai à relire', le: '2026-12-12T10:00:00Z' }] });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
const FAUX = ['faux-supabase.js', 'equipe-faux.js', 'agenda-faux.js', 'discussions-faux.js'];
for (const f of FAUX) fs.copyFileSync(path.join(__dirname, f), path.join(WWW, f));
fs.writeFileSync(path.join(WWW, 'serveur.html'), '<!DOCTYPE html><meta charset="utf-8"><script src="base.js"></script>' + FAUX.map(f => '<script src="' + f + '"></script>').join(''));
const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); });

const PORT = 8794, URL0 = 'http://localhost:' + PORT + '/', JOUR = Date.parse('2026-12-13T07:00:00Z');
const APPLI = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile DFMMAndroid' };
const CLE = 'sb-ijpbplzbjohfrqwnvrqv-auth-token';
const jeton = exp => { const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'); return b({ alg: 'HS256', typ: 'JWT' }) + '.' + b({ sub: 'admin-faux', exp, role: 'authenticated' }) + '.faux'; };
const connexion = exp => ({ access_token: jeton(exp), refresh_token: 'faux', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: { id: 'admin-faux', email: 'membre@test.invalid', aud: 'authenticated', app_metadata: {}, user_metadata: {} } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
// Onglets : adresse, zone, texte attendu.
const ONGLETS = [['equipe', '#eq-zone', 'Adversaire A'], ['agenda', '#ag-zone', 'Soirée Détonation'], ['evenements', '#ev-zone', 'Craqué'], ['clans', '#clans-zone', 'Clan Essai'], ['clans-71', '#clans-zone', 'Devise lue sans Internet'],
  ['discussions', '#di-zone', 'Général DFMM'], ['discussions-general', '#di-zone', 'Message d’essai à relire'], ['discussions-joueurs', '#di-zone', 'Faux 3'], ['classements', '#cl-meta', 'Classement provisoire n°1'],
  ['cagnotte', '#cg-zone', 'Aucune saison en cours'], ['league-uv', '#lg-rdv-t', '16 décembre'], ['activites', '[data-view="activites"]', 'Aurora'], ['reglement', '[data-view="reglement"]', ''], ['compte', '#mon-dossier', 'FauxPseudo2'],
  ['compte-infos', '#mon-dossier', 'Faux 2'], ['compte-comptes', '#mon-dossier', 'FauxPseudo2'], ['compte-demandes', '#mon-dossier', ''], ['compte-matchs-libres', '#mon-dossier', ''], ['compte-notifs', '#mon-dossier', 'Notification d’essai'],
  ['compte-messages', '#mon-dossier', 'administration'], ['compte-clans', '#mon-dossier', ''], ['compte-dispos', '[data-view="compte"]', ''], ['accueil', '#home-actus', 'Actualité d’essai']];

srv.listen(PORT, async () => {
  const b = await chromium.launch(), erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { const d = await fn(); console.log('OK  ' + nom + (d ? ' (' + d + ')' : '')); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const vrai = (c, m) => { if (!c) throw new Error(m); };
  // Attend que la zone affiche le texte, sans écran de chargement ; rend la durée en ms.
  const pret = async (p, zone, texte, max) => {
    const t = Date.now(); let vu = '';
    while (Date.now() - t < max) {
      vu = await p.evaluate(z => { const e = document.querySelector(z); return e && !e.closest('[hidden]') ? e.textContent.replace(/\s+/g, ' ') : ''; }, zone);
      if (vu && vu.includes(texte) && !/Chargement/.test(vu)) { if (/Lecture impossible|Failed to fetch|Disponible quand vous serez|Tu es hors connexion|(Clan|Annuaire|Fiche|Cagnotte|Matchs libres) (indisponible|momentanément)/.test(vu)) break; return Date.now() - t; }
      await p.waitForTimeout(20);
    }
    throw new Error('pas affiché en ' + (Date.now() - t) + ' ms : ' + (vu || '(vide)').slice(0, 110));
  };
  async function essai(nom, { admin = false, coupure, ligne, expiree, }) {
    let mode = 'ligne', appels = [];
    const c = await b.newContext(APPLI);
    const s = await c.newPage(); await s.clock.setFixedTime(new Date(JOUR));
    await s.addInitScript(a => { if (!a) localStorage.setItem('faux-membre', '1'); else localStorage.removeItem('faux-membre'); window.FAUX_ROLE = a ? 'admin' : 'membre'; window.FAUX_MOI = 2;
      const k = { id: 71, nom: 'Clan Essai', recrutement_ouvert: true }, clans = { clans_publics: () => [k], annuaire_clans: () => [Object.assign({ province: 'Analamanga' }, k)], fiche_clan: () => Object.assign({ devise: 'Devise lue sans Internet' }, k), mes_clans: () => [], logos_clans: () => ({}), nombre_clans_reconnus: () => 1, mes_dossiers_clan: () => ({ dossiers: [], libre: true, moi: 2 }), mes_defis: () => [], mon_parcours: () => [], annuaire_joueurs_clan: () => [], cagnotte_publique: () => ({ saison: null, soutiens: [] }), clans_a_traiter: () => 0 }, tout = Object.assign({}, clans);
      Object.defineProperty(window, 'FAUX_RPC', { get: () => tout, set: v => { Object.assign(tout, v, clans); } }); }, admin);
    await s.goto(URL0 + 'serveur.html');
    await c.route('**ijpbplzbjohfrqwnvrqv.supabase.co/**', async x => {
      const q = x.request(), u = new URL(q.url());
      if (q.method() === 'OPTIONS') return x.fulfill({ status: 200, headers: CORS });
      if (mode === 'coupe') return x.abort('internetdisconnected');
      if (mode === 'muet') return;   // jamais de réponse
      if (mode === 'lent') await new Promise(ok => setTimeout(ok, 1800));
      const json = (o, status = 200, h = {}) => x.fulfill({ status, headers: Object.assign({ 'content-type': 'application/json' }, CORS, h), body: JSON.stringify(o === undefined ? null : o) }).catch(() => {});
      const ch = u.pathname; appels.push(ch.replace('/rest/v1/', ''));
      if (ch === '/auth/v1/token') return json(connexion(JOUR / 1000 + 86400));   // valable après la réouverture, 5 heures plus tard
      if (ch.startsWith('/auth/')) return json(connexion(JOUR / 1000 + 3600).user);
      if (!ch.startsWith('/rest/v1/')) return json({}, 404);
      const r = await s.evaluate(async ({ rpc, nom, corps, params, un, compte }) => {
        const SB = window.supabase.createClient();
        if (rpc) return SB.rpc(nom, corps);
        let r = SB.from(nom).select(params.find(p => p[0] === 'select')?.[1] || '*', compte ? { count: 'exact' } : undefined);
        for (const [k, v] of params) {
          if (['select', 'limit', 'offset'].includes(k)) continue;
          if (k === 'order') { v.split(',').forEach(o => { r = r.order(o.split('.')[0], { ascending: !o.includes('.desc') }); }); continue; }
          const i = v.indexOf('.'), op = v.slice(0, i), y = v.slice(i + 1);
          if (op === 'eq') r = r.eq(k, y); else if (op === 'neq') r = r.neq(k, y); else if (op === 'gte') r = r.gte(k, y); else if (op === 'is') r = r.is(k, y === 'null' ? null : y === 'true'); else if (op === 'in') r = r.in(k, y.slice(1, -1).split(',')); else if (op === 'not') r = r.not(k);
        }
        r = await r; return un && Array.isArray(r.data) ? { data: r.data[0], error: r.error } : r;
      }, { rpc: ch.includes('/rpc/'), nom: ch.split('/').pop(), corps: q.postDataJSON() || {}, params: [...u.searchParams], un: /vnd\.pgrst\.object/.test(q.headers().accept || ''), compte: q.method() === 'HEAD' });
      if (r.error) return json({ message: r.error.message, code: 'P0001' }, 400);
      const nb = Array.isArray(r.data) ? r.data.length : 0;
      return json(r.data, 200, { 'content-range': '0-' + nb + '/' + nb });
    });
    const ouvrir = async h => {
      const p = await c.newPage(); await p.clock.setFixedTime(new Date(JOUR + (mode === 'ligne' ? 0 : expiree ? 5 * 3600000 : 600000)));
      p.on('pageerror', e => erreurs.push(nom + ' : ' + e.message));
      await p.addInitScript(l => { if (l === false) Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }); }, mode === 'ligne' ? true : ligne);
      await p.goto(URL0 + '#' + h, { waitUntil: 'commit' }); return p;
    };
    await s.evaluate(([k, v]) => localStorage.setItem(k, v), [CLE, JSON.stringify(connexion(JOUR / 1000 + 3600))]);
    await etape(nom + ' : ouverte avec Internet sur l’accueil seulement, tout se télécharge', async () => {
      const p = await ouvrir('accueil'), t = Date.now(), attendus = ['dfmm-copie|parametres', 'dfmm-copie|classements', 'dfmm-copie|agenda', 'dfmm-copie|l|equipe_publique', 'dfmm-copie|l|cagnotte_publique', 'dfmm-perso|dossier', 'dfmm-perso|discussions', 'dfmm-perso|l|liste_joueurs', 'dfmm-perso|l|prochains_evenements', 'dfmm-perso|l|annuaire_clans', 'dfmm-perso|l|fiche_clan[["p_clan",71]]', 'dfmm-perso|l|liste_matchs_libres', 'dfmm-perso|l|actualites'];
      let m = attendus;
      while (Date.now() - t < 20000 && m.length) { await p.waitForTimeout(100); m = await p.evaluate(a => a.filter(k => !localStorage.getItem(k) || (k.endsWith('discussions') && !JSON.parse(localStorage.getItem(k)).v.fils.general)), attendus); }
      vrai(!m.length, 'jamais gardés : ' + m.join(', '));
      vrai(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('SALLE-ESSAI'), 'code de la salle gardé');
      vrai(await p.isHidden('#hors-ligne'), 'bandeau en ligne');
      const d = Date.now() - t; await p.close(); return 'en ' + d + ' ms';
    });
    mode = coupure;
    for (const [h, z, t] of ONGLETS.slice(0, 2)) await etape(nom + ' : application rouverte sans Internet sur « ' + h + ' »', async () => {
      const p = await ouvrir(h); try { const d = await pret(p, z, t, 45000); vrai(d < 2500, 'affiché seulement après ' + d + ' ms'); return d + ' ms'; } finally { await p.close(); }
    });
    if (coupure === 'lent') {
      await etape(nom + ' : copie affichée d’abord, sans bandeau, puis page relue et connexion reprise', async () => {
        const p = await ouvrir('equipe'); 
        const d = await pret(p, '#eq-zone', 'Adversaire A', 2500); appels = [];
        await p.evaluate(() => { const b = document.querySelector('#hors-ligne'); window.VU = b.hidden ? 0 : 1; new MutationObserver(() => { if (!b.hidden) window.VU++; }).observe(b, { attributes: true }); });
        await p.waitForTimeout(9000);
        vrai(appels.includes('rpc/equipe_publique') && appels.includes('rpc/est_admin'), 'page non relue : ' + appels.join(','));
        vrai(!(await p.evaluate(() => window.VU)) && await p.isHidden('#hors-ligne'), 'bandeau montré'); vrai((await p.textContent('#eq-zone')).includes('Adversaire A'), 'équipe perdue');
        for (let k = -1; k !== appels.length;) { k = appels.length; await p.waitForTimeout(2500); }   // préparation finie
        mode = 'coupe';
        for (const [h, z, t] of ONGLETS) { await p.evaluate(x => { location.hash = '#' + x; }, h); const e = await pret(p, z, t, 12000); vrai(e < 700, h + ' : ' + e + ' ms'); }
        await p.waitForSelector('#hors-ligne:not([hidden])', { timeout: 6000 });
        await p.close(); return d + ' ms';
      });
      await c.unrouteAll({ behavior: 'ignoreErrors' }); return c.close();
    }
    const p = await ouvrir('accueil');
    // L'administrateur n'a pas de messagerie avec lui-même : page sans contenu à garder.
    for (const [h, z, t] of ONGLETS.filter(o => !admin || o[0] !== 'compte-messages')) await etape(nom + ' : onglet « ' + h + ' »', async () => {
      await p.evaluate(x => { location.hash = '#' + x; }, h);
      const d = await pret(p, z, t, h === 'equipe' ? 45000 : 12000); vrai(d < 700 || (h === 'equipe' && d < 2500), 'affiché seulement après ' + d + ' ms');
      if (/^(equipe|agenda|discussions|compte)$/.test(h)) await p.screenshot({ path: path.join(CAPTURES, [coupure, expiree ? 'expiree' : 'valable', h].join('-') + '.png') });
      return d + ' ms';
    });
    await etape(nom + ' : bandeau « Hors connexion » affiché', async () => { await p.waitForSelector('#hors-ligne:not([hidden])', { timeout: 6000 }); });
    await etape(nom + ' : Internet revenu, bandeau retiré et connexion reprise, sans écran de chargement', async () => {
      await p.evaluate(() => { location.hash = '#equipe'; }); await p.waitForTimeout(200);
      await p.evaluate(() => { window.CHARG = 0; new MutationObserver(() => { if (/Chargement/.test(document.querySelector('#eq-zone').textContent)) window.CHARG++; }).observe(document.querySelector('#eq-zone'), { childList: true, subtree: true }); });
      mode = 'ligne';
      await p.evaluate(() => { Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true }); window.dispatchEvent(new Event('online')); });
      await p.waitForSelector('#hors-ligne', { state: 'hidden', timeout: 45000 });
      await pret(p, '#eq-zone', 'Adversaire A', 3000); vrai(!(await p.evaluate(() => window.CHARG)), 'écran de chargement revu');
    });
    await c.unrouteAll({ behavior: 'ignoreErrors' }); await c.close();
  }
  // Internet lent, puis coupé pendant l'utilisation : copies tout de suite, pas de bandeau tant que la réponse arrive, page relue.
  async function essaiLent() {
    await essai('Internet lent puis coupé', { coupure: 'lent', ligne: true, expiree: true });
  }
  try {
    const seul = process.env.SEUL;
    for (const [nom, o] of [
      ['Avion, connexion valable, onLine vrai', { coupure: 'coupe', ligne: true, expiree: false }],
      ['Avion, connexion valable, onLine faux', { coupure: 'coupe', ligne: false, expiree: false }],
      ['Avion, connexion expirée, onLine vrai', { coupure: 'coupe', ligne: true, expiree: true }],
      ['Avion, connexion expirée, onLine faux', { coupure: 'coupe', ligne: false, expiree: true }],
      ['Réseau muet, connexion valable', { coupure: 'muet', ligne: true, expiree: false }],
      ['Réseau muet, connexion expirée', { coupure: 'muet', ligne: true, expiree: true }],
      ['Administrateur en avion', { admin: true, coupure: 'coupe', ligne: true, expiree: true }]
    ]) if (!seul || nom.includes(seul)) await essai(nom, o);
    if (!seul || 'Internet lent puis coupé'.includes(seul)) await essaiLent();
  } catch (e) { echecs++; console.log('ERREUR ' + e.message); }
  if (erreurs.length) { echecs++; console.log('Erreurs de la page :\n' + [...new Set(erreurs)].join('\n')); }
  console.log((echecs ? 'ÉCHEC' : 'RÉUSSI') + ' : ' + (n - Math.min(echecs, n)) + '/' + n + ' étapes. Captures : ' + CAPTURES);
  await b.close(); srv.close(); process.exit(echecs ? 1 : 0);
});

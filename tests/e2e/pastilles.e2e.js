// Essai de bout en bout des pastilles rouges « nouveau » (demande de Katana du 23/12/2026, docs/PASTILLES-PLAN.md) :
// Discussions, Agenda, Équipe, Classements. Fausse base en mémoire : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/pastilles.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-pastilles-')), WWW = path.join(ICI, 'www');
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
  salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [],
  equipe_joueurs: [], equipe_compositions: [], equipe_propositions: [], equipe_commandants: [], equipe_demandes: [],
  equipe_matchs: [{ id: 1, type: 'match', adversaire: 'Adversaire A', format: 'Best of 3', debut: '2026-12-20T19:00:00Z', statut: 'prevu', composition_le: null, notes: null, manches: [] }],
  agenda_evenements: [
    { id: 1, activite: 'extraction', type: 'rendez_vous', titre: 'Rendez-vous Extraction', debut: '2026-12-13T17:00:00Z', rdv_min: 10, carte: 'Carte A', parametres: 'Difficulté normale', taille_equipe: 3, inscriptions: true },
    { id: 2, activite: 'detonation', type: 'tournoi', titre: 'Mini-tournoi 2 contre 2', debut: '2026-12-17T17:00:00Z', taille_equipe: 2, places: 4, format: 'Élimination directe, BO1', inscription_fin: '2026-12-16T20:00:00Z', inscriptions: true },
    { id: 3, activite: 'detonation', type: 'soiree', titre: 'Soirée Détonation', debut: '2026-12-18T17:00:00Z', carte: 'Carte B', inscriptions: true }],
  agenda_equipes: [{ id: 11, evenement_id: 1, nom: 'Les Fennecs', chef_id: 2 }, { id: 21, evenement_id: 2, nom: 'Alpha', chef_id: 2 }, { id: 22, evenement_id: 2, nom: 'Bravo', chef_id: 3 }],
  agenda_inscrits: [{ evenement_id: 1, membre_id: 2, equipe_id: 11 }, { evenement_id: 1, membre_id: 3, equipe_id: 11 },
    { evenement_id: 2, membre_id: 2, equipe_id: 21 }, { evenement_id: 2, membre_id: 3, equipe_id: 22 }, { evenement_id: 2, membre_id: 4, equipe_id: 22 }],
  agenda_rencontres: [],
  discussions_messages: [{ id: 101, cle: 'general', membre_id: 3, texte: 'Bonjour la communauté', le: '2026-12-13T06:30:00Z' },
    { id: 102, cle: 'commandants', membre_id: 6, texte: 'Composition jeudi.', le: '2026-12-12T15:47:00Z' }] };
for (let i = 1; i <= 6; i++) base.membres.push({ id: i, matricule: 99350 + i, nom_gamer: 'Faux ' + i, alias: 'Surnom ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00', uid_public: i === 3 });
base.comptes_jeu.push({ id: 31, membre_id: 3, uid: '99000031', pseudo: 'FauxPseudo3', statut: 'actif' }, { id: 32, membre_id: 3, uid: '99000032', pseudo: 'FauxPseudo3b', statut: 'en_pause' }, { id: 41, membre_id: 4, uid: '99000041', pseudo: 'FauxPseudo4', statut: 'actif' });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + '; if (window.FAUX_ROLE === "membre") window.FAUSSE_BASE.membres.find(m => m.id === window.FAUX_MOI).user_id = "admin-faux";');
for (const f of ['faux-supabase.js', 'equipe-faux.js', 'agenda-faux.js', 'discussions-faux.js']) fs.copyFileSync(path.join(__dirname, f), path.join(WWW, f));
// La fausse base n'annonce pas la déconnexion : l'écoute du site est gardée pour l'essai.
const FB = path.join(WWW, 'faux-supabase.js'), fb = fs.readFileSync(FB, 'utf8');
fs.writeFileSync(FB, fb.replace('onAuthStateChange: () => (', 'onAuthStateChange: f => (window.FAUX_AUTH = f, '));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="equipe-faux.js"></script><script src="agenda-faux.js"></script><script src="discussions-faux.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8797, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const patch = (p, o) => p.evaluate(x => { const a = JSON.parse(localStorage.getItem('patch') || '{}'); localStorage.setItem('patch', JSON.stringify(Object.assign(a, x))); }, o);
  async function fenetre(opts, role) {
    const c = await b.newContext(opts);
    await c.addInitScript(role => {
      if (location.protocol === 'about:') return;
      if (role === 'visiteur') localStorage.setItem('faux-visiteur', '1'); else localStorage.setItem('faux-membre', '1');
      window.FAUX_ROLE = role; window.FAUX_MOI = 2; window.ETAT_DISC = JSON.parse(localStorage.getItem('patch') || '{}');
    }, role);
    const p = await c.newPage();
    await p.clock.install({ time: new Date('2026-12-13T07:00:00Z') });
    p.on('pageerror', e => erreurs.push(role + ' page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push(role + ' console : ' + m.text()); });
    return { c, p };
  }
  // Page vide entre deux : le site est vraiment rechargé, comme une nouvelle ouverture.
  const ouvrir = async (p, h) => { await p.goto('about:blank'); await p.goto(URL0 + h); await p.waitForTimeout(1500); };
  const hash = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(600); };
  const cap = (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png') });
  const egal = (a, x, quoi) => { if (JSON.stringify(trier(a)) !== JSON.stringify(trier(x))) throw new Error(quoi + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(x)); };
  // Pastilles visibles du menu : « point » ou le nombre.
  const nav = p => p.$$eval('#nav a', l => Object.fromEntries(l.map(a => [a.dataset.nav, a.querySelector('.cpt')]).filter(([, e]) => e && e.offsetWidth).map(([k, e]) => [k, e.classList.contains('pt') ? 'point' : e.textContent])));
  const trier = o => o && !Array.isArray(o) && typeof o === 'object' ? Object.entries(o).sort() : o;
  const points = (p, sel) => p.$$eval(sel, l => l.filter(a => a.querySelector('.cpt')).map(a => (a.querySelector('b') || a).textContent.trim()));
  const EV = base.agenda_evenements, NEUF = { id: 4, activite: 'extraction', type: 'rendez_vous', titre: 'Rendez-vous ajouté', debut: '2026-12-15T17:00:00Z', carte: 'Carte A', taille_equipe: 3, inscriptions: true };
  const PASSE = { id: 5, activite: 'detonation', type: 'soiree', titre: 'Soirée passée', debut: '2026-12-10T17:00:00Z', inscriptions: true };
  const PUBLI = { id: 1, saison_id: 1, type: 'provisoire', numero: 1, publie_le: '2026-12-06T13:00:00Z', coupure: '2026-12-05T13:00:00Z', contenu: { nb_matchs: 3, categories: [], recours_jusqu: '2026-12-09T13:00:00Z' } };
  const MATCH = { ...base.equipe_matchs[0], debut: '2026-12-12T15:00:00Z', resultats_publies_le: '2026-12-13T05:00:00Z' };
  const msg = (id, cle, texte) => ({ id, cle, membre_id: 3, texte, le: '2026-12-13T07:00:00Z' });
  try {
    let { c, p } = await fenetre(TELEPHONE, 'membre');
    await ouvrir(p, '#accueil');
    await etape('Première ouverture : rien d’ancien ne s’allume, sauf le message non lu', async () => egal(await nav(p), { discussions: '1' }, 'menu'));

    await etape('Un message arrive : le nombre monte au bout d’une minute, sans rien toucher', async () => {
      await p.evaluate(l => window.FAUSSE_BASE.discussions_messages.push(...l), [msg(9101, 'league', 'Un'), msg(9102, 'league', 'Deux')]);
      await p.clock.runFor(61000); await p.waitForTimeout(300);
      egal(await nav(p), { discussions: '3' }, 'menu');
    });
    await etape('Liste des discussions : une pastille par groupe non lu ; toucher l’onglet n’efface rien', async () => {
      await hash(p, '#discussions');
      egal(await points(p, '#di-zone a.di-grp'), ['Général DFMM', 'LEAGUE UV'], 'groupes');
      egal(await nav(p), { discussions: '3' }, 'menu'); await cap(p, 'pastilles-1-discussions');
    });
    await etape('Un groupe ouvert : sa pastille disparaît, l’autre reste', async () => {
      await hash(p, '#discussions-league'); egal(await nav(p), { discussions: '1' }, 'menu');
      await hash(p, '#discussions'); egal(await points(p, '#di-zone a.di-grp'), ['Général DFMM'], 'groupes');
    });
    await etape('Liste à l’écran : la pastille d’un nouveau message s’ajoute seule', async () => {
      await p.evaluate(m => window.FAUSSE_BASE.discussions_messages.push(m), msg(9103, 'league', 'Trois'));
      await p.clock.runFor(61000); await p.waitForTimeout(300);
      egal(await points(p, '#di-zone a.di-grp'), ['Général DFMM', 'LEAGUE UV'], 'groupes');
    });
    await etape('Dernier groupe lu : plus de pastille sur l’onglet', async () => {
      await hash(p, '#discussions-general'); await hash(p, '#discussions'); await hash(p, '#discussions-league'); egal(await nav(p), {}, 'menu');
    });

    // Même appareil, plus tard : du nouveau partout.
    await patch(p, { discussions_messages: [], agenda_evenements: [...EV.map(e => e.id === 3 ? { ...e, debut: '2026-12-19T17:00:00Z' } : e), NEUF, PASSE],
      evenements: [{ id: 8, titre: 'Fête de la communauté', debut: '2026-12-20T09:00:00Z', fin: null, description: 'Texte' }], equipe_matchs: [MATCH], publications: [PUBLI] });
    await ouvrir(p, '#accueil');
    await etape('Agenda, Équipe et classement nouveaux : un point sur chaque onglet', async () => {
      egal(await nav(p), { accueil: 'point', equipe: 'point', agenda: 'point' }, 'menu'); await cap(p, 'pastilles-2-accueil');
    });
    await etape('Agenda : point sur l’événement ajouté, celui dont la date change et l’événement communautaire, pas sur le passé', async () => {
      await hash(p, '#agenda');
      egal(await points(p, '#ag-zone a.ag-li'), ['Rendez-vous ajouté', 'Soirée Détonation', 'Fête de la communauté'], 'événements'); await cap(p, 'pastilles-3-agenda');
    });
    await etape('Événements ouverts un par un : le point de l’onglet part avec le dernier', async () => {
      await hash(p, '#agenda-e-4'); await hash(p, '#agenda');
      egal(await points(p, '#ag-zone a.ag-li'), ['Soirée Détonation', 'Fête de la communauté'], 'événements');
      await hash(p, '#agenda-e-3'); egal((await nav(p)).agenda, 'point', 'agenda');
      await hash(p, '#evenements'); await p.click('[data-cle="e8"].ev-tete'); await p.waitForTimeout(200);
      if (await p.$('[data-cle="e8"] .cpt')) throw new Error('point resté sur l’événement ouvert');
      egal(await nav(p), { accueil: 'point', equipe: 'point' }, 'menu');
    });
    await etape('Équipe : point sur la rencontre publiée, effacé quand on l’ouvre', async () => {
      await hash(p, '#equipe'); egal(await points(p, '#eq-zone a.eq-renc'), ['DFMM contre Adversaire A'], 'rencontres');
      await hash(p, '#equipe-match-1'); egal(await nav(p), { accueil: 'point' }, 'menu');
    });
    await etape('Rechargé tout de suite : ce qui est vu le reste, le classement est toujours signalé', async () => { await ouvrir(p, '#accueil'); egal(await nav(p), { accueil: 'point' }, 'menu'); });
    await etape('Classement : LEAGUE UV puis Classements signalés ; ouvert, le point de l’Accueil disparaît', async () => {
      egal(await p.locator('section[data-view="accueil"] [data-nouv] .cpt').count(), 1, 'carte de l’accueil');
      await hash(p, '#league-uv'); egal(await p.locator('section[data-view="league-uv"] [data-nouv] .cpt').count(), 1, 'carte Classements'); await cap(p, 'pastilles-4-league');
      await hash(p, '#classements'); await hash(p, '#accueil'); egal(await nav(p), {}, 'menu');
    });
    await etape('Déconnexion : aucune pastille', async () => {
      await patch(p, { agenda_evenements: [...EV, NEUF, { ...NEUF, id: 6 }], discussions_messages: [msg(9200, 'general', 'Encore')] });
      await ouvrir(p, '#accueil'); egal(await nav(p), { agenda: 'point', discussions: '1' }, 'menu');
      await p.evaluate(() => window.FAUX_AUTH('SIGNED_OUT', null)); await p.waitForTimeout(500);
      egal(await nav(p), {}, 'menu');
    });
    await c.close();

    ({ c, p } = await fenetre(ORDINATEUR, 'membre'));
    await ouvrir(p, '#accueil'); await patch(p, { publications: [PUBLI], equipe_matchs: [MATCH] }); await ouvrir(p, '#accueil');
    await etape('Ordinateur : le classement est signalé sur son onglet, pas sur l’Accueil', async () => { egal(await nav(p), { classements: 'point', equipe: 'point', discussions: '1' }, 'menu'); await cap(p, 'pastilles-5-ordinateur'); });
    await c.close();

    ({ c, p } = await fenetre(TELEPHONE, 'visiteur'));
    await ouvrir(p, '#accueil'); await patch(p, { publications: [PUBLI], agenda_evenements: [...EV, NEUF] }); await ouvrir(p, '#agenda');
    await etape('Visiteur sans compte : aucune pastille', async () => { egal(await nav(p), {}, 'menu'); egal(await points(p, '#ag-zone a.ag-li'), [], 'événements'); });
    await c.close();
    await etape('Aucune erreur dans la console', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 5).join(' | ')); });
  } catch (e) { echecs++; console.log('ARRÊT : ' + e.message); }
  await b.close(); srv.close();
  console.log('\n' + (n - echecs) + ' étape(s) réussie(s) sur ' + n + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

// Essai de bout en bout de la copie locale des données publiques (application Android, session 3, 20/12/2026) :
// en ligne, réglages, classements et agenda sont gardés sur l'appareil (sans adresse exacte ni inscription du membre) ;
// sans connexion, la page les affiche avec le bandeau « Hors connexion · informations du … » ; de retour en ligne, le bandeau disparaît.
// Fausse base en mémoire (tests/e2e/faux-supabase.js + equipe-faux.js + agenda-faux.js) : faux membres, aucune donnée réelle.
// « faux-hors-ligne » (localStorage) imite l'absence d'Internet : chaque lecture de la fausse base répond par une erreur.
// Lancer : node tests/e2e/hors-ligne.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-hors-ligne-')), WWW = path.join(ICI, 'www');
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
PARAMS.salle_ouverture_min.valeur = 17;   // valeur de la base, différente du texte écrit dans la page (15)
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [{ id: 1, saison_id: 1, type: 'provisoire', numero: 1, publie_le: '2026-12-06T13:00:00Z', coupure: '2026-12-05T13:00:00Z', contenu: { nb_matchs: 3, categories: [], recours_jusqu: '2026-12-09T13:00:00Z' } }], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [{ id: 1, jour: '2026-12-16', debut: '2026-12-16T13:00:00Z', carte: 'Craqué', statut: 'prevu' }],
  salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [],
  equipe_joueurs: [], equipe_compositions: [], equipe_propositions: [], equipe_commandants: [], equipe_demandes: [],
  equipe_matchs: [{ id: 1, type: 'match', adversaire: 'Adversaire A', format: 'Best of 3', debut: '2026-12-20T19:00:00Z', statut: 'prevu', composition_le: null, notes: null, manches: [] }],
  agenda_evenements: [
    { id: 1, activite: 'extraction', type: 'rendez_vous', titre: 'Rendez-vous Extraction', debut: '2026-12-13T17:00:00Z', rdv_min: 10, carte: 'Carte A', parametres: 'Difficulté normale', taille_equipe: 3, inscriptions: true },
    { id: 2, activite: 'detonation', type: 'tournoi', titre: 'Mini-tournoi 2 contre 2', debut: '2026-12-17T17:00:00Z', taille_equipe: 2, places: 4, format: 'Élimination directe, BO1', inscription_fin: '2026-12-16T20:00:00Z', inscriptions: true },
    { id: 3, activite: 'detonation', type: 'soiree', titre: 'Soirée Détonation', debut: '2026-12-18T17:00:00Z', carte: 'Carte B', inscriptions: true },
    { id: 4, activite: 'rencontre', type: 'rencontre', titre: 'Fête de fin d’année DFMM', debut: '2026-12-27T11:00:00Z', lieu: 'Antananarivo', adresse: 'Adresse fictive 12',
      participation: 'Gratuit', places: 2, inscriptions: true, affiche: 'e-essai.jpg' }],
  agenda_equipes: [{ id: 11, evenement_id: 1, nom: 'Les Fennecs', chef_id: 2 }, { id: 21, evenement_id: 2, nom: 'Alpha', chef_id: 2 }, { id: 22, evenement_id: 2, nom: 'Bravo', chef_id: 3 }],
  agenda_inscrits: [{ evenement_id: 1, membre_id: 2, equipe_id: 11 }, { evenement_id: 1, membre_id: 3, equipe_id: 11 },
    { evenement_id: 2, membre_id: 2, equipe_id: 21 }, { evenement_id: 2, membre_id: 3, equipe_id: 22 }, { evenement_id: 2, membre_id: 4, equipe_id: 22 },
    { evenement_id: 4, membre_id: 2, equipe_id: null }],
  agenda_rencontres: [] };
for (let i = 1; i <= 5; i++) base.membres.push({ id: i, matricule: 99350 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
for (const f of ['faux-supabase.js', 'equipe-faux.js', 'agenda-faux.js']) fs.copyFileSync(path.join(__dirname, f), path.join(WWW, f));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="equipe-faux.js"></script><script src="agenda-faux.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8790, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const vrai = (c, m) => { if (!c) throw new Error(m); };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const texte = async (p, s) => ((await p.textContent(s)) || '').replace(/\s+/g, ' ');   // \s couvre aussi les espaces insécables
  // Vrai rechargement à chaque fois (un simple changement de « # » ne recharge pas la page).
  const aller = async (p, h) => { await p.goto('about:blank'); await p.goto(URL0 + h); await p.waitForTimeout(900); };
  try {
    // Faux membre n° 2 : inscrit à la rencontre (il voit l'adresse exacte en ligne).
    const c = await b.newContext(TELEPHONE);
    await c.addInitScript(() => { if (location.protocol !== 'http:') return; localStorage.setItem('faux-membre', '1'); window.FAUX_ROLE = 'membre'; window.FAUX_MOI = 2; });
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));   // 10 h 00 à Madagascar
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    const copie = nom => p.evaluate(k => JSON.parse(localStorage.getItem('dfmm-copie|' + k) || 'null'), nom);

    await etape('En ligne : pas de bandeau, copies gardées (réglages, classements, agenda)', async () => {
      await aller(p, '#agenda');
      vrai(await p.isHidden('#hors-ligne'), 'bandeau visible en ligne');
      vrai((await texte(p, '#ag-zone')).includes('Fête de fin d’année DFMM'), 'agenda non affiché');
      const r = await copie('parametres'), cl = await copie('classements'), ag = await copie('agenda');
      vrai(r && r.v.some(x => x.cle === 'salle_ouverture_min' && x.valeur === 17), 'réglages non gardés');
      vrai(cl && cl.v.pubs.length === 1 && cl.v.saisons[0].nom === 'Aurora', 'classements non gardés');
      vrai(ag && ag.v.pub.evenements.length === 4 && ag.v.eq.matchs.length === 1, 'agenda non gardé');
    });
    await etape('Copie de l’agenda sans rien de personnel', async () => {
      const ag = JSON.stringify(await copie('agenda'));
      vrai(!ag.includes('Adresse fictive'), 'adresse exacte gardée');
      vrai(!ag.includes('"moi_inscrit":true') && !ag.includes('"chef_moi":true') && !ag.includes('"mon_equipe":1'), 'inscription du membre gardée');
      const r = (await copie('agenda')).v.pub.evenements.find(e => e.id === 4);
      vrai(r.adresse === null && r.adresse_cachee === true, 'adresse non signalée comme cachée');
    });

    await p.evaluate(() => localStorage.setItem('faux-hors-ligne', '1'));
    await etape('Hors connexion : bandeau avec la date de la copie', async () => {
      await aller(p, '#agenda');
      vrai(await p.isVisible('#hors-ligne'), 'bandeau absent');
      const t = await texte(p, '#hors-ligne');
      vrai(t === 'Hors connexion · informations du 13/12/2026 à 10 h 00', 'texte : ' + t);
      await cap(p, 'hors-ligne-agenda');
    });
    await etape('Hors connexion : agenda affiché depuis la copie', async () => {
      const z = await texte(p, '#ag-zone');
      vrai(z.includes('Fête de fin d’année DFMM') && z.includes('Mini-tournoi 2 contre 2'), 'agenda : ' + z.slice(0, 120));
      vrai(!z.includes('impossible'), 'message d’erreur affiché');
      vrai(z.includes('une fois connecté à Internet') && !z.includes('inscription approuvée'), 'message des matchs de la ligue');
    });
    await etape('Hors connexion : classements affichés depuis la copie', async () => {
      await aller(p, '#classements');
      const t = await texte(p, '#cl-meta');
      vrai(t.includes('Classement provisoire n°1'), 'classements : ' + t);
      vrai(await p.isVisible('#hors-ligne'), 'bandeau absent');
      await cap(p, 'hors-ligne-classements');
    });
    await etape('Hors connexion : règlement avec les réglages de la copie', async () => {
      await aller(p, '#reglement');
      const v = await p.evaluate(() => [...document.querySelectorAll('[data-param="salle_ouverture_min"]')].map(e => e.textContent));
      vrai(v.length && v.every(x => x === '17'), 'réglage : ' + v.join(','));
    });
    // Session 4 (20/12/2026) : retour d'Internet sans recharger la page, et message sur les envois.
    await etape('Retour d’Internet (événement « online ») : bandeau retiré et copie relue, sans recharger', async () => {
      await aller(p, '#agenda');
      vrai(await p.isVisible('#hors-ligne'), 'bandeau absent avant le retour');
      await p.clock.setFixedTime(new Date('2026-12-13T08:30:00Z'));   // 11 h 30 : la nouvelle copie doit porter cette heure
      await p.evaluate(() => { localStorage.removeItem('faux-hors-ligne'); window.dispatchEvent(new Event('online')); });
      await p.waitForTimeout(700);
      vrai(await p.isHidden('#hors-ligne'), 'bandeau resté');
      const ag = await copie('agenda'), r = await copie('parametres');
      vrai(ag.t === Date.parse('2026-12-13T08:30:00Z') && r.t === ag.t, 'copies non relues');
      vrai((await texte(p, '#ag-zone')).includes('Fête de fin d’année DFMM'), 'agenda non affiché');
    });
    await etape('Envoi sans Internet : « Disponible quand vous serez connecté. »', async () => {
      await aller(p, '#agenda-e-3');
      await p.evaluate(() => localStorage.setItem('faux-hors-ligne', '1'));   // Internet perdu, page déjà ouverte
      await p.click('[data-act="ag-participer"][data-oui="1"]');
      await p.waitForTimeout(300);
      const t = await texte(p, '#toast');
      vrai(t === 'Disponible quand vous serez connecté.', 'message : ' + t);
      await cap(p, 'hors-ligne-envoi');
    });
    await etape('Retour sur l’application (bandeau affiché) : relecture automatique', async () => {
      await aller(p, '#agenda');
      vrai(await p.isVisible('#hors-ligne'), 'bandeau absent');
      await p.evaluate(() => { localStorage.removeItem('faux-hors-ligne'); document.dispatchEvent(new Event('visibilitychange')); });
      await p.waitForTimeout(700);
      vrai(await p.isHidden('#hors-ligne'), 'bandeau resté');
    });
    await etape('Retour en ligne : bandeau retiré', async () => {
      await p.evaluate(() => localStorage.removeItem('faux-hors-ligne'));
      await aller(p, '#agenda');
      vrai(await p.isHidden('#hors-ligne'), 'bandeau resté');
      vrai((await texte(p, '#ag-zone')).includes('Fête de fin d’année DFMM'), 'agenda non affiché');
    });
    await c.close();

    // Appareil sans copie : comportement d'avant (message d'erreur, pas de bandeau).
    const c2 = await b.newContext(TELEPHONE);
    await c2.addInitScript(() => { localStorage.setItem('faux-membre', '1'); localStorage.setItem('faux-hors-ligne', '1'); window.FAUX_ROLE = 'membre'; window.FAUX_MOI = 2; });
    const p2 = await c2.newPage();
    await p2.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    await etape('Sans copie et sans connexion : message d’erreur, pas de bandeau', async () => {
      await aller(p2, '#agenda');
      vrai(await p2.isHidden('#hors-ligne'), 'bandeau sans copie');
      vrai((await texte(p2, '#ag-zone')).includes('Lecture de l’agenda impossible'), 'message absent');
    });
    await c2.close();
  } catch (e) { echecs++; console.log('ERREUR ' + e.message); }
  const vraies = erreurs.filter(e => !/Failed to load resource/.test(e));
  if (vraies.length) { echecs++; console.log('Erreurs de la page :\n' + vraies.join('\n')); }
  console.log((echecs ? 'ÉCHEC' : 'RÉUSSI') + ' : ' + (n - Math.min(echecs, n)) + '/' + n + ' étapes. Captures : ' + CAPTURES);
  await b.close(); srv.close(); process.exit(echecs ? 1 : 0);
});

// Essai de bout en bout de la copie locale des données publiques (application Android, session 3, 20/12/2026)
// et des données du membre (session 5 : Mon compte, notifications, discussions ; effacées à « Se déconnecter ») :
// en ligne, réglages, classements et agenda sont gardés sur l'appareil (sans adresse exacte ni inscription du membre) ;
// sans connexion, la page les affiche avec le bandeau « Hors connexion · informations du … » ; de retour en ligne, le bandeau disparaît.
// Fausse base en mémoire (tests/e2e/faux-supabase.js + equipe-faux.js + agenda-faux.js + discussions-faux.js) : faux membres, aucune donnée réelle.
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
PARAMS.clans_actifs.valeur = true; PARAMS.inscriptions_ouvertes.valeur = true; PARAMS.version_test.valeur = false;
PARAMS.salle_ouverture_min.valeur = 17;   // valeur de la base, différente du texte écrit dans la page (15)
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [{ id: 1, saison_id: 1, type: 'provisoire', numero: 1, publie_le: '2026-12-06T13:00:00Z', coupure: '2026-12-05T13:00:00Z', contenu: { nb_matchs: 3, categories: [], recours_jusqu: '2026-12-09T13:00:00Z' } }], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [{ id: 1, jour: '2026-12-16', debut: '2026-12-16T13:00:00Z', carte: 'Craqué', statut: 'prevu' }],
  salles: [{ id: 1, jour_id: 1, code: 'CODE-SALLE-ESSAI', mot_de_passe: 'MDP-SALLE-ESSAI' }], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [],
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
base.membres[1].user_id = 'admin-faux';   // faux membre n° 2 relié à la fausse connexion (Mon compte)
base.notifications.push({ id: 1, membre_id: 2, texte: 'Notification d’essai hors connexion', lu: false, cree_le: '2026-12-12T09:00:00Z' });
base.discussions_messages = [{ id: 1, cle: 'general', membre_id: 3, texte: 'Message d’essai à relire sans Internet', le: '2026-12-12T10:00:00Z' }];
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
for (const f of ['faux-supabase.js', 'equipe-faux.js', 'agenda-faux.js', 'discussions-faux.js']) fs.copyFileSync(path.join(__dirname, f), path.join(WWW, f));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="equipe-faux.js"></script><script src="agenda-faux.js"></script><script src="discussions-faux.js"></script>');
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
      vrai(!z.includes('une fois connecté à Internet') && !z.includes('inscription approuvée'), 'matchs de la ligue non repris de la copie');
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

    // Session 6 (20/12/2026) : premier lancement de l'application sans Internet, avec les données embarquées à sa construction.
    const ev = base.agenda_evenements[3];
    fs.writeFileSync(path.join(WWW, 'donnees-embarquees.json'), JSON.stringify({ t: Date.parse('2026-12-12T07:00:00Z'), parametres: base.parametres,
      classements: { pubs: base.publications, saisons: base.saisons },
      equipe: { maintenant: '2026-12-13T07:00:00Z', moi: { connecte: false }, joueurs: [{ id: 1, pseudo: 'FauxJoueur1', categories: ['Medic'], ancien: false }], invites: [], matchs: base.equipe_matchs },
      agenda: { pub: { admin: false, peut_participer: false, maintenant: '2026-12-13T07:00:00Z', evenements: [Object.assign({}, ev, { inscrits: 1, moi_inscrit: true, equipes: [] })] }, eq: null } }));
    const c4 = await b.newContext(Object.assign({ userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile DFMMAndroid' }, TELEPHONE));
    await c4.addInitScript(() => { localStorage.setItem('faux-hors-ligne', '1'); });
    const p4 = await c4.newPage();
    await p4.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    await etape('Application, premier lancement sans Internet : données embarquées affichées avec le bandeau', async () => {
      await aller(p4, '#classements');
      vrai((await texte(p4, '#cl-meta')).includes('Classement provisoire n°1'), 'classements absents');
      vrai((await texte(p4, '#hors-ligne')) === 'Hors connexion · informations du 12/12/2026 à 10 h 00', 'bandeau : ' + await texte(p4, '#hors-ligne'));
      await aller(p4, '#agenda');
      vrai((await texte(p4, '#ag-zone')).includes('Fête de fin d’année DFMM'), 'agenda absent');
      const r = await p4.evaluate(() => JSON.parse(localStorage.getItem('dfmm-copie|agenda')).v.pub.evenements[0]);
      vrai(r.adresse === null && r.moi_inscrit === false, 'adresse ou inscription gardée');
      await cap(p4, 'hors-ligne-apk-premier-lancement');
      await aller(p4, '#equipe');
      vrai((await texte(p4, '#eq-zone')).includes('Adversaire A'), 'équipe absente');
    });
    await c4.close();

    // Session 5 (20/12/2026) : copie des données du membre (Mon compte, notifications, discussions).
    const c3 = await b.newContext(TELEPHONE);
    await c3.addInitScript(() => { if (location.protocol !== 'http:') return; localStorage.setItem('faux-membre', '1'); window.FAUX_ROLE = 'membre'; window.FAUX_MOI = 2; });
    const p3 = await c3.newPage();
    await p3.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p3.on('pageerror', e => erreurs.push('page : ' + e.message));
    const perso = nom => p3.evaluate(k => JSON.parse(localStorage.getItem('dfmm-perso|' + k) || 'null'), nom);
    const clesPerso = () => p3.evaluate(() => Object.keys(localStorage).filter(k => k.indexOf('dfmm-perso|') === 0));
    await etape('Membre en ligne : copie de Mon compte et des discussions, à son nom', async () => {
      await aller(p3, '#compte-notifs');
      vrai((await texte(p3, '#mon-dossier')).includes('Notification d’essai hors connexion'), 'notification non affichée');
      await aller(p3, '#discussions');
      await p3.click('a[href="#discussions-general"]');
      await p3.waitForTimeout(400);
      vrai((await texte(p3, '#di-zone')).includes('Message d’essai à relire sans Internet'), 'message non affiché');
      await p3.waitForTimeout(300);
      const d = await perso('dossier'), di = await perso('discussions');
      vrai(d && d.u === 'admin-faux' && d.v.m.nom_gamer === 'Faux 2' && d.v.notif.length === 1, 'Mon compte non gardé');
      vrai(di && di.u === 'admin-faux' && di.v.liste.groupes.length >= 2 && di.v.fils.general.messages.length === 1, 'discussions non gardées');
    });
    await p3.evaluate(() => localStorage.setItem('faux-hors-ligne', '1'));
    await etape('Membre hors connexion : notifications et discussions depuis la copie', async () => {
      await aller(p3, '#compte-notifs');
      vrai((await texte(p3, '#mon-dossier')).includes('Notification d’essai hors connexion'), 'notification absente');
      vrai(await p3.isVisible('#hors-ligne'), 'bandeau absent');
      await cap(p3, 'hors-ligne-notifications');
      await aller(p3, '#discussions');
      vrai((await texte(p3, '#di-zone')).includes('Général DFMM'), 'liste des discussions absente');
      await aller(p3, '#discussions-general');
      vrai((await texte(p3, '#di-zone')).includes('Message d’essai à relire sans Internet'), 'message absent');
      await cap(p3, 'hors-ligne-discussion');
    });
    await etape('Connexion expirée hors connexion : Mon compte lisible depuis la copie, puis reprise au retour d’Internet', async () => {
      await p3.evaluate(() => { localStorage.setItem('faux-session-expiree', '1'); localStorage.setItem('sb-ijpbplzbjohfrqwnvrqv-auth-token', JSON.stringify({ refresh_token: 'faux', user: { id: 'admin-faux', email: 'membre@test.invalid', app_metadata: {} } })); });
      await aller(p3, '#compte-infos');
      vrai((await texte(p3, '#mon-dossier')).includes('Faux 2'), 'dossier absent : ' + (await texte(p3, '#compte-zone')).slice(0, 100));
      vrai(await p3.isVisible('#hors-ligne'), 'bandeau absent');
      await p3.evaluate(() => { localStorage.removeItem('faux-hors-ligne'); localStorage.removeItem('faux-session-expiree'); window.dispatchEvent(new Event('online')); });
      await p3.waitForTimeout(800);
      vrai(await p3.isHidden('#hors-ligne'), 'bandeau resté');
      vrai((await texte(p3, '#mon-dossier')).includes('Faux 2'), 'dossier absent après le retour');
    });
    await etape('Copie d’une autre personne : jamais affichée, effacée', async () => {
      await p3.evaluate(() => localStorage.setItem('dfmm-perso|essai', JSON.stringify({ t: Date.now(), u: 'autre-personne', v: { x: 1 } })));
      await aller(p3, '#compte');
      vrai(!(await clesPerso()).includes('dfmm-perso|essai'), 'copie d’une autre personne gardée');
      vrai((await clesPerso()).includes('dfmm-perso|dossier'), 'copie du membre effacée à tort');
    });
    await etape('« Se déconnecter » efface la copie du membre', async () => {
      await p3.click('[data-act="deconnexion"]');
      await p3.waitForTimeout(300);
      vrai(!(await clesPerso()).length, 'copies restantes : ' + (await clesPerso()).join(','));
      vrai(await p3.evaluate(() => !!localStorage.getItem('dfmm-copie|parametres')), 'copie publique effacée à tort');
    });
    await etape('« Se souvenir de moi » décoché : rien de personnel gardé', async () => {
      await p3.evaluate(() => localStorage.setItem('dfmm-souvenir', 'non'));
      await aller(p3, '#compte-notifs');
      await aller(p3, '#discussions');
      vrai(!(await clesPerso()).length, 'copies gardées : ' + (await clesPerso()).join(','));
    });
    await c3.close();

    // Demande de Katana du 22/12/2026 : tout est lisible hors connexion, même les pages jamais ouvertes.
    const c5 = await b.newContext(TELEPHONE);
    await c5.addInitScript(() => { if (location.protocol !== 'http:') return; localStorage.setItem('faux-membre', '1'); window.FAUX_ROLE = 'membre'; window.FAUX_MOI = 2; });
    // Clans de la fausse base et logo servi par un faux espace de stockage (coupé avec Internet).
    await c5.addInitScript(() => {
      window.FAUX_IMAGES = true;
      const c = { id: 71, nom: 'Clan Essai', logo: 'essai.png', recrutement_ouvert: true };
      const clans = { clans_publics: () => [c], annuaire_clans: () => [Object.assign({ province: 'Analamanga' }, c)],
        fiche_clan: () => Object.assign({ devise: 'Devise lue sans Internet' }, c), mes_clans: () => [], logos_clans: () => ({}), nombre_clans_reconnus: () => 1 }, tout = Object.assign({}, clans);
      // equipe-faux.js repart d'un objet neuf : les clans sont toujours remis.
      Object.defineProperty(window, 'FAUX_RPC', { get: () => tout, set: v => { Object.assign(tout, v, clans); } });
    });
    let coupe = false;
    await c5.route('**/storage/v1/object/public/**', x => coupe ? x.abort() : x.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(SITE, 'icons/badge-96.png')) }));
    const p5 = await c5.newPage();
    await p5.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p5.on('pageerror', e => erreurs.push('page : ' + e.message));
    const cles5 = () => p5.evaluate(() => Object.keys(localStorage).filter(k => /^dfmm-(copie|perso)\|/.test(k)));
    await etape('Accueil seul ouvert en ligne : les autres pages sont préparées en arrière-plan', async () => {
      await aller(p5, '#accueil');
      await p5.waitForTimeout(6500);
      const k = await cles5();
      for (const x of ['dfmm-copie|l|equipe_publique', 'dfmm-copie|agenda', 'dfmm-perso|dossier', 'dfmm-perso|discussions', 'dfmm-perso|l|liste_joueurs', 'dfmm-perso|l|messages', 'dfmm-perso|l|sanctions'])
        vrai(k.includes(x), x + ' absent : ' + k.join(', '));
      const tout = await p5.evaluate(() => JSON.stringify(localStorage));
      vrai(!tout.includes('CODE-SALLE-ESSAI') && !tout.includes('MDP-SALLE-ESSAI'), 'code de la salle gardé');
      vrai(await p5.evaluate(() => (window.APPELS || []).some(a => a[0] === 'discussions_copie') && !(window.APPELS || []).some(a => a[0] === 'discussions_lire')), 'discussions marquées comme lues');
    });
    await etape('Hors connexion, pages jamais ouvertes : équipe, événements, joueurs, discussion, messages', async () => {
      await p5.evaluate(() => { localStorage.setItem('faux-hors-ligne', '1'); });
      await aller(p5, '#equipe');
      vrai((await texte(p5, '#eq-zone')).includes('Adversaire A'), 'équipe : ' + (await texte(p5, '#eq-zone')).slice(0, 100));
      vrai(await p5.isVisible('#hors-ligne'), 'bandeau absent');
      await cap(p5, 'hors-ligne-equipe');
      coupe = true;
      await aller(p5, '#clans');
      vrai((await texte(p5, '#clans-zone')).includes('Clan Essai'), 'clans absents : ' + (await texte(p5, '#clans-zone')).slice(0, 100));
      await aller(p5, '#clans-71');
      vrai((await texte(p5, '#clans-zone')).includes('Clan Essai') && !(await texte(p5, '#clans-zone')).includes('indisponible'), 'fiche du clan absente');
      await cap(p5, 'hors-ligne-clan');
      vrai(await p5.evaluate(async () => { const c = await caches.open('dfmm-images'); return (await c.keys()).some(x => x.url.endsWith('essai.png')); }), 'logo non gardé');
      vrai(await p5.evaluate(() => [...document.querySelectorAll('#clans-zone .clan-logo img')].some(i => i.src.startsWith('blob:') && i.naturalWidth > 0)), 'logo non affiché');
      await aller(p5, '#evenements');
      const ev5 = await texte(p5, '#ev-zone');
      vrai(!/quand vous serez connecté|impossible|Chargement/.test(ev5), 'événements : ' + ev5.slice(0, 120));
      await aller(p5, '#discussions-joueurs');
      vrai((await texte(p5, '#di-zone')).includes('Faux 3'), 'liste des joueurs absente');
      await aller(p5, '#discussions-general');
      vrai((await texte(p5, '#di-zone')).includes('Message d’essai à relire sans Internet'), 'message absent');
      await aller(p5, '#compte-messages');
      vrai((await texte(p5, '#mon-dossier')).includes('Messages avec l’administration'), 'messages absents');
    });
    await etape('Connexion expirée hors connexion : équipe affichée tout de suite', async () => {
      await p5.evaluate(() => { localStorage.setItem('faux-session-expiree', '1'); localStorage.setItem('sb-ijpbplzbjohfrqwnvrqv-auth-token', JSON.stringify({ refresh_token: 'faux', user: { id: 'admin-faux', email: 'membre@test.invalid', app_metadata: {} } })); });
      await aller(p5, '#equipe');
      vrai((await texte(p5, '#eq-zone')).includes('Adversaire A'), 'équipe absente');
    });
    await etape('Retour d’Internet sur l’équipe : page relue, bandeau retiré', async () => {
      await p5.evaluate(() => { localStorage.removeItem('faux-hors-ligne'); localStorage.removeItem('faux-session-expiree'); window.dispatchEvent(new Event('online')); });
      await p5.waitForTimeout(900);
      vrai(await p5.isHidden('#hors-ligne'), 'bandeau resté');
      vrai((await texte(p5, '#eq-zone')).includes('Adversaire A'), 'équipe absente');
    });
    await etape('« Se déconnecter » efface aussi ces copies ; les copies publiques restent', async () => {
      await aller(p5, '#compte');
      await p5.click('[data-act="deconnexion"]');
      await p5.waitForTimeout(300);
      const k = await cles5();
      vrai(!k.some(x => x.indexOf('dfmm-perso|') === 0) && k.includes('dfmm-copie|l|equipe_publique'), k.join(', '));
    });
    await c5.close();

    // Application (décision de Katana du 22/12/2026) : le membre reste connecté et ses copies sont gardées même case décochée ; la case sert aux identifiants.
    const c6 = await b.newContext(Object.assign({ userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile DFMMAndroid' }, TELEPHONE));
    await c6.addInitScript(() => { if (location.protocol !== 'http:') return; localStorage.setItem('dfmm-souvenir', 'non'); window.FAUX_ROLE = 'membre'; window.FAUX_MOI = 2; });
    const p6 = await c6.newPage();
    p6.on('pageerror', e => erreurs.push('page : ' + e.message));
    await etape('Application : Mon compte copié même si « Se souvenir de moi » est décoché, case toujours là', async () => {
      await p6.goto(URL0 + '#accueil'); await p6.evaluate(() => localStorage.setItem('faux-membre', '1'));
      await aller(p6, '#compte-notifs');
      vrai(await p6.evaluate(() => !!localStorage.getItem('dfmm-perso|dossier')), 'copie absente');
      await p6.evaluate(() => localStorage.setItem('faux-visiteur', '1'));
      await aller(p6, '#compte');
      vrai(await p6.isVisible('#c-souvenir') && !(await p6.isChecked('#c-souvenir')), 'case absente ou cochée');
    });
    await c6.close();
  } catch (e) { echecs++; console.log('ERREUR ' + e.message); }
  const vraies = erreurs.filter(e => !/Failed to load resource/.test(e));
  if (vraies.length) { echecs++; console.log('Erreurs de la page :\n' + vraies.join('\n')); }
  console.log((echecs ? 'ÉCHEC' : 'RÉUSSI') + ' : ' + (n - Math.min(echecs, n)) + '/' + n + ' étapes. Captures : ' + CAPTURES);
  await b.close(); srv.close(); process.exit(echecs ? 1 : 0);
});

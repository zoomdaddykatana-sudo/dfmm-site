// Essai de bout en bout de l'étape 3 de « DFMM Community » (12/12/2026, migration 0035) : Agenda commun (LEAGUE UV,
// Extraction, Détonation, équipe nationale, communauté), rendez-vous Extraction avec squads, soirée et mini-tournoi
// Détonation (équipes, tableau, résultats), formulaire et gestion de Katana, menu « Agenda ».
// Étape 5 (13/12/2026, migration 0042) : Rencontres en vrai (lieu, adresse montrée aux inscrits seulement, places, « Je viens »).
// Migration 0043 : affiche ou photo du lieu d'une rencontre (envoyée par Katana, visible par tous).
// Fausse base en mémoire (tests/e2e/faux-supabase.js + equipe-faux.js + agenda-faux.js) : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/agenda.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-agenda-')), WWW = path.join(ICI, 'www');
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
html = html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="equipe-faux.js"></script><script src="agenda-faux.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8771, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  // role : 'visiteur', 'membre' ou 'admin' ; moi : identifiant du faux membre.
  let ETAT = null;
  async function fenetre(opts, role, moi) {
    const c = await b.newContext(opts);
    await c.addInitScript(([role, moi, etat]) => {
      if (role === 'visiteur') localStorage.setItem('faux-visiteur', '1');
      if (role === 'membre') localStorage.setItem('faux-membre', '1');
      window.FAUX_ROLE = role; window.FAUX_MOI = moi;
      window.ETAT_AGENDA = etat;
      document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); });
    }, [role, moi || 1, ETAT]);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p.on('pageerror', e => erreurs.push(role + ' page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push(role + ' console : ' + m.text()); });
    return { c, p };
  }
  // La fausse base vit dans la page : on garde les tables de l'agenda d'une fenêtre à l'autre.
  const fermer = async (c, p) => { ETAT = await p.evaluate(() => { const D = window.FAUSSE_BASE, o = {}; Object.keys(D).filter(k => k.indexOf('agenda_') === 0).forEach(k => { o[k] = D[k]; }); return o; }); await c.close(); };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const zone = async p => (await p.textContent('#ag-zone')).replace(/\s+/g, ' ');
  const aller = async (p, h) => { await p.goto(URL0 + h); await p.waitForTimeout(900); };
  const hash = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(500); };
  const contient = (t, mots) => { for (const m of mots) if (t.indexOf(m) < 0) throw new Error('« ' + m + ' » absent : ' + t.slice(0, 400)); };
  const absent = (t, mots) => { for (const m of mots) if (t.indexOf(m) >= 0) throw new Error('« ' + m + ' » affiché à tort'); };
  const visible = async (p, sel) => p.$eval(sel, e => !!(e.offsetWidth || e.offsetHeight)).catch(() => false);
  const titres = p => p.$$eval('#ag-zone .eq-col > .ag-li b', a => a.map(x => x.textContent));
  const clic = async (p, sel) => { await p.click(sel, { timeout: 5000 }); await p.waitForTimeout(500); };
  const bouton = async (p, txt) => { await p.click('#modal-f button:has-text("' + txt + '")', { timeout: 5000 }); await p.waitForTimeout(500); };
  const egal = (a, b, quoi) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(quoi + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b)); };
  try {
    // ---------- Visiteur (sans compte), téléphone ----------
    let { c, p } = await fenetre(TELEPHONE, 'visiteur');
    await aller(p, '#agenda');
    await etape('Téléphone : « Agenda » remplace « Événements » dans la barre du bas', async () => {
      if (!(await visible(p, '#nav a[data-nav="agenda"]'))) throw new Error('Agenda absent de la barre du bas');
      if (await p.$('#nav a[href="#evenements"]')) throw new Error('ancien lien Événements encore dans le menu');
      for (const k of ['accueil', 'equipe', 'discussions', 'compte']) if (!(await visible(p, '#nav a[data-nav="' + k + '"]'))) throw new Error(k + ' absent');
      if (!(await p.$eval('#nav a[data-nav="agenda"]', a => a.classList.contains('on')))) throw new Error('Agenda pas surligné');
    });
    await etape('Visiteur : agenda par jour (Extraction, Détonation, équipe nationale, Rencontres), 7 filtres, mot sur la LEAGUE UV', async () => {
      const t = await zone(p);
      contient(t, ['Agenda', 'Tout', 'LEAGUE UV', 'Extraction', 'Détonation', 'Équipe nat.', 'Communauté', 'Dimanche 13 décembre', '20:00', 'Rendez-vous Extraction', 'Carte A',
        'Mini-tournoi 2 contre 2', '2 équipes sur 4', 'Soirée Détonation', 'DFMM contre Adversaire A', 'Dimanche 20 décembre', '22:00', 'visibles une fois connecté']);
      egal(await titres(p), ['Rendez-vous Extraction', 'Mini-tournoi 2 contre 2', 'Soirée Détonation', 'DFMM contre Adversaire A', 'Fête de fin d’année DFMM'], 'ordre par date');
      absent(t, ['Match de la ligue', '+ Nouvel événement']);
      if ((await p.$$('.ag-filtres a')).length !== 7) throw new Error('nombre de filtres');
      await cap(p, 'agenda-1-visiteur-telephone');
    });
    await etape('Visiteur : filtres Extraction et Équipe nat. (lien vers le match de l’équipe)', async () => {
      await clic(p, '.ag-filtres a[href="#agenda-f-extraction"]'); egal(await titres(p), ['Rendez-vous Extraction'], 'filtre Extraction');
      await clic(p, '.ag-filtres a[href="#agenda-f-equipe"]'); egal(await titres(p), ['DFMM contre Adversaire A'], 'filtre Équipe nat.');
      if (!(await p.$('#ag-zone a.ag-li[href="#equipe-match-1"]'))) throw new Error('lien vers le match');
      await clic(p, '.ag-filtres a[href="#agenda-f-detonation"]'); egal(await titres(p), ['Mini-tournoi 2 contre 2', 'Soirée Détonation'], 'filtre Détonation');
    });
    await etape('Visiteur : rendez-vous Extraction (carte, paramètres, squad, rendez-vous, squads publics, « Se connecter »)', async () => {
      await hash(p, '#agenda-e-1'); const t = await zone(p);
      contient(t, ['Opérations · Extraction', 'Rendez-vous Extraction', 'lancement du matchmaking à 20 h 00 pile', 'Carte A', 'Difficulté normale', '3 joueurs', '19 h 50',
        'Comment ça marche', 'À 20 h 00, tout le monde lance', 'Squads', '1 squad · 2 joueurs', 'Les Fennecs', 'Faux 2', 'chef', 'Faux 3', 'Place libre', 'Se connecter', 'Rejoindre DFMM']);
      absent(t, ['Je participe', 'Gestion', 'Créer mon squad', '99352']);
      await cap(p, 'agenda-2-extraction-visiteur');
    });
    await etape('Visiteur : filtre Rencontres et page de la rencontre (lieu, places, participation ; adresse cachée)', async () => {
      await hash(p, '#agenda-f-rencontre'); egal(await titres(p), ['Fête de fin d’année DFMM'], 'filtre Rencontres');
      contient(await zone(p), ['Antananarivo · Gratuit · 1 inscrit sur 2']);
      await hash(p, '#agenda-e-4'); const t = await zone(p);
      contient(t, ['Rencontres', 'Fête de fin d’année DFMM', 'Dimanche 27 décembre', 'Lieu', 'Antananarivo', 'Places', '2', 'Participation', 'Gratuit', 'Inscrits', '1',
        'L’adresse exacte est montrée aux inscrits seulement.', 'Se connecter']);
      absent(t, ['Adresse fictive', 'Carte', 'Je viens', 'Gestion']);
      if (!(await p.$('#ag-zone img.ag-affiche[alt*="Fête de fin d’année DFMM"]'))) throw new Error('affiche absente');
      await cap(p, 'agenda-2b-rencontre-visiteur');
    });
    await etape('Accueil : bloc « À venir » (3 événements) ; plus aucune activité « Bientôt » (Rencontres en place)', async () => {
      await aller(p, '#accueil'); await p.waitForTimeout(600);
      const t = (await p.textContent('#home-avenir')).replace(/\s+/g, ' ');
      contient(t, ['Rendez-vous Extraction', 'Dimanche 13 décembre', 'Mini-tournoi 2 contre 2', 'Soirée Détonation']);
      if ((await p.$$('#home-avenir .ag-li')).length !== 3) throw new Error('3 événements attendus');
      if ((await p.$$('section[data-view="accueil"] .act-bientot')).length !== 0) throw new Error('une activité encore « Bientôt »');
      if (!(await p.$('section[data-view="accueil"] a.act-carte[href="#agenda-f-rencontre"]'))) throw new Error('carte Rencontres');
      if (!(await p.$('section[data-view="accueil"] a.act-carte[href="#agenda-f-extraction"]'))) throw new Error('carte Extraction');
      await aller(p, '#activites');
      if ((await p.$$('section[data-view="activites"] .act-bientot')).length !== 0 || !(await p.$('section[data-view="activites"] a[href="#agenda-f-rencontre"]')) || !(await p.$('section[data-view="activites"] a[href="#agenda-f-detonation"]'))) throw new Error('page Activités');
      await cap(p, 'agenda-3-accueil-visiteur');
    });
    await fermer(c, p);
    // Agenda en panne : l'accueil dit « Agenda indisponible », jamais « Rien d'annoncé » (relevé par Codex, 14/12/2026).
    {
      const { c: c2, p: p2 } = await fenetre({ viewport: { width: 380, height: 800 } }, 'visiteur');
      // agenda-faux.js remplit FAUX_RPC ensuite : agenda_public y est remplacé par une panne à chaque écriture.
      await c2.addInitScript(() => { let v = {}; Object.defineProperty(window, 'FAUX_RPC', { configurable: true, get: () => v,
        set: x => { v = Object.assign(x || {}, { agenda_public: () => { throw new Error('panne imitée'); } }); } }); });
      await etape('Accueil : agenda en panne, « Agenda indisponible » au lieu de « Rien d’annoncé »', async () => {
        await aller(p2, '#accueil'); await p2.waitForTimeout(600);
        const t = (await p2.textContent('#home-avenir')).replace(/\s+/g, ' ');
        contient(t, ['Agenda indisponible pour le moment', 'Voir l’agenda']); absent(t, ['Rien d’annoncé']);
        await cap(p2, 'agenda-3b-accueil-panne');
      });
      await c2.close();
    }

    // ---------- Membre actif (Faux 1), téléphone ----------
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 1));
    await aller(p, '#agenda');
    await etape('Membre : les matchs de la LEAGUE UV apparaissent (carte, lien vers Événements) et le filtre LEAGUE UV', async () => {
      const t = await zone(p);
      contient(t, ['Match de la ligue', 'Carte Craqué', 'Mercredi 16 décembre', '16:00']); absent(t, ['visibles une fois connecté']);
      await clic(p, '.ag-filtres a[href="#agenda-f-ligue"]'); egal(await titres(p), ['Match de la ligue'], 'filtre LEAGUE UV');
      if (!(await p.$('#ag-zone a.ag-li[href="#evenements"]'))) throw new Error('lien vers Événements');
    });
    await etape('Membre : « Je participe » au rendez-vous Extraction (inscrit sans squad), puis création d’un squad', async () => {
      await hash(p, '#agenda-e-1');
      await clic(p, '[data-act="ag-participer"][data-oui="1"]');
      let t = await zone(p); contient(t, ['Inscrit · se désinscrire', '1 sans squad', 'Créer un squad']);
      await p.fill('#ag-nom', 'Les Lémuriens'); await clic(p, '[data-act="ag-creer"]');
      t = await zone(p); contient(t, ['2 squads · 3 joueurs', 'Les Lémuriens', 'Mon squad', 'Quitter le squad']); absent(t, ['sans squad', 'Créer un squad']);
      await cap(p, 'agenda-4-extraction-membre');
    });
    await etape('Membre : rejoindre un autre squad (le squad vide disparaît), squad complet sans bouton « Rejoindre »', async () => {
      await clic(p, '[data-act="ag-rejoindre"][data-id="11"]');
      let t = await zone(p); contient(t, ['1 squad · 3 joueurs', 'Les Fennecs', 'Faux 1', 'Mon squad']); absent(t, ['Les Lémuriens', 'Place libre']);
      await p.evaluate(() => { window.FAUX_MOI = 5; }); await hash(p, '#agenda-e-1'); await hash(p, '#agenda'); await hash(p, '#agenda-e-1');
      if (await p.$('[data-act="ag-rejoindre"]')) throw new Error('« Rejoindre » sur un squad complet');
      await p.evaluate(() => { window.FAUX_MOI = 1; }); await hash(p, '#agenda'); await hash(p, '#agenda-e-1');
      await clic(p, '[data-act="ag-quitter"]'); t = await zone(p); contient(t, ['1 sans squad', 'Inscrit · se désinscrire']);
    });
    await etape('Membre : mini-tournoi (inscription par équipe, places, date limite, tableau pas encore tiré)', async () => {
      await hash(p, '#agenda-e-2'); let t = await zone(p);
      contient(t, ['Détonation', 'Mini-tournoi 2 contre 2', 'Élimination directe, BO1', '2 sur 4', 'jusqu’au 16/12/2026 à 23 h 00', 'Alpha', 'Bravo', 'Inscrire mon équipe', 'sera tiré au sort par l’administration']);
      absent(t, ['Je participe', 'Tirer le tableau']);
      await p.fill('#ag-nom', 'Charlie'); await clic(p, '[data-act="ag-creer"]');
      t = await zone(p); contient(t, ['3 sur 4', 'Charlie', 'Mon équipe', 'Quitter l’équipe (désinscription)']);
      await cap(p, 'agenda-5-tournoi-membre');
    });
    await etape('Membre : soirée Détonation, « Je participe » puis « se désinscrire »', async () => {
      await hash(p, '#agenda-e-3'); await clic(p, '[data-act="ag-participer"][data-oui="1"]');
      let t = await zone(p); contient(t, ['Inscrit · se désinscrire', 'Inscrits']); absent(t, ['Squads', 'Créer']);
      await clic(p, '[data-act="ag-participer"][data-oui="0"]'); t = await zone(p); contient(t, ['Je participe']);
      await hash(p, '#agenda'); contient(await zone(p), ['Inscrit']);
    });
    await etape('Membre : rencontre, « Je viens » montre l’adresse exacte', async () => {
      await hash(p, '#agenda-e-4'); let t = await zone(p);
      contient(t, ['montrée aux inscrits seulement', 'Je viens']); absent(t, ['Adresse fictive']);
      await clic(p, '[data-act="ag-participer"][data-oui="1"]');
      t = await zone(p); contient(t, ['Adresse', 'Adresse fictive 12', '✓ Je viens · me désinscrire', 'Groupe de la rencontre']); absent(t, ['montrée aux inscrits seulement']);
      await cap(p, 'agenda-5b-rencontre-membre');
    });
    await fermer(c, p);

    // ---------- Autre membre actif (Faux 5) : la rencontre est complète ----------
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 5));
    await aller(p, '#agenda-e-4');
    await etape('Autre membre : rencontre complète (2 places prises), pas de « Je viens », adresse cachée', async () => {
      const t = await zone(p); contient(t, ['C’est complet (2 places)', 'Inscrits', 'montrée aux inscrits seulement']); absent(t, ['Adresse fictive']);
      if (await p.$('[data-act="ag-participer"]')) throw new Error('« Je viens » affiché alors que c’est complet');
      await cap(p, 'agenda-5c-rencontre-complete');
    });
    await fermer(c, p);

    // ---------- Katana, ordinateur ----------
    ({ c, p } = await fenetre(ORDINATEUR, 'admin'));
    await aller(p, '#agenda');
    await etape('Ordinateur : « Agenda » dans le menu du haut, après « Activités »', async () => {
      const ordre = await p.$$eval('#nav a', l => l.filter(a => a.offsetWidth).map(a => a.dataset.nav));
      if (ordre.indexOf('agenda') !== ordre.indexOf('activites') + 1) throw new Error(ordre.join(','));
      await aller(p, '#evenements');
      if (!(await p.$eval('#nav a[data-nav="agenda"]', a => a.classList.contains('on')))) throw new Error('Agenda pas surligné sur la page Événements');
      await aller(p, '#agenda');
    });
    await etape('Katana : nouvel événement (champs selon l’activité), publié dans l’agenda', async () => {
      await clic(p, 'a[href="#agenda-nouveau"]');
      await p.selectOption('#ag-type', 'tou'); await p.waitForTimeout(150);
      if (!(await visible(p, '#ag-places')) || !(await visible(p, '#ag-format'))) throw new Error('champs du tournoi cachés');
      await p.selectOption('#ag-type', 'soi'); await p.waitForTimeout(150);
      if (await visible(p, '#ag-taille')) throw new Error('taille affichée pour une soirée');
      await p.selectOption('#ag-type', 'ext'); await p.waitForTimeout(150);
      if (!(await p.textContent('#ag-lab-h')).includes('matchmaking')) throw new Error('libellé de l’heure');
      await clic(p, '[data-act="ag-enregistrer"]'); if (!(await p.textContent('#ag-err')).includes('titre')) throw new Error('titre obligatoire non signalé');
      await p.fill('#ag-titre', 'Rendez-vous de Noël'); await p.fill('#ag-date', '2026-12-27'); await p.fill('#ag-heure', '20:00');
      await p.fill('#ag-carte', 'Carte C'); await p.fill('#ag-param', 'Difficulté élevée'); await p.fill('#ag-taille', '4');
      await cap(p, 'agenda-6-formulaire-katana');
      await clic(p, '[data-act="ag-enregistrer"]'); await p.waitForTimeout(1500);
      const e = await p.evaluate(() => window.FAUSSE_BASE.agenda_evenements.find(x => x.titre === 'Rendez-vous de Noël'));
      if (!e || e.activite !== 'extraction' || e.type !== 'rendez_vous' || e.debut !== '2026-12-27T20:00:00+03:00' || e.taille_equipe !== 4 || e.rdv_min !== 10) throw new Error(JSON.stringify(e));
      const t = await zone(p); contient(t, ['Rendez-vous de Noël', 'Carte C', '4 joueurs', '19 h 50', 'Gestion', 'L’administration seule', 'Inscrits · 0']);
    });
    await etape('Katana : nouvelle rencontre (lieu, adresse, participation, places ; pas de carte ni de squad)', async () => {
      await aller(p, '#agenda-nouveau');
      await p.selectOption('#ag-type', 'ren'); await p.waitForTimeout(150);
      for (const x of ['#ag-lieu', '#ag-adresse', '#ag-part', '#ag-places-r']) if (!(await visible(p, x))) throw new Error(x + ' caché');
      for (const x of ['#ag-carte', '#ag-param', '#ag-taille', '#ag-places', '#ag-rdv']) if (await visible(p, x)) throw new Error(x + ' affiché pour une rencontre');
      await p.fill('#ag-titre', 'Sortie de janvier'); await p.fill('#ag-date', '2027-01-10'); await p.fill('#ag-heure', '14:00');
      await p.fill('#ag-lieu', 'Antsirabe'); await p.fill('#ag-adresse', 'Adresse fictive 7'); await p.fill('#ag-part', '5 000 Ar');
      await p.fill('#ag-places-r', '1'); await clic(p, '[data-act="ag-enregistrer"]');
      if (!(await p.textContent('#ag-err')).includes('entre 2 et 500')) throw new Error('places invalides non signalées');
      await p.fill('#ag-places-r', '');
      if (!(await visible(p, '#ag-affiche'))) throw new Error('champ de l’affiche caché');
      // Fausse image (carré rouge 600 × 400) choisie comme affiche : le site la réduit et l'envoie dans « affiches ».
      const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#E53935'; x.fillRect(0, 0, 600, 400); return c.toDataURL('image/png').split(',')[1]; });
      await p.setInputFiles('#ag-affiche', { name: 'affiche.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
      await cap(p, 'agenda-6b-formulaire-rencontre');
      await clic(p, '[data-act="ag-enregistrer"]'); await p.waitForTimeout(1500);
      const e = await p.evaluate(() => window.FAUSSE_BASE.agenda_evenements.find(x => x.titre === 'Sortie de janvier'));
      if (!e || e.activite !== 'rencontre' || e.type !== 'rencontre' || e.lieu !== 'Antsirabe' || e.adresse !== 'Adresse fictive 7' || e.participation !== '5 000 Ar'
        || e.places !== null || e.taille_equipe !== null || e.rdv_min !== null || e.carte !== null || e.debut !== '2027-01-10T14:00:00+03:00'
        || !/^e-[0-9a-z]+-[0-9a-z]+\.jpg$/.test(e.affiche || '')) throw new Error(JSON.stringify(e));
      const envoi = await p.evaluate(() => (window.FAUX_FICHIERS || []).filter(f => f.dossier === 'affiches' && f.action === 'envoye' && !/^vignette-/.test(f.nom)));
      if (envoi.length !== 1 || envoi[0].nom !== e.affiche || !(envoi[0].octets > 0)) throw new Error('envoi de l’affiche : ' + JSON.stringify(envoi));
      if (!(await p.$('#ag-zone img.ag-affiche'))) throw new Error('affiche absente de la page');
      // Vignette de partage (migration 0047) : dessinée, envoyée dans « affiches » et notée dans l'événement.
      const vig = await p.evaluate(id => (window.FAUX_FICHIERS || []).filter(f => f.action === 'envoye' && f.nom.startsWith('vignette-e' + id + '-')), e.id);
      if (!/^vignette-e\d+-[0-9a-z]+-[0-9a-z]+\.jpg$/.test(e.vignette || '') || vig.length !== 1 || vig[0].nom !== e.vignette || !(vig[0].octets > 20000)) throw new Error('vignette : ' + JSON.stringify({ v: e.vignette, vig }));
      if (!(await p.$('#ag-zone img.ag-vignette')) || !(await p.$('#ag-zone [data-act="ag-partager"]'))) throw new Error('vignette ou bouton Partager absent');
      const t = await zone(p); contient(t, ['Sortie de janvier', 'Antsirabe', 'Adresse fictive 7', 'sans limite', '5 000 Ar', 'Gestion', 'changement d’heure ou de lieu']);
      await clic(p, '#ag-zone a[href^="#agenda-modifier-"]');
      if (await p.$eval('#ag-lieu', x => x.value) !== 'Antsirabe' || !(await visible(p, '#ag-lieu'))) throw new Error('lieu pas repris dans la modification');
      if (!(await p.$('#ag-affiche-retirer'))) throw new Error('« Retirer l’affiche » absent');
      await p.fill('#ag-adresse', 'Adresse fictive 8'); await p.check('#ag-affiche-retirer'); await clic(p, '[data-act="ag-enregistrer"]'); await p.waitForTimeout(1500);
      contient(await zone(p), ['Adresse fictive 8']);
      const apres = await p.evaluate(() => ({ e: window.FAUSSE_BASE.agenda_evenements.find(x => x.titre === 'Sortie de janvier'), f: window.FAUX_FICHIERS.filter(f => f.action === 'supprime' && !/^vignette-/.test(f.nom)), v: window.FAUX_FICHIERS.filter(f => f.action === 'supprime' && /^vignette-/.test(f.nom)) }));
      if (apres.v.length !== 1 || apres.v[0].nom === apres.e.vignette) throw new Error('ancienne vignette non remplacée : ' + JSON.stringify(apres.v));
      if (apres.e.affiche !== null || apres.f.length !== 1 || apres.f[0].dossier !== 'affiches') throw new Error('retrait de l’affiche : ' + JSON.stringify(apres));
      if (await p.$('#ag-zone img.ag-affiche')) throw new Error('affiche encore affichée après retrait');
      const noel = await p.evaluate(() => window.FAUSSE_BASE.agenda_evenements.find(x => x.titre === 'Rendez-vous de Noël').id);
      await aller(p, '#agenda-e-' + noel);
    });
    await etape('Katana : modifier l’heure de l’événement', async () => {
      await clic(p, '#ag-zone a[href^="#agenda-modifier-"]');
      if (!(await p.$eval('#ag-type', s => s.disabled))) throw new Error('activité modifiable');
      await p.fill('#ag-heure', '21:00'); await clic(p, '[data-act="ag-enregistrer"]'); await p.waitForTimeout(1500);
      const e = await p.evaluate(() => window.FAUSSE_BASE.agenda_evenements.find(x => x.titre === 'Rendez-vous de Noël'));
      if (e.debut !== '2026-12-27T21:00:00+03:00' || !e.modifie_le) throw new Error(JSON.stringify(e));
      contient(await zone(p), ['21 h 00 pile']);
    });
    await etape('Katana : tournoi, tableau tiré au sort (équipe seule qualifiée d’office), résultat noté, vainqueur en finale', async () => {
      await aller(p, '#agenda-e-2'); let t = await zone(p);
      contient(t, ['Inscrits · 4', 'Faux 1', 'Charlie', 'Tirer le tableau au sort']);
      await clic(p, '[data-act="ag-tirer"]'); await bouton(p, 'Tirer au sort');
      t = await zone(p); contient(t, ['Demi-finales', 'Alpha', 'contre', 'Bravo', 'Charlie', 'qualifiée d’office', 'Finale', 'À venir', 'Tirer à nouveau']);
      await clic(p, '[data-act="ag-resultat"]');
      await p.check('input[name="ag-v"][value="22"]'); await p.fill('#ag-score', '2-1'); await bouton(p, 'Enregistrer');
      t = await zone(p); contient(t, ['2-1']); absent(t, ['Tirer à nouveau']);
      const fin = await p.evaluate(() => window.FAUSSE_BASE.agenda_rencontres.find(r => r.tour === 2));
      if (!fin || fin.equipe_a !== 22) throw new Error('Bravo pas en finale : ' + JSON.stringify(fin));
      await clic(p, '#ag-zone [data-act="ag-resultat"]:has-text("Noter")'); await p.check('input[name="ag-v"][value="22"]'); await bouton(p, 'Enregistrer');
      t = await zone(p); contient(t, ['Vainqueur', 'Bravo']);
      await cap(p, 'agenda-7-tournoi-katana');
    });
    await etape('Katana : retirer un inscrit (prévenu), puis annuler la soirée (motif)', async () => {
      await aller(p, '#agenda-e-1');
      await clic(p, '[data-act="ag-retirer-inscrit"][data-m="1"]'); await p.fill('#ag-motif-i', 'Essai'); await bouton(p, 'Retirer');
      const ap = await p.evaluate(() => window.APPELS.filter(a => a[0] === 'agenda_retirer_inscrit').pop());
      if (!ap || ap[1].p_membre !== 1 || ap[1].p_motif !== 'Essai') throw new Error(JSON.stringify(ap));
      absent((await p.textContent('#ag-zone .eq-carte.rouge')).replace(/\s+/g, ' '), ['Faux 1 ']);
      await aller(p, '#agenda-e-3');
      await clic(p, '[data-act="ag-retirer"]'); await p.fill('#ag-motif', 'Serveurs en panne'); await bouton(p, 'Annuler l’événement');
      const e = await p.evaluate(() => window.FAUSSE_BASE.agenda_evenements.find(x => x.id === 3));
      if (!e.retire_le || e.motif_retrait !== 'Serveurs en panne') throw new Error(JSON.stringify(e));
      contient(await zone(p), ['Annulé', 'Serveurs en panne']);
      await aller(p, '#agenda'); contient(await zone(p), ['Soirée Détonation', 'Annulé · Serveurs en panne', '+ Nouvel événement']);
      await cap(p, 'agenda-8-agenda-katana-ordinateur');
    });
    await fermer(c, p);

    // ---------- Visiteur, ordinateur : la soirée annulée n'est plus dans l'agenda public ----------
    ({ c, p } = await fenetre(ORDINATEUR, 'visiteur'));
    await aller(p, '#agenda');
    await etape('Visiteur, ordinateur : l’événement annulé a disparu ; le tableau du tournoi est public', async () => {
      const t = await zone(p); absent(t, ['Soirée Détonation']); contient(t, ['Rendez-vous de Noël', 'Mini-tournoi 2 contre 2']);
      await hash(p, '#agenda-e-2'); const u = await zone(p); contient(u, ['Vainqueur', 'Bravo', '2-1']); absent(u, ['Noter le résultat', 'Inscrits ·']);
      await cap(p, 'agenda-9-tournoi-visiteur-ordinateur');
    });
    await c.close();
    await etape('Aucune erreur dans la console', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 5).join(' | ')); });
  } catch (e) { echecs++; console.log('ARRÊT : ' + e.message); }
  await b.close(); srv.close();
  console.log('\n' + (n - echecs) + ' étape(s) réussie(s) sur ' + n + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

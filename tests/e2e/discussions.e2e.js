// Essai de bout en bout de l'étape 4 de « DFMM Community » (12/12/2026, migration 0037) : Discussions (groupes pour tous,
// réservés, temporaires), envoi, relecture toutes les 8 secondes, suppression, lecture seule, menu du bas de la maquette,
// absence de discussions sur l’accueil, liens depuis l'agenda, la LEAGUE UV et l'équipe nationale.
// Fausse base en mémoire (faux-supabase.js + equipe-faux.js + agenda-faux.js + discussions-faux.js) : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/discussions.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-discussions-')), WWW = path.join(ICI, 'www');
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
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="equipe-faux.js"></script><script src="agenda-faux.js"></script><script src="discussions-faux.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8772, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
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
      window.ETAT_DISC = etat; window.FAUX_SUSPENDU = 5;
      document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); });
    }, [role, moi || 1, ETAT]);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p.on('pageerror', e => erreurs.push(role + ' page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push(role + ' console : ' + m.text()); });
    return { c, p };
  }
  // La fausse base vit dans la page : on garde les tables de l'agenda d'une fenêtre à l'autre.
  const fermer = async (c, p) => { ETAT = await p.evaluate(() => { const D = window.FAUSSE_BASE, o = {}; Object.keys(D).filter(k => k.indexOf('discussions_') === 0 || k === 'journal').forEach(k => { o[k] = D[k]; }); return o; }); await c.close(); };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const zone = async p => (await p.textContent('#di-zone')).replace(/\s+/g, ' ');
  const aller = async (p, h) => { await p.goto(URL0 + h); await p.waitForTimeout(900); };
  const hash = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(500); };
  const contient = (t, mots) => { for (const m of mots) if (t.indexOf(m) < 0) throw new Error('« ' + m + ' » absent : ' + t.slice(0, 400)); };
  const absent = (t, mots) => { for (const m of mots) if (t.indexOf(m) >= 0) throw new Error('« ' + m + ' » affiché à tort'); };
  const visible = async (p, sel) => p.$eval(sel, e => !!(e.offsetWidth || e.offsetHeight)).catch(() => false);
  const titres = p => p.$$eval('#ag-zone .eq-col > .ag-li b', a => a.map(x => x.textContent));
  const clic = async (p, sel) => { await p.click(sel, { timeout: 5000 }); await p.waitForTimeout(500); };
  const bouton = async (p, txt) => { await p.click('#modal-f button:has-text("' + txt + '")', { timeout: 5000 }); await p.waitForTimeout(500); };
  const egal = (a, b, quoi) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(quoi + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b)); };
  const groupes = p => p.$$eval('#di-zone a.di-grp:not(.di-joueurs) b', a => a.map(x => x.textContent));
  try {
    // ---------- Visiteur, téléphone ----------
    let { c, p } = await fenetre(TELEPHONE, 'visiteur');
    await aller(p, '#discussions');
    await etape('Téléphone : barre du bas de la maquette (Accueil, Équipe, Agenda, Discussions, Mon compte)', async () => {
      for (const k of ['accueil', 'equipe', 'agenda', 'discussions', 'compte']) if (!(await visible(p, '#nav a[data-nav="' + k + '"]'))) throw new Error(k + ' absent');
      for (const k of ['classements', 'cagnotte']) if (await visible(p, '#nav a[data-nav="' + k + '"]')) throw new Error(k + ' encore dans la barre du bas');
      if (!(await p.$eval('#nav a[data-nav="discussions"]', a => a.classList.contains('on')))) throw new Error('Discussions pas surligné');
    });
    await etape('Visiteur : discussions réservées aux membres connectés', async () => {
      const t = await zone(p); contient(t, ['Discussions', 'réservées aux membres connectés', 'Se connecter', 'Rejoindre DFMM']); absent(t, ['Général DFMM']);
      await cap(p, 'discussions-1-visiteur-telephone');
    });
    await etape('Classements et Cagnotte toujours accessibles (page LEAGUE UV), « Groupe LEAGUE UV »', async () => {
      await aller(p, '#league-uv');
      for (const h of ['#classements', '#discussions-league']) if (!(await visible(p, 'section[data-view="league-uv"] a[href="' + h + '"]'))) throw new Error(h + ' absent');
    });
    await fermer(c, p);
    ({ c, p } = await fenetre(ORDINATEUR, 'visiteur'));
    await aller(p, '#accueil');
    await etape('Ordinateur : menu du haut complet, avec Discussions ; pas de « Discussions récentes » pour un visiteur', async () => {
      for (const k of ['accueil', 'activites', 'agenda', 'discussions', 'classements', 'equipe', 'reglement']) if (!(await visible(p, '#nav a[data-nav="' + k + '"]'))) throw new Error(k + ' absent');
      if (await visible(p, '#home-disc-band')) throw new Error('bloc visible pour un visiteur');
    });
    await fermer(c, p);

    // ---------- Membre Faux 2 (inscrit au rendez-vous Extraction), téléphone ----------
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 2));
    await aller(p, '#discussions');
    await etape('Membre : groupes pour tous et groupe du rendez-vous, pas les groupes réservés ; 1 nouveau message', async () => {
      const t = await zone(p);
      contient(t, ['Pour tous', 'Général DFMM', 'LEAGUE UV', 'Groupes temporaires', 'Rendez-vous Extraction (13/12)', '1 nouveau', 'Faux 3', 'Bonjour la communauté', 'L’administration peut lire les discussions du site, sauf celles des clans']);
      absent(t, ['Commandants', 'Équipe nationale', 'Réservés']);
      egal(await groupes(p), ['Général DFMM', 'LEAGUE UV', 'Rendez-vous Extraction (13/12)', 'Mini-tournoi 2 contre 2 (17/12)'], 'groupes (inscrit au rendez-vous et au tournoi)');
      await cap(p, 'discussions-2-liste-membre');
    });
    await etape('Membre : liste des joueurs (pseudos à copier, UID seulement si le joueur l’a choisi, filtre)', async () => {
      await clic(p, '#di-zone a[href="#discussions-joueurs"]'); await p.waitForTimeout(400);
      const t = await zone(p);
      contient(t, ['Liste des joueurs', 'Faux 1', 'FauxPseudo3', 'FauxPseudo3b', '2e compte', 'UID 99000031', 'FauxPseudo4', 'Suspendu']);
      absent(t, ['99000041']);
      if (!(await p.$('#di-zone button[data-act="copier"][data-v="FauxPseudo4"]'))) throw new Error('bouton Copier absent');
      await p.fill('#lj-filtre', 'pseudo4'); await p.waitForTimeout(200);
      const t2 = await zone(p); contient(t2, ['FauxPseudo4']); absent(t2, ['FauxPseudo3']);
      await p.fill('#lj-filtre', 'surnom 4'); await p.waitForTimeout(200);
      const t3 = await zone(p); contient(t3, ['Alias : Surnom 4']); absent(t3, ['Surnom 3']);
      await p.fill('#lj-filtre', ''); await p.waitForTimeout(200);
      await cap(p, 'discussions-2b-liste-joueurs');
      await hash(p, '#discussions');
    });
    await etape('Membre : ouvre Général DFMM, écrit un message (touche Entrée), il s’affiche à droite (« Toi »)', async () => {
      await clic(p, '#di-zone a[href="#discussions-general"]'); await p.waitForTimeout(400);
      contient(await zone(p), ['Général DFMM', 'Toute la communauté', 'Faux 3', 'Bonjour la communauté']);
      await p.fill('#di-texte', 'Salut tout le monde'); await p.press('#di-texte', 'Enter'); await p.waitForTimeout(700);
      const moi = await p.$$eval('.di-msg.moi p', a => a.map(x => x.textContent)); egal(moi, ['Salut tout le monde'], 'message envoyé');
      await p.locator('.di-msg.moi .photo-profil').first().evaluate(i => i.decode());
      if ((await p.inputValue('#di-texte')) !== '') throw new Error('zone de texte pas vidée');
      await cap(p, 'discussions-3-general-membre');
    });
    await etape('Rechercher sans accents, copier et répondre avec un emoji', async () => {
      await p.fill('#di-recherche', 'communaute');
      egal(await visible(p, '.di-msg.moi'), false, 'filtre');
      contient(await zone(p), ['1 résultat']);
      await p.fill('#di-recherche', '');
      await p.evaluate(() => { navigator.clipboard.writeText = async t => { window.copie = t; }; });
      await clic(p, '.di-msg.moi [data-act="di-copier"]');
      egal(await p.evaluate(() => window.copie), 'Salut tout le monde', 'copie');
      await clic(p, '.di-msg.moi [data-act="di-repondre"]');
      await clic(p, '[data-act="di-annuler"]');
      egal(await visible(p, '#di-reponse'), false, 'annulation');
      await clic(p, '.di-msg.moi [data-act="di-repondre"]');
      await p.fill('#di-texte', 'Qui joue ce soir ? ');
      await clic(p, '[data-act="di-emojis"]');
      await clic(p, '#di-emojis button:has-text("🎮")');
      await clic(p, '#di-envoyer');
      contient(await p.textContent('#di-fil .di-citation'), ['Salut tout le monde']);
      contient(await zone(p), ['Qui joue ce soir ? 🎮']);
      for (const width of [380, 320, 1280]) {
        await p.setViewportSize({ width, height: 850 });
        egal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'largeur ' + width);
        await cap(p, 'fil-' + width);
      }
      await p.setViewportSize(TELEPHONE.viewport);
      await clic(p, '#di-fil .di-citation');
      egal(await p.evaluate(() => document.activeElement.querySelector('p').textContent), 'Salut tout le monde', 'retour à l’original');
    });
    await etape('Membre : un message d’un autre membre arrive tout seul (relecture toutes les 8 secondes)', async () => {
      await p.evaluate(() => window.FAUSSE_BASE.discussions_messages.push({ id: 99999, cle: 'general', membre_id: 4, texte: 'Rendez-vous ce soir ?', le: new Date().toISOString() }));
      await p.waitForTimeout(9000);
      contient(await zone(p), ['Faux 4', 'Rendez-vous ce soir ?']);
    });
    await etape('Réactions : bouton Réagir, sept emojis, nombre en bas à droite, remplacée puis enlevée', async () => {
      const autre = '.di-msg:has-text("Rendez-vous ce soir ?")';
      await clic(p, autre + ' [data-act="di-reagir"]');
      egal(await p.$$eval(autre + ' .di-choix button', a => a.map(x => x.textContent).join('')), '🤣🫡😡🔥🍻♥️🙏', 'choix');
      await clic(p, autre + ' .di-choix [data-c="feu"]'); await p.waitForTimeout(200);
      egal(await visible(p, autre + ' .di-choix'), false, 'choix refermé');
      egal(await p.$$eval(autre + ' .di-reac', a => a.map(x => x.textContent + (x.classList.contains('moi') ? '*' : ''))), ['🔥1*'], 'feu');
      await clic(p, autre + ' [data-act="di-reagir"]'); await clic(p, autre + ' .di-choix [data-c="rire"]'); await p.waitForTimeout(200);
      egal(await p.$$eval(autre + ' .di-reac', a => a.map(x => x.textContent)), ['🤣1'], 'remplacée');
      // Deux autres membres réagissent : vu à la relecture suivante (8 secondes).
      await p.evaluate(() => window.FAUSSE_BASE.discussions_reactions.push({ message_id: 99999, membre_id: 4, code: 'rire' }, { message_id: 99999, membre_id: 5, code: 'colere' }));
      await p.waitForTimeout(9000);
      egal(await p.$$eval(autre + ' .di-reac', a => a.map(x => x.textContent)), ['🤣2', '😡1'], 'relecture');
      egal(await p.$eval(autre + ' .di-reacs', e => { const r = e.getBoundingClientRect(), m = e.parentElement.getBoundingClientRect(); return m.right - r.right < 16 && m.bottom - r.bottom < 16; }), true, 'en bas à droite');
      await cap(p, 'discussions-reactions');
      await clic(p, autre + ' .di-reac.moi'); await p.waitForTimeout(200);
      egal(await p.$$eval(autre + ' .di-reac', a => a.map(x => x.textContent)), ['🤣1', '😡1'], 'enlevée');
    });
    await etape('Membre : supprime son propre message (pas celui des autres)', async () => {
      if ((await p.$$('.di-msg:not(.moi) [data-act="di-supprimer"]')).length) throw new Error('bouton Supprimer sur le message d’un autre');
      await clic(p, '.di-msg.moi [data-act="di-supprimer"]'); await bouton(p, 'Supprimer');
      contient(await p.textContent('#di-fil .di-citation'), ['Message supprimé']);
      absent(await zone(p), ['Salut tout le monde']);
    });
    await etape('Membre : groupe Commandants refusé', async () => {
      await hash(p, '#discussions-commandants'); await p.waitForTimeout(400);
      contient(await zone(p), ['Discussion introuvable ou réservée']);
    });
    await etape('Agenda : « Groupe du rendez-vous » pour un inscrit ; discussions dans leur rubrique', async () => {
      await aller(p, '#agenda-e-1'); await p.waitForTimeout(400);
      if (!(await visible(p, '#ag-zone a[href="#discussions-e-1"]'))) throw new Error('lien du groupe du rendez-vous absent');
      await aller(p, '#accueil'); await p.waitForTimeout(700);
      if (await p.$('#home-disc-band') || await p.isVisible('.hm-invitation')) throw new Error('ancien aperçu ou invitation membre');
      if (!await p.isVisible('.hm-identite')) throw new Error('accueil membre absent');
      await cap(p, 'discussions-4-accueil-membre');
      await aller(p, '#discussions');
      contient(await zone(p), ['Général DFMM', 'Rendez-vous ce soir ?']);
    });
    await etape('Onglets instantanés (20/12/2026) : liste, discussion et agenda déjà ouverts réaffichés sans « Chargement… »', async () => {
      // Le contenu est lu juste après le changement d'adresse, avant toute réponse de la base.
      const tout_de_suite = h => p.evaluate(x => { location.hash = x; window.dispatchEvent(new HashChangeEvent('hashchange')); const z = document.querySelector('.view:not([hidden])'); return { attente: !!z.querySelector('.attente'), t: z.textContent }; }, h);
      await hash(p, '#discussions-general'); await hash(p, '#agenda'); await hash(p, '#discussions');
      let r = await tout_de_suite('#agenda'); if (r.attente) throw new Error('agenda : chargement affiché');
      r = await tout_de_suite('#discussions'); if (r.attente || !/Général DFMM/.test(r.t)) throw new Error('liste : chargement affiché');
      r = await tout_de_suite('#discussions-general'); if (r.attente || !/Bonjour la communauté/.test(r.t)) throw new Error('discussion : chargement affiché');
      await p.waitForTimeout(600);
      contient(await zone(p), ['Bonjour la communauté']);
    });
    await fermer(c, p);

    // ---------- Membre Faux 5 (suspendu) : lecture seule ----------
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 5));
    await aller(p, '#discussions-general'); await p.waitForTimeout(400);
    await etape('Membre suspendu : lit, mais ne peut pas écrire ; pas de groupe du rendez-vous (pas inscrit)', async () => {
      const t = await zone(p); contient(t, ['Bonjour la communauté', 'Lecture seule']);
      if (await p.$('#di-texte')) throw new Error('zone d’écriture affichée');
      await hash(p, '#discussions'); await p.waitForTimeout(400); absent(await zone(p), ['Rendez-vous Extraction']);
    });
    await fermer(c, p);

    // ---------- Katana, ordinateur ----------
    ({ c, p } = await fenetre(ORDINATEUR, 'admin'));
    await aller(p, '#discussions');
    await etape('Katana : tous les groupes (pour tous, réservés, temporaires du match et du rendez-vous)', async () => {
      const t = await zone(p); contient(t, ['Réservés', 'Équipe nationale', 'Commandants', 'DFMM contre Adversaire A (20/12)', 'Rendez-vous Extraction (13/12)']);
      egal(await groupes(p), ['Général DFMM', 'LEAGUE UV', 'Équipe nationale', 'Commandants', 'DFMM contre Adversaire A (20/12)', 'Rendez-vous Extraction (13/12)', 'Mini-tournoi 2 contre 2 (17/12)', 'Soirée Détonation (18/12)'], 'groupes de l’administration');
      await cap(p, 'discussions-5-liste-katana-ordinateur');
    });
    await etape('Katana : supprime le message d’un membre, avec un motif (noté au journal)', async () => {
      await hash(p, '#discussions-general'); await p.waitForTimeout(500);
      await clic(p, '.di-msg:has-text("Rendez-vous ce soir ?") [data-act="di-supprimer"]');
      contient((await p.textContent('#modal-b')).replace(/\s+/g, ' '), ['notée dans le journal']);
      await p.fill('#di-motif', 'Hors sujet'); await bouton(p, 'Supprimer');
      absent(await zone(p), ['Rendez-vous ce soir ?']);
      const j = await p.evaluate(() => window.FAUSSE_BASE.journal.filter(x => x.type === 'Discussions').map(x => x.motif)); egal(j, ['Hors sujet'], 'journal');
    });
    await etape('Message supprimé ailleurs : retiré de la discussion ouverte sans perdre le message en cours d’écriture', async () => {
      const id = await p.evaluate(() => window.FAUX_RPC.discussions_ecrire({ p_cle: 'general', p_texte: 'À supprimer ailleurs' }));
      const relire = async () => { await p.evaluate(() => window.dispatchEvent(new Event('dfmmMessage'))); await p.waitForTimeout(500); };
      await relire(); contient(await zone(p), ['À supprimer ailleurs']);
      const avant = await p.locator('.di-msg').count();
      await p.fill('#di-texte', 'Brouillon gardé');
      await p.evaluate(i => window.FAUX_RPC.discussions_supprimer({ p_id: i }), id);
      await relire(); absent(await zone(p), ['À supprimer ailleurs']);
      egal(await p.locator('.di-msg').count(), avant - 1, 'autres messages gardés');
      egal(await p.inputValue('#di-texte'), 'Brouillon gardé', 'brouillon');
      await p.fill('#di-texte', '');
      // Supprimé ailleurs juste avant que l'on touche « Supprimer » : retiré aussi, sans erreur.
      const id2 = await p.evaluate(() => window.FAUX_RPC.discussions_ecrire({ p_cle: 'general', p_texte: 'Course de suppression' }));
      await relire(); await clic(p, '.di-msg:has-text("Course de suppression") [data-act="di-supprimer"]');
      await p.evaluate(i => window.FAUX_RPC.discussions_supprimer({ p_id: i }), id2);
      await bouton(p, 'Supprimer'); await p.waitForTimeout(300); absent(await zone(p), ['Course de suppression']);
    });
    await etape('Katana : groupe Commandants (étiquette L’administration sur ses messages) et lien « Groupe du match »', async () => {
      await hash(p, '#discussions-commandants'); await p.waitForTimeout(500);
      const t = await zone(p); contient(t, ['Commandants', 'Réservé', 'Toi', 'L’administration', 'Stratégie · commandants et l’administration', 'Composition jeudi.']);
      await p.fill('#di-texte', 'Je publie la sélection demain midi.'); await clic(p, '#di-envoyer'); await p.waitForTimeout(500);
      contient(await zone(p), ['Je publie la sélection demain midi.']);
      await cap(p, 'discussions-6-commandants-katana-ordinateur');
      await aller(p, '#equipe-match-1'); await p.waitForTimeout(600);
      if (!(await visible(p, 'a[href="#discussions-m-1"]'))) throw new Error('lien Groupe du match absent');
    });
    await c.close();
    await etape('Aucune erreur dans la console', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 5).join(' | ')); });
  } catch (e) { echecs++; console.log('ARRÊT : ' + e.message); }
  await b.close(); srv.close();
  console.log('\n' + (n - echecs) + ' étape(s) réussie(s) sur ' + n + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

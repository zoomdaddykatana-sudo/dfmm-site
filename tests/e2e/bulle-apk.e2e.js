// Essai de bout en bout de « Ouvrir en bulle » (idée de Katana du 21/12/2026) : bouton « Bulle » d'une discussion dans
// l'application Android. Un faux Capacitor imite le module natif « DfmmBulle » (app-android/natif/BullePlugin.java) et
// chacune de ses réponses (ouverte, icone, refusees, notifications, ancien). Vérifie aussi : pas de bouton sur le site,
// dans la bulle elle-même, ni dans un APK plus ancien sans le module.
// Fausse base en mémoire (faux-supabase.js + equipe-faux.js + agenda-faux.js + discussions-faux.js) : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/bulle-apk.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-bulle-apk-')), WWW = path.join(ICI, 'www');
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
for (let i = 1; i <= 6; i++) base.membres.push({ id: i, matricule: 99350 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00', uid_public: i === 3 });
base.comptes_jeu.push({ id: 31, membre_id: 3, uid: '99000031', pseudo: 'FauxPseudo3', statut: 'actif' }, { id: 32, membre_id: 3, uid: '99000032', pseudo: 'FauxPseudo3b', statut: 'en_pause' }, { id: 41, membre_id: 4, uid: '99000041', pseudo: 'FauxPseudo4', statut: 'actif' });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + '; if (window.FAUX_ROLE === "membre") window.FAUSSE_BASE.membres.find(m => m.id === window.FAUX_MOI).user_id = "admin-faux";');
for (const f of ['faux-supabase.js', 'equipe-faux.js', 'agenda-faux.js', 'discussions-faux.js']) fs.copyFileSync(path.join(__dirname, f), path.join(WWW, f));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="equipe-faux.js"></script><script src="agenda-faux.js"></script><script src="discussions-faux.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const PORT = 8791, URL0 = 'http://localhost:' + PORT + '/';
const TELEPHONE = { viewport: { width: 380, height: 800 }, isMobile: true, hasTouch: true };
const UA = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36 DFMMAndroid/700 DFMMFCM';

// Faux Capacitor : module « DfmmBulle » (réponse choisie par l'essai) ; tout autre module est absent.
function fauxCapacitor(o) {
  const appels = [];
  window.FAUX_BULLE = { appels, etat: o.etat };
  window.Capacitor = {
    PluginHeaders: o.module ? [{ name: 'DfmmBulle', methods: [{ name: 'ouvrir' }, { name: 'reglages' }].concat(o.sansLue ? [] : [{ name: 'lue' }]) }] : [],
    nativePromise: async (plugin, m, opt) => {
      if (plugin !== 'DfmmBulle' || !o.module) throw new Error('module absent');
      appels.push([m, opt]);
      return m === 'ouvrir' ? { etat: window.FAUX_BULLE.etat } : {};
    },
    addListener: () => ({ remove: async () => {} })
  };
}

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  async function fenetre(ua, capa) {
    const c = await b.newContext({ ...TELEPHONE, userAgent: ua });
    await c.addInitScript(() => { localStorage.setItem('faux-membre', '1'); window.FAUX_ROLE = 'membre'; window.FAUX_MOI = 2; window.FAUX_SUSPENDU = 5; });
    if (capa) await c.addInitScript(fauxCapacitor, capa);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const ouvrir = async (p, h) => { await p.goto(URL0 + h); await p.waitForSelector('#di-fil', { timeout: 8000 }); };
  const info = p => p.$eval('#di-bulle-info', e => e.hidden ? '' : e.textContent.replace(/\s+/g, ' '));
  try {
    let { c, p } = await fenetre(UA, { module: true, etat: 'ouverte' });
    await etape('Application avec le module : bouton « Bulle » dans l’en-tête de la discussion', async () => {
      await ouvrir(p, '#discussions-general');
      if (!(await p.isVisible('.di-entete [data-act="di-bulle"]'))) throw new Error('bouton absent');
      await cap(p, 'bulle-apk-1-bouton');
    });
    await etape('Bulle ouverte : clé et titre envoyés au module, aucun message affiché', async () => {
      await p.click('[data-act="di-bulle"]'); await p.waitForTimeout(300);
      const a = await p.evaluate(() => window.FAUX_BULLE.appels.filter(x => x[0] !== 'lue'));
      if (a.length !== 1 || a[0][0] !== 'ouvrir' || a[0][1].cle !== 'general' || !a[0][1].titre) throw new Error(JSON.stringify(a));
      if (await info(p)) throw new Error('message affiché : ' + await info(p));
    });
    await etape('Première fois : explication de l’icône de bulle de la notification', async () => {
      await p.evaluate(() => { window.FAUX_BULLE.etat = 'icone'; });
      await p.click('[data-act="di-bulle"]'); await p.waitForTimeout(300);
      const t = await info(p);
      if (!/icône de bulle/.test(t) || !/notification/.test(t)) throw new Error(t);
      await cap(p, 'bulle-apk-2-icone');
    });
    await etape('Bulles coupées : bouton « Autoriser les bulles » qui ouvre les réglages d’Android', async () => {
      await p.evaluate(() => { window.FAUX_BULLE.etat = 'refusees'; });
      await p.click('[data-act="di-bulle"]'); await p.waitForTimeout(300);
      if (!/coupées/.test(await info(p))) throw new Error(await info(p));
      await cap(p, 'bulle-apk-3-refusees');
      await p.click('[data-act="di-bulle-reglages"]'); await p.waitForTimeout(200);
      if (!(await p.evaluate(() => window.FAUX_BULLE.appels.some(x => x[0] === 'reglages')))) throw new Error('réglages non ouverts');
      if (await info(p)) throw new Error('message resté affiché');
    });
    await etape('Notifications coupées et Android 10 : messages simples', async () => {
      await p.evaluate(() => { window.FAUX_BULLE.etat = 'notifications'; });
      await p.click('[data-act="di-bulle"]'); await p.waitForTimeout(300);
      if (!/notifications/.test(await info(p))) throw new Error(await info(p));
      await p.evaluate(() => { window.FAUX_BULLE.etat = 'ancien'; });
      await p.click('[data-act="di-bulle"]'); await p.waitForTimeout(300);
      if (!/Android 11/.test(await info(p))) throw new Error(await info(p));
    });
    await etape('LEAGUE UV : sa propre clé', async () => {
      await p.evaluate(() => { window.FAUX_BULLE.etat = 'ouverte'; });
      await ouvrir(p, '#discussions-league');
      await p.click('[data-act="di-bulle"]'); await p.waitForTimeout(300);
      const a = await p.evaluate(() => window.FAUX_BULLE.appels.filter(x => x[0] === 'ouvrir').pop());
      if (a[1].cle !== 'league') throw new Error(JSON.stringify(a));
    });
    await c.close();

    ({ c, p } = await fenetre(UA, { module: true, etat: 'ouverte' }));
    await etape('Dans la bulle elle-même : pas de bouton', async () => {
      await ouvrir(p, '?bulle=1#discussions-general');
      if (await p.locator('[data-act="di-bulle"]').count()) throw new Error('bouton dans la bulle');
    });
    await etape('Pastille rouge : retirée quand la discussion est lue, dans la bulle aussi', async () => {
      const lues = () => p.evaluate(() => window.FAUX_BULLE.appels.filter(x => x[0] === 'lue').map(x => x[1]));
      await p.waitForTimeout(300);
      if (!(await lues()).some(x => x.tag === 'disc_general' && x.reste === 0)) throw new Error(JSON.stringify(await lues()));
      const avant = (await lues()).length;
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(300);
      if ((await lues()).length <= avant) throw new Error('pas de relecture au retour');
      const avant2 = (await lues()).length;
      await p.evaluate(() => window.dispatchEvent(new Event('dfmmMessage'))); await p.waitForTimeout(300);
      if ((await lues()).length <= avant2) throw new Error('pas de relecture au message annoncé');
      if ((await lues()).some(x => !['disc_general', 'disc_league', 'discussions'].includes(x.tag) || !(x.reste >= 0))) throw new Error(JSON.stringify(await lues()));
    });
    await c.close();
    ({ c, p } = await fenetre(UA, { module: true, etat: 'ouverte', sansLue: true }));
    await etape('APK plus ancien (module sans « lue ») : rien demandé', async () => {
      await ouvrir(p, '#discussions-general'); await p.waitForTimeout(300);
      if (await p.evaluate(() => window.FAUX_BULLE.appels.length)) throw new Error('appel envoyé');
    });
    await c.close();

    ({ c, p } = await fenetre(UA, { module: false }));
    await etape('APK plus ancien (sans le module) : pas de bouton', async () => {
      await ouvrir(p, '#discussions-general');
      if (await p.locator('[data-act="di-bulle"]').count()) throw new Error('bouton sans module');
    });
    await c.close();

    ({ c, p } = await fenetre('Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36', null));
    await etape('Site dans le navigateur : pas de bouton', async () => {
      await ouvrir(p, '#discussions-general');
      if (await p.locator('[data-act="di-bulle"]').count()) throw new Error('bouton sur le site');
    });
    await c.close();
    await etape('Aucune erreur dans la console', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 5).join(' | ')); });
  } catch (e) { echecs++; console.log('ARRÊT : ' + e.message); }
  await b.close(); srv.close();
  console.log('\n' + (n - echecs) + ' étape(s) réussie(s) sur ' + n + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

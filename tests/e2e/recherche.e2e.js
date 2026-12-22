// Essai de bout en bout de la recherche rapide (demande de Katana du 09/12/2026) : loupe de l’en-tête, Ctrl+K,
// résultats tolérants aux fautes, arrivée sur la bonne page. Fausse base en mémoire (tests/e2e/faux-supabase.js) : aucune donnée réelle.
// Lancer : node tests/e2e/recherche.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-recherche-')), WWW = path.join(ICI, 'www');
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
for (let i = 1; i <= 8; i++) {
  base.membres.push({ id: i, matricule: i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
  base.comptes_jeu.push({ id: 10 + i, membre_id: i, uid: '99' + i, pseudo: (i === 1 ? 'PKL¬Un' : 'Joueur' + i), statut: 'actif' });
}
PARAMS.matchs_libres_ouverts.valeur = true;
base.membres[0].user_id = 'admin-faux';
base.publications.push({ id: 1, type: 'provisoire', numero: 1, publie_le: '2026-12-06T18:00:00Z', coupure: '2026-12-06T17:00:00Z',
  contenu: { categories: [{ kind: 'BEST', lignes: [{ mat: 'DFMM-123', nom: 'Faux test', pseudos: ['Essai_étoile'] }] }] } });
base.membres.push({ id: 9, matricule: null, nom_gamer: 'Faux 9', statut: 'en_attente' }, { id: 10, matricule: null, nom_gamer: 'Faux 10', statut: 'precisions' });   // 2 inscriptions à vérifier
base.messages.push({ id: 900, membre_id: 2, de_katana: false, texte: 'Bonjour Katana', publication_id: null, cree_le: '2026-12-05T10:00:00Z', lu_le: null });
base.contributions.push({ id: 6000, numero: 1, saison_id: 1, montant_declare: 1000, statut: 'declaree', hors_lots: false, anonyme: true, declare_le: '2026-12-05T08:00:00Z' });
base.creneaux.push({ id: 701, saison_id: 1, organisateur_id: 3, resp_haavk_id: 3, resp_gti_id: 4, debut: '2026-12-08T15:00:00Z', statut: 'annonce', carte_prevue: 'Seuil', vu_le: null });
base.jours_match.push({ id: 801, jour: '2026-12-09', debut: '2026-12-09T13:00:00Z', carte: 'Accident de train', statut: 'prevu', motif: null }, { id: 802, jour: '2026-12-12', debut: '2026-12-12T13:00:00Z', carte: 'Faille', statut: 'prevu', motif: null }, { id: 803, jour: '2026-12-16', debut: '2026-12-16T13:00:00Z', carte: 'Craqué', statut: 'prevu', motif: null });
base.journal.push({ id: 1, date: '2026-12-05T09:00:00Z', type: 'Match', objet: 'M-99', decision: 'Match validé', motif: null, auteur: 'admin-faux' },
  { id: 2, date: '2026-12-04T09:00:00Z', type: 'Inscription', objet: 'DFMM-99', decision: 'Inscription approuvée', motif: 'Essai', auteur: 'admin-faux' },
  { id: 3, date: '2026-12-03T09:00:00Z', type: 'Rappel', objet: null, decision: 'Rappel du match envoyé aux téléphones', motif: null, auteur: null },
  { id: 4, date: '2026-11-29T05:00:00Z', type: 'Sauvegarde', objet: null, decision: 'Sauvegarde complète téléchargée', motif: null, auteur: 'admin-faux' });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8771, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  // qui : 'admin' (Katana connecté) ou 'visiteur' (personne n'est connecté).
  async function fenetre(opts, qui) {
    const c = await b.newContext(opts);
    await c.addInitScript(q => { if (q === 'visiteur') { localStorage.setItem('faux-visiteur', '1'); localStorage.setItem('faux-membre', '1'); } }, qui);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-09T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png') });
  const ecrire = async (p, t) => { await p.fill('#cherche-q', t); await p.waitForTimeout(150); return p.$$eval('#cherche-res .cherche-r b', a => a.map(x => x.textContent)); };
  try {
    // ---------- Téléphone, Katana connecté ----------
    let { c, p } = await fenetre(TELEPHONE, 'admin');
    await p.goto(URL0 + '#accueil'); await p.waitForTimeout(1200);
    await etape('Téléphone : loupe visible dans l’en-tête, rien ne déborde', async () => {
      if (!(await p.isVisible('#top-cherche'))) throw new Error('loupe cachée');
      const d = await p.$eval('.top-in', e => e.scrollWidth - e.clientWidth); if (d > 0) throw new Error('en-tête trop large de ' + d + ' px');
    });
    await cap(p, '01-loupe-telephone');
    await p.click('#top-cherche'); await p.waitForTimeout(300);
    await etape('Téléphone : la fenêtre s’ouvre avec les raccourcis, curseur dans la case', async () => {
      if (!(await p.isVisible('#cherche'))) throw new Error('fenêtre cachée');
      if ((await p.evaluate(() => document.activeElement.id)) !== 'cherche-q') throw new Error('curseur ailleurs');
      const r = await p.$$eval('#cherche-res .cherche-r b', a => a.map(x => x.textContent)); if (r.indexOf('Calendrier') < 0) throw new Error(r.join());
    });
    await cap(p, '02-raccourcis-telephone');
    await etape('« CAL » : Calendrier en premier', async () => { const r = await ecrire(p, 'CAL'); if (r[0] !== 'Calendrier') throw new Error(r.join(' | ')); });
    await cap(p, '03-cal-telephone');
    await etape('Fautes : « calandrier », « kalendrier », « calendier » trouvent Calendrier', async () => {
      for (const q of ['calandrier', 'kalendrier', 'calendier']) { const r = await ecrire(p, q); if (r[0] !== 'Calendrier') throw new Error(q + ' → ' + r.join(' | ')); }
    });
    await etape('« anuler match » : annuler un match de Katana et un match libre', async () => {
      const r = await ecrire(p, 'anuler match');
      if (r.indexOf('Annuler un match de l’administration') < 0 || r.indexOf('Annuler un match libre') < 0) throw new Error(r.join(' | '));
    });
    await cap(p, '04-anuler-match-telephone');
    await ecrire(p, 'cal');
    await p.click('#cherche-res .cherche-r'); await p.waitForTimeout(900);
    await etape('Clic sur Calendrier : onglet Administration › Matchs › Calendrier, fenêtre fermée', async () => {
      if (!(await p.evaluate(() => location.hash === '#admin-calendrier'))) throw new Error(await p.evaluate(() => location.hash));
      if (await p.isVisible('#cherche')) throw new Error('fenêtre restée ouverte');
      if (!/Calendrier/.test(await p.textContent('#adm-tete'))) throw new Error(await p.textContent('#adm-tete'));
    });
    await cap(p, '05-arrivee-calendrier-telephone');
    await p.click('#top-cherche'); await p.waitForTimeout(200);
    await etape('Un réglage : « seuil membre » ouvre Paramètres sur la bonne ligne', async () => {
      const r = await ecrire(p, 'seuil membre'); if (!r.length) throw new Error('aucun résultat');
      await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
      if (!(await p.evaluate(() => location.hash === '#admin-parametres'))) throw new Error(await p.evaluate(() => location.hash));
      if (!(await p.$('tr.cherche-flash [data-k="seuil_membres_pct"]'))) throw new Error('ligne du réglage non entourée');
    });
    await cap(p, '06-reglage-seuil-telephone');
    await p.click('#top-cherche'); await p.waitForTimeout(200);
    await etape('Un chapitre du règlement : « donées personeles »', async () => {
      const r = await ecrire(p, 'donées personeles'); if (r[0] !== 'Données personnelles') throw new Error(r.join(' | '));
      await p.keyboard.press('Enter'); await p.waitForTimeout(700);
      if (!(await p.evaluate(() => location.hash === '#reglement'))) throw new Error(await p.evaluate(() => location.hash));
      if (!(await p.isVisible('#r-donnees'))) throw new Error('chapitre caché');
    });
    await p.click('#top-cherche'); await p.waitForTimeout(200);
    await etape('Pages de DFMM Community : « ajenda », « discution », « equipe nat » ; Entrée ouvre l’Agenda', async () => {
      let r = await ecrire(p, 'discution'); if (r[0] !== 'Discussions') throw new Error(r.join(' | '));
      r = await ecrire(p, 'equipe nat'); if (r[0] !== 'Équipe nationale') throw new Error(r.join(' | '));
      r = await ecrire(p, 'ajenda'); if (r[0] !== 'Agenda') throw new Error(r.join(' | '));
      await p.keyboard.press('Enter'); await p.waitForTimeout(700);
      if (!(await p.evaluate(() => location.hash === '#agenda'))) throw new Error(await p.evaluate(() => location.hash));
    });
    await p.click('#top-cherche'); await p.waitForTimeout(200);
    await etape('Rien trouvé : message clair ; clic à côté ferme la fenêtre', async () => {
      await ecrire(p, 'zzzzqx'); if (!/Rien trouvé/.test(await p.textContent('#cherche-res'))) throw new Error(await p.textContent('#cherche-res'));
      await p.mouse.click(5, 790); await p.waitForTimeout(200); if (await p.isVisible('#cherche')) throw new Error('toujours ouverte');
    });
    await c.close();

    // ---------- Ordinateur, Katana connecté : clavier ----------
    ({ c, p } = await fenetre(ORDINATEUR, 'admin'));
    await p.goto(URL0 + '#admin'); await p.waitForTimeout(1200);
    await etape('Ordinateur : Ctrl+K ouvre, flèche bas + Entrée va au 2e résultat, Échap ferme', async () => {
      await p.keyboard.press('Control+k'); await p.waitForTimeout(200);
      if (!(await p.isVisible('#cherche'))) throw new Error('Ctrl+K sans effet');
      const r = await ecrire(p, 'cagnote');
      await cap(p, '07-cagnote-ordinateur');
      await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(800);
      const voulu = { Cagnotte: ['#admin-cagnotte', '#cagnotte'] }[r[1]] || null;
      if (r[0] !== 'Cagnotte' || r.length < 2) throw new Error(r.join(' | '));
      if (await p.isVisible('#cherche')) throw new Error('fenêtre restée ouverte');
      if (voulu && voulu.indexOf(await p.evaluate(() => location.hash)) < 0) throw new Error(await p.evaluate(() => location.hash));
      await p.keyboard.press('/'); await p.waitForTimeout(200); if (!(await p.isVisible('#cherche'))) throw new Error('« / » sans effet');
      await p.keyboard.press('Escape'); await p.waitForTimeout(200); if (await p.isVisible('#cherche')) throw new Error('Échap sans effet');
    });
    await c.close();

    ({ c, p } = await fenetre(TELEPHONE, 'admin'));
    await p.goto(URL0 + '#accueil');
    await p.waitForTimeout(1200);
    await etape('Chef de clan par lettre, pseudo, nom et matricule sur trois largeurs', async () => {
      await p.evaluate(() => { window.FAUX_RPC = { mes_clans: () => [] }; location.hash = '#admin-clans'; });
      await p.click('[data-act="clan"][data-action="creer"]', { timeout: 6000 });
      for (const width of [320, 380, 1280]) {
        await p.setViewportSize({ width, height: 800 });
        for (const q of ['j', 'jouéur2', 'Faux 2', 'DFMM-2']) {
          await p.fill('#clan-chef', q);
          await p.locator('#clan-chef-liste button').filter({ hasText: 'DFMM-2' }).first().waitFor({ timeout: 4000 });
          if (await p.evaluate(() => [document.documentElement, document.querySelector('#modal-b')].some(e => e.scrollWidth > e.clientWidth + 1))) throw new Error('Débordement à ' + width);
        }
        if (width !== 320) await cap(p, 'chef-' + width);
        await p.click('#clan-chef-liste button');
        if ((await p.inputValue('#clan-chef')) !== 'DFMM-2') throw new Error('Matricule incorrect');
        await p.fill('#clan-chef', 'inconnu');
        if (await p.locator('#clan-chef-liste button').count()) throw new Error('Ancien choix conservé');
      }
    });
    await c.close();

    ({ c, p } = await fenetre(TELEPHONE, 'membre'));
    await p.addInitScript(() => localStorage.setItem('faux-membre', '1'));
    await p.goto(URL0 + '#compte-matchs-libres');
    await etape('Match libre côté membre : pseudo publié, nom visible et choix explicite', async () => {
      await p.click('#mes-matchs-libres details[data-brouillon="match-libre"] summary', { timeout: 6000 });
      for (const [texte, mat] of [['etoile', '123'], ['faux 4', '4']]) {
        await p.fill('#ml-g', texte);
        await p.click('#ml-g-liste button', { timeout: 3000 });
        if (await p.inputValue('#ml-g') !== 'DFMM-' + mat) throw new Error('Mauvais responsable');
      }
      await p.fill('#ml-g', 'Joueur8');
      if (await p.locator('#ml-g-liste button').count()) throw new Error('Membre non publié proposé');
    });
    await c.close();

    // ---------- Téléphone, visiteur : pas de pages d’administration ----------
    ({ c, p } = await fenetre(TELEPHONE, 'visiteur'));
    await p.goto(URL0 + '#classements'); await p.waitForTimeout(1200);
    await etape('Visiteur : loupe visible, aucune page d’administration proposée', async () => {
      if (!(await p.isVisible('#top-cherche'))) throw new Error('loupe cachée');
      const d = await p.$eval('.top-in', e => e.scrollWidth - e.clientWidth); if (d > 0) throw new Error('en-tête trop large de ' + d + ' px');
      await p.click('#top-cherche'); await p.waitForTimeout(200);
      const r = await ecrire(p, 'cal'); if (r[0] !== 'Événements' && r.indexOf('Événements') < 0) throw new Error(r.join(' | '));
      const tout = (await p.textContent('#cherche-res')) + (await ecrire(p, 'parametre')).join() + (await ecrire(p, 'annuler')).join();
      if (/Administration|Paramètres ›/.test(tout)) throw new Error('page d’administration proposée : ' + tout);
      const i = await ecrire(p, 'inscri'); if (i[0] !== 'S’inscrire') throw new Error(i.join(' | '));
    });
    await cap(p, '08-visiteur-telephone');
    await etape('Visiteur : retrouver un joueur publié par son pseudo', async () => {
      await p.keyboard.press('Escape');
      await p.click('#top-cherche');
      const r = await ecrire(p, 'essai etoile');
      if (!r.includes('Essai_étoile · DFMM-123')) throw new Error(r.join());
      await p.click('#cherche-res button:has-text("DFMM-123")');
      if (await p.inputValue('#mat-copie') !== 'DFMM-123') throw new Error('Mauvais matricule');
    });
    await etape('Pseudo changé depuis la publication : le classement publié montre le nouveau (migration 0097)', async () => {
      await p.addInitScript(() => { window.FAUX_RPC = { pseudos_publies: () => ({ 'DFMM-123': ['Nouveau_pseudo'] }) }; });
      await p.reload(); await p.waitForTimeout(1200);
      await p.click('#top-cherche');
      const r = await ecrire(p, 'nouveau pseudo'), z = await p.innerText('#cherche-res');
      if (!r.includes('Nouveau_pseudo · DFMM-123') || !/alias Faux test/.test(z) || /Essai_étoile/.test(z)) throw new Error(r.join() + ' / ' + z);
    });
    await c.close();
    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.join(' | ')); });
  } catch (e) { echecs++; console.log('ARRÊT : ' + e.message); }
  console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
  await b.close(); srv.close(); process.exit(echecs ? 1 : 0);
});

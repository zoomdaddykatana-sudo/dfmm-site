// Essai de bout en bout du sondage permanent des disponibilités (migration 0032), dans Chromium, avec la fausse base
// en mémoire (tests/e2e/faux-supabase.js) : aucune donnée réelle, aucun appel à Supabase.
// Lancer : node tests/e2e/disponibilites.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-dispo-')), WWW = path.join(ICI, 'www');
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
base.membres.push({ id: 9, matricule: null, nom_gamer: 'Faux 9', statut: 'en_attente' });   // inscription en attente
base.membres.push({ id: 10, matricule: 10, nom_gamer: 'Faux 10', statut: 'retire' });       // ancien membre, réponse non comptée
// Réponses déjà enregistrées (vue de l'administration) : DFMM-1, 2, 3, 5 et 6, plus l'ancien membre DFMM-10.
const R = (m, cases, obstacles, preavis, commentaire) => ({ membre_id: m, cases: cases.map(([jour, creneau, niveau]) => ({ jour, creneau, niveau })), obstacles, preavis, commentaire, cree_le: '2026-12-01T10:00:00Z', maj_le: '2026-12-02T15:30:00Z' });
base.disponibilites.push(
  R(1, [['mer', '14-16', 'ideal'], ['sam', '14-16', 'ideal'], ['sam', '16-18', 'possible'], ['dim', '18-20', 'possible']], ['horaires'], 'veille', null),
  R(2, [['mer', '14-16', 'possible'], ['sam', '14-16', 'ideal'], ['ven', '18-20', 'ideal']], ['connexion', 'annonce_tardive'], '2_3_jours', 'Le dimanche matin aussi'),
  R(3, [['sam', '14-16', 'possible'], ['sam', '16-18', 'ideal'], ['lun', '20-22', 'possible']], ['connexion'], 'veille', null),
  R(5, [['mer', '14-16', 'ideal'], ['sam', '14-16', 'possible']], ['rien'], null, null),
  R(10, [['sam', '14-16', 'ideal']], [], 'jour_meme', null),
  // DFMM-6 : réponse enregistrée avec les anciens horaires (17-19, 21-23), avant la migration 0033.
  R(6, [['sam', '14-16', 'ideal'], ['sam', '17-19', 'possible'], ['dim', '21-23', 'ideal']], ['niveau'], 'veille', null));
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8766, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  // Fenêtre où un membre est connecté : `moi` = identifiant du membre relié à la connexion ; `prep` modifie la fausse base.
  async function fenetre(opts, moi, prep, membre = true) {
    const c = await b.newContext(Object.assign({ acceptDownloads: true }, opts));
    await c.addInitScript(([moi, prep, membre]) => {
      if (membre) localStorage.setItem('faux-membre', '1'); window.FAUX_MOI = moi; let v;
      // Fonction préparée tout de suite (avant la règle CSP de la page, qui interdit de fabriquer du code plus tard).
      const fPrep = prep ? new Function('x', prep) : null;
      Object.defineProperty(window, 'FAUSSE_BASE', { configurable: true, get: () => v, set: x => {
        if (moi) x.membres.find(m => m.id === moi).user_id = 'admin-faux';
        if (fPrep) fPrep(x); v = x; } });
    }, [moi, prep || '', membre]);
    // Captures d'écran : en-tête non collant, sinon il se répète au milieu des captures d'une carte.
    await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); }));
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-03T07:00:00Z'));   // jeudi 03/12/2026, 10 h à Madagascar
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const sansCloture = async (p, sel) => { const t = (await p.textContent(sel)) || ''; if (/cl[ôo]tur/i.test(t)) throw new Error('le mot « clôture » apparaît : ' + t.slice(0, 200)); };
  const cellule = k => '#mes-dispos [data-k="' + k + '"]';
  try {
    // ---------- Membre DFMM-4, sans réponse : accueil et carte vide ----------
    let { c, p } = await fenetre(TELEPHONE, 4);
    await p.goto(URL0 + '#accueil'); await p.waitForTimeout(900);
    await etape('Accueil membre : sans salutation, sans disponibilités ni prochain match', async () => {
      if (!await p.isVisible('.hm-identite') || await p.isVisible('.hm-invitation') || await p.$('#home-membre, #home-dispo-band, #home-prochain')) throw new Error('accueil membre');
      await p.screenshot({ path: path.join(CAPTURES, '01-accueil-telephone.png') });
    });
    await etape('Mon compte : la carte À REMPLIR ouvre Mes disponibilités', async () => {
      await p.click('#nav a[data-nav="compte"]');
      await p.waitForSelector('#cm-dispo-etat:has-text("À REMPLIR")', { timeout: 5000 });
      await p.click('#cm-dispo'); await p.waitForTimeout(900);
      if (!(await p.evaluate(() => location.hash === '#compte-dispos'))) throw new Error('page ' + await p.evaluate(() => location.hash));
      if (!(await p.isVisible('#mes-dispos'))) throw new Error('carte absente');
      const pos = await p.evaluate(() => document.querySelector('#mes-dispos').getBoundingClientRect().top); if (pos < -5 || pos > 200) throw new Error('carte pas en haut de l’écran : ' + pos);
    });
    await etape('Carte vide : invitation, texte permanent, aucune case cochée, placée après « Mon dossier »', async () => {
      const t = await p.textContent('#mes-dispos');
      if (!/Mes disponibilités/.test(t) || !/Ouvert en permanence\. Modifiable à tout moment\./.test(t) || !/Indique quand tu peux jouer/.test(t)) throw new Error(t.slice(0, 300));
      if (/Mis à jour le/.test(t)) throw new Error('« Mis à jour le » sur une carte vide');
      if ((await p.textContent('#dp-cpt')) !== 'Aucune case cochée.') throw new Error(await p.textContent('#dp-cpt'));
      const ordre = await p.evaluate(() => { const a = document.getElementById('mon-dossier'), d = document.getElementById('mes-dispos'); return a.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING; });
      if (!ordre) throw new Error('carte avant le dossier');
      await sansCloture(p, '#mes-dispos');
      await p.locator('#mes-dispos').screenshot({ path: path.join(CAPTURES, '02-carte-vide-telephone.png') });
    });
    await etape('Téléphone 380 px : la grille tient dans l’écran, 35 cases d’au moins 44 px de haut', async () => {
      const r = await p.evaluate(() => ({ larg: document.documentElement.scrollWidth, g: document.querySelector('#mes-dispos .dispo-grille').getBoundingClientRect().right,
        h: Array.from(document.querySelectorAll('#mes-dispos .dp-c')).map(x => x.getBoundingClientRect()), lignes: document.querySelectorAll('#mes-dispos .dj').length }));
      if (r.larg > 380 || r.g > 380) throw new Error('dépasse : page ' + r.larg + ' px, grille jusqu’à ' + Math.round(r.g) + ' px');
      if (r.h.length !== 35 || r.lignes !== 7) throw new Error(r.h.length + ' cases, ' + r.lignes + ' jours');
      const min = Math.min(...r.h.map(x => x.height)), larg = Math.min(...r.h.map(x => x.width)); if (min < 44) throw new Error('hauteur ' + min); if (larg < 40) throw new Error('largeur ' + larg);
    });
    await etape('Aucune case : erreur « Coche au moins une case dans la grille », rien n’est enregistré', async () => {
      await p.click('[data-act="dispo-enregistrer"]'); await p.waitForTimeout(300);
      if ((await p.textContent('#dp-err')) !== 'Coche au moins une case dans la grille.') throw new Error(await p.textContent('#dp-err'));
      const appels = await p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'enregistrer_disponibilites').length); if (appels) throw new Error(appels + ' appel(s)');
      if ((await p.evaluate(() => window.FAUSSE_BASE.disponibilites.filter(d => d.membre_id === 4).length)) !== 0) throw new Error('ligne créée');
      const coul = await p.evaluate(() => getComputedStyle(document.getElementById('dp-err')).borderLeftColor); if (coul !== 'rgb(229, 57, 53)') throw new Error('couleur ' + coul);
    });
    await etape('Un tap = Possible, deux taps = Idéal, trois taps = case vide ; compteur à jour', async () => {
      await p.tap(cellule('lun 12-14'));
      await p.tap(cellule('mer 14-16')); await p.tap(cellule('mer 14-16'));
      for (let i = 0; i < 3; i++) await p.tap(cellule('sam 16-18'));
      await p.tap(cellule('sam 14-16')); await p.tap(cellule('sam 14-16'));
      await p.tap(cellule('ven 18-20'));
      const etat = await p.evaluate(() => ['lun 12-14', 'mer 14-16', 'sam 16-18', 'sam 14-16', 'ven 18-20'].map(k => document.querySelector('#mes-dispos [data-k="' + k + '"]').className + '|' + document.querySelector('#mes-dispos [data-k="' + k + '"]').getAttribute('aria-label')));
      if (etat.join() !== ['dp-c p|Lundi, 12h–14h : Possible', 'dp-c i|Mercredi, 14h–16h : Idéal', 'dp-c|Samedi, 16h–18h : vide', 'dp-c i|Samedi, 14h–16h : Idéal', 'dp-c p|Vendredi, 18h–20h : Possible'].join()) throw new Error(etat.join(' ; '));
      if ((await p.textContent('#dp-cpt')) !== '4 cases cochées : 2 idéales, 2 possibles.') throw new Error(await p.textContent('#dp-cpt'));
      if (await p.textContent('#dp-err')) throw new Error('erreur restée affichée');
    });
    await etape('Questions 2 à 4 : choix multiples, plusieurs délais, réponse libre, commentaire facultatif', async () => {
      await p.check('input[name="dp-obs"][value="horaires"]'); await p.check('input[name="dp-obs"][value="annonce_tardive"]');
      await p.check('input[name="dp-pre"][value="jour_meme"]'); await p.check('input[name="dp-pre"][value="veille"]');
      if ((await p.$$eval('input[name="dp-pre"]:checked', x => x.length)) !== 2) throw new Error('délais : choix multiple attendu');
      await p.fill('#dp-pre-autre', 'Une semaine avant'); await p.fill('#dp-obs-autre', 'Mon travail le soir');
      await p.fill('#dp-com', 'Le dimanche matin aussi');
      await p.locator('#mes-dispos').screenshot({ path: path.join(CAPTURES, '03-formulaire-telephone.png') });
    });
    await etape('Enregistrer : une ligne, valeurs exactes, message de confirmation et date de mise à jour', async () => {
      await p.click('[data-act="dispo-enregistrer"]'); await p.waitForTimeout(500);
      const d = await p.evaluate(() => window.FAUSSE_BASE.disponibilites.filter(x => x.membre_id === 4));
      if (d.length !== 1) throw new Error(d.length + ' ligne(s)');
      const cases = d[0].cases.map(x => x.jour + ' ' + x.creneau + ' ' + x.niveau).join(', ');
      if (cases !== 'lun 12-14 possible, mer 14-16 ideal, ven 18-20 possible, sam 14-16 ideal') throw new Error(cases);
      if (d[0].obstacles.join() !== 'annonce_tardive,horaires' || d[0].preavis_choix.join() !== 'jour_meme,veille' || d[0].preavis_autre !== 'Une semaine avant' || d[0].obstacles_autre !== 'Mon travail le soir' || d[0].commentaire !== 'Le dimanche matin aussi') throw new Error(JSON.stringify(d[0]));
      const t = await p.textContent('#mes-dispos');
      if (!/Enregistré\. Tu peux modifier à tout moment\./.test(t)) throw new Error('confirmation absente');
      if (!/Mis à jour le 03\/12\/2026 à 10 h 00/.test(t)) throw new Error('date : ' + t.slice(0, 200));
      if (/Indique quand tu peux jouer/.test(t)) throw new Error('invitation restée affichée');
      await p.screenshot({ path: path.join(CAPTURES, '04-carte-remplie-enregistree-telephone.png') });
    });
    await etape('Modifier : la nouvelle réponse remplace l’ancienne, jamais de doublon', async () => {
      await p.tap(cellule('lun 12-14'));                     // possible → idéal
      await p.tap(cellule('ven 18-20')); await p.tap(cellule('ven 18-20'));   // possible → idéal → vide
      await p.uncheck('input[name="dp-obs"][value="horaires"]'); await p.uncheck('input[name="dp-pre"][value="jour_meme"]'); await p.uncheck('input[name="dp-pre"][value="veille"]'); await p.check('input[name="dp-pre"][value="2_3_jours"]'); await p.fill('#dp-pre-autre', ''); await p.fill('#dp-obs-autre', ''); await p.fill('#dp-com', '');
      await p.click('[data-act="dispo-enregistrer"]'); await p.waitForTimeout(500);
      const d = await p.evaluate(() => window.FAUSSE_BASE.disponibilites.filter(x => x.membre_id === 4));
      if (d.length !== 1) throw new Error(d.length + ' ligne(s)');
      const cases = d[0].cases.map(x => x.jour + ' ' + x.creneau + ' ' + x.niveau).join(', ');
      if (cases !== 'lun 12-14 ideal, mer 14-16 ideal, sam 14-16 ideal') throw new Error(cases);
      if (d[0].obstacles.join() !== 'annonce_tardive' || d[0].preavis_choix.join() !== '2_3_jours' || d[0].preavis_autre !== null || d[0].obstacles_autre !== null || d[0].commentaire !== null) throw new Error(JSON.stringify(d[0]));
      if ((await p.evaluate(() => window.FAUSSE_BASE.disponibilites.length)) !== 7) throw new Error('nombre total de lignes');
    });
    // La fausse base vit dans la page : on change de page sans recharger (le vrai site relit la base à chaque ouverture).
    await etape('Accueil : bandeau caché une fois la carte remplie', async () => {
      await p.goto(URL0 + '#accueil'); await p.waitForTimeout(700);
      if (await p.isVisible('#home-dispo-band')) throw new Error('bandeau encore visible');
    });
    await etape('Retour dans Mon compte : la carte remplie reprend la réponse enregistrée (relue dans la base)', async () => {
      const avant = await p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'mes_disponibilites').length);
      await p.goto(URL0 + '#compte-dispos'); await p.waitForTimeout(900);
      if ((await p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'mes_disponibilites').length)) <= avant) throw new Error('base non relue');
      const t = await p.textContent('#mes-dispos');
      if (!/Mis à jour le/.test(t) || /Indique quand tu peux jouer/.test(t) || /Enregistré\./.test(t)) throw new Error(t.slice(0, 200));
      if ((await p.textContent('#dp-cpt')) !== '3 cases cochées : 3 idéales, 0 possible.') throw new Error(await p.textContent('#dp-cpt'));
      if (!(await p.isChecked('input[name="dp-obs"][value="annonce_tardive"]')) || await p.isChecked('input[name="dp-obs"][value="horaires"]') || !(await p.isChecked('input[name="dp-pre"][value="2_3_jours"]'))) throw new Error('choix non repris');
      if ((await p.inputValue('#dp-com')) !== '') throw new Error('commentaire');
      await p.locator('#mes-dispos').screenshot({ path: path.join(CAPTURES, '05-carte-remplie-telephone.png') });
    });
    await c.close();

    // ---------- Ordinateur : carte vide et carte remplie ----------
    ({ c, p } = await fenetre(ORDINATEUR, 7));
    await p.goto(URL0 + '#compte-dispos'); await p.waitForTimeout(900);
    await etape('Ordinateur : carte vide', async () => {
      if (!/Indique quand tu peux jouer/.test(await p.textContent('#mes-dispos'))) throw new Error('invitation absente');
      await p.screenshot({ path: path.join(CAPTURES, '06-carte-vide-ordinateur.png'), fullPage: true });
    });
    await etape('Ordinateur : formulaire rempli et enregistré', async () => {
      for (const k of ['mer 14-16', 'sam 14-16', 'sam 16-18']) await p.click(cellule(k));
      await p.click(cellule('mer 14-16')); await p.click(cellule('sam 14-16'));
      await p.check('input[name="dp-obs"][value="connexion"]'); await p.check('input[name="dp-pre"][value="veille"]');
      await p.click('[data-act="dispo-enregistrer"]'); await p.waitForTimeout(500);
      if (!/Enregistré\./.test(await p.textContent('#mes-dispos'))) throw new Error('non enregistré');
      await p.locator('#mes-dispos').screenshot({ path: path.join(CAPTURES, '07-carte-remplie-ordinateur.png') });
    });
    await c.close();

    // ---------- Membre DFMM-6 : réponse aux anciens horaires (avant la migration 0033) ----------
    ({ c, p } = await fenetre(TELEPHONE, 6));
    await p.goto(URL0 + '#accueil'); await p.waitForTimeout(900);
    await etape('Anciens horaires : rappel dans Mon compte uniquement', async () => {
      if (await p.$('#home-dispo-band')) throw new Error('bandeau présent');
      await p.click('#nav a[data-nav="compte"]');
      await p.waitForSelector('#cm-dispo-etat:has-text("À REFAIRE")', { timeout: 5000 });
    });
    await etape('Anciens horaires : message dans la carte, seules les cases aux nouveaux horaires restent', async () => {
      await p.goto(URL0 + '#compte-dispos'); await p.waitForTimeout(900);
      const t = await p.textContent('#dp-anciens');
      if (!/Les horaires ont changé : 12h–14h, 14h–16h, 16h–18h, 18h–20h, 20h–22h\./.test(t) || !/Vérifie ta grille et enregistre de nouveau\./.test(t)) throw new Error(t);
      const tetes = await p.$$eval('#mes-dispos .dispo-grille .dh', x => x.map(e => e.textContent).join(', '));
      if (tetes !== '12h–14h, 14h–16h, 16h–18h, 18h–20h, 20h–22h') throw new Error('en-têtes : ' + tetes);
      if ((await p.textContent('#dp-cpt')) !== '1 case cochée : 1 idéale, 0 possible.') throw new Error(await p.textContent('#dp-cpt'));
      if ((await p.getAttribute(cellule('sam 14-16'), 'class')) !== 'dp-c i') throw new Error('case sam 14-16 perdue');
      await p.locator('#mes-dispos').screenshot({ path: path.join(CAPTURES, '08a-anciens-horaires-telephone.png') });
    });
    await etape('Anciens horaires : enregistrer remplace l’ancienne réponse, message et bandeau disparaissent', async () => {
      await p.tap(cellule('sam 16-18'));
      await p.click('[data-act="dispo-enregistrer"]'); await p.waitForTimeout(500);
      const d = await p.evaluate(() => window.FAUSSE_BASE.disponibilites.filter(x => x.membre_id === 6));
      const cases = d.map(x => x.cases.map(y => y.jour + ' ' + y.creneau + ' ' + y.niveau).join(', ')).join(' / ');
      if (d.length !== 1 || cases !== 'sam 14-16 ideal, sam 16-18 possible') throw new Error(cases);
      if (await p.$('#dp-anciens')) throw new Error('message resté');
      await p.goto(URL0 + '#accueil'); await p.waitForTimeout(700);
      if (await p.isVisible('#home-dispo-band')) throw new Error('bandeau encore visible');
    });
    await c.close();

    // ---------- Membre suspendu : même message bloqué que ses démarches, pas de formulaire ----------
    ({ c, p } = await fenetre(TELEPHONE, 2, "x.sanctions.push({ id: 700, membre_id: 2, type: 'suspension', motif: 'Essai', debut: '2026-12-01T00:00:00Z', fin: '2026-12-10T00:00:00Z', recours_jusqu: '2026-12-03T00:00:00Z', statut: 'active' });"));
    await p.goto(URL0 + '#compte-dispos'); await p.waitForTimeout(900);
    await etape('Suspendu : message bloqué, ni grille ni bouton ; écriture refusée', async () => {
      const t = await p.textContent('#mes-dispos');
      if (!/Démarche impossible pendant une suspension\. Vous pouvez contester la sanction dans « Mon compte » pendant le délai prévu\./.test(t)) throw new Error(t);
      if (await p.$('#mes-dispos .dp-c, [data-act="dispo-enregistrer"]')) throw new Error('formulaire visible');
      const r = await p.evaluate(async () => (await window.supabase.createClient().rpc('enregistrer_disponibilites', { p_cases: [{ jour: 'lun', creneau: '12-14', niveau: 'possible' }] })).error);
      if (!r || !/suspension/.test(r.message)) throw new Error('écriture acceptée');
      await p.locator('#mes-dispos').screenshot({ path: path.join(CAPTURES, '08-suspendu-telephone.png') });
    });
    await etape('Suspendu : pas de bandeau sur l’Accueil', async () => {
      await p.goto(URL0 + '#accueil'); await p.waitForTimeout(700); if (await p.isVisible('#home-dispo-band')) throw new Error('bandeau visible');
    });
    await c.close();

    // ---------- Inscription en attente : ni carte ni bandeau ----------
    ({ c, p } = await fenetre(TELEPHONE, 9));
    await p.goto(URL0 + '#compte-dispos'); await p.waitForTimeout(900);
    await etape('En attente : ni carte ni bandeau', async () => {
      if (await p.isVisible('#mes-dispos')) throw new Error('carte visible');
      await p.goto(URL0 + '#accueil'); await p.waitForTimeout(700); if (await p.isVisible('#home-dispo-band')) throw new Error('bandeau visible');
    });
    await c.close();

    // ---------- Visiteur : pas de bandeau ----------
    ({ c, p } = await fenetre(TELEPHONE, 0, '', false));
    await c.addInitScript(() => localStorage.setItem('faux-visiteur', '1'));
    await p.goto(URL0 + '#accueil'); await p.waitForTimeout(700);
    await etape('Visiteur non connecté : pas de bandeau', async () => { if (await p.isVisible('#home-dispo-band')) throw new Error('bandeau visible'); });
    await c.close();

    // ---------- Administration (Katana, sans fiche de joueur reliée) ----------
    ({ c, p } = await fenetre(ORDINATEUR, 0, '', false));
    await p.goto(URL0 + '#admin-disponibilites'); await p.waitForTimeout(1200);
    await etape('Administration : onglet « Disponibilités » juste après « Membres »', async () => {
      const t = await p.$$eval('#adm-tabs a:not(.adm-grp-t)', a => a.map(x => x.textContent));   // refonte : titres des rubriques à part
      const i = t.indexOf('Disponibilités'); if (i < 0 || t[i - 1] !== 'Membres') throw new Error(t.join(', '));
      if (t.length !== 26) throw new Error(t.length + ' onglets');   // + Cartes disponibles et Journal (refonte), Statistiques (07/12/2026), Téléphones (20/12/2026), rubrique Clans (22/12/2026)
      if ((await p.textContent('#adm-tabs a.on')) !== 'Disponibilités') throw new Error('onglet non actif');
    });
    await etape('Administration : « 5 inscrits ont répondu sur 8 » (ancien membre non compté), anciens horaires signalés', async () => {
      const t = (await p.textContent('#dp-adm .dpa-ind')).replace(/\s+/g, ' ');
      if (t !== '5 inscrits ont répondu sur 8') throw new Error(t);
      if (!/1 réponse utilise encore les anciens horaires \(17h–19h, 19h–21h, 21h–23h, avant le 03\/12\/2026\) : ces cases ne sont pas comptées\./.test(await p.textContent('#dp-adm'))) throw new Error('anciens horaires non signalés');
      if (!/1 réponse de membres qui ne sont plus actifs, non comptée/.test(await p.textContent('#dp-adm'))) throw new Error('réponse ignorée non signalée');
      if (await p.isVisible('#mes-dispos')) throw new Error('carte de membre visible pour un administrateur sans fiche');
    });
    await etape('Administration : grille 7 × 5, compteurs « possible » et « idéal », couleur selon le nombre', async () => {
      const g = await p.$$eval('#dp-adm .dpa-c', x => x.map(e => ({ k: e.dataset.k, t: e.textContent, bg: e.style.background, h: e.getBoundingClientRect().height })));
      if (g.length !== 35) throw new Error(g.length + ' cases');
      const tetes = await p.$$eval('#dp-adm .dispo-grille .dh', x => x.map(e => e.textContent).join(', '));
      if (tetes !== '12h–14h, 14h–16h, 16h–18h, 18h–20h, 20h–22h') throw new Error('en-têtes : ' + tetes);
      const sam = g.find(x => x.k === 'sam 14-16'), mer = g.find(x => x.k === 'mer 14-16'), vide = g.find(x => x.k === 'mar 12-14');
      if (sam.t !== '5✓2 ★3' || mer.t !== '3✓1 ★2' || vide.t !== '0✓0 ★0') throw new Error([sam.t, mer.t, vide.t].join(' | '));
      if (!/0\.8\)/.test(sam.bg) || !/0\.53\)/.test(mer.bg) || vide.bg) throw new Error([sam.bg, mer.bg, vide.bg].join(' | '));
      if (Math.min(...g.map(x => x.h)) < 44) throw new Error('case trop petite');
    });
    await etape('Administration : liste des joueurs de la case choisie (idéal d’abord)', async () => {
      const t = (await p.textContent('#dpa-liste')).replace(/\s+/g, ' ');
      if (!/Samedi, 14h–16h · 5 joueurs/.test(t)) throw new Error('case la plus remplie non choisie : ' + t.slice(0, 120));
      const l = await p.$$eval('#dpa-liste tbody tr', r => r.map(x => Array.from(x.cells).map(c => c.textContent).join('|')));
      if (l.join(' ; ') !== 'DFMM-1|PKL¬Un|Faux 1|Idéal ; DFMM-2|Joueur2|Faux 2|Idéal ; DFMM-6|Joueur6|Faux 6|Idéal ; DFMM-3|Joueur3|Faux 3|Possible ; DFMM-5|Joueur5|Faux 5|Possible') throw new Error(l.join(' ; '));
      await p.click('#dp-adm [data-k="lun 20-22"]'); await p.waitForTimeout(200);
      const l2 = await p.$$eval('#dpa-liste tbody tr', r => r.map(x => Array.from(x.cells).map(c => c.textContent).join('|')));
      if (l2.join() !== 'DFMM-3|Joueur3|Faux 3|Possible' || !(await p.getAttribute('#dp-adm [data-k="lun 20-22"]', 'aria-pressed'))) throw new Error(l2.join());
      await p.click('#dp-adm [data-k="sam 14-16"]'); await p.waitForTimeout(200);
    });
    await etape('Administration : obstacles et délai de préavis, par nombre de réponses', async () => {
      const tabs = await p.$$eval('#dp-adm .panel', ps => ps.filter(x => x.querySelector('tbody') && /Ce qui empêche|Prévenu/.test(x.querySelector('h3') ? x.querySelector('h3').textContent : '')).map(x => Array.from(x.querySelectorAll('tbody tr')).map(r => r.cells[0].textContent + '=' + r.cells[1].textContent).join(', ')));
      if (tabs[0] !== 'Horaires=1, Connexion ou forfait=2, Annonce trop tardive=1, Matchs trop longs=0, Niveau=1, Rien, je joue souvent=1, Autre=0, Autre réponse écrite=0') throw new Error(tabs[0]);
      if (tabs[1] !== 'Le jour même=0, La veille=3, 2–3 jours avant=1, Autre réponse écrite=0, Sans réponse=1') throw new Error(tabs[1]);
      if (!/DFMM-2 · Le dimanche matin aussi/.test(await p.textContent('#dp-adm'))) throw new Error('commentaire absent');
      await sansCloture(p, '#dp-adm');
      await p.screenshot({ path: path.join(CAPTURES, '09-administration-ordinateur.png'), fullPage: true });
    });
    await etape('Administration : export CSV (une ligne par joueur, 35 colonnes de cases)', async () => {
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="dispo-csv"]')]);
      if (!/^DFMM_disponibilites_\d{4}-\d{2}-\d{2}\.csv$/.test(dl.suggestedFilename())) throw new Error(dl.suggestedFilename());
      const t = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, '').split('\r\n');
      const tete = t[0].split(';');
      if (t.length !== 6 || tete.length !== 4 + 35 + 5 || tete[4] !== 'Lun 12h–14h' || tete[38] !== 'Dim 20h–22h') throw new Error(t.length + ' lignes, ' + tete.length + ' colonnes : ' + t[0]);
      const l2 = t[2].split(';'); if (l2[0] !== 'DFMM-2' || l2[1] !== 'Joueur2' || l2[2] !== 'Faux 2' || l2[tete.indexOf('Sam 14h–16h')] !== 'Idéal' || l2[tete.indexOf('Mer 14h–16h')] !== 'Possible' || l2[43] !== 'Le dimanche matin aussi' || l2[39] !== 'Connexion ou forfait, Annonce trop tardive') throw new Error(t[2]);
    });
    await c.close();
    ({ c, p } = await fenetre(TELEPHONE, 0, '', false));
    await p.goto(URL0 + '#admin-disponibilites'); await p.waitForTimeout(1200);
    await etape('Administration sur téléphone 380 px : rien ne dépasse', async () => {
      const r = await p.evaluate(() => ({ larg: document.documentElement.scrollWidth, g: document.querySelector('#dp-adm .dispo-grille').getBoundingClientRect().right }));
      if (r.larg > 380 || r.g > 380) throw new Error(JSON.stringify(r));
      await p.screenshot({ path: path.join(CAPTURES, '10-administration-telephone.png'), fullPage: true });
    });
    for (const width of [380, 320, 1280]) {
      await etape('Disponibilités à ' + width + ' px : liste et tableaux sans défilement horizontal', async () => {
        await p.setViewportSize({ width, height: 800 });
        await p.click('#dp-adm [data-k="sam 14-16"]');
        await p.waitForSelector('#dpa-liste tbody tr:nth-child(5)');
        const deborde = await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('#dp-adm .scroll, #dp-adm .dpa-c')]
          .some(e => e.scrollWidth > e.clientWidth + 1));
        if (deborde) throw new Error('débordement à ' + width + ' px');
        if (width === 320) await p.locator('#dp-adm .dispo-grille').locator('..').screenshot({ path: path.join(CAPTURES, 'grille-320.png') });
        await p.click('#dp-adm [data-k="mar 12-14"]');
        if (!/Personne/.test(await p.textContent('#dpa-liste'))) throw new Error('créneau vide mal affiché');
      });
    }
    await c.close();
  } catch (e) { echecs++; console.log('ARRÊT : ' + e.message); }
  if (erreurs.length) echecs++;
  console.log(erreurs.length ? 'ERREURS JS :\n' + erreurs.join('\n') : 'Aucune erreur JavaScript.');
  console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
  process.exitCode = echecs ? 1 : 0;
  await b.close(); srv.close();
});

// Essai de bout en bout des écrans Saison, Matchs (lot 3A) et Classements (lot 3C), dans Chromium, avec une fausse base en mémoire
// (tests/e2e/faux-supabase.js) : aucune donnée réelle, aucun appel à Supabase.
// Lancer : node tests/e2e/lot3a.e2e.js   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-e2e-')), WWW = path.join(ICI, 'www');
fs.rmSync(WWW, { recursive: true, force: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !s.includes('/.git') && !s.includes('/tests') });
// Paramètres : toutes les migrations dans l'ordre (comme les tests).
const PARAMS = {}; const dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)\)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
PARAMS.inscriptions_ouvertes.valeur = true;
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [{ id: 900, membre_id: 2, de_katana: false, texte: 'Bonjour Katana, une question', publication_id: null, cree_le: '2026-11-21T10:00:00Z', lu_le: null }], publications: [], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  // Calendrier des matchs de Katana (migration 0016) : 1re date le mercredi 25/11/2026 sur Ascension, à 16 h 05.
  jours_match: [['2026-11-25', 'Ascension'], ['2026-11-28', 'Ligne de tranchées'], ['2026-12-02', 'Accident de train'], ['2026-12-05', "Canal d'Akh"]]
    .map(([jour, carte], i) => ({ id: 800 + i, jour, debut: jour + 'T13:05:00Z', carte, statut: 'prevu', motif: null })),
  salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }] };
for (let i = 1; i <= 8; i++) {
  base.membres.push({ id: i, matricule: i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
  base.periodes.push({ id: 100 + i, membre_id: i, debut: '2026-11-17T21:00:00Z', fin: null });
  base.comptes_jeu.push({ id: 10 + i, membre_id: i, uid: '99' + i, pseudo: (i === 1 ? 'PKL¬Un' : 'Joueur' + i), statut: 'actif' });
  base.comptes_periodes.push({ id: 200 + i, compte_id: 10 + i, debut: '2026-11-17T21:00:00Z', fin: null });
  base.pseudos_historique.push({ id: 300 + i, compte_id: 10 + i, pseudo: (i === 1 ? 'PKL¬Un' : 'Joueur' + i), debut: '2026-11-17T21:00:00Z', fin: null });
}
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);
// Une fausse capture
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
fs.writeFileSync(path.join(ICI, 'capture.png'), png);

const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); }); });
srv.listen(8765, async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await p.clock.setFixedTime(new Date('2026-11-22T07:00:00Z'));   // dimanche 22/11/2026, 10 h à Madagascar
  const erreurs = []; p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
  p.on('dialog', d => d.accept(d.type() === 'prompt' ? (global.REPONSE_PROMPT || '') : undefined));
  const etape = async (nom, fn) => { try { await fn(); console.log('OK  ' + nom); } catch (e) { console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); await p.screenshot({ path: path.join(ICI, 'echec.png'), fullPage: true }); throw e; } };
  try {
    await p.goto('http://localhost:8765/#admin-saison'); await p.waitForTimeout(800);
    await etape('onglets Matchs et Saison visibles', async () => { const t = await p.textContent('#adm-tabs'); if (!/Matchs/.test(t) || !/Saison/.test(t)) throw new Error(t); });
    await etape('ancien prototype retiré : Tableau de bord, Décisions, Participer', async () => {
      const t = await p.textContent('#adm-tabs'); if (/Tableau de bord|Décisions/.test(t)) throw new Error(t);
      if (await p.$('#adm-decisions, [data-view="participer"], #dem-form')) throw new Error('élément de l’ancien prototype encore présent');
      for (const h of ['#admin-bord', '#admin-decisions']) {
        await p.goto('http://localhost:8765/' + h); await p.waitForTimeout(300);
        const on = await p.textContent('#adm-tabs a.on'); if (!/Paramètres|Saison/.test(on)) throw new Error(h + ' → ' + on);
      }
      await p.goto('http://localhost:8765/#participer'); await p.waitForTimeout(300);
      if (!(await p.isVisible('[data-view="inscription"]'))) throw new Error('#participer ne mène pas à Inscription');
      await p.goto('http://localhost:8765/#admin-saison'); await p.waitForTimeout(500);
    });
    await etape('règlement : seuil de membres confirmés lu dans la base (seuil progressif)', async () => {
      const t = await p.evaluate(() => Array.from(document.querySelectorAll('[data-param="seuil_membres_pct"]')).map(e => e.textContent));
      const r = await p.evaluate(() => Array.from(document.querySelectorAll('[data-requis16]')).map(e => e.textContent));
      if (t.length !== 3 || t.some(x => x !== '50') || r.join() !== '8') throw new Error(t.join('|') + ' / ' + r.join('|'));
      const txt = await p.evaluate(() => document.body.textContent);
      if (!/un match validé garde le seuil du jour de sa validation/.test(txt)) throw new Error('phrase absente');
    });
    await etape('créer la saison Aurora', async () => {
      await p.click('[data-act="sa-nouvelle"]'); await p.fill('#s-nom', 'Aurora'); await p.fill('#s-debut', '2026-11-10'); await p.fill('#s-fin', '2027-01-21');
      await p.click('#modal-f button:has-text("Enregistrer")'); await p.waitForTimeout(400);
      const t = await p.textContent('#sa-liste'); if (!/Aurora/.test(t) || !/Saison active/.test(t) || !/estimée/.test(t)) throw new Error(t.slice(0, 300));
      console.log('     ' + t.replace(/\s+/g, ' ').slice(0, 260));
    });
    await etape('dimanche obligatoire pour le premier provisoire', async () => {
      await p.click('[data-act="sa-modifier"]'); await p.fill('#s-pp', '2026-11-28'); await p.click('#modal-f button:has-text("Enregistrer")'); await p.waitForTimeout(200);
      const e = await p.textContent('#a-err'); if (!/dimanche/.test(e)) throw new Error(e);
      await p.fill('#s-pp', '2026-11-29'); await p.click('#modal-f button:has-text("Enregistrer")'); await p.waitForTimeout(400);
      const t = await p.textContent('#sa-liste'); if (!/29\/11\/2026/.test(t)) throw new Error(t.slice(0, 300));
    });
    await p.goto('http://localhost:8765/#admin-matchs'); await p.waitForTimeout(600);
    await etape('nouveau match : saisie de démarrage affichée', async () => { await p.click('[data-act="m-nouveau"]'); await p.waitForTimeout(400); const t = await p.textContent('#modal-b'); if (!/Saisie de démarrage/.test(t)) throw new Error(t.slice(0, 200)); });
    await etape('envoyer une capture', async () => {
      await p.setInputFiles('#e-files', path.join(ICI, 'capture.png')); await p.click('[data-act="ed-envoyer"]'); await p.waitForFunction(() => !/en cours/.test(document.querySelector('#ed-info').textContent), null, { timeout: 8000 });
      const t = await p.textContent('#ed-info'); if (!/1 capture/.test(t)) throw new Error(t);
      const titre = await p.textContent('#modal-t'); if (!/M-\d+/.test(titre)) throw new Error(titre);
    });
    const lignes = [];
    for (let i = 1; i <= 8; i++) lignes.push({ faction: i % 2 ? 'HAAVK' : 'GTI', pseudo: i === 1 ? 'PKL¬Un' : 'Joueur' + i, score: 1000 + i, elim: i, morts: 2, assist: 1, med: 0, ing: 10, obj: 20, tac: 5 });
    for (let i = 1; i <= 8; i++) lignes.push({ faction: i % 2 ? 'GTI' : 'HAAVK', pseudo: 'Invité' + i, score: 900, elim: 3, morts: 4, assist: 1, med: 0, ing: 0, obj: 5, tac: 1 });
    lignes.push({ faction: 'GTI', pseudo: 'Joueur9', score: 1, elim: 0, morts: 0, assist: 0, med: 0, ing: 0, obj: 0, tac: 0 });
    await etape('coller la réponse de claude.ai', async () => {
      await p.fill('#e-coller', 'Voici le résultat :\n```json\n' + JSON.stringify({ carte: 'Faille', mode: 'Warfare', fin: '2026-11-18T16:40', effectif: { HAAVK: 8, GTI: 9 }, lignes }) + '\n```');
      await p.click('[data-act="ed-coller"]'); await p.waitForTimeout(300);
      const n = await p.$$eval('#ed-table tbody tr[data-i]', x => x.length); if (n !== 17) throw new Error(n + ' lignes');
      const fin = await p.inputValue('#e-fin'); if (fin !== '2026-11-18T16:40') throw new Error('fin ' + fin);
      const carte = await p.inputValue('#e-carte'); if (carte !== 'Faille') throw new Error('carte ' + carte);
      const cartesEd = await p.$$eval('#e-carte option', o => o.map(x => x.value));
      if (cartesEd.indexOf('Colisée') < 0 || cartesEd.indexOf('Port Zénith') < 0 || cartesEd.indexOf('Craqué') < 0) throw new Error('cartes de l’éditeur : ' + cartesEd.join(', '));
      const r1 = await p.textContent('#res-0'); if (!/DFMM-1/.test(r1)) throw new Error('ligne 1 : ' + r1);
      const r17 = await p.textContent('#res-16'); if (!/identifier/i.test(r17)) throw new Error('ligne 17 : ' + r17);
    });
    await etape('début annoncé obligatoire pour un match de Katana (retard pour tous les matchs)', async () => {
      if (!(await p.isDisabled('#ed-valider'))) throw new Error('bouton actif sans début annoncé');
      const nr = await p.$$eval('#ed-criteres li.b', x => x.map(e => e.textContent));
      if (!nr.some(t => /Début annoncé du match/.test(t))) throw new Error(JSON.stringify(nr));
      await p.fill('#e-debut', '2026-11-18T17:00'); await p.dispatchEvent('#e-debut', 'change'); await p.waitForTimeout(200);
      const at = await p.$$eval('#ed-criteres li.w', x => x.map(e => e.textContent));
      if (!at.some(t => /Fin au plus 1 h après le début annoncé/.test(t))) throw new Error('fin avant le début non signalée : ' + JSON.stringify(at));
      await p.fill('#e-debut', '2026-11-18T16:00'); await p.dispatchEvent('#e-debut', 'change'); await p.waitForTimeout(200);
      const ok = await p.$$eval('#ed-criteres li.o', x => x.map(e => e.textContent));
      if (!ok.some(t => /Fin au plus 1 h après le début annoncé/.test(t)) || !ok.some(t => /Début annoncé du match/.test(t))) throw new Error(JSON.stringify(ok));
    });
    await etape('contrôles : 17 joueurs, écart 1 accepté, 1 ligne à identifier, critères en bas', async () => {
      const c = await p.textContent('#ed-ctrl'); console.log('     ' + c.replace(/\s+/g, ' ').slice(0, 220));
      if (!/17 participant/.test(c) || !/à identifier/.test(c)) throw new Error(c);
      if (await p.isDisabled('#ed-valider')) throw new Error('bouton bloqué');
      if (/Lecture de la capture à corriger/.test(c)) throw new Error('effectif juste signalé à tort');
      const place = await p.evaluate(() => { const b = document.getElementById('ed-ctrl'), t = document.getElementById('ed-table'), m = document.getElementById('e-motif');
        return { colle: getComputedStyle(b).position, apresTableau: !!(t.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING), avantMotif: !!(b.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
      if (place.colle === 'sticky' || place.colle === 'fixed' || !place.apresTableau || !place.avantMotif) throw new Error('critères mal placés : ' + JSON.stringify(place));
    });
    await etape('saisie en cinq étapes : progression, filtre HAAVK/GTI et fiches sur téléphone', async () => {
      if ((await p.$$('.ed-pas')).length !== 5) throw new Error('5 étapes attendues');
      const faits = await p.$$eval('.ed-pas.fait', x => x.length); if (faits < 4) throw new Error(faits + ' étapes faites');
      if (!/sur 5/.test(await p.textContent('#ed-prog-t'))) throw new Error('progression absente');
      const n = await p.$$eval('#ed-filtre [data-n]', x => Object.fromEntries(x.map(e => [e.dataset.n, +e.textContent])));
      if (n.tous !== 17 || n.HAAVK + n.GTI !== 17) throw new Error(JSON.stringify(n));
      await p.click('[data-act="ed-filtre"][data-f="GTI"]');
      const vis = await p.$$eval('#ed-table tr[data-i]', x => x.filter(e => e.offsetParent !== null).length); if (vis !== n.GTI) throw new Error(vis + ' lignes visibles pour ' + n.GTI + ' GTI');
      await p.click('[data-act="ed-filtre"][data-f="tous"]');
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
      const f = await p.evaluate(() => ({ th: getComputedStyle(document.querySelector('#ed-table thead')).display, tr: getComputedStyle(document.querySelector('#ed-table tr[data-i]')).display, large: document.querySelector('#ed-table').scrollWidth <= document.querySelector('#modal-b').clientWidth, val: document.getElementById('ed-valider').getBoundingClientRect().width }));
      if (f.th !== 'none' || f.tr !== 'grid' || !f.large || f.val < 300) throw new Error(JSON.stringify(f));
      await p.click('[data-act="ed-aller"][data-e="4"]'); await p.waitForTimeout(700);
      await p.screenshot({ path: path.join(ICI, 'saisie-etapes-telephone.png'), fullPage: false });
      await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForTimeout(200);
      await p.click('[data-act="ed-aller"][data-e="5"]'); await p.waitForTimeout(300);
    });
    await etape('écart de 3 → validation bloquée, critère non rempli, motif proposé', async () => {
      await p.selectOption('tr[data-i="9"] select[data-f="faction"]', 'GTI'); await p.waitForTimeout(200);
      const c = await p.textContent('#ed-ctrl'); if (!/Écart/.test(c)) throw new Error(c);
      if (!(await p.isDisabled('#ed-valider'))) throw new Error('bouton actif');
      const nonRemplis = await p.$$eval('#ed-criteres li.b', x => x.map(e => e.textContent));
      if (nonRemplis.length !== 1 || !/écart 3/.test(nonRemplis[0])) throw new Error('critères : ' + JSON.stringify(nonRemplis));
      const remplis = await p.$$eval('#ed-criteres li.o', x => x.length); if (remplis < 8) throw new Error(remplis + ' critères remplis');
      await p.click('[data-act="ed-motif-auto"]'); await p.waitForTimeout(100);
      const motif = await p.inputValue('#e-motif'); if (!/^Critère\(s\) non rempli\(s\) : Écart d’effectif de 3/.test(motif)) throw new Error('motif : ' + motif);
      await p.locator('#ed-ctrl').screenshot({ path: path.join(ICI, 'criteres.png') });
      await p.fill('#e-motif', '');
    });
    await etape('exception (décision du 02/12/2026) : motif obligatoire, la ligne ne bloque plus, puis annulation', async () => {
      const nb = await p.$$eval('#ed-criteres li', x => x.length), btn = await p.$$eval('#ed-criteres [data-act="ed-exc"]', x => x.length);
      if (btn !== nb - 2) throw new Error(btn + ' boutons Exception pour ' + nb + ' lignes (toutes sauf l’heure de fin et l’écart)');
      if (await p.$('#ed-criteres li[data-cle="fin"] [data-act="ed-exc"]')) throw new Error('bouton sur l’heure de fin');
      if (await p.$('#ed-criteres li[data-cle="ecart"] [data-act="ed-exc"]')) throw new Error('bouton sur l’écart (sans exception)');
      // L'écart de 3 reste bloquant ; on le corrige, puis on vide une statistique pour essayer le bouton.
      await p.selectOption('tr[data-i="9"] select[data-f="faction"]', 'HAAVK'); await p.waitForTimeout(200);
      const avant = await p.inputValue('tr[data-i="0"] input[data-f="score"]');
      await p.fill('tr[data-i="0"] input[data-f="score"]', ''); await p.dispatchEvent('tr[data-i="0"] input[data-f="score"]', 'input'); await p.waitForTimeout(200);
      if (!(await p.isDisabled('#ed-valider'))) throw new Error('statistique manquante non bloquante');
      await p.click('#ed-criteres li[data-cle="stats"] [data-act="ed-exc"]'); await p.waitForTimeout(100);
      await p.click('[data-act="ed-exc-ok"]'); await p.waitForTimeout(200);
      if (!/motif/.test(await p.textContent('#exc-err'))) throw new Error('motif vide accepté');
      await p.fill('#exc-motif', 'Essai : joueur parti avant la fin'); await p.click('[data-act="ed-exc-ok"]'); await p.waitForTimeout(500);
      const li = await p.textContent('#ed-criteres li[data-cle="stats"]');
      if (!/Exception : Essai : joueur parti avant la fin/.test(li)) throw new Error(li);
      if (!(await p.$('#ed-criteres li.x[data-cle="stats"]'))) throw new Error('ligne non marquée « exception »');
      if (await p.isDisabled('#ed-valider')) throw new Error('validation encore bloquée');
      if (!(await p.evaluate(() => (window.FAUSSE_BASE.matchs_exceptions || []).some(x => x.critere === 'stats')))) throw new Error('exception non enregistrée');
      await p.locator('#ed-ctrl').screenshot({ path: path.join(ICI, 'exception.png') });
      await p.click('#ed-criteres li[data-cle="stats"] [data-act="ed-exc-retirer"]'); await p.waitForTimeout(500);
      if (!(await p.isDisabled('#ed-valider'))) throw new Error('validation possible après l’annulation');
      if (!(await p.$('#ed-criteres li.b[data-cle="stats"] [data-act="ed-exc"]'))) throw new Error('ligne non redevenue bloquante');
      await p.fill('tr[data-i="0"] input[data-f="score"]', avant); await p.dispatchEvent('tr[data-i="0"] input[data-f="score"]', 'input'); await p.waitForTimeout(200);
      if (await p.$('[data-act="ed-motif-auto"]')) throw new Error('bouton du motif encore là');
    });
    await etape('valider le match', async () => {
      await p.click('#ed-valider'); await p.waitForTimeout(800);
      const t = await p.textContent('#modal-t'); if (!/Validé/.test(t)) throw new Error(t);
      const reg = await p.textContent('#modal-b'); if (!/Registre/.test(reg) || !/Capture reçue/.test(reg)) throw new Error('registre');
    });
    await etape('liste des matchs', async () => {
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(500);
      const t = await p.textContent('#ma-liste'); if (!/Validé/.test(t) || !/8\/17/.test(t)) throw new Error(t.slice(0, 300));
      console.log('     ' + t.replace(/\s+/g, ' ').slice(0, 200));
    });
    await etape('identifier la ligne après validation', async () => {
      await p.click('[data-act="m-ouvrir"]'); await p.waitForTimeout(500);
      await p.selectOption('#idf-16', '__ni'); await p.click('[data-act="ed-identifier"][data-i="16"]'); await p.waitForTimeout(600);
      const r = await p.textContent('#res-16'); if (!/confirmé/.test(r) || !/identifiée le/.test(r)) throw new Error(r);
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(400);
    });
    await etape('classement : coupure future refusée (premier provisoire du 29/11)', async () => {
      await p.goto('http://localhost:8765/#admin-classements'); await p.waitForTimeout(700);
      if (await p.inputValue('#cl-date') !== '2026-11-29') throw new Error('date ' + await p.inputValue('#cl-date'));
      await p.click('[data-act="cl-calculer"]'); await p.waitForTimeout(700);
      const t = await p.textContent('#cl-res'); if (!/pas encore passée/.test(t)) throw new Error(t.slice(0, 300));
      if (!(await p.isDisabled('[data-act="cl-publier"]'))) throw new Error('bouton actif');
    });
    await etape('classement : calcul au 22/11 (coupure du samedi 21/11 à 16 h)', async () => {
      await p.fill('#cl-date', '2026-11-22'); await p.dispatchEvent('#cl-date', 'change'); await p.waitForTimeout(200);
      if (!/21\/11\/2026 à 16 h 00/.test(await p.textContent('#cl-coupure-txt'))) throw new Error(await p.textContent('#cl-coupure-txt'));
      await p.click('[data-act="cl-calculer"]'); await p.waitForTimeout(700);
      const t = await p.textContent('#cl-res'); console.log('     ' + t.replace(/\s+/g, ' ').slice(0, 240));
      if (!/1matchscomptés/.test(t.replace(/\s+/g, '')) || !/8joueursclassés/.test(t.replace(/\s+/g, ''))) throw new Error('chiffres');
      if (!/MOST Eliminator/.test(t) || !/Faux 7/.test(t)) throw new Error('catégories');
      // Pseudos des joueurs en tête (décision du 29/11/2026) : publication bloquée tant qu'ils ne sont pas relus.
      if (!/à vérifier chez volsever/.test(t)) throw new Error('contrôle des pseudos absent');
      if (!(await p.isDisabled('[data-act="cl-publier"]'))) throw new Error('publication permise sans vérification des pseudos');
      if (await p.evaluate(() => (window.APPELS || []).some(a => a[0] === 'fonction:pseudo-volsever'))) throw new Error('le calcul a appelé volsever');
    });
    await etape('classement : pseudos des joueurs en tête relus chez volsever', async () => {
      // Faux volsever : DFMM-8 a changé de pseudo, les autres non.
      await p.evaluate(() => { window.FAUX_INVOKE = (n, o) => {
        const id = o && o.body && o.body.verifier_pseudo_classement; if (n !== 'pseudo-volsever' || !id) return { data: null, error: null };
        const c = window.FAUSSE_BASE.comptes_jeu.find(x => x.id === id), avant = c.pseudo, ch = c.membre_id === 8;
        if (ch) c.pseudo = 'Huit¬Nouveau';
        return { data: { pseudo_classement: { compte: id, resultat: 'trouve', avant, apres: c.pseudo, change: ch } }, error: null };
      }; window.APPELS = []; });
      await p.click('[data-act="cl-pseudos"]'); await p.waitForTimeout(1200);
      const n = await p.evaluate(() => window.APPELS.filter(a => a[0] === 'fonction:pseudo-volsever').length);
      const t = await p.textContent('#cl-res'); console.log('     ' + n + ' appel(s) ; ' + (t.match(/Pseudos des[^.]*\./) || [''])[0].slice(0, 200));
      if (!n || n > 8) throw new Error(n + ' appels');
      if (!/vérifiés chez volsever/.test(t) || !/Joueur8 → Huit¬Nouveau/.test(t)) throw new Error('résultat ' + t.slice(0, 300));
      if (!/Huit¬Nouveau/.test(await p.textContent('#cl-res .cl-grid'))) throw new Error('aperçu pas à jour');
      if (await p.isDisabled('[data-act="cl-publier"]')) throw new Error('bouton bloqué');
      // Déjà vérifiés : aucun nouvel appel.
      await p.evaluate(() => { window.APPELS = []; }); await p.click('[data-act="cl-pseudos"]'); await p.waitForTimeout(300);
      if (await p.evaluate(() => window.APPELS.length)) throw new Error('nouvel appel inutile');
    });
    await etape('classement : publication (cases obligatoires)', async () => {
      await p.click('[data-act="cl-publier"]'); await p.waitForTimeout(300);
      if (!/Cochez/.test(await p.textContent('#toast'))) throw new Error('pas de rappel des cases');
      for (const c of ['#cl-v1', '#cl-v2', '#cl-v3']) await p.check(c);
      await p.click('[data-act="cl-publier"]'); await p.waitForTimeout(800);
      const l = await p.textContent('#cl-liste'); if (!/Classement provisoire n°1/.test(l)) throw new Error(l);
      const ps = await p.evaluate(() => JSON.stringify(window.FAUSSE_BASE.publications[0].contenu.categories.flatMap(c => c.lignes.filter(x => x.mat === 'DFMM-8').map(x => x.pseudos))));
      if (!/Huit¬Nouveau/.test(ps)) throw new Error('pseudo publié ' + ps);
      await p.evaluate(() => { window.FAUSSE_BASE.comptes_jeu.find(x => x.membre_id === 8).pseudo = 'Joueur8'; window.FAUX_INVOKE = null; });
    });
    await etape('page publique : classement visible', async () => {
      await p.goto('http://localhost:8765/#classements'); await p.waitForTimeout(700);
      const t = await p.textContent('#cl-body'), m = await p.textContent('#cl-meta');
      if (!/Classement provisoire n°1/.test(m) || !/Aurora/.test(m)) throw new Error(m);
      if (!/Faux 7/.test(t)) throw new Error(t.slice(0, 200));
      await p.goto('http://localhost:8765/#accueil'); await p.waitForTimeout(500);
      if (await p.$('#home-rdv-cl')) throw new Error('échéance sur l’accueil');
      await p.goto('http://localhost:8765/#league-uv'); await p.waitForTimeout(500);
      const b = await p.textContent('#home-board'); if (!/Faux 8/.test(b) || !/Aurora/.test(b)) throw new Error(b.slice(0, 200));
      await p.screenshot({ path: path.join(ICI, 'classements.png'), fullPage: false });
      await p.goto('http://localhost:8765/#admin-matchs'); await p.waitForTimeout(600);
    });
    const premierCl = async () => { await p.goto('http://localhost:8765/#admin-classements'); await p.waitForTimeout(600); await p.fill('#cl-date', '2026-11-22'); await p.dispatchEvent('#cl-date', 'change'); await p.click('[data-act="cl-calculer"]'); await p.waitForTimeout(700); return p.textContent('#cl-res .cl-card'); };
    await etape('sanction : statistiques de DFMM-8 retirées dans le match', async () => {
      await p.goto('http://localhost:8765/#admin-sanctions'); await p.waitForTimeout(600);
      await p.click('[data-act="sa2-nouvelle"]'); await p.waitForTimeout(400);
      await p.selectOption('#sn-m', '8'); await p.selectOption('#sn-cat', { index: 4 });
      if (await p.inputValue('#sn-type') !== 'retrait_statistiques') throw new Error('type proposé ' + await p.inputValue('#sn-type'));
      const mid = await p.evaluate(() => window.FAUSSE_BASE.matchs[0].id);
      await p.fill('#sn-mid', String(mid)); await p.fill('#sn-motif', 'Compte prêté');
      await p.click('#modal-f button:has-text("Appliquer")'); await p.waitForTimeout(600);
      const t = await p.textContent('#sa2-liste'); if (!/Statistiques d’un match retirées/.test(t) || !/DFMM-8/.test(t)) throw new Error(t.slice(0, 200));
      const c = await premierCl(); if (/Faux 8/.test(c.slice(0, 200)) && !/Faux 7/.test(c)) throw new Error(c.slice(0, 200));
      if (!/Faux 7/.test(c)) throw new Error('MOST Eliminator : ' + c.slice(0, 200));
    });
    await etape('sanction levée : DFMM-8 recompté', async () => {
      await p.goto('http://localhost:8765/#admin-sanctions'); await p.waitForTimeout(600);
      await p.click('[data-act="sa2-lever"]'); await p.fill('#sd-motif', 'Erreur'); await p.click('#modal-f button:has-text("Enregistrer")'); await p.waitForTimeout(600);
      if (!/Levée/.test(await p.textContent('#sa2-liste'))) throw new Error('pas levée');
      const c = await premierCl(); if (!/Faux 8/.test(c)) throw new Error('MOST Eliminator : ' + c.slice(0, 200));
      await p.goto('http://localhost:8765/#admin-matchs'); await p.waitForTimeout(600);
    });
    await etape('litige : match mis en attente → dossier ouvert', async () => {
      await p.click('[data-act="m-ouvrir"]'); await p.waitForTimeout(500);
      await p.fill('#e-motif', 'Vérification'); await p.click('#modal-f button:has-text("Repasser en brouillon")'); await p.waitForTimeout(600);
      await p.fill('#e-motif', 'Deux captures différentes'); await p.click('#modal-f button:has-text("Mettre en attente")'); await p.waitForTimeout(600);
      if (!/En attente/.test(await p.textContent('#modal-t'))) throw new Error(await p.textContent('#modal-t'));
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(300);
      await p.goto('http://localhost:8765/#admin-litiges'); await p.waitForTimeout(600);
      const t = await p.textContent('#li-liste'); if (!/n° \d+/.test(t) || !/En cours/.test(t)) throw new Error(t.slice(0, 200));
      if (!/Litiges1/.test((await p.textContent('#adm-tabs')).replace(/\s+/g, ''))) throw new Error('compteur ' + await p.textContent('#adm-tabs'));
    });
    await etape('litige : qualifier, convoquer, écrire', async () => {
      await p.click('[data-act="li-ouvrir"]'); await p.waitForTimeout(600);
      await p.check('input[name="li-q"][value="oui"]'); await p.fill('#li-faits', 'Scores différents'); await p.click('[data-act="li-qualifier"]'); await p.waitForTimeout(500);
      await p.selectOption('#li-mb', '1'); await p.selectOption('#li-role', 'responsable'); await p.click('[data-act="li-convoquer"]'); await p.waitForTimeout(500);
      await p.fill('#li-msg', 'Expliquez-moi la différence.'); await p.click('[data-act="li-ecrire"]'); await p.waitForTimeout(500);
      const t = await p.textContent('#modal-b');
      if (!/Responsable : DFMM-1/.test(t) || !/Expliquez-moi la différence/.test(t) || !/à confirmer avant/.test(t)) throw new Error(t.slice(0, 400));
    });
    await etape('litige : trancher (vraie capture), discussion fermée', async () => {
      await p.check('input[name="li-cap"]'); await p.check('input[name="li-dec"][value="capture_retenue"]'); await p.fill('#li-motif', 'Capture confirmée');
      await p.click('[data-act="li-trancher"]'); await p.waitForTimeout(800);
      const t = await p.textContent('#modal-b');
      if (!/Discussion fermée/.test(t) || !/Vraie capture retenue/.test(t)) throw new Error(t.slice(0, 400) + ' | ' + await p.textContent('#li-err'));
      if ((await p.evaluate(() => window.FAUSSE_BASE.matchs[0].statut)) !== 'valide') throw new Error('match non validé');
    });
    await etape('litige : synthèse validée, dossier archivé', async () => {
      await p.fill('#li-syn', 'La capture reçue était la bonne.'); await p.click('[data-act="li-synthese"]'); await p.waitForTimeout(700);
      const t = await p.textContent('#modal-b'); if (!/Synthèse validée/.test(t)) throw new Error(t.slice(-300));
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(400);
      if (!/Archivé/.test(await p.textContent('#li-liste'))) throw new Error('pas archivé');
      await p.goto('http://localhost:8765/#admin-matchs'); await p.waitForTimeout(600);
    });
    await etape('titres et lots : lots débloqués par la cagnotte (75 000 Ar = 2 lots), prévision d’attribution', async () => {
      // Dons confirmés de la saison active : 75 000 Ar → MOST Eliminator et MOST Medic débloqués (migration 0028).
      await p.evaluate(() => { const sa = window.FAUSSE_BASE.saisons.find(x => x.active);
        window.FAUSSE_BASE.contributions.push({ id: 7001, numero: 900, saison_id: sa.id, montant_confirme: 75000, statut: 'confirmee', hors_lots: false, anonyme: true, confirme_le: '2026-11-21T08:00:00Z' }); });
      await p.goto('http://localhost:8765/#admin-lots'); await p.waitForTimeout(800);
      if (!/Débloqué/.test(await p.textContent('#lo-c-most_elim')) || !/Débloqué/.test(await p.textContent('#lo-c-most_med')) || /Débloqué/.test(await p.textContent('#lo-c-most_ing'))) throw new Error('lots débloqués ' + (await p.textContent('#lo-liste')).slice(0, 300));
      if (await p.$('input[type="checkbox"][id^="lo-c-"]')) throw new Error('case « confirmé » encore présente');
      await p.fill('#lo-d-most_elim', 'Lot test : 10 000 Ar');
      await p.click('[data-act="lo-enregistrer"]'); await p.waitForTimeout(800);
      if (await p.inputValue('#lo-d-most_elim') !== 'Lot test : 10 000 Ar') throw new Error('lot non enregistré');
      const t = await p.textContent('#lo-attr');
      if (!/Prévision/.test(t) || !/Lot test : 10 000 Ar/.test(t) || !/Faux 8/.test(t)) throw new Error(t.slice(0, 400));
      if (!/au plus un lot \(1 lot\(s\) attribué/.test(t)) throw new Error('contrôle : ' + t.slice(-300));
      if (await p.$('[data-act="lo-attribuer"]')) throw new Error('bouton d’enregistrement visible sans classement final');
      await p.goto('http://localhost:8765/#admin-matchs'); await p.waitForTimeout(600);
    });
    await etape('hors concours : DFMM-8 déclaré depuis sa fiche, « HC » sans rang, lauréat d’aucun titre, aucun lot, publication et page publique', async () => {
      await p.goto('http://localhost:8765/#admin-membres'); await p.waitForTimeout(700);
      await p.evaluate(() => { const B = window.FAUSSE_BASE; B.membres_prives = B.membres_prives || []; if (!B.membres_prives.some(x => x.membre_id === 8)) B.membres_prives.push({ membre_id: 8, email: 'dfmm8@test.invalid' }); });
      await p.click('[data-act="fiche-ouvrir"][data-id="8"]'); await p.waitForTimeout(500);
      // Lien de nouveau mot de passe en un appui depuis la fiche (20/12/2026) : message Messenger prêt à copier.
      if (!await p.locator('[data-act="fiche-lien-mdp"]').count()) throw new Error('bouton « Lien de nouveau mot de passe » absent');
      await p.evaluate(() => { window.FAUX_INVOKE_AVANT = window.FAUX_INVOKE; window.FAUX_INVOKE = n => n === 'lien-reinitialisation' ? { data: { lien: 'https://exemple.invalid/?mdp=' + 'c'.repeat(56) }, error: null } : (window.FAUX_INVOKE_AVANT ? window.FAUX_INVOKE_AVANT(n) : { data: null, error: null }); });
      await p.click('[data-act="fiche-lien-mdp"]'); await p.waitForSelector('#fi-lien-mdp #l-lien');
      if (!/Appuie sur le lien[\s\S]*Enregistrer/.test(await p.inputValue('#l-lien'))) throw new Error('message Messenger incomplet');
      await p.evaluate(() => { window.FAUX_INVOKE = window.FAUX_INVOKE_AVANT; });
      // Bouton « Vérifier le pseudo » (migration 0091) : changement affiché dans la fiche, puis volsever muet.
      await p.evaluate(() => { const c = window.FAUSSE_BASE.comptes_jeu.find(x => x.membre_id === 8 && x.statut === 'actif'); window.PS_AVANT = c.pseudo; window.PS_REP = 'trouve';
        window.FAUX_INVOKE = (n, o) => { const id = o.body.verifier_pseudo_manuel; if (n !== 'pseudo-volsever' || id !== c.id) return { data: { erreur: 'mauvais appel' }, error: null };
          if (window.PS_REP !== 'trouve') return { data: { pseudo_manuel: { compte: id, resultat: window.PS_REP, avant: c.pseudo, apres: c.pseudo, change: false, attend_rotation: false } }, error: null };
          const avant = c.pseudo, ch = avant !== 'Essai¬Manuel'; c.pseudo = 'Essai¬Manuel';
          return { data: { pseudo_manuel: { compte: id, resultat: 'trouve', avant, apres: c.pseudo, change: ch, attend_rotation: true } }, error: null }; }; });
      const ps = async () => { await p.click('[data-act="fiche-pseudo"]'); await p.waitForTimeout(700); return p.textContent('[id^="fi-ps-"]'); };
      { const t = await ps(); if (!/mis à jour : .* → Essai¬Manuel.*rotation suivante/.test(t)) throw new Error('pseudo changé : ' + t); }
      if (!/Essai¬Manuel/.test(await p.textContent('.fi-compte')) || !/Essai¬Manuel/.test(await p.textContent('#mb2-liste'))) throw new Error('fiche ou liste pas à jour');
      if (process.env.CAP_PSEUDO) await p.screenshot({ path: process.env.CAP_PSEUDO });
      { const t = await ps(); if (!/aucun changement/.test(t)) throw new Error('pseudo identique : ' + t); }
      await p.evaluate(() => { window.PS_REP = 'quota'; });
      { const t = await ps(); if (!/non vérifié : limite d’appels atteinte/.test(t)) throw new Error('quota : ' + t); }
      if (await p.isDisabled('[data-act="fiche-pseudo"]')) throw new Error('bouton resté bloqué');
      await p.evaluate(() => { window.FAUSSE_BASE.comptes_jeu.find(x => x.membre_id === 8 && x.statut === 'actif').pseudo = window.PS_AVANT; window.FAUX_INVOKE = window.FAUX_INVOKE_AVANT; });
      await p.check('#fi-hc'); await p.click('[data-act="fiche-hc"]'); await p.waitForTimeout(300);
      if (!/motif est obligatoire/.test(await p.textContent('#fi-hc-err'))) throw new Error('motif non exigé');
      await p.fill('#fi-hc-motif', 'Administrateur joueur'); await p.click('[data-act="fiche-hc"]'); await p.waitForTimeout(600);
      if (!(await p.evaluate(() => window.FAUSSE_BASE.membres.find(m => m.id === 8).hors_concours === true))) throw new Error('statut non enregistré');
      if (!/Statut actuel : hors concours/.test(await p.textContent('#modal-b'))) throw new Error('fiche');
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(300);
      { const t = (await p.textContent('#mb2-liste')).replace(/\s+/g, ''); if (!/Faux8Horsconcours/.test(t)) throw new Error('liste des membres ' + t.slice(0, 300)); }
      // Le provisoire n° 1 (même coupure) est mis de côté pour pouvoir publier celui-ci, puis remis.
      await p.evaluate(() => { window.PUB_MISES_DE_COTE = window.FAUSSE_BASE.publications.splice(0); });
      await p.goto('http://localhost:8765/#admin-classements'); await p.waitForTimeout(600);
      await p.fill('#cl-date', '2026-11-22'); await p.dispatchEvent('#cl-date', 'change'); await p.click('[data-act="cl-calculer"]'); await p.waitForTimeout(800);
      const r = await p.evaluate(() => ({ kpi: document.querySelector('#cl-res .kpis').textContent, chk: document.querySelector('#cl-res .chk').textContent,
        hc: Array.from(document.querySelectorAll('#cl-res tr.hc')).map(tr => tr.textContent), lead: Array.from(document.querySelectorAll('#cl-res tr.lead1')).map(tr => tr.textContent) }));
      if (!/7 \+ 1 HC/.test(r.kpi) || !/hors concours/.test(r.kpi)) throw new Error('kpi ' + r.kpi);
      if (!r.hc.length || !r.hc.every(t => /^HCFaux8/.test(t.replace(/\s+/g, '')))) throw new Error('lignes HC ' + r.hc.join(' | ').slice(0, 200));
      if (!r.lead.length || r.lead.some(t => /Faux 8/.test(t))) throw new Error('DFMM-8 lauréat');
      if (!/lauréat d’aucun titre/.test(r.chk) || !/Calculés sans les joueurs hors concours/.test(r.chk)) throw new Error('contrôle ' + r.chk.slice(-300));
      await p.click('[data-act="cl-facebook"]'); await p.waitForTimeout(300);
      if (/Faux 8/.test(await p.inputValue('#cp-txt'))) throw new Error('Facebook cite DFMM-8');
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(200);
      await p.screenshot({ path: path.join(ICI, 'apercu-hors-concours.png'), fullPage: false });
      // Joueur hors concours jamais relu chez volsever ; volsever muet ici : publication permise avec un avertissement.
      await p.evaluate(() => { window.APPELS = []; }); await p.click('[data-act="cl-pseudos"]'); await p.waitForTimeout(800);
      if (await p.evaluate(() => window.APPELS.some(a => a[0] === 'fonction:pseudo-volsever' && a[1].verifier_pseudo_classement === 18))) throw new Error('HC relu chez volsever');
      if (await p.isDisabled('[data-act="cl-publier"]')) throw new Error('bouton bloqué après vérification ' + (await p.textContent('#cl-res .chk')).slice(-300));
      for (const c of ['#cl-v1', '#cl-v2', '#cl-v3']) await p.check(c);
      await p.click('[data-act="cl-publier"]'); await p.waitForTimeout(800);
      const pc = await p.evaluate(() => { const x = window.FAUSSE_BASE.publications[0]; if (!x) return null; window.PUB_HC = x.id;
        return { nb_hc: x.contenu.nb_hc, nb: x.contenu.nb_joueurs, hc: x.contenu.categories.flatMap(c => c.lignes.filter(l => l.hc).map(l => l.mat + ':' + l.rang)), laur: x.contenu.categories.flatMap(c => c.laureats.map(l => l.mat)) }; });
      if (!pc || pc.nb_hc !== 1 || pc.nb !== 7 || !pc.hc.length || pc.hc.some(h => h !== 'DFMM-8:null') || pc.laur.includes('DFMM-8')) throw new Error('publication ' + JSON.stringify(pc).slice(0, 300));
      // Lots (prévision) : jamais pour DFMM-8.
      await p.goto('http://localhost:8765/#admin-lots'); await p.waitForTimeout(800);
      const benef = await p.$$eval('#lo-attr tbody tr', l => l.map(tr => tr.children[4].textContent));
      if (!benef.some(t => /Faux/.test(t)) || benef.some(t => /Faux 8/.test(t))) throw new Error('lots ' + benef.join(' | '));
      // Page publique.
      await p.goto('http://localhost:8765/#classements'); await p.waitForTimeout(900);
      const pub = await p.evaluate(() => ({ meta: document.getElementById('cl-meta').textContent, hc: document.querySelectorAll('#cl-body .rk.hc').length, lead: Array.from(document.querySelectorAll('#cl-body tr.lead1')).map(tr => tr.textContent).join('|') }));
      if (!/7 joueur\(s\) classé\(s\) \+ 1 hors concours/.test(pub.meta) || !pub.hc || /Faux 8/.test(pub.lead)) throw new Error(JSON.stringify(pub).slice(0, 300));
      await p.screenshot({ path: path.join(ICI, 'classements-hors-concours.png'), fullPage: false });
      // Ancienne publication sans « hc » : même affichage que l'étape « page publique : classement visible » (et test node).
      await p.evaluate(() => { window.FAUSSE_BASE.membres.find(x => x.id === 8).hors_concours = false; window.FAUSSE_BASE.publications = window.PUB_MISES_DE_COTE; });
    });
    await etape('actualités : publier, visible sur l’accueil, retirer', async () => {
      await p.goto('http://localhost:8765/#admin-actualites'); await p.waitForTimeout(600);
      await p.click('[data-act="ac-publier"]'); await p.waitForTimeout(200);
      if (await p.evaluate(() => window.FAUSSE_BASE.actualites.length)) throw new Error('publiée sans titre');
      await p.fill('#ac-titre', 'Bienvenue dans Aurora'); await p.fill('#ac-texte', 'Premier classement provisoire le 29/11.');
      await p.click('[data-act="ac-publier"]'); await p.waitForTimeout(600);
      if (!/En ligne/.test(await p.textContent('#ac-liste'))) throw new Error(await p.textContent('#ac-liste'));
      await p.goto('http://localhost:8765/#accueil'); await p.waitForTimeout(700);
      if (await p.isHidden('#home-actus-band') || !/Bienvenue dans Aurora/.test(await p.textContent('#home-actus'))) throw new Error('pas sur l’accueil');
      await p.goto('http://localhost:8765/#admin-actualites'); await p.waitForTimeout(600);
      await p.click('[data-act="ac-retirer"]'); await p.waitForTimeout(600);
      if (!/Retirée/.test(await p.textContent('#ac-liste'))) throw new Error('non retirée');
      await p.goto('http://localhost:8765/#accueil'); await p.waitForTimeout(700);
      if (!(await p.isHidden('#home-actus-band'))) throw new Error('actualité retirée encore visible');
    });
    await etape('messages : compteur, lecture, réponse de Katana', async () => {
      await p.goto('http://localhost:8765/#admin-messages'); await p.waitForTimeout(800);
      if (!/Messages1/.test((await p.textContent('#adm-tabs')).replace(/\s+/g, ''))) throw new Error('compteur ' + await p.textContent('#adm-tabs'));
      if (!/DFMM-2 Faux 2/.test(await p.textContent('#ms-liste'))) throw new Error(await p.textContent('#ms-liste'));
      await p.click('[data-act="ms-ouvrir"]'); await p.waitForTimeout(600);
      if (!/Bonjour Katana, une question/.test(await p.textContent('#modal-b'))) throw new Error(await p.textContent('#modal-b'));
      await p.fill('#ms-rep', 'Bonjour, je regarde.'); await p.click('#modal-f button:has-text("Envoyer")'); await p.waitForTimeout(700);
      if (!/Bonjour, je regarde/.test(await p.textContent('#modal-b'))) throw new Error('réponse absente');
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(600);
      if (/Messages1/.test((await p.textContent('#adm-tabs')).replace(/\s+/g, ''))) throw new Error('compteur non remis à zéro');
      await p.goto('http://localhost:8765/#admin-matchs'); await p.waitForTimeout(600);
    });
    await etape('repasser en brouillon (motif obligatoire)', async () => {
      await p.click('[data-act="m-ouvrir"]'); await p.waitForTimeout(500);
      await p.click('#modal-f button:has-text("Repasser en brouillon")'); await p.waitForTimeout(200);
      if (!/motif/i.test(await p.textContent('#ed-err'))) throw new Error('pas de message');
      await p.fill('#e-motif', 'Essai'); await p.click('#modal-f button:has-text("Repasser en brouillon")'); await p.waitForTimeout(600);
      if (!/Brouillon/.test(await p.textContent('#modal-t'))) throw new Error(await p.textContent('#modal-t'));
    });
    await etape('matchs libres : créneaux, demande retenue acceptée', async () => {
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(300);
      await p.evaluate(() => {
        const DB = window.FAUSSE_BASE, s = DB.saisons[0].id;
        DB.creneaux = [
          { id: 700, saison_id: s, organisateur_id: 1, resp_haavk_id: 1, resp_gti_id: 2, debut: '2026-11-21T12:00:00Z', statut: 'annonce', vu_le: null },
          { id: 701, saison_id: s, organisateur_id: 4, resp_haavk_id: 4, resp_gti_id: 3, debut: '2026-11-23T12:00:00Z', statut: 'retenu', retenu_motif: 'Matricule non autorisé : responsable GTI DFMM-3', carte_prevue: 'Le Mog', vu_le: null }];
        DB.matchs.push({ id: 710, saison_id: s, type: 'libre', demarrage: false, statut: 'brouillon', creneau_id: 700, fin: null, cree_le: '2026-11-20T10:00:00Z' });
        DB.captures.push({ id: 720, match_id: 710, chemin: '710/m1-1.jpg', envoyee_le: '2026-11-21T12:50:00Z', statut: 'recue', envoyeur_id: 1, partie: 'unique' },
                         { id: 721, match_id: 710, chemin: '710/m2-1.jpg', envoyee_le: '2026-11-21T13:20:00Z', statut: 'recue', envoyeur_id: 2, partie: 'unique' });
      });
      await p.goto('http://localhost:8765/#admin-creneaux'); await p.waitForTimeout(900);
      const t = await p.textContent('#cr-liste');
      if (!/L-700/.test(t) || !/En attente de l’administration/.test(t) || !/responsable GTI DFMM-3/.test(t) || !/carte prévue : Le Mog/.test(t)) throw new Error(t.slice(0, 300));
      if ((await p.evaluate(() => window.FAUSSE_BASE.creneaux[0].vu_le)) === null) throw new Error('alerte non marquée vue');
      await p.click('[data-act="cr-decider"][data-d="accepter"]'); await p.waitForTimeout(700);
      if ((await p.evaluate(() => window.FAUSSE_BASE.creneaux[1].statut)) !== 'annonce') throw new Error('non acceptée');
    });
    await etape('match libre annulé : bouton « Supprimer les captures » (fichiers retirés, captures écartées)', async () => {
      await p.evaluate(() => {
        const DB = window.FAUSSE_BASE, s = DB.saisons[0].id;
        DB.creneaux.push({ id: 702, saison_id: s, organisateur_id: 1, resp_haavk_id: 1, resp_gti_id: 2, debut: '2026-11-19T12:00:00Z', statut: 'annule', carte_prevue: 'Faille', vu_le: '2026-11-19T10:00:00Z' });
        DB.matchs.push({ id: 711, saison_id: s, type: 'libre', demarrage: false, statut: 'annule', creneau_id: 702, fin: null, cree_le: '2026-11-19T10:00:00Z' });
        DB.captures.push({ id: 730, match_id: 711, chemin: '711/a.jpg', envoyee_le: '2026-11-19T12:50:00Z', statut: 'recue', envoyeur_id: 1, partie: 'unique' },
                         { id: 731, match_id: 711, chemin: '711/b.jpg', envoyee_le: '2026-11-19T12:55:00Z', statut: 'annulee', envoyeur_id: 2, partie: 'unique' });
      });
      await p.goto('http://localhost:8765/#admin-membres'); await p.waitForTimeout(500);
      await p.goto('http://localhost:8765/#admin-creneaux'); await p.waitForTimeout(900);
      if (await p.$('[data-act="cr-suppr-captures"][data-id="710"]')) throw new Error('bouton sur un match non annulé');
      const bt = await p.$('[data-act="cr-suppr-captures"][data-id="711"]');
      if (!bt || !/\(1\)/.test(await bt.textContent())) throw new Error('bouton absent ou mauvais nombre');
      await bt.click(); await p.waitForTimeout(700);
      const st = await p.evaluate(() => window.FAUSSE_BASE.captures.filter(c => c.match_id === 711).map(c => c.statut).join(','));
      if (st !== 'ecartee,annulee') throw new Error(st);
      if (await p.$('[data-act="cr-suppr-captures"][data-id="711"]')) throw new Error('bouton encore affiché');
    });
    await etape('données personnelles : lien en bas de page vers le chapitre 13 du règlement', async () => {
      await p.click('footer [data-act="voir-donnees"]'); await p.waitForTimeout(600);
      if (!(await p.evaluate(() => location.hash === '#reglement' && !document.querySelector('[data-view="reglement"]').hidden))) throw new Error('règlement non ouvert');
      const t = await p.textContent('#r-donnees');
      if (!/13Données personnelles/.test(t) || !/sans limite de durée/.test(t) || !/claude\.ai/.test(t) || !/Demander l’effacement/.test(t)) throw new Error(t.slice(0, 200));
      const y = await p.evaluate(() => document.getElementById('r-donnees').getBoundingClientRect().top);
      if (y < -5 || y > 200) throw new Error('chapitre non montré (position ' + y + ')');
      if (!(await p.$('#toc [data-goto="r-donnees"]'))) throw new Error('absent du sommaire');
    });
    await etape('match libre : carte prévue (liste du réglage, changement par Katana, déclaration par un membre)', async () => {
      await p.goto('http://localhost:8765/#admin-creneaux'); await p.waitForTimeout(900);
      const opts = await p.$$eval('#cr-c-701 option', o => o.map(x => x.value));
      if (opts.length !== 13 || opts.indexOf('Port Zénith') < 0 || opts.indexOf("Canal d'Akh") >= 0) throw new Error(opts.join(', '));
      await p.click('details:has(#cr-c-701) summary'); await p.selectOption('#cr-c-701', 'Seuil', { timeout: 3000 }); await p.click('[data-act="cr-carte"][data-id="701"]'); await p.waitForTimeout(600);
      if ((await p.evaluate(() => window.FAUSSE_BASE.creneaux[1].carte_prevue)) !== 'Seuil') throw new Error('carte non changée');
      if (!/carte prévue : Seuil/.test(await p.textContent('#cr-liste'))) throw new Error('carte non affichée');
      // Formulaire de Mon compte, dans une autre fenêtre où un membre est connecté (faux-membre) : carte prévue obligatoire, puis changement.
      const c2 = await b.newContext();
      await c2.addInitScript(() => {
        localStorage.setItem('faux-membre', '1'); window.FAUX_MOI = 4; let v;
        // La fausse base de cette fenêtre : matchs libres ouverts, le membre DFMM-4 connecté, DFMM-3 responsable GTI.
        Object.defineProperty(window, 'FAUSSE_BASE', { configurable: true, get: () => v, set: x => {
          x.parametres.forEach(r => { if (r.cle === 'matchs_libres_ouverts') r.valeur = true; });
          x.membres.push({ id: 4, matricule: 4, nom_gamer: 'Faux 4', statut: 'actif', user_id: 'admin-faux' }, { id: 3, matricule: 3, nom_gamer: 'Faux 3', statut: 'actif' });
          x.saisons.push({ id: 1, nom: 'Aurora', active: true }); x.creneaux = []; v = x; } });
      });
      const q = await c2.newPage(); q.on('pageerror', e => erreurs.push('page (membre) : ' + e.message));
      await q.goto('http://localhost:8765/#compte-matchs-libres'); await q.waitForTimeout(1200);
      if (!(await q.$('#ml-carte'))) throw new Error('formulaire absent : ' + ((await q.textContent('main')) || '').replace(/\s+/g, ' ').slice(0, 400));
      await q.click('#mes-matchs-libres details[data-brouillon="match-libre"] summary');
      await q.fill('#ml-debut', '2027-01-10T18:00'); await q.fill('#ml-g', '3');
      await q.click('[data-act="ml-declarer"]'); await q.waitForTimeout(400);
      if (await q.evaluate(() => window.FAUSSE_BASE.creneaux.length) !== 0) throw new Error('déclaré sans carte prévue');
      await q.selectOption('#ml-carte', 'Colisée'); await q.click('[data-act="ml-declarer"]'); await q.waitForTimeout(600);
      const cr = await q.evaluate(() => window.FAUSSE_BASE.creneaux[0]);
      if (!cr || cr.carte_prevue !== 'Colisée' || cr.organisateur_id !== 4 || cr.resp_gti_id !== 3) throw new Error(JSON.stringify(cr));
      if (!/carte prévue : Colisée/.test(await q.textContent('#mes-matchs-libres'))) throw new Error((await q.textContent('#mes-matchs-libres')).slice(0, 300));
      await q.selectOption('#ml-c-' + cr.id, 'Faille'); await q.click('[data-act="ml-carte"][data-id="' + cr.id + '"]'); await q.waitForTimeout(600);
      if ((await q.evaluate(() => window.FAUSSE_BASE.creneaux[0].carte_prevue)) !== 'Faille') throw new Error('changement par l’organisateur');
      await q.screenshot({ path: path.join(ICI, 'match-libre-carte-prevue.png'), fullPage: true });
      await c2.close();
    });
    await etape('cartes disponibles : une carte décochée disparaît des choix, avertissements et message avec le motif (migration 0030)', async () => {
      await p.goto('http://localhost:8765/#admin-parametres'); await p.waitForTimeout(900);
      const n = await p.$$eval('#cartes-dispo input[data-carte]', l => l.length);
      if (n !== 12 || await p.$('#p-cartes_indisponibles') || await p.$('#p-cartes_indisponibles_motif')) throw new Error(n + ' case(s) ou réglage en double');
      if (await p.isVisible('#cartes-dispo input[data-carte="Seuil"]')) throw new Error('tableau des cartes ouvert sans clic');
      if (!/Cartes disponibles \(12 disponibles sur 12\) Ouvrir/.test((await p.textContent('#cartes-dispo summary')).replace(/\s+/g, ' ').replace('Fermer', '').trim())) throw new Error(await p.textContent('#cartes-dispo summary'));
      await p.click('#cartes-dispo summary');
      await p.uncheck('#cartes-dispo input[data-carte="Seuil"]'); await p.fill('#cd-motif', 'Le jeu bug : certaines cartes ne démarrent pas.');
      await p.click('[data-act="cartes-enregistrer"]'); await p.waitForTimeout(600);
      const pr = await p.evaluate(() => window.FAUSSE_BASE.parametres.filter(x => x.cle.startsWith('cartes_indisponibles')).map(x => x.cle + '=' + x.valeur).join(' | '));
      if (pr !== 'cartes_indisponibles=Seuil | cartes_indisponibles_motif=Le jeu bug : certaines cartes ne démarrent pas.') throw new Error(pr);
      await p.goto('http://localhost:8765/#admin-creneaux'); await p.waitForTimeout(900);
      if (!/La carte prévue \(Seuil\) est indisponible pour le moment : l’organisateur a reçu une notification/.test(await p.textContent('#cr-liste'))) throw new Error('avertissement absent');
      const o = await p.$$eval('#cr-c-701 option', l => l.map(x => x.textContent));
      if (o.length !== 13 || o.indexOf('Seuil (indisponible)') !== 1 || o.filter(x => /Seuil/.test(x)).length !== 1) throw new Error(o.join(', '));
      const autre = await p.$$eval('#cr-c-702 option', l => l.map(x => x.value)).catch(() => null);
      if (autre && autre.indexOf('Seuil') >= 0) throw new Error('Seuil proposé sur un autre match');
      await p.goto('http://localhost:8765/#evenements'); await p.waitForTimeout(900);
      if (!/Certaines cartes sont indisponibles pour le moment : Seuil\. Motif : Le jeu bug/.test(await p.textContent('#ev-ligue'))) throw new Error('message absent : ' + (await p.textContent('#ev-ligue')).slice(0, 200));
      await p.goto('http://localhost:8765/#reglement'); await p.waitForTimeout(400);
      if (!/sautée dans la rotation.*Certaines cartes sont indisponibles pour le moment : Seuil/.test(await p.textContent('[data-view="reglement"]'))) throw new Error('règlement');
      await p.goto('http://localhost:8765/#admin-parametres'); await p.waitForTimeout(900);
      if (!/11 disponibles sur 12/.test(await p.textContent('#cd-resume'))) throw new Error(await p.textContent('#cd-resume'));
      await p.click('#cartes-dispo summary');
      if (await p.isChecked('#cartes-dispo input[data-carte="Seuil"]')) throw new Error('case non gardée');
      await p.check('#cartes-dispo input[data-carte="Seuil"]'); await p.fill('#cd-motif', ''); await p.click('[data-act="cartes-enregistrer"]'); await p.waitForTimeout(600);
      if ((await p.evaluate(() => window.FAUSSE_BASE.parametres.find(x => x.cle === 'cartes_indisponibles').valeur)) !== '') throw new Error('non remis');
      await p.goto('http://localhost:8765/#evenements'); await p.waitForTimeout(900);
      if (/indisponibles pour le moment/.test(await p.textContent('#ev-ligue'))) throw new Error('message resté');
      await p.goto('http://localhost:8765/#admin-creneaux'); await p.waitForTimeout(900);   // page attendue par l'étape suivante
    });
    await etape('Mon compte de Katana (administrateur relié à DFMM-6, hors concours) : dossier filtré, sans démarches ni effacement, matchs libres', async () => {
      // Décision de Katana du 29/11/2026 (étape G, choix A). Fenêtre où l'administrateur est connecté (pas de faux-membre).
      const c3 = await b.newContext();
      await c3.addInitScript(() => {
        window.FAUX_MOI = 6; let v;
        Object.defineProperty(window, 'FAUSSE_BASE', { configurable: true, get: () => v, set: x => {
          x.parametres.forEach(r => { if (r.cle === 'matchs_libres_ouverts') r.valeur = true; });
          const k = x.membres.find(m => m.id === 6); k.user_id = 'admin-faux'; k.hors_concours = true;
          x.notifications.push({ id: 961, membre_id: 6, texte: 'Match M-5 validé (DFMM-6)', lu: false, cree_le: '2026-11-21T12:00:00Z' },
            { id: 962, membre_id: 2, texte: 'Notification d’un autre membre', lu: false, cree_le: '2026-11-21T12:00:00Z' });
          x.demandes.push({ id: 963, membre_id: 2, type: 'compte2', statut: 'en_attente', details: {}, cree_le: '2026-11-21T12:00:00Z' });
          x.saisons.push({ id: 1, nom: 'Aurora', active: true }); x.creneaux = []; v = x; } });
      });
      const q = await c3.newPage(); q.on('pageerror', e => erreurs.push('page (Katana, Mon compte) : ' + e.message));
      await q.goto('http://localhost:8765/#compte'); await q.waitForTimeout(1200);
      if (await q.isHidden('#nav-admin')) throw new Error('menu Administration absent');
      const t = (await q.textContent('#mon-dossier')) || '';
      if (!/DFMM-6/.test(t) || !/Hors concours/.test(t)) throw new Error('dossier : ' + t.replace(/\s+/g, ' ').slice(0, 300));
      if (/Mes démarches|Mes demandes|Messages avec l’administration|Notification d’un autre membre/.test(t)) throw new Error('partie à cacher affichée : ' + t.replace(/\s+/g, ' ').slice(0, 400));
      if (await q.$('[data-act="moi-effacement"], [data-act="moi-retrait"], [data-act="moi-compte2"], [data-act="moi-pseudo"], #mes-messages, #mes-sanctions, #mes-convocations')) throw new Error('bouton ou partie à cacher présent');
      // Refonte du 06/12/2026 : fiche dans « Mes informations », notifications dans leur propre écran.
      await q.goto('http://localhost:8765/#compte-infos'); await q.waitForTimeout(900);
      if (!/Mon dossier/.test(await q.textContent('#mon-dossier')) || await q.$('[data-act="moi-effacement"]')) throw new Error('Mes informations : ' + (await q.textContent('#mon-dossier')).slice(0, 300));
      await q.goto('http://localhost:8765/#compte-notifs'); await q.waitForTimeout(900);
      if (!/Match M-5 validé/.test(await q.textContent('#mon-dossier')) || /autre membre/.test(await q.textContent('#mon-dossier'))) throw new Error('notification de DFMM-6 absente');
      if ((await q.textContent('#nav-compte .cpt').catch(() => '')) !== '1') throw new Error('pastille : ' + (await q.textContent('#nav-compte')));
      await q.click('[data-act="notif-lues"]'); await q.waitForTimeout(500);
      const lus = await q.evaluate(() => window.FAUSSE_BASE.notifications.filter(n => n.id === 961 || n.id === 962).map(n => n.lu));
      if (lus[0] !== true || lus[1] !== false) throw new Error('« Tout marquer comme lu » : ' + JSON.stringify(lus));
      if (await q.$('#nav-compte .cpt')) throw new Error('pastille restée après lecture');
      await q.goto('http://localhost:8765/#compte-matchs-libres'); await q.waitForTimeout(1200);
      if (!(await q.$('#ml-carte'))) throw new Error('formulaire de match libre absent');
      await q.click('#mes-matchs-libres details[data-brouillon="match-libre"] summary');
      if ((await q.inputValue('#ml-h')) !== '6') throw new Error('responsable HAAVK proposé : ' + (await q.inputValue('#ml-h')));
      await q.fill('#ml-debut', '2027-01-10T18:00'); await q.fill('#ml-g', '3'); await q.selectOption('#ml-carte', 'Colisée');
      await q.click('[data-act="ml-declarer"]'); await q.waitForTimeout(600);
      const cr = await q.evaluate(() => window.FAUSSE_BASE.creneaux[0]);
      if (!cr || cr.organisateur_id !== 6 || cr.resp_haavk_id !== 6 || cr.resp_gti_id !== 3) throw new Error(JSON.stringify(cr));
      await q.screenshot({ path: path.join(ICI, 'mon-compte-katana.png'), fullPage: true });
      await c3.close();
    });
    await etape('match libre : capture en retard signalée, retard accepté', async () => {
      await p.click('#cr-liste .card-l:has-text("L-700") [data-act="m-ouvrir"]'); await p.waitForTimeout(800);
      if (!/Match libre M-710/.test(await p.textContent('#modal-t')) || !/Match libre L-700/.test(await p.textContent('#modal-b'))) throw new Error(await p.textContent('#modal-t'));
      await p.fill('#e-fin', '2026-11-21T15:45'); await p.dispatchEvent('#e-fin', 'change'); await p.waitForTimeout(500);
      const t = await p.textContent('#ed-thumbs');
      if (!/DFMM-2 Faux 2 \(responsable GTI\)/.test(t) || !/35 min après la fin/.test(t) || !/sera rejetée à la validation/.test(t)) throw new Error(t);
      global.REPONSE_PROMPT = 'Coupure réseau, vidéo reçue';
      await p.click('[data-act="ed-retard"]'); await p.waitForTimeout(600); global.REPONSE_PROMPT = '';
      if (!/retard accepté : Coupure réseau/.test(await p.textContent('#ed-thumbs'))) throw new Error('retard non accepté');
    });
    await etape('match libre : lectures différentes → attente proposée ; identiques → une seule gardée', async () => {
      const lec = (carte, elim) => JSON.stringify({ carte, mode: 'Conquête', fin: '2026-11-21T15:45', vainqueur: 'HAAVK', lisible: true, lignes: [
        { faction: 'HAAVK', pseudo: 'PKL¬Un', score: 1000, elim, morts: 2, assist: 1, med: 0, ing: 0, obj: 3, tac: 1 },
        { faction: 'GTI', pseudo: 'Joueur2', score: 900, elim: 4, morts: 3, assist: 0, med: 0, ing: 0, obj: 2, tac: 0 }] });
      await p.fill('#lec-1', lec('Faille', 5)); await p.fill('#lec-2', lec('Faille', 6));
      await p.click('[data-act="ed-comparer"]'); await p.waitForTimeout(600);
      let t = await p.textContent('#ed-conc');
      if (!/Captures différentes/.test(t) || !/PKL¬Un : Élim\. 5 \/ 6/.test(t)) throw new Error(t.slice(0, 300));
      await p.fill('#lec-2', lec('Faille', 5)); await p.click('[data-act="ed-comparer"]'); await p.waitForTimeout(600);
      t = await p.textContent('#ed-conc'); if (!/Captures concordantes/.test(t)) throw new Error(t.slice(0, 300));
      await p.click('[data-act="ed-garder"]'); await p.waitForTimeout(800);
      const st = await p.evaluate(() => window.FAUSSE_BASE.captures.filter(c => c.match_id === 710).map(c => c.statut).join(','));
      if (st !== 'recue,ecartee') throw new Error(st);
      if ((await p.$$('#ed-table tbody tr')).length !== 2) throw new Error('lignes : ' + (await p.$$('#ed-table tbody tr')).length);
      if (!(await p.evaluate(() => window.FAUSSE_BASE.captures.find(c => c.id === 720).lecture))) throw new Error('lecture non gardée');
    });
    await etape('inscriptions : vérifications automatiques, code Messenger obligatoire, revérifier', async () => {
      await p.evaluate(() => {
        const DB = window.FAUSSE_BASE;
        DB.membres.push({ id: 50, matricule: null, nom_gamer: 'Faux Candidat', statut: 'en_attente', cree_le: '2026-11-22T05:00:00Z' },
                        { id: 51, matricule: null, nom_gamer: 'Faux Muet', statut: 'en_attente', cree_le: '2026-11-22T05:30:00Z' });
        DB.comptes_jeu.push({ id: 60, membre_id: 50, uid: '9914050', pseudo: 'PKL¬Officiel', statut: 'en_pause' }, { id: 61, membre_id: 51, uid: '9914051', pseudo: 'Muet', statut: 'en_pause' });
        DB.membres_prives.push({ membre_id: 50, nom_reel: 'Faux', email: 'c50@test.invalid', facebook: 'facebook.com/faux50', residence: 'Madagascar', province: 'Antananarivo', zone: 'Périphérie', comprend_mg: true, code_messenger: 'UV-ABC234',
          verifications: { volsever: { resultat: 'trouve', pseudo_declare: 'PKL Officiel', pseudo_officiel: 'PKL¬Officiel', le: '2026-11-22T05:00:00Z' }, email: { resultat: 'ok', le: '2026-11-22T05:00:00Z' } } },
          { membre_id: 51, nom_reel: 'Faux', email: 'c51@test.invalid', facebook: 'facebook.com/faux51', residence: 'Madagascar', province: 'Antananarivo', zone: 'Périphérie', comprend_mg: true, code_messenger: 'UV-XYZ789',
          verifications: { volsever: { resultat: 'delai', pseudo_declare: 'Muet', le: '2026-11-22T05:30:00Z' }, email: { resultat: 'non_verifie', le: '2026-11-22T05:30:00Z' } } });
        window.FAUX_INVOKE = (n, o) => {
          if (n !== 'pseudo-volsever' || !o.body.reverifier_inscription) return { data: null, error: null };
          const pr = DB.membres_prives.find(x => x.membre_id === o.body.reverifier_inscription);
          pr.verifications = Object.assign({}, pr.verifications, { volsever: { resultat: 'trouve', pseudo_declare: 'Muet', pseudo_officiel: 'Muet', le: new Date().toISOString(), reverifie: true } });
          return { data: { verification: pr.verifications.volsever }, error: null };
        };
      });
      if (await p.isVisible('#modal-f button:has-text("Fermer")')) { await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(300); }
      await p.goto('http://localhost:8765/#admin-inscriptions'); await p.waitForTimeout(900);
      const carte = n => p.locator('#ins-liste .card-l', { hasText: n });
      let t = await carte('Faux Candidat').textContent();
      if (!/Pseudo différent/.test(t) || !/officiel « PKL¬Officiel »/.test(t) || !/reçoit des e-mails/.test(t) || !/UV-ABC234/.test(t)) throw new Error(t.slice(0, 400));
      if (await carte('Faux Candidat').locator('[data-act="ins-reverifier"]').count()) throw new Error('Revérifier affiché pour un UID trouvé');
      t = await carte('Faux Muet').textContent();
      if (!/n’a pas répondu à temps/.test(t) || !/domaine non vérifié/.test(t)) throw new Error(t.slice(0, 400));
      // Dossiers repliés : le détail s’ouvre au clic, pastilles visibles sans ouvrir
      if (await p.locator('#ins-liste details.ins-dossier[open]').count()) throw new Error('dossier ouvert d’office');
      if (!/Pseudo différent/.test(await carte('Faux Candidat').locator('summary').textContent())) throw new Error('pastille absente');
      await p.click('#ins-liste details[data-id="50"] > summary'); await p.waitForTimeout(200);
      if (!(await p.isVisible('[data-act="ins-decider"][data-id="50"]'))) throw new Error('dossier non ouvert au clic');
      // Approbation sans le code Messenger : refusée
      await p.evaluate(() => { document.querySelector('input[name="dec-50"][value="approuver"]').checked = true; ['vc-50', 'vo-50'].forEach(i => { document.getElementById(i).checked = true; }); });
      await p.click('[data-act="ins-decider"][data-id="50"]'); await p.waitForTimeout(300);
      if (!/trois vérifications/.test(await p.textContent('#er-50'))) throw new Error(await p.textContent('#er-50'));
      const nbDec = await p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'decider_inscription').length);
      if (nbDec) throw new Error('décision envoyée sans le code');
      // Revérifier le candidat muet
      await carte('Faux Muet').locator('summary').click(); await p.waitForTimeout(200);
      await carte('Faux Muet').locator('[data-act="ins-reverifier"]').click(); await p.waitForTimeout(900);
      if (!(await p.isVisible('[data-act="ins-decider"][data-id="51"]'))) throw new Error('dossier refermé après Revérifier');
      t = await carte('Faux Muet').textContent();
      if (!/UID et pseudo confirmés/.test(t)) throw new Error(t.slice(0, 400));
      const appel = await p.evaluate(() => (window.APPELS || []).find(a => a[0] === 'fonction:pseudo-volsever' && a[1] && a[1].reverifier_inscription != null));
      if (!appel || appel[1].reverifier_inscription !== 51) throw new Error(JSON.stringify(appel));
      await p.screenshot({ path: path.join(ICI, 'inscriptions.png'), fullPage: false });
    });
    await etape('calendrier : dates, code de la salle, report puis rétablissement', async () => {
      await p.goto('http://localhost:8765/#admin-calendrier'); await p.waitForTimeout(900);
      const t = await p.textContent('#cal-liste');
      if (!/mercredi 25 novembre 2026 à 16 h 05/.test(t) || !/Carte : Ascension/.test(t) || !/samedi 28 novembre 2026/.test(t)) throw new Error(t.slice(0, 300));
      await p.fill('#cal-code-800', '4242'); await p.fill('#cal-mdp-800', 'uv'); await p.click('[data-act="cal-salle"][data-id="800"]'); await p.waitForTimeout(500);
      const sa = await p.evaluate(() => JSON.stringify(window.FAUSSE_BASE.salles.map(x => [x.jour_id, x.code, x.mot_de_passe])));
      if (sa !== '[[800,"4242","uv"]]') throw new Error(sa);
      global.REPONSE_PROMPT = '';
      await p.click('[data-act="cal-decider"][data-d="reporter"][data-id="801"]'); await p.waitForTimeout(600);
      let c = await p.evaluate(() => window.FAUSSE_BASE.jours_match.map(j => j.statut + ' ' + j.carte).join(' | '));
      if (c !== 'prevu Ascension | reporte Ligne de tranchées | prevu Ligne de tranchées | prevu Accident de train') throw new Error(c);
      if (!/Carte manquante/.test(await p.textContent('#cal-liste'))) throw new Error('motif absent');
      await p.click('[data-act="cal-decider"][data-d="retablir"][data-id="801"]'); await p.waitForTimeout(600);
      c = await p.evaluate(() => window.FAUSSE_BASE.jours_match.map(j => j.carte).join(' | '));
      if (c !== "Ascension | Ligne de tranchées | Accident de train | Canal d'Akh") throw new Error(c);
    });
    await etape('calendrier : « Saisir ce match » reprend la carte et le début annoncé', async () => {
      await p.click('[data-act="cal-saisir"][data-id="800"]'); await p.waitForTimeout(700);
      if (await p.inputValue('#e-debut') !== '2026-11-25T16:05' || await p.inputValue('#e-carte') !== 'Ascension') throw new Error(await p.inputValue('#e-debut') + ' ' + await p.inputValue('#e-carte'));
      if (!/Match du calendrier/.test(await p.textContent('#modal-b'))) throw new Error('note absente');
      await p.click('#modal-f button:has-text("Enregistrer")'); await p.waitForTimeout(500);
      const m = await p.evaluate(() => { const x = window.FAUSSE_BASE.matchs.find(m => m.jour_id === 800); return x ? x.carte + ' ' + x.debut_annonce : 'aucun'; });
      if (m !== 'Ascension 2026-11-25T16:05:00+03:00') throw new Error(m);
      await p.click('#modal-f button:has-text("Fermer")'); await p.waitForTimeout(600);
      if (!/Ouvrir le match M-/.test(await p.textContent('#cal-liste [data-jour="800"]'))) throw new Error('lien vers le match absent');
    });
    await etape('événement communautaire créé par Katana', async () => {
      await p.fill('#evc-titre', 'Tournoi de Noël'); await p.fill('#evc-debut', '2026-12-20T15:00'); await p.fill('#evc-desc', 'Ouvert à tous les membres.');
      await p.click('[data-act="evc-creer"]'); await p.waitForTimeout(600);
      const e = await p.evaluate(() => JSON.stringify(window.FAUSSE_BASE.evenements.map(x => [x.titre, x.debut])));
      if (e !== '[["Tournoi de Noël","2026-12-20T15:00:00+03:00"]]') throw new Error(e);
      if (!/Tournoi de Noël/.test(await p.textContent('#evc-liste'))) throw new Error('liste');
    });
    await etape('prochains événements : vue de Katana (noms, code, rotation, événement)', async () => {
      if (await p.isHidden('#nav-agenda')) throw new Error('lien du menu caché');   // depuis l'étape 3 de DFMM Community, « Agenda » mène aussi à cette page
      await p.evaluate(() => { window.FAUSSE_BASE.participations.push({ jour_id: 800, membre_id: 3, cree_le: '2026-11-22T06:00:00Z' }); });
      await p.goto('http://localhost:8765/#evenements'); await p.waitForTimeout(800);
      const t = await p.textContent('#ev-zone');
      for (const x of ['Prochain match de l’administration', 'mercredi 25 novembre 2026 à 16 h 05', 'Ascension', 'vers 15 h 50', '4242', 'DFMM-3 Faux 3', 'Craqué → Ascension', 'Tournoi de Noël', 'MATCH LIBRE'])
        if (t.indexOf(x) < 0) throw new Error('absent : ' + x + ' — ' + t.slice(0, 300));
      if (await p.$('[data-act="ev-participer"]')) throw new Error('« Je participe » affiché à l’administration (pas membre)');
    });
    await etape('rappels : bloc du téléphone, agenda (.ics) et liens Google Agenda, état pour Katana', async () => {
      const t = await p.textContent('#ev-rappels');
      for (const x of ['Rappels sur ce téléphone', 'Agenda du téléphone', 'même sans Internet', 'mer. 25/11 (Ascension)'])
        if (t.indexOf(x) < 0) throw new Error('absent : ' + x + ' — ' + t.slice(0, 300));
      if (/4242/.test(t)) throw new Error('code de la salle dans le bloc des rappels');
      const g = await p.getAttribute('#ev-rappels a[href*="calendar.google.com"]', 'href');
      if (!/dates=20261125T130500Z\/20261125T140500Z/.test(g)) throw new Error(g);
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="rap-agenda"]')]);
      const ics = fs.readFileSync(await dl.path(), 'utf8');
      if (dl.suggestedFilename() !== 'league-uv-matchs.ics' || !/BEGIN:VEVENT[\s\S]*DTSTART:20261125T130500Z[\s\S]*TRIGGER:-PT35M/.test(ics) || /4242/.test(ics)) throw new Error(ics.slice(0, 400));
      await p.goto('http://localhost:8765/#admin-calendrier'); await p.waitForTimeout(900);
      const a = await p.textContent('#cal-rappels');
      if (!/Rappels sur les téléphones/.test(a) || !/2 \(2 personne/.test(a) || !/Activés/.test(a)) throw new Error(a.slice(0, 300));
      await p.goto('http://localhost:8765/#evenements'); await p.waitForTimeout(800);
    });
    await etape('prochains événements : membre actif (Je participe, code, organisateur d’un match libre)', async () => {
      await p.evaluate(() => { window.FAUX_ROLE = 'membre'; window.FAUX_MOI = 4; });
      await p.goto('http://localhost:8765/#accueil'); await p.goto('http://localhost:8765/#evenements'); await p.waitForTimeout(800);
      let t = await p.textContent('#ev-zone');
      if (/Noms/.test(t) || !/4242/.test(t)) throw new Error(t.slice(0, 300));
      await p.click('[data-act="ev-participer"][data-oui="1"]'); await p.waitForTimeout(600);
      if (await p.textContent('#ev-nb') !== '2' || !/Vous participez/.test(await p.textContent('#ev-prochain'))) throw new Error(await p.textContent('#ev-prochain'));
      // Match libre L-701 (organisateur DFMM-4, accepté plus haut) : l'organisateur saisit le code.
      await p.fill('#evl-code-701', 'L701'); await p.fill('#evl-mdp-701', 'libre'); await p.click('[data-act="ev-salle-libre"][data-id="701"]'); await p.waitForTimeout(600);
      t = await p.textContent('#ev-zone'); if (!/L701/.test(t) || !/DFMM-4 Faux 4/.test(t) || !/carte prévue : Seuil/.test(t)) throw new Error(t.slice(0, 300));
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(ICI, 'evenements-telephone.png'), fullPage: true });
      const deborde = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (deborde) throw new Error('la page déborde sur téléphone');
      await p.setViewportSize({ width: 1280, height: 900 });
      await p.click('[data-act="ev-participer"][data-oui="0"]'); await p.waitForTimeout(600);
      if (await p.textContent('#ev-nb') !== '1') throw new Error('désinscription');
    });
    await etape('prochains événements : membre suspendu (ni code ni « Je participe »)', async () => {
      await p.evaluate(() => { window.FAUX_ROLE = 'suspendu'; window.FAUX_MOI = 2; });
      await p.goto('http://localhost:8765/#accueil'); await p.goto('http://localhost:8765/#evenements'); await p.waitForTimeout(800);
      const t = await p.textContent('#ev-zone');
      if (/4242|L701/.test(t) || !/réservés aux membres actifs non suspendus/.test(t) || await p.$('[data-act="ev-participer"]')) throw new Error(t.slice(0, 300));
      await p.evaluate(() => { window.FAUX_ROLE = 'admin'; });
    });
    await p.screenshot({ path: path.join(ICI, 'editeur.png'), fullPage: false });
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(ICI, 'editeur-telephone.png'), fullPage: false });
    await p.setViewportSize({ width: 1280, height: 900 });
    await etape('inscription : réponses gardées sur l’appareil (sauf mot de passe), lien cliquable vers la page DFMM, délai de traitement annoncé', async () => {
      await p.evaluate(() => localStorage.setItem('faux-visiteur', '1'));
      await p.goto('http://localhost:8765/#inscription'); await p.reload(); await p.waitForTimeout(800);
      const lien = await p.getAttribute('#f-inscription a[href*="facebook.com"]', 'href');
      if (lien !== 'https://www.facebook.com/share/1HwLd6ddVX/') throw new Error('lien : ' + lien);
      // Inscription en 4 étapes (refonte du 06/12/2026) : `page(n)` affiche directement l'étape n.
      const page = n => p.evaluate(n => { const b = document.createElement('button'); b.dataset.act = 'ins-page'; b.dataset.p = n; document.body.appendChild(b); b.click(); b.remove(); }, n);
      await p.fill('#i-nom_reel', 'Faux Nom'); await p.fill('#i-email', 'faux@test.invalid'); await p.check('#i-genre'); await p.fill('#i-mdp', 'secret123');
      await page(3); await p.check('input[name="i-residence"][value="Madagascar"]'); await page(4); await p.check('#i-acc_dfmm');
      await p.reload(); await p.waitForTimeout(800);
      const r = await p.evaluate(() => ({ nom: document.getElementById('i-nom_reel').value, mail: document.getElementById('i-email').value, genre: document.getElementById('i-genre').checked,
        prov: !document.querySelector('.fld[data-k="province"]').hidden, acc: document.getElementById('i-acc_dfmm').checked, mdp: document.getElementById('i-mdp').value,
        note: !!document.querySelector('#f-inscription .br-note'), stock: JSON.stringify(localStorage) }));
      if (r.nom !== 'Faux Nom' || r.mail !== 'faux@test.invalid' || !r.genre || !r.prov || !r.acc || r.mdp || !r.note) throw new Error(JSON.stringify(r).slice(0, 300));
      if (/secret123/.test(r.stock)) throw new Error('mot de passe gardé');
      await p.click('#f-inscription [data-act="br-effacer"]'); await p.waitForTimeout(200);
      const vide = await p.evaluate(() => !document.getElementById('i-nom_reel').value && !Object.keys(localStorage).some(k => k.indexOf('dfmm-brouillon|') === 0));
      if (!vide) throw new Error('« Effacer mes réponses » n’a pas tout effacé');
      await p.setViewportSize({ width: 390, height: 844 }); await p.fill('#i-nom_reel', 'Faux Nom'); await p.reload(); await p.waitForTimeout(800);
      await p.screenshot({ path: path.join(ICI, 'inscription-brouillon-telephone.png'), fullPage: false });
      if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('la page déborde sur téléphone');
      await p.setViewportSize({ width: 1280, height: 900 });
      // Envoi réussi : brouillon effacé, code Messenger avec le lien vers la page DFMM.
      // Étape 1 : « Continuer » refusé tant qu'un champ obligatoire manque.
      await p.click('#i-suite'); await p.waitForTimeout(150);
      if (!/À compléter/.test(await p.textContent('#i-err')) || (await p.getAttribute('#f-inscription', 'data-page')) !== '1') throw new Error('étape 1 incomplète acceptée');
      for (const [k, x] of [['nom_gamer', 'Faux'], ['email', 'faux@test.invalid'], ['date_naissance', '2000-01-01'], ['facebook', 'https://facebook.com/faux']]) await p.fill('#i-' + k, x);
      await p.check('input[name="i-genre"][value="Homme"]'); await p.fill('#i-mdp', 'secret123'); await p.fill('#i-mdp2', 'secret123');
      // Alias déjà pris ou ressemblant (migration 0099) : refusé dès l'étape 1 ; sans réponse de la base, on continue.
      if (!/même si tu changes de pseudo dans le jeu/.test(await p.textContent('.fld[data-k="nom_gamer"] .aide'))) throw new Error('explication de l’alias absente');
      await p.evaluate(() => { window.FAUX_RPC = Object.assign(window.FAUX_RPC || {}, { alias_disponible: x => x.p_alias !== 'Faux' }); });
      await p.click('#i-suite'); await p.waitForTimeout(250);
      if (!/n’est pas disponible/.test(await p.textContent('#i-err')) || (await p.getAttribute('#f-inscription', 'data-page')) !== '1') throw new Error('alias pris accepté');
      await p.evaluate(() => { window.FAUX_RPC.alias_disponible = () => true; });
      await p.click('#i-suite'); await p.waitForTimeout(250);
      for (const [k, x] of [['pseudo', 'Faux'], ['uid', '99123456']]) await p.fill('#i-' + k, x);
      await p.click('#i-suite'); await p.waitForTimeout(150);
      if (!/capture/.test(await p.textContent('#i-err'))) throw new Error('capture non demandée');
      await p.setInputFiles('#i-capture', path.join(ICI, 'capture.png')); await p.click('#i-suite'); await p.waitForTimeout(150);
      for (const [k, x] of [['residence', 'Madagascar'], ['zone', 'Ville principale'], ['comprend_mg', 'Oui'], ['parle_mg', 'Oui']]) await p.check('input[name="i-' + k + '"][value="' + x + '"]');
      await p.selectOption('#i-province', { index: 1 }); await p.check('#i-origine_mg');
      await p.click('#i-suite'); await p.waitForTimeout(150);
      if ((await p.getAttribute('#f-inscription', 'data-page')) !== '4' || !/Faux · 99123456/.test(await p.textContent('#ins-recap'))) throw new Error('récapitulatif : ' + await p.textContent('#f-inscription'));
      for (const k of ['acc_dfmm', 'acc_uv', 'acc_donnees', 'acc_approbation']) await p.check('#i-' + k);
      if (!(await p.$('[data-k="acc_donnees"] [data-act="voir-donnees"]'))) throw new Error('lien « Données personnelles » absent du formulaire');
      await p.evaluate(() => { window.FAUX_INVOKE = n => n === 'inscription' ? { data: { ok: true, code_messenger: 'UV-ABC123' }, error: null } : { data: null, error: null }; });
      await p.click('#f-inscription button[type="submit"]'); await p.waitForTimeout(800);
      const fin = await p.evaluate(() => ({ t: document.getElementById('ins-zone').textContent, liens: Array.from(document.querySelectorAll('#ins-zone a[href*="facebook.com"]')).map(a => a.href + '|' + a.target),
        reste: Object.keys(localStorage).filter(k => k.indexOf('dfmm-brouillon|') === 0) }));
      if (!/UV-ABC123/.test(fin.t) || !/Ouvrir la page DFMM/.test(fin.t) || !/comptez jusqu’à 48 h après l’envoi de votre code Messenger/.test(fin.t) || fin.liens.length < 2 || fin.liens.some(l => l !== 'https://www.facebook.com/share/1HwLd6ddVX/|_blank')) throw new Error(JSON.stringify(fin).slice(0, 300));
      if (fin.reste.length) throw new Error('brouillon gardé après l’envoi : ' + fin.reste);
      await p.screenshot({ path: path.join(ICI, 'inscription-code-messenger.png'), fullPage: false });
      await p.evaluate(() => { localStorage.clear(); });
    });
    await etape('installation sur l’écran d’accueil : proposée sur Android, jamais si déjà faite', async () => {
      if (!(await p.isHidden('#inst'))) throw new Error('bandeau montré sur ordinateur');
      const ANDROID = 'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
      const ouvrir = async (ua, init) => {
        const c = await b.newContext({ userAgent: ua, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
        if (init) await c.addInitScript(init);
        const q = await c.newPage(); q.on('pageerror', e => erreurs.push('page (installation) : ' + e.message));
        await q.addInitScript(() => localStorage.setItem('faux-visiteur', '1'));
        await q.goto('http://localhost:8765/#accueil'); await q.waitForTimeout(600); return { c, q };
      };
      const evt = q => q.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = async () => { window.PROMPT_APPELE = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
      // 1. Chrome sur Android, le navigateur n'a pas encore annoncé l'installation : chemin par le menu après 4 s.
      let { c, q } = await ouvrir(ANDROID);
      if (!(await q.isHidden('#inst'))) throw new Error('chemin du menu montré trop tôt');
      await q.waitForTimeout(4200);
      let t = await q.textContent('#inst'); if (!/Installer l’application/.test(t) || !/⋮/.test(t)) throw new Error('menu : ' + t);
      // 2. Le navigateur annonce l'installation : un seul bouton « Installer ».
      await evt(q); await q.waitForTimeout(100);
      t = await q.textContent('#inst'); if (!/Installer/.test(t) || !(await q.isVisible('[data-act="inst-installer"]'))) throw new Error('bouton : ' + t);
      await q.screenshot({ path: path.join(ICI, 'installation-android.png'), fullPage: false });
      if (await q.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) throw new Error('la page déborde');
      await q.click('[data-act="inst-installer"]'); await q.waitForTimeout(200);
      if (!(await q.evaluate(() => window.PROMPT_APPELE))) throw new Error('fenêtre d’installation non ouverte');
      if (!(await q.isHidden('#inst'))) throw new Error('bandeau resté après l’installation');
      // 3. Installé : plus rien proposé à la réouverture, ni bandeau ni bouton du bas de page.
      await q.reload(); await q.waitForTimeout(4500);
      if (!(await q.isHidden('#inst')) || !(await q.isHidden('#inst-pied'))) throw new Error('proposé alors que c’est déjà installé');
      // 4. « Plus tard » : plus proposé à la réouverture, bouton du bas de page gardé.
      await q.evaluate(() => localStorage.removeItem('dfmm-installation')); await q.reload(); await q.waitForTimeout(300); await evt(q); await q.waitForTimeout(100);
      await q.click('[data-act="inst-plus-tard"]');
      await q.reload(); await q.waitForTimeout(4500);
      if (!(await q.isHidden('#inst'))) throw new Error('proposé malgré « Plus tard »');
      if (!(await q.isVisible('#inst-pied'))) throw new Error('bouton du bas de page absent');
      await q.click('#inst-pied'); if (!/⋮/.test(await q.textContent('#inst'))) throw new Error('bouton du bas de page sans effet');
      await c.close();
      // 5. Navigateur de Facebook sur Android : « Ouvrir dans Chrome ».
      ({ c, q } = await ouvrir(ANDROID + ' [FB_IAB/FB4A;FBAV/450.0.0.0;]'));
      const lien = await q.getAttribute('#inst a.btn', 'href');
      if (!lien || !lien.startsWith('intent://localhost:8765/#Intent;scheme=https;package=com.android.chrome;')) throw new Error('lien : ' + lien);
      await c.close();
      // 6. Ouvert depuis l'icône (application installée) : jamais proposé, même si le navigateur l'annonce.
      ({ c, q } = await ouvrir(ANDROID, () => { const mm = window.matchMedia.bind(window); window.matchMedia = s => /display-mode: standalone/.test(s) ? { matches: true, media: s, addEventListener() {}, removeEventListener() {} } : mm(s); }));
      await q.waitForTimeout(4200);
      if (!(await q.isHidden('#inst')) || !(await q.isHidden('#inst-pied'))) throw new Error('proposé dans l’application installée');
      await c.close();
      // 7. Dans l'application Android (APK) : jamais proposé (21/12/2026).
      ({ c, q } = await ouvrir(ANDROID + ' DFMMAndroid/1'));
      await evt(q); await q.waitForTimeout(4200);
      if (!(await q.isHidden('#inst')) || !(await q.isHidden('#inst-pied'))) throw new Error('proposé dans l’APK');
      await c.close();
    });
    // ---------- Cagnotte / Don (migration 0028) ----------
    // Fausse base préparée avant le chargement : saison active, cagnotte ouverte, dons confirmés (12 contributeurs).
    const cagnotte = async (opts) => {
      const c = await b.newContext({ viewport: opts.viewport || { width: 1280, height: 900 } });
      const q = await c.newPage(); q.on('pageerror', e => erreurs.push('page (cagnotte) : ' + e.message)); q.on('dialog', d => d.accept());
      await q.clock.setFixedTime(new Date('2026-11-22T07:00:00Z'));
      await q.addInitScript(o => {
        if (o.visiteur) localStorage.setItem('faux-visiteur', '1');
        let fb; Object.defineProperty(window, 'FAUSSE_BASE', { configurable: true, get: () => fb, set: v => { fb = v; if (!o.ouverte) return;
          v.parametres.find(x => x.cle === 'cagnotte_ouverte').valeur = true; v.parametres.find(x => x.cle === 'cagnotte_numero_mvola').valeur = '000000'; if (!o.sansTitulaire) v.parametres.find(x => x.cle === 'cagnotte_titulaire_mvola').valeur = 'Titulaire Test';
          v.saisons.push({ id: 501, nom: 'Aurora', debut: '2026-11-10', fin: o.fin || '2027-01-21', fin_confirmee: false, active: true, statut: 'en_cours' });
          v.contributions.push({ id: 6000, numero: 1, saison_id: 501, montant_declare: 40000, montant_confirme: 40000, reference: '9928000001', nom_affiche: 'Rakoto', anonyme: false, statut: 'confirmee', hors_lots: false, confirme_le: '2026-11-20T08:00:00Z' });
          for (let i = 2; i <= 12; i++) v.contributions.push({ id: 6000 + i, numero: i, saison_id: 501, montant_declare: 500, montant_confirme: 500, reference: '99280000' + (10 + i), nom_affiche: null, anonyme: true, statut: 'confirmee', hors_lots: false, confirme_le: '2026-11-21T08:' + (10 + i) + ':00Z' });
          v.contributions.push({ id: 6100, numero: 13, saison_id: 501, montant_declare: 2000, reference: '9928000099', numero_expediteur: '0000000000', nom_affiche: 'En attente', anonyme: false, statut: 'declaree', hors_lots: false, declare_le: '2026-11-21T09:00:00Z' });
          v.cagnotte_compteur[0].dernier = 13; } });
      }, opts);
      await q.goto('http://localhost:8765/' + (opts.hash || '#accueil')); await q.waitForTimeout(900);
      return { c, q };
    };
    await etape('cagnotte : fermée par défaut (réglage à non) : bouton et onglet cachés', async () => {
      const { c, q } = await cagnotte({ visiteur: true, ouverte: false });
      if (!(await q.isHidden('#btn-don')) || !(await q.isHidden('#nav-cagnotte'))) throw new Error('visible');
      await q.goto('http://localhost:8765/#cagnotte'); await q.waitForTimeout(400);
      if (!/ouvrira bientôt/.test(await q.textContent('#cg-zone'))) throw new Error(await q.textContent('#cg-zone'));
      await c.close();
    });
    await etape('cagnotte : numéro saisi mais titulaire du compte vide : toujours cachée', async () => {
      const { c, q } = await cagnotte({ visiteur: true, ouverte: true, sansTitulaire: true, hash: '#cagnotte' });
      if (!(await q.isHidden('#btn-don')) || !(await q.isHidden('#nav-cagnotte'))) throw new Error('visible sans titulaire');
      if (!/ouvrira bientôt/.test(await q.textContent('#cg-zone'))) throw new Error(await q.textContent('#cg-zone'));
      await c.close();
    });
    await etape('cagnotte : page publique (total, reste, 11 lots, « il manque », contributeurs, « Voir plus », aucune référence)', async () => {
      const { c, q } = await cagnotte({ visiteur: true, ouverte: true, hash: '#cagnotte' });
      if (!(await q.isVisible('#btn-don')) || (await q.textContent('#btn-don')) !== 'Faire un don') throw new Error('bouton');
      const t = (await q.textContent('#cg-zone')).replace(/\s+/g, '');
      for (const x of ['Total réuni 45 500 Ar', 'Reste 10 500 Ar', 'MOST Eliminator Débloqué', 'MOST Medic Il manque 24 500 Ar', 'BEST Tactician Il manque 339 500 Ar', '1 lot = 1 Pass Deluxe (35 000 Ar)', 'date annoncée plus tard', 'Aucun remboursement', 'indépendante de l’éditeur du jeu'])
        if (t.indexOf(x.replace(/\s+/g, '')) < 0) throw new Error('absent : ' + x + ' | ' + t.slice(0, 500));
      if (/99280000|0000000000|En attente/.test(t)) throw new Error('référence, numéro ou don non vérifié visible');
      if ((await q.$$('#cg-contrib tr')).length !== 10) throw new Error('10 lignes attendues');
      if (!/Anonyme/.test(await q.textContent('#cg-contrib'))) throw new Error('Anonyme absent');
      if (!/^DON-12/.test((await q.textContent('#cg-contrib tr')).trim())) throw new Error('le plus récent en haut');
      await q.click('[data-act="cg-plus"]'); await q.waitForTimeout(200);
      if ((await q.$$('#cg-contrib tr')).length !== 12 || await q.$('[data-act="cg-plus"]')) throw new Error('Voir plus');
      await q.screenshot({ path: path.join(ICI, 'cagnotte-ordinateur.png'), fullPage: true });
      await c.close();
    });
    await etape('cagnotte : sur téléphone, tableau puis contributeurs, aucun défilement horizontal ; déclaration en 3 écrans', async () => {
      const { c, q } = await cagnotte({ visiteur: true, ouverte: true, hash: '#cagnotte', viewport: { width: 360, height: 780 } });
      const large = () => q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (await large() > 0) throw new Error('défilement horizontal : ' + await large() + ' px');
      const ordre = await q.evaluate(() => { const a = document.querySelector('.cg-tab').getBoundingClientRect(), b = document.getElementById('cg-contrib').getBoundingClientRect(); return b.top > a.bottom; });
      if (!ordre) throw new Error('contributeurs pas sous le tableau');
      await q.screenshot({ path: path.join(ICI, 'cagnotte-telephone.png'), fullPage: true });
      await q.click('#cg-zone [data-act="don-ouvrir"][data-pour="ligue"]');   // sur téléphone, le bouton de l'en-tête est caché sur la page Cagnotte (refonte du 06/12/2026)
      await q.waitForTimeout(300);
      if (!/000000/.test(await q.textContent('#don-num')) || !/DFMM/.test(await q.textContent('#modal-b'))) throw new Error('écran 1');
      if ((await q.textContent('#don-titulaire')) !== 'Titulaire Test' || !/vérifie que MVola affiche bien ce nom/.test(await q.textContent('#modal-b'))) throw new Error('titulaire du compte');
      if (await large() > 0) throw new Error('défilement horizontal (fenêtre)');
      await q.click('#modal-f button:has-text("déclarer mon don")'); await q.waitForTimeout(200);
      if (await q.$('#don-paiement')) throw new Error('heure du paiement demandée avant la clôture');
      await q.fill('#don-montant', '499'); await q.fill('#don-ref', '9928000201'); await q.fill('#don-nom', 'Essai');
      await q.click('#modal-f button:has-text("Envoyer")'); await q.waitForTimeout(200);
      if (!/au moins 500/.test(await q.textContent('#don-err'))) throw new Error('499 accepté');
      await q.fill('#don-montant', '500'); await q.fill('#don-ref', '9928000001');
      await q.click('#modal-f button:has-text("Envoyer")'); await q.waitForTimeout(200);
      if (!/déjà été déclarée/.test(await q.textContent('#don-err'))) throw new Error('référence en double acceptée');
      await q.fill('#don-ref', '99 2800 0201'); await q.check('#don-anonyme');
      if (!(await q.isDisabled('#don-nom'))) throw new Error('nom non grisé avec « Anonyme »');
      await q.click('#modal-f button:has-text("Envoyer")'); await q.waitForTimeout(300);
      if ((await q.textContent('#don-code')) !== 'DON-14') throw new Error('code ' + await q.textContent('#don-code'));
      if (!/en attente de vérification \(sous 48 h environ\)/.test(await q.textContent('#modal-b'))) throw new Error('message');
      const d = await q.evaluate(() => window.FAUSSE_BASE.contributions.find(x => x.numero === 14));
      if (!d || d.reference !== '9928000201' || !d.anonyme || d.statut !== 'declaree') throw new Error(JSON.stringify(d));
      await q.click('#modal-f button:has-text("Retour à la cagnotte")'); await q.waitForTimeout(200);
      if (/DON-14/.test(await q.textContent('#cg-zone'))) throw new Error('don non vérifié affiché');
      await c.close();
    });
    await etape('cagnotte : Administration, compteur, confirmation (montant du SMS), refus avec motif, ajout, affichage public', async () => {
      const { c, q } = await cagnotte({ visiteur: false, ouverte: true, hash: '#admin-cagnotte' });
      await q.waitForTimeout(500);
      if (!/Cagnotte1/.test((await q.textContent('#adm-tabs')).replace(/\s+/g, ''))) throw new Error('compteur ' + await q.textContent('#adm-tabs'));
      const t = await q.textContent('#cg-adm');
      if (!/Dons à vérifier \(1\)/.test(t) || !/9928000099/.test(t) || !/Clôture calculée : 22\/01\/2027 à 23 h 59/.test(t)) throw new Error(t.slice(0, 400));
      await q.click('[data-act="cg-confirmer"]'); await q.waitForTimeout(200);
      await q.fill('#cg-m', '1500'); await q.click('#modal-f button:has-text("Confirmer le don")'); await q.waitForTimeout(200);
      if (!/heure du paiement est obligatoire/.test(await q.textContent('#a-err'))) throw new Error('heure non exigée');
      await q.fill('#cg-h', '2026-11-21T11:55'); await q.click('#modal-f button:has-text("Confirmer le don")'); await q.waitForTimeout(500);
      const d = await q.evaluate(() => window.FAUSSE_BASE.contributions.find(x => x.numero === 13));
      if (d.statut !== 'confirmee' || d.montant_confirme !== 1500) throw new Error(JSON.stringify(d));
      if (/Cagnotte1/.test((await q.textContent('#adm-tabs')).replace(/\s+/g, ''))) throw new Error('compteur non remis à 0');
      await q.click('[data-act="cg-ajouter"]'); await q.waitForTimeout(200);
      await q.fill('#cg-m', '35000'); await q.fill('#cg-r', '9928000300'); await q.fill('#cg-h', '2026-11-22T08:00');
      await q.click('#modal-f button:has-text("Ajouter")'); await q.waitForTimeout(500);
      if (!/DON-14/.test(await q.textContent('#cg-adm'))) throw new Error('ajout');
      await q.goto('http://localhost:8765/#cagnotte'); await q.waitForTimeout(500);
      const pub = (await q.textContent('#cg-zone')).replace(/\s+/g, '');
      if (pub.indexOf('Totalréuni82000Ar') < 0 || pub.indexOf('MOSTMedicDébloqué') < 0 || pub.indexOf('Reste12000Ar') < 0) throw new Error(pub.slice(0, 300));
      if (/9928000|0000000000/.test(pub)) throw new Error('référence ou numéro visible');
      if (!/DON-14Anonyme35000Ar/.test((await q.textContent('#cg-contrib')).replace(/\s+/g, ''))) throw new Error('liste ' + await q.textContent('#cg-contrib'));
      await c.close();
    });
    await etape('don à la communauté : choix, déclaration, confirmation, nom public sans montant, lots inchangés', async () => {
      const { c, q } = await cagnotte({ visiteur: false, ouverte: true, hash: '#cagnotte', fin: '2026-11-18', viewport: { width: 360, height: 780 } });
      await q.click('[data-act="don-declarer"]'); await q.waitForTimeout(200);
      await q.click('#modal-b [data-pour="communaute"]'); await q.waitForTimeout(200);
      if (!/Communauté/.test(await q.textContent('.don-pour')) || await q.$('#don-paiement')) throw new Error('écran 2');
      await q.fill('#don-montant', '71234'); await q.fill('#don-ref', '9928000777'); await q.fill('#don-nom', 'Soutien Test');
      await q.click('#modal-f button:has-text("Envoyer")'); await q.waitForTimeout(300);
      if (/après la clôture/.test(await q.textContent('#modal-b'))) throw new Error('message de clôture affiché');
      await q.click('#modal-f button:has-text("Retour à la cagnotte")');
      await q.goto('http://localhost:8765/#admin-cagnotte'); await q.waitForTimeout(700);
      await q.click('tr:has-text("DON-14") [data-act="cg-confirmer"]'); await q.waitForTimeout(200);
      if (!/Communauté/.test(await q.textContent('#modal-t'))) throw new Error('destination non rappelée');
      await q.fill('#cg-h', '2026-11-21T11:55'); await q.click('#modal-f button:has-text("Confirmer le don")'); await q.waitForTimeout(500);
      if (!/71234ArCommunauté/.test((await q.textContent('#cg-adm')).replace(/\s+/g, ''))) throw new Error('total privé');
      await q.goto('http://localhost:8765/#cagnotte'); await q.waitForTimeout(600);
      const t = (await q.textContent('#cg-zone')).replace(/\s+/g, '');
      if (!/DON-14SoutienTest/.test(t) || /71234/.test(t) || t.indexOf('Totalréuni45500Ar') < 0) throw new Error(t.slice(0, 600));
      if (await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('défilement horizontal');
      await q.screenshot({ path: path.join(ICI, 'deux-dons-telephone.png'), fullPage: true });
      await q.click('#cg-zone [data-act="don-declarer"]'); await q.waitForTimeout(300);
      await q.screenshot({ path: path.join(ICI, 'deux-dons-choix.png') });
      await c.close();
    });
    await etape('cagnotte : après la clôture et le délai de grâce, « Cagnotte fermée », « Rendu à la communauté »', async () => {
      const { c, q } = await cagnotte({ visiteur: true, ouverte: true, hash: '#cagnotte', fin: '2026-11-18' });
      if ((await q.textContent('#btn-don')) !== 'Faire un don') throw new Error('bouton ' + await q.textContent('#btn-don'));
      const t = (await q.textContent('#cg-zone')).replace(/\s+/g, '');
      if (t.indexOf('Renduàlacommunauté10500Ar') < 0 || /Reste10500/.test(t)) throw new Error(t.slice(0, 300));
      await q.click('#btn-don'); await q.click('#modal-b [data-pour="ligue"]'); await q.waitForTimeout(200);
      if (!/rendu à la communauté/.test(await q.textContent('#modal-b'))) throw new Error('fenêtre');
      await c.close();
    });
  } catch (e) { process.exitCode = 1; }
  if (erreurs.length) process.exitCode = 1;
  console.log(erreurs.length ? 'ERREURS JS :\n' + erreurs.join('\n') : 'Aucune erreur JavaScript.');
  console.log('Captures d\'écran : ' + ICI);
  console.log('Appels RPC : ' + (await p.evaluate(() => (window.APPELS || []).map(a => a[0]).join(', '))));
  await b.close(); srv.close();
});

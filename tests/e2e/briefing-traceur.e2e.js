// Essai de « Cartes et phases » et du traceur (docs/REFONTE-BRIEFING.md, session 6) : recherche, retour à la même ligne, contour,
// repères, gomme, capture, copie, limites, enregistrement (réponse perdue, deux appareils), suppression, sorties, formats d'écran.
// Fausse base en mémoire (faux-supabase.js + briefing-faux.js) : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/briefing-traceur.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), CAPTURES = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-traceur-')));
fs.mkdirSync(CAPTURES, { recursive: true });
const PORT = Number(process.env.DFMM_TRACEUR_PORT || 8787), URL0 = 'http://localhost:' + PORT + '/';
const base = { saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], cagnotte_compteur: [{ id: 1, dernier: 0 }] };
for (const t of ['parametres', 'periodes', 'comptes_jeu', 'comptes_periodes', 'pseudos_historique', 'sanctions', 'dossiers', 'convocations', 'messages_litige', 'lots', 'actualites', 'messages', 'publications', 'matchs', 'matchs_exceptions', 'match_lignes', 'captures', 'registre', 'journal', 'demandes', 'notifications', 'volsever_appels', 'parametres_historique', 'membres_prives', 'jours_match', 'salles', 'participations', 'evenements', 'contributions', 'creneaux', 'disponibilites']) base[t] = [];
base.membres = [1, 2, 3, 4, 5, 6].map(i => ({ id: i, matricule: 99450 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' }));
base.briefing_cartes = [{ id: 400, nom: 'TFH - Essai', fichier: 'essai.jpg', largeur: 600, hauteur: 450 }].concat(['Vallée', 'Forêt noire', 'Île']
  .map((nom, i) => ({ id: 401 + i, nom, fichier: 'c' + i + '.jpg', largeur: 600, hauteur: 450 })));
const carre = (x, y, l = 0.2) => [[x, y], [x + l, y], [x + l, y + l], [x, y + l]];
base.briefing_calques = [
  { id: 410, carte_id: 400, nom: 'Phase A', ordre: 1, modifie_le: 'v1', donnees: { z: [{ t: 'verte', n: '', p: carre(0.1, 0.1) }], m: [{ t: 'lettre', n: 'A', c: '#FFFFFF', x: 0.2, y: 0.2 }] } },
  { id: 411, carte_id: 400, nom: 'Phase C', ordre: 2, modifie_le: 'v2', donnees: { z: [], m: [] } },
  { id: 412, carte_id: 401, nom: 'Phase A', ordre: 1, modifie_le: 'v3', donnees: { z: [], m: [] } },
  { id: 413, carte_id: 401, nom: 'Pleine', ordre: 2, modifie_le: 'v4', donnees: { z: Array.from({ length: 80 }, (_, i) => ({ t: 'verte', n: '', p: carre((i % 10) / 11, Math.floor(i / 10) / 11, 0.05) })), m: Array.from({ length: 299 }, () => ({ t: 'danger', n: '', c: '#FFFFFF', x: 0.95, y: 0.95 })) } }];
base.briefing_seances = [{ id: 1, titre: 'Briefing Alpha', carte_id: 400, calque_id: 410, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T15:00:00Z' },
  { id: 2, titre: 'Briefing Bravo', carte_id: 401, calque_id: 412, statut: 'fermee', dessin_invites: true, ouvert_le: '2026-12-14T14:00:00Z', ferme_le: '2026-12-14T14:30:00Z' }];
base.briefing_invites = []; base.briefing_flux = [];
base.briefing_plans = [{ id: 420, nom: 'Attaque éclair', carte_id: 400, version: 1, modifie_le: '2026-12-13T15:00:00Z', phases: [{ calque: 411, traits: [{ o: 'cercle', c: '#2F80ED', e: 6, p: [[0.5, 0.5]], r: 0.1 }] }] }];
const TYPES = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  if (u === '/base.js') { r.writeHead(200, { 'Content-Type': TYPES['.js'] }); r.end('window.FAUSSE_BASE = ' + JSON.stringify(base) + ';'); return; }
  fs.readFile(/^\/(faux-supabase|discussions-faux|briefing-faux)\.js$/.test(u) ? path.join(__dirname, u) : path.join(SITE, u), (e, d) => {
    if (e) { r.writeHead(404); r.end(); return; }
    if (u === '/index.html') d = d.toString().replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, ['base', 'faux-supabase', 'discussions-faux', 'briefing-faux'].map(f => '<script src="' + f + '.js"></script>').join(''));
    if (u === '/js/app.js') d = d.toString().replace(/\ndemarrer\(\);\n/, '\nObject.assign(window, { BR, TQ });$&');   // état du traceur, lisible par l'essai seulement
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(u)] || 'application/octet-stream' }); r.end(d);
  });
});
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, ORDINATEUR = { viewport: { width: 1280, height: 800 } };

srv.listen(PORT, async () => {
  const b = await chromium.launch(), erreurs = []; let echecs = 0;
  const vrai = (ok, msg) => { if (!ok) throw Error(msg); };
  const ouvrir = async (opts, moi, depart, extra) => {
    const c = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await c.addInitScript(([moi, extra]) => { if (moi !== 6) { localStorage.setItem('faux-membre', '1'); window.FAUX_MOI = moi; } Object.assign(window, extra); }, [moi, extra || {}]);
    const p = await c.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) erreurs.push(m.text()); });
    await p.clock.setFixedTime(new Date('2026-12-14T15:00:00Z'));
    await p.goto(URL0 + '#briefing'); await p.waitForSelector('#br-zone a[href="#briefing-1"], #br-zone .eq-carte');
    if (depart !== '#briefing') { await p.evaluate(h => { location.hash = h; }, depart); await p.waitForSelector(depart === '#briefing-cartes' ? '#bc-q' : '#tq'); if (depart !== '#briefing-cartes') await p.waitForFunction(() => TQ.pret && TQ.img); await p.waitForTimeout(250); }
    return { c, p };
  };
  // Une fenêtre par essai, quatre à la fois : aucun essai ne dépend d'un autre.
  const essais = [];
  const essai = (nom, opts, moi, depart, fn, extra) => essais.push(Object.assign(async () => {
    let c;
    try { const o = await ouvrir(opts, moi, depart, extra); c = o.c; await fn(o.p); console.log('OK  ' + nom); }
    catch (e) { echecs++; if (process.env.SEUL) await c?.pages()[0]?.screenshot({ path: path.join(CAPTURES, 'echec.png') }); console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n').slice(0, 3).join(' ')); }
    await c?.close();
  }, { nom }));
  const boite = (p, s) => p.locator(s).first().boundingBox();
  const msg = p => p.textContent('#br-msg');
  const cap = (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png') });
  const taille = async (p, width, height) => { await p.setViewportSize({ width, height }); await p.waitForTimeout(350); };
  const defauts = p => p.evaluate(() => {
    const L = document.documentElement.scrollWidth > innerWidth ? ['débordement'] : [], corps = document.querySelector('#br-volet-c');
    for (const e of document.querySelectorAll('.br-direct :is(.br-b, .br-c, select, input:not([hidden]))')) {
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      const dedans = corps.contains(e);
      if (r.height < 44 || (r.width < 44 && !e.matches('.br-c, input'))) L.push('petit : ' + e.textContent + Math.round(r.width) + 'x' + Math.round(r.height));
      if (r.left < 0 || r.right > innerWidth + 1 || (!dedans && (r.top < 0 || r.bottom > innerHeight + 1))) L.push('dehors : ' + e.textContent);
      if (!(e.getAttribute('aria-label') || e.textContent.trim() || e.closest('label'))) L.push('sans nom : ' + e.outerHTML.slice(0, 80));
    }
    return L;
  });

  const bouton = async (p, t) => { await p.locator('#modal-f button').filter({ hasText: t }).first().click(); await p.waitForTimeout(250); };
  const appels = (p, nom) => p.evaluate(n => (window.APPELS || []).filter(a => a[0] === n).length, nom);
  const perdre = (p, nom, quand) => p.evaluate(([n, q]) => { window.FAUX_PERTE_RPC = n; window.FAUX_PERTE = q; }, [nom, quand]);
  // Point de la carte (fractions) → écran.
  const ecran = async (p, x, y) => { const r = await boite(p, '#tq-cv'), v = await p.evaluate(() => ({ ...TQ.v, W: TQ.img.naturalWidth, H: TQ.img.naturalHeight })); return [r.x + v.tx + x * v.W * v.s, r.y + v.ty + y * v.H * v.s]; };
  const poser = async (p, x, y) => { await p.mouse.click(...await ecran(p, x, y)); await p.waitForTimeout(60); };
  const contour = async (p, pts) => { for (const q of pts) await poser(p, ...q); };
  const outil = async (p, o) => { await p.locator('#tq [data-act="tq-outil"][data-o="' + o + '"]:visible').first().click(); await p.waitForTimeout(80); };
  const zone = async (p, t) => { await outil(p, 'zone'); await p.locator('[data-act="tq-zt"][data-t="' + t + '"]').click(); };
  const volet = async (p, v) => { let b = p.locator('#tq [data-act="tq-volet"][data-v="' + v + '"]:visible'); if (!await b.count()) await p.locator('#tq [data-act="tq-volet"][data-v="plus"]:visible').first().click(); await b.first().click(); await p.waitForTimeout(80); };
  const etat = p => p.evaluate(() => TQ.z.map(z => z.t[0] + z.p.length).join(',') + '|' + TQ.m.map(m => m.t + ':' + m.n).join(',') + '|' + (TQ.enCours ? TQ.enCours.length : '-'));
  const enBase = (p, id = 410) => p.evaluate(i => { const k = window.FAUSSE_BASE.briefing_calques.find(k => k.id === i); return k ? k.nom + ' ' + k.donnees.z.length + 'z' + k.donnees.m.length + 'm' : 'absente'; }, id);
  const sauver = p => p.click('[data-act="tq-enregistrer"]');
  const sauve = p => p.waitForSelector('#tq-sauver :text("Enregistré ✓")');
  const base410 = 'v4|lettre:A|-', titre = p => p.textContent('#tq-p');
  const lignes = p => p.locator('.br-carte-b:visible b').allTextContents();

  // ----- Cartes et phases -----
  essai('Liste : ordre, recherche sans accents, vide, effacer, une seule fiche ouverte', TELEPHONE, 6, '#briefing-cartes', async p => {
    vrai((await lignes(p)).join() === 'Aftershock,Akh Canal,Ascension,Coliseum,Cracked,Cyclone,Essai,Fault,Forêt noire,Île,Knife Edge,Monument,Shafted,The Mog,Threshold,Trainwreck,Trench Lines,Vallée,Zenith Port', (await lignes(p)).join());
    vrai(await p.textContent('#bc-n') === '19 cartes', 'nombre'); await cap(p, 'liste');
    vrai((await boite(p, '.br-carte-l')).height >= 64 && (await boite(p, '.br-apercu')).width === 48, 'taille');
    const charges = await p.evaluate(() => { document.querySelectorAll('.br-apercu img').forEach(i => { i.marque = 1; }); return 1; }); vrai(charges, '');
    await p.fill('#bc-q', 'FORET'); vrai((await lignes(p)).join() === 'Forêt noire' && await p.textContent('#bc-n') === '1 carte', (await lignes(p)).join());
    await p.fill('#bc-q', 'zzz'); vrai(await p.locator('#bc-vide').isVisible(), 'vide'); await cap(p, 'liste-vide');
    await p.click('[data-act="bc-effacer"]'); vrai((await lignes(p)).length === 19 && await p.evaluate(() => document.activeElement.id === 'bc-q' && [...document.querySelectorAll('.br-apercu img')].every(i => i.marque)), 'effacer ou vignettes rechargées');
    await p.click('.br-carte-l:has-text("Île")'); vrai(await p.locator('.bc-actions a:visible').count() === 1, 'carte de Katana : traceur seul'); await p.click('.br-carte-l:has-text("Cyclone")');
    vrai(await p.locator('.bc-actions a:visible').count() === 2 && await p.getAttribute('.br-carte-l:has-text("Cyclone")', 'aria-expanded') === 'true', 'fiches ouvertes'); await cap(p, 'liste-ouverte');
  });
  essai('Liste : retour à la même ligne après le traceur, recherche gardée', TELEPHONE, 6, '#briefing-cartes', async p => {
    await p.click('.br-carte-l:has-text("Shafted")'); await p.locator('.bc-actions a:visible').first().scrollIntoViewIfNeeded(); const y = await p.evaluate(() => scrollY); vrai(y > 200, 'page trop courte');
    await p.locator('.bc-actions a:visible').first().click(); await p.waitForFunction(() => window.TQ.pret); vrai((await p.textContent('#tq-titre b')) === 'Shafted', 'carte');
    await p.click('#tq-retour'); await p.waitForSelector('#bc-q'); await p.waitForTimeout(500);
    vrai(Math.abs(await p.evaluate(() => scrollY) - y) < 3 && await p.evaluate(() => document.activeElement.textContent.includes('Shafted')), 'position ' + await p.evaluate(() => scrollY + ' au lieu de ') + y);
    await p.fill('#bc-q', 'val'); await p.click('.br-carte-l:has-text("Vallée")'); await p.click('.bc-actions a:visible'); await p.waitForFunction(() => window.TQ.pret); await p.goBack(); await p.waitForSelector('#bc-q');
    vrai(await p.inputValue('#bc-q') === 'val' && (await lignes(p)).join() === 'Vallée', 'recherche perdue');
  });
  essai('Liste : chaque format, sans débordement', ORDINATEUR, 6, '#briefing-cartes', async p => {
    for (const [w, h] of [[320, 568], [380, 800], [568, 320], [800, 380], [1280, 800], [800, 1280]]) {
      await taille(p, w, h); vrai(!await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), 'débordement ' + w);
      const D = w === 1280, L = w === 800 && h === 380; vrai(await p.locator('.bc-actions:visible').count() === (D ? 19 : 0) && await p.locator('#bc-fiche').isVisible() === L, w + 'x' + h + ' fiches');
      vrai(await p.locator('.br-carte-l').first().isDisabled() === D, 'ligne ' + w); await cap(p, 'liste-' + w + 'x' + h);
    }
    await taille(p, 800, 380); await p.click('.br-carte-l:has-text("Cracked")'); vrai(await p.locator('#bc-fiche a').count() === 2 && (await p.textContent('#bc-fiche b')) === 'Cracked' && await p.locator('.bc-actions:visible').count() === 0, 'fiche à droite'); await cap(p, 'liste-couche-fiche');
  });

  // ----- Tracer -----
  essai('Contour : quatre coins, fermé au premier, glissement sans point, D1 puis D2', TELEPHONE, 6, '#briefing-t400', async p => {
    vrai(await etat(p) === base410 && await titre(p) === 'Phase A', await etat(p)); await cap(p, 'traceur');
    await outil(p, 'zone'); await cap(p, 'zone-types'); await p.click('[data-act="tq-zt"][data-t="rouge"]'); vrai(!await p.locator('#br-volet').isVisible(), 'feuille restée ouverte');
    await contour(p, [[0.5, 0.5], [0.8, 0.5], [0.8, 0.8], [0.5, 0.8]]); vrai((await p.textContent('#tq-bande')).includes('4 points'), await p.textContent('#tq-bande')); await cap(p, 'contour');
    const [x, y] = await ecran(p, 0.3, 0.3); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 30, y + 20, { steps: 4 }); await p.mouse.up(); vrai(/\|4$/.test(await etat(p)), 'glissement : ' + await etat(p));
    await p.click('#tq-bande [data-act="tq-zone-point"]'); vrai(/\|3$/.test(await etat(p)), 'retirer'); await poser(p, 0.5, 0.8); await poser(p, 0.5, 0.8); vrai(/\|4$/.test(await etat(p)), 'point double : ' + await etat(p));
    await poser(p, 0.5, 0.5); vrai(await etat(p) === 'v4,r4|lettre:A|-', await etat(p));
    await outil(p, 'repere'); await cap(p, 'repere-types'); await p.click('[data-act="tq-mt"][data-t="lettre"]'); await p.fill('#tq-mn', 'D1'); await poser(p, 0.3, 0.6); vrai(await p.inputValue('#tq-mn') === 'D2', await p.inputValue('#tq-mn')); await cap(p, 'repere-lettre');
    await poser(p, 0.6, 0.3); vrai((await etat(p)).includes('lettre:D1,lettre:D2'), await etat(p));
    await outil(p, 'gomme'); await poser(p, 0.6, 0.3); vrai(!(await etat(p)).includes('D2'), 'gomme'); await p.click('#tq-bande [data-act="tq-annuler"]'); vrai((await etat(p)).includes('D2'), 'annuler');
    await poser(p, 0.65, 0.65); vrai((await etat(p)).startsWith('v4|'), 'gomme zone'); await p.click('#tq-bande [data-act="tq-annuler"]');
    await sauver(p); await sauve(p); vrai(await enBase(p) === 'Phase A 2z3m', await enBase(p)); vrai(!(await defauts(p)).length, (await defauts(p)).join());
  });
  essai('Pincement pendant un contour : carte zoomée, aucun point ajouté', TELEPHONE, 6, '#briefing-t400', async p => {
    await zone(p, 'grise'); await contour(p, [[0.5, 0.5], [0.8, 0.5], [0.8, 0.8]]); const s0 = await p.evaluate(() => TQ.v.s);
    // Un doigt posé sur le point 1 ne ferme pas la zone si un second arrive.
    const [x, y] = await ecran(p, 0.5, 0.5);
    await p.evaluate(([x, y]) => { const c = document.querySelector('#tq-cv'); c.setPointerCapture = () => {}; const e = (t, id, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true }));
      e('pointerdown', 11, x, y); e('pointerdown', 12, x + 60, y); e('pointermove', 12, x + 140, y); e('pointerup', 12, x + 140, y); e('pointerup', 11, x, y); }, [x, y]);
    vrai(await etat(p) === 'v4|lettre:A|3' && await p.evaluate(() => TQ.v.s) > s0 * 1.5, await etat(p)); await p.click('[data-act="tq-recadrer"]'); await p.click('[data-act="tq-zone-fermer"]'); vrai((await etat(p)).startsWith('v4,g3'), await etat(p));
  });
  essai('Contour ouvert : enregistrement refusé, type et gomme demandent, Déplacer le suspend', TELEPHONE, 6, '#briefing-t400', async p => {
    await zone(p, 'verte'); await poser(p, 0.5, 0.5); await sauver(p); vrai((await msg(p)).includes('zone en cours') && !await appels(p, 'briefing_calque_garder'), await msg(p));
    vrai(await p.locator('[data-act="tq-zone-fermer"]').isDisabled(), 'fermable à 1 point');
    await outil(p, 'main'); vrai(/\|1$/.test(await etat(p)), 'perdu'); await outil(p, 'gomme'); await cap(p, 'zone-non-finie'); await bouton(p, 'Continuer'); vrai(/\|1$/.test(await etat(p)), 'continuer'); await outil(p, 'gomme'); await bouton(p, 'Abandonner'); vrai(await etat(p) === base410, await etat(p));
    await outil(p, 'zone'); if (await p.locator('[data-act="tq-zt"]').count()) await p.click('[data-act="tq-zt"][data-t="verte"]'); await poser(p, 0.5, 0.5); await p.click('#tq-retour'); await p.waitForSelector('#modal-t:has-text("Changements non enregistrés")'); vrai(await p.locator('#modal-f button').count() === 2, 'Enregistrer proposé'); await cap(p, 'premier-point-isole');
    await bouton(p, 'Rester'); vrai(/\|1$/.test(await etat(p)), 'rester'); await p.click('#tq-retour'); await bouton(p, 'Abandonner'); await p.waitForSelector('#bc-q');
  });
  essai('Tous les repères sont acceptés par la base ; hors de la carte refusé', ORDINATEUR, 6, '#briefing-t400', async p => {
    await outil(p, 'repere'); const T = await p.locator('[data-act="tq-mt"]').evaluateAll(l => l.map(e => e.dataset.t)); vrai(T.length === 15, T.join());
    for (const [i, t] of T.entries()) { await p.click('[data-act="tq-mt"][data-t="' + t + '"]'); await poser(p, 0.3 + (i % 5) * 0.12, 0.4 + Math.floor(i / 5) * 0.15); }
    await p.click('[data-act="tq-mc"][data-c="#FFC107"]'); await p.fill('#tq-libelle', 'Dépôt'); await poser(p, 0.9, 0.9); vrai((await etat(p)).endsWith('Dépôt|-'), await etat(p)); await cap(p, 'ordinateur-reperes');
    await p.click('[data-act="tq-zoom"][data-k="0.7"]'); await p.click('[data-act="tq-zoom"][data-k="0.7"]'); await poser(p, 1.2, 0.5); vrai((await msg(p)).includes('intérieur de la carte'), await msg(p));
    await sauver(p); await sauve(p); vrai(await enBase(p) === 'Phase A 1z17m', await enBase(p));
    await zone(p, 'verte'); await contour(p, [[1.05, 0.5], [1.05, 0.7], [0.8, 0.7]]); await p.keyboard.press('Enter'); await sauver(p); await sauve(p); vrai(await enBase(p) === 'Phase A 2z17m', await enBase(p));
  });
  essai('Clavier : Entrée ferme, Ctrl+Z retire le point puis annule, Échap demande', ORDINATEUR, 6, '#briefing-t400', async p => {
    await zone(p, 'verte'); await contour(p, [[0.5, 0.5], [0.8, 0.5], [0.8, 0.8], [0.6, 0.9]]); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Control+z'); vrai(/\|3$/.test(await etat(p)), 'point'); await cap(p, 'ordinateur-contour');
    await p.keyboard.press('Enter'); vrai(await etat(p) === 'v4,v3|lettre:A|-', await etat(p)); await p.keyboard.press('Escape'); await p.waitForTimeout(150); vrai(await p.locator('#modal').isVisible(), 'Échap'); await bouton(p, 'Rester'); await p.keyboard.press('Control+z'); vrai(await etat(p) === base410, await etat(p));
    await p.keyboard.press('Escape'); await p.waitForSelector('#bc-q');
  });
  essai('Capture : posée à 50 %, transparence, ajustée, retirée, jamais envoyée', TELEPHONE, 6, '#briefing-t400', async p => {
    await p.setInputFiles('#tq-ref', { name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="225"><rect width="300" height="225" fill="#f0f"/></svg>') }); await p.waitForFunction(() => TQ.ref);
    vrai((await p.textContent('#tq-bande')).includes('Terminé') && await p.evaluate(() => TQ.refOp) === 0.5, 'ajuster'); await cap(p, 'capture');
    const avant = await p.evaluate(() => ({ ...TQ.v, x: TQ.ref.x, k: TQ.ref.s })), [x, y] = await ecran(p, 0.5, 0.5); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 40, y, { steps: 4 }); await p.mouse.up();
    vrai(await p.evaluate(a => TQ.ref.x > a.x + 10 && TQ.v.tx === a.tx, avant), 'capture non déplacée'); await p.click('[data-act="tq-ref-taille"][data-k="1.01"]'); vrai(await p.evaluate(a => TQ.ref.s > a.k, avant), 'taille'); await p.click('#tq-bande [data-o="main"]');
    await volet(p, 'capture'); await p.fill('#tq-op', '80'); vrai(Math.abs(await p.evaluate(() => TQ.refOp) - 0.2) < 1e-9 && await p.textContent('#tq-op-v') === '80 %', 'transparence'); await cap(p, 'capture-panneau');
    vrai(await p.locator('#tq-sauver [aria-disabled="true"]').count() === 1, 'la capture compte comme un changement'); await p.click('[data-act="tq-ref-retirer"]'); vrai(await p.evaluate(() => !TQ.ref) && !await appels(p, 'briefing_calque_garder'), 'retirée');
  });
  essai('Phase : copie sous un nom libre, nouvelle phase, nom vide refusé', TELEPHONE, 6, '#briefing-t400', async p => {
    await volet(p, 'phase'); await cap(p, 'phase'); await p.click('[data-act="tq-dupliquer"]'); vrai(await titre(p) === 'Phase B' && await etat(p) === base410, await titre(p)); vrai(await p.evaluate(() => window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400).length) === 2, 'copie déjà publiée');
    await zone(p, 'rouge'); await contour(p, [[0.5, 0.5], [0.8, 0.5], [0.8, 0.8]]); await p.click('[data-act="tq-zone-fermer"]'); await sauver(p); await sauve(p);
    vrai(await enBase(p) === 'Phase A 1z1m' && await p.evaluate(() => { const k = window.FAUSSE_BASE.briefing_calques.at(-1); return k.nom + k.ordre + k.donnees.z.length; }) === 'Phase B32', await enBase(p));
    await volet(p, 'phase'); await p.fill('#tq-nom', ''); await sauver(p); vrai((await msg(p)).includes('Donne un nom'), await msg(p)); await p.fill('#tq-nom', 'Assaut'); vrai(await titre(p) === 'Assaut', 'titre'); await sauver(p); await sauve(p);
    await p.selectOption('#tq-phase', '410'); await p.waitForTimeout(100); vrai(await titre(p) === 'Phase A', await titre(p)); await volet(p, 'phase'); await p.click('[data-act="tq-nouvelle"]'); vrai(await etat(p) === '||-' && await titre(p) === 'Phase B', await titre(p));
  });
  essai('Limites : compteur, zone et repère en trop refusés', TELEPHONE, 6, '#briefing-t401', async p => {
    await volet(p, 'phase'); await p.selectOption('#tq-phase', '413'); await p.waitForTimeout(100); const t = await p.textContent('#tq-bande'); vrai(t.includes('80 / 80 zones') && t.includes('299 / 300 repères'), t); await cap(p, 'limites'); vrai(!(await defauts(p)).length, (await defauts(p)).join());
    await zone(p, 'verte'); await poser(p, 0.9, 0.5); vrai((await msg(p)).includes('80 zones au plus') && /\|-$/.test(await etat(p)), await msg(p));
    await outil(p, 'repere'); await p.click('[data-act="tq-mt"][data-t="danger"]'); await poser(p, 0.9, 0.5); await poser(p, 0.8, 0.5); vrai((await msg(p)).includes('300 repères au plus'), await msg(p));
    await p.evaluate(() => { TQ.z = [{ t: 'verte', n: '', p: Array.from({ length: 11998 }, () => [0.123456, 0.123456]) }]; TQ.m = []; }); await zone(p, 'verte'); await contour(p, [[0.5, 0.5], [0.7, 0.5], [0.7, 0.7]]); vrai((await msg(p)).includes('12') && /\|2$/.test(await etat(p)), await msg(p) + await p.evaluate(() => TQ.enCours.length));
  });

  // ----- Enregistrer -----
  const modifier = async p => { await p.evaluate(() => { TQ.mt = 'lettre'; TQ.mn = 'Z'; }); await outil(p, 'repere'); await p.click('[data-act="tq-mt"][data-t="lettre"]'); await poser(p, 0.6, 0.6); };
  essai('Changement pendant l’envoi : reste à enregistrer', TELEPHONE, 6, '#briefing-t400', async p => {
    await modifier(p); await p.evaluate(() => { window.FAUX_PERTE_RPC = 'briefing_calque_garder'; window.FAUX_ENVOI = new Promise(r => { window.LACHER = r; }); }); await sauver(p); await cap(p, 'envoi'); await poser(p, 0.7, 0.4);
    await p.evaluate(() => { window.FAUX_ENVOI = null; window.LACHER(); }); await p.waitForSelector('#tq-sauver :text-is("Enregistrer")'); vrai(await enBase(p) === 'Phase A 1z2m', await enBase(p)); await sauver(p); await sauve(p); vrai(await enBase(p) === 'Phase A 1z3m', await enBase(p));
  });
  essai('Réponse perdue après l’écriture : relue, jamais récrite', TELEPHONE, 6, '#briefing-t400', async p => {
    await modifier(p); await perdre(p, 'briefing_calque_garder', 'apres'); await sauver(p); await sauve(p); vrai(await enBase(p) === 'Phase A 1z2m' && await appels(p, 'briefing_calque_garder') === 1, await enBase(p));
    await perdre(p, '', ''); await poser(p, 0.7, 0.4); await sauver(p); await sauve(p); vrai(await enBase(p) === 'Phase A 1z3m', 'suite ' + await enBase(p));
  });
  essai('Nouvelle phase, réponse perdue : retrouvée, pas de doublon', TELEPHONE, 6, '#briefing-t400', async p => {
    await volet(p, 'phase'); await p.click('[data-act="tq-dupliquer"]'); await perdre(p, 'briefing_calque_garder', 'apres'); await sauver(p); await sauve(p); vrai(await p.evaluate(() => window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400).length + ' ' + (TQ.id === window.FAUSSE_BASE.briefing_calques.at(-1).id)) === '3 true', 'doublon');
  });
  essai('Envoi perdu : travail gardé, puis « Réessayer »', TELEPHONE, 6, '#briefing-t400', async p => {
    await modifier(p); await perdre(p, 'briefing_calque_garder', 'avant'); await sauver(p); await p.waitForSelector('#br-msg :text("Enregistrement non confirmé")'); vrai((await etat(p)).includes('Z') && await enBase(p) === 'Phase A 1z1m', await enBase(p)); await cap(p, 'non-confirme'); vrai(!(await defauts(p)).length, (await defauts(p)).join());
    await perdre(p, '', ''); await p.click('#br-msg :text("Réessayer")'); await sauve(p); vrai(await enBase(p) === 'Phase A 1z2m', await enBase(p));
  });
  const ailleurs = p => p.evaluate(() => { const k = window.FAUSSE_BASE.briefing_calques[0]; k.modifie_le = 'v99'; k.donnees.m = []; });
  essai('Deux appareils : rien d’écrasé, copie ou relecture', TELEPHONE, 6, '#briefing-t400', async p => {
    await modifier(p); await ailleurs(p); await sauver(p); await p.waitForSelector('#modal-t:has-text("Une autre version existe")'); await cap(p, 'conflit'); vrai(await enBase(p) === 'Phase A 1z0m', await enBase(p));
    await bouton(p, 'Retour'); vrai((await etat(p)).includes('Z'), 'travail perdu'); await sauver(p); await p.waitForSelector('#modal-t:has-text("Une autre version existe")'); await bouton(p, 'Dupliquer'); vrai(await titre(p) === 'Phase B', await titre(p)); await sauver(p); await sauve(p);
    vrai(await enBase(p) === 'Phase A 1z0m' && await p.evaluate(() => window.FAUSSE_BASE.briefing_calques.at(-1).donnees.m.length) === 2, 'copie');
  });
  essai('Deux appareils : « Recharger » prend l’autre version ; phase supprimée ailleurs', TELEPHONE, 6, '#briefing-t400', async p => {
    await modifier(p); await ailleurs(p); await sauver(p); await p.waitForSelector('#modal-t:has-text("Une autre version existe")'); await bouton(p, 'Recharger'); vrai(await etat(p) === 'v4||-', await etat(p));
    await poser(p, 0.6, 0.6); await p.evaluate(() => { window.FAUSSE_BASE.briefing_calques.shift(); }); await sauver(p); await p.waitForSelector('#modal-t:has-text("n’existe plus")'); await bouton(p, 'Dupliquer'); await sauver(p); await sauve(p); vrai(await p.evaluate(() => window.FAUSSE_BASE.briefing_calques.at(-1).donnees.m.length) === 1, 'copie');
  });

  // ----- Supprimer, quitter -----
  essai('Supprimer : séance ouverte et plan bloquent, séance fermée annoncée, réponse perdue', TELEPHONE, 6, '#briefing-t400', async p => {
    await volet(p, 'phase'); await p.click('[data-act="tq-supprimer"]'); await p.waitForSelector('#modal-t:has-text("Phase utilisée")'); vrai((await p.textContent('#modal-b')).includes('Briefing Alpha'), await p.textContent('#modal-b')); await cap(p, 'phase-utilisee'); await bouton(p, 'Fermer');
    await p.selectOption('#tq-phase', '411'); await volet(p, 'phase'); await p.click('[data-act="tq-supprimer"]'); await p.waitForSelector('#modal-b:has-text("Attaque éclair")'); await bouton(p, 'Fermer'); vrai(!await appels(p, 'briefing_calque_supprimer'), 'supprimée');
    await p.click('#tq-retour'); await p.waitForSelector('#bc-q'); await p.evaluate(() => { location.hash = '#briefing-t401'; }); await p.waitForFunction(() => TQ.pret && TQ.carte.id === 401); await volet(p, 'phase'); await p.click('[data-act="tq-supprimer"]'); await p.waitForSelector('#modal-b:has-text("Sans phase")'); await cap(p, 'supprimer');
    await perdre(p, 'briefing_calque_supprimer', 'apres'); await bouton(p, 'Supprimer'); vrai(await enBase(p, 412) === 'absente' && await titre(p) === 'Pleine' && !await p.locator('#modal').isVisible(), await titre(p));
  });
  essai('Retour du téléphone : feuille d’abord, puis question, puis liste', TELEPHONE, 6, '#briefing-t400', async p => {
    await volet(p, 'phase'); await p.goBack(); await p.waitForTimeout(200); vrai(!await p.locator('#br-volet').isVisible() && await p.locator('#tq').isVisible(), 'feuille');
    await modifier(p); await p.goBack(); await p.waitForTimeout(300); vrai(await p.locator('#modal').isVisible() && (await etat(p)).includes('Z') && await p.evaluate(() => location.hash) === '#briefing-t400', 'sortie sans question'); await cap(p, 'quitter');
    await bouton(p, 'Rester'); await p.goBack(); await p.waitForTimeout(300); vrai((await etat(p)).includes('Z'), 'second retour'); await bouton(p, /^Enregistrer$/); await p.waitForFunction(() => !document.querySelector('#tq')); vrai(await enBase(p) === 'Phase A 1z2m', await enBase(p));
  });
  essai('Vers les icônes sans rien perdre ; changer de phase demande', TELEPHONE, 6, '#briefing-t400', async p => {
    await modifier(p); await p.evaluate(() => { location.hash = '#compte'; }); await p.waitForTimeout(300); vrai(await p.locator('#tq').isVisible() && await p.locator('#modal').isVisible(), 'lien du site'); await bouton(p, 'Rester');
    await volet(p, 'phase'); await p.selectOption('#tq-phase', '411'); await p.waitForTimeout(100); vrai(await p.inputValue('#tq-phase') === '410', 'liste changée trop tôt'); await bouton(p, 'Abandonner'); vrai(await titre(p) === 'Phase C', await titre(p));
  });
  essai('Phases illisibles : rien ne s’enregistre, « Réessayer »', TELEPHONE, 6, '#briefing-cartes', async p => {
    await perdre(p, 'briefing_calques', 'avant'); await p.evaluate(() => { location.hash = '#briefing-t400'; }); await p.waitForSelector('#br-msg :text("Phases non lues")'); await p.evaluate(() => document.querySelector('[data-act="tq-enregistrer"]').click()); vrai(!await appels(p, 'briefing_calque_garder'), 'envoyé'); await cap(p, 'non-lues');
    await perdre(p, '', ''); await p.click('#br-msg :text("Réessayer")'); await p.waitForFunction(() => TQ.pret); vrai(await etat(p) === base410, await etat(p));
  });
  for (const [t, opts, F] of [['téléphone', TELEPHONE, ['320x568', '380x800', '568x320', '800x380']], ['ordinateur', ORDINATEUR, ['1280x800', '800x1280']]])
    essai('Panneaux sur chaque format, même carte montée : ' + t, opts, 6, '#briefing-t400', async p => {
      await p.evaluate(() => { document.querySelector('#tq-cv').marque = 1; });
      for (const d of F) {
        const [w, h] = d.split('x').map(Number); await taille(p, w, h);
        const voir = async nom => { await p.waitForTimeout(80); vrai(!(await defauts(p)).length, d + ' ' + nom + ' : ' + (await defauts(p)).join(' ; ')); await cap(p, 'format-' + d + '-' + nom); };
        await voir('depart');
        for (const v of ['phase', 'capture', 'plus', 'sources', 'aide']) { await volet(p, v); await voir(v); if (w < h && w < 1024) await p.click('[data-act="tq-volet-fermer"]'); }
        await outil(p, 'repere'); await voir('repere'); await p.click('[data-act="tq-mt"][data-t="danger"]'); await voir('repere-choisi');
        await zone(p, 'objectif'); await contour(p, [[0.4, 0.4], [0.6, 0.4], [0.6, 0.6]]); await voir('contour'); await p.click('[data-act="tq-zone-fermer"]:visible'); vrai((await etat(p)).startsWith('v4,o3'), d + await etat(p));
        await p.locator('[data-act="tq-annuler"]:visible').first().click();
        if (!(w < h && w < 1024)) { await p.click('[data-act="tq-volet-fermer"]'); await voir('replie'); await p.click('#tq-montrer'); }
        await outil(p, 'main');
      }
      vrai(await p.evaluate(() => document.querySelector('#tq-cv').marque === 1), 'canevas remplacé');
    });
  essai('Membre : traceur fermé, rien demandé à la base', TELEPHONE, 2, '#briefing', async p => {
    await p.evaluate(() => { location.hash = '#briefing-t400'; }); await p.waitForSelector('text=réservé à l’administration'); vrai(!await appels(p, 'briefing_calques'), 'phases lues');
  });

  if (process.env.SEUL) essais.splice(0, essais.length, ...essais.filter(e => e.nom.includes(process.env.SEUL)));
  await Promise.all([1, 2, 3, 4].map(async () => { while (essais.length) await essais.shift()(); }));
  await b.close(); srv.close();
  if (erreurs.length) { echecs++; console.log('ERREURS DE LA PAGE :\n' + erreurs.join('\n')); }
  console.log((echecs ? 'ÉCHEC : ' + echecs : 'RÉUSSI') + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

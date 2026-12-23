// Essai de la salle de briefing refaite (docs/REFONTE-BRIEFING.md, session 1) : place de la carte et des commandes sur sept
// tailles d'écran, un seul panneau, messages hors de la carte, coupure du réseau, accès retiré, dessins par phase et par carte, envois perdus puis renvoyés sans doublon (session 3),
// couches, véhicules, sources, participants, voix et pastille (session 2), main levée et droits de la voix (session 5), mémoire et échanges (session 8), Échap et Retour d'Android, centre gardé à la rotation, geste interrompu, visiteur extérieur.
// Fausse base en mémoire (faux-supabase.js + briefing-faux.js) : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/briefing-salle.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), CAPTURES = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-salle-')));
fs.mkdirSync(CAPTURES, { recursive: true });
const PORT = Number(process.env.DFMM_SALLE_PORT || 8785), URL0 = 'http://localhost:' + PORT + '/';
const base = { saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], cagnotte_compteur: [{ id: 1, dernier: 0 }] };
for (const t of ['parametres', 'periodes', 'comptes_jeu', 'comptes_periodes', 'pseudos_historique', 'sanctions', 'dossiers', 'convocations', 'messages_litige', 'lots', 'actualites', 'messages', 'publications', 'matchs', 'matchs_exceptions', 'match_lignes', 'captures', 'registre', 'journal', 'demandes', 'notifications', 'volsever_appels', 'parametres_historique', 'membres_prives', 'jours_match', 'salles', 'participations', 'evenements', 'contributions', 'creneaux', 'disponibilites']) base[t] = [];
base.membres = [1, 2, 3, 4, 5, 6].map(i => ({ id: i, matricule: 99450 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' }));
base.briefing_cartes = [{ id: 400, nom: 'TFH - Essai', fichier: 'essai.jpg', largeur: 600, hauteur: 450 }, { id: 401, nom: 'Autre carte', fichier: 'autre.jpg', largeur: 600, hauteur: 450 }];
base.briefing_calques = [['TFH · A', 1], ['TFH · D1 / D2', 2], ['Phase A', 3]].map(([nom, ordre], i) => ({ id: 410 + i, carte_id: 400, nom, ordre, donnees: { z: [], m: [] } }));
base.briefing_seances = [{ id: 1, titre: 'Briefing Alpha', carte_id: 400, calque_id: 410, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T15:00:00Z' },
  { id: 2, titre: 'Briefing Bravo', carte_id: 401, calque_id: null, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T14:00:00Z' }];
base.briefing_invites = [{ seance_id: 1, membre_id: 2, role: 'parle' }, { seance_id: 1, membre_id: 3, role: 'ecoute' }];
base.briefing_flux = [{ id: 450, seance_id: 1, membre_id: 6, type: 'trait', donnees: { o: 'stylo', c: '#E53935', e: 6, p: [[0.3, 0.3], [0.7, 0.3]] } }];
const TYPES = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  if (u === '/base.js') { r.writeHead(200, { 'Content-Type': TYPES['.js'] }); r.end('window.FAUSSE_BASE = ' + JSON.stringify(base) + ';'); return; }
  fs.readFile(/^\/(faux-supabase|discussions-faux|briefing-faux)\.js$/.test(u) ? path.join(__dirname, u) : path.join(SITE, u), (e, d) => {
    if (e) { r.writeHead(404); r.end(); return; }
    if (u === '/index.html') d = d.toString().replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, ['base', 'faux-supabase', 'discussions-faux', 'briefing-faux'].map(f => '<script src="' + f + '.js"></script>').join(''));
    if (u === '/js/app.js') d = d.toString().replace(/\ndemarrer\(\);\n/, '\nObject.assign(window, { BR, brMajSalle });$&');   // état de la salle, lisible par l'essai seulement
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(u)] || 'application/octet-stream' }); r.end(d);
  });
});
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, ORDINATEUR = { viewport: { width: 1280, height: 800 } };

srv.listen(PORT, async () => {
  const b = await chromium.launch(), erreurs = []; let echecs = 0;
  const vrai = (ok, msg) => { if (!ok) throw Error(msg); };
  const ouvrir = async (opts, moi, extra) => {
    const c = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await c.addInitScript(([moi, extra]) => { if (moi !== 6) { localStorage.setItem('faux-membre', '1'); window.FAUX_MOI = moi; } Object.assign(window, extra); }, [moi, extra || {}]);
    const p = await c.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) erreurs.push(m.text()); });
    if (extra?.HORLOGE) await p.clock.install({ time: new Date('2026-12-14T15:00:00Z') }); else await p.clock.setFixedTime(new Date('2026-12-14T15:00:00Z'));
    await p.goto(URL0 + '#briefing'); await p.waitForSelector('#br-zone a[href="#briefing-1"]');
    await p.click('#br-zone a[href="#briefing-1"]'); await p.waitForSelector('#br-bas .br-b'); await p.waitForTimeout(400);
    return { c, p };
  };
  // Une fenêtre par essai, trois à la fois : aucun essai ne dépend d'un autre.
  const essais = [];
  const essai = (nom, opts, moi, fn, extra) => essais.push(async () => {
    if (process.env.SEUL && !nom.includes(process.env.SEUL)) return;
    let c;
    try { const o = await ouvrir(opts, moi, extra); c = o.c; await fn(o.p); console.log('OK  ' + nom); }
    catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n').slice(0, 3).join(' ')); }
    await c?.close();
  });
  const boite = (p, s) => p.locator(s).first().boundingBox();
  const msg = p => p.textContent('#br-msg');
  const cap = (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png') });
  const taille = async (p, width, height) => { await p.setViewportSize({ width, height }); await p.waitForTimeout(350); };
  const volet = (p, v) => p.locator('.br-direct [data-act="br-volet"][data-v="' + v + '"]:visible').first().click();
  const flux = (p, type) => p.evaluate(t => window.FAUSSE_BASE.briefing_flux.filter(f => f.type === t).length, type);
  const peint = p => p.evaluate(() => { const v = document.querySelector('#br-cv'), d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 90 && d[i + 2] < 90) n++; return n; });
  const defauts = p => p.evaluate(() => {
    const L = document.documentElement.scrollWidth > innerWidth ? ['débordement'] : [], corps = document.querySelector('#br-volet-c');
    for (const e of document.querySelectorAll('.br-direct :is(.br-b, .br-c, select)')) {
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      const dedans = corps.contains(e);
      if (r.height < 44 || (r.width < 44 && !e.matches('.br-c'))) L.push('petit : ' + e.textContent + Math.round(r.width) + 'x' + Math.round(r.height));
      if (r.left < 0 || r.right > innerWidth + 1 || (!dedans && (r.top < 0 || r.bottom > innerHeight + 1))) L.push('dehors : ' + e.textContent);
      if (!(e.getAttribute('aria-label') || e.textContent.trim())) L.push('sans nom : ' + e.outerHTML.slice(0, 80));
    }
    return L;
  });
  const role = { 6: 'hôte', 2: 'parle', 3: 'spectateur' };

  // Haut et hauteur de la carte, dès l'entrée, sans défilement.
  for (const [moi, attendu] of [[6, { '380x800': [56, 630], '320x568': [56, 395], '800x380': [48, 275], '568x320': [48, 215], '1280x800': [56, 687], '800x1280': [56, 1110] }],
    [2, { '380x800': [56, 630], '320x568': [56, 395], '1280x800': [56, 687] }], [3, { '380x800': [56, 680], '320x568': [56, 450], '800x380': [48, 275], '1280x800': [56, 687] }]])
    essai('Carte dès l’entrée, commandes atteignables, chaque panneau : ' + role[moi], TELEPHONE, moi, async p => {
      for (const [t, [haut, h]] of Object.entries(attendu)) {
        const [w, H] = t.split('x').map(Number); await taille(p, w, H);
        const r = await boite(p, '#br-cv'); vrai(r.y === haut && r.height >= h, t + ' : ' + JSON.stringify(r));
        vrai(!(await defauts(p)).length, t + ' : ' + (await defauts(p)).join(' ; '));
        await cap(p, role[moi] + '-' + t);
        for (const v of moi === 6 ? ['phase', 'outils', 'plus', 'couches', 'voix'] : moi === 2 ? ['outils', 'gens', 'plus', 'couches'] : ['plus', 'couches']) {
          if (!await p.locator('.br-direct [data-v="' + v + '"]:visible').count()) continue;
          await volet(p, v); await p.waitForTimeout(150);
          const f = await boite(p, '#br-volet'), s = await boite(p, '#br-scene');
          vrai(!(await defauts(p)).length, t + ' ' + v + ' : ' + (await defauts(p)).join(' ; '));
          if (H > w && w < 1024) vrai(f.height <= H * 0.42 + 1 && f.y >= s.y + s.height - 1, 'feuille sur la carte ' + t); else vrai(f.x >= s.x + s.width - 1, 'colonne sur la carte ' + t);
          vrai(await p.locator('#br-volet:visible').count() === 1 && await p.evaluate(() => document.activeElement.id) === 'br-volet-t', 'focus du panneau ' + v);
          await cap(p, role[moi] + '-' + t + '-' + v);
          await p.click('[data-act="br-volet-fermer"]'); await p.waitForTimeout(100);
          vrai(await p.evaluate(() => document.activeElement.dataset.act) === 'br-volet', 'focus non rendu ' + v);
        }
        await p.click('#br-plein'); await p.waitForTimeout(300);
        const e = await boite(p, '#br-scene'); vrai(e.x === 0 && e.y === 0 && e.height === H, 'plein écran ' + t);
        vrai(!(await defauts(p)).length, 'plein écran ' + t + ' : ' + (await defauts(p)).join(' ; '));
        await cap(p, role[moi] + '-' + t + '-plein');
        await p.click('.br-sortie'); await p.waitForTimeout(200);
      }
    });
  essai('Phase en deux touches, noms lisibles, un trait annulé du pouce', TELEPHONE, 6, async p => {
    await volet(p, 'phase');
    const noms = await p.locator('[data-act="br-phase"]').evaluateAll(l => l.map(e => [...e.children].map(x => x.textContent).join('|')));
    vrai(noms.join() === 'Sans phase,Phase A,Phase D1 / D2,Phase A', noms.join());
    await p.click('[data-act="br-phase"]:has-text("D1 / D2")'); await p.waitForTimeout(500);
    vrai(await p.textContent('#br-lieu') === 'Essai / Phase D1 / D2', await p.textContent('#br-lieu'));
    vrai(await p.locator('#br-volet').isHidden(), 'feuille restée ouverte');
    vrai(await p.evaluate(() => window.FAUSSE_BASE.briefing_seances[0].calque_id) === 411, 'phase non envoyée');
    await p.click('#br-bas [data-o="stylo"]');
    const r = await boite(p, '#br-cv');
    await p.mouse.move(r.x + 80, r.y + 420); await p.mouse.down(); await p.mouse.move(r.x + 200, r.y + 440, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300);
    vrai(await flux(p, 'trait') === 2, 'trait non envoyé');
    await p.click('#br-cote [data-act="br-annuler"]'); await p.waitForTimeout(300);
    vrai(await flux(p, 'efface') === 1, 'trait non annulé');
    // Sur une carte fournie, une phase tracée par l'administration se distingue de la phase du même nom.
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_cartes.find(c => c.id === 400).nom = 'TFH - Cyclone'; window.FAUX_STATUT('SUBSCRIBED'); }); await p.waitForTimeout(400);
    await volet(p, 'phase');
    vrai((await p.innerText('#br-volet-c')).split('Tracée par DFMM').length === 2, await p.innerText('#br-volet-c'));
  });
  // ----- Dessins par phase, réessai sans doublon (session 3) -----
  const traits = p => p.evaluate(() => window.FAUSSE_BASE.briefing_flux.filter(f => f.type === 'trait' && f.id > 450).map(f => [f.carte_id, f.calque_id, f.membre_id].join('/')).join(' '));
  const rose = p => p.evaluate(() => { const v = document.querySelector('#br-cv'), d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > d[i] + 70 && d[i + 2] > d[i + 1] + 30) n++; return n; });
  const poser = async (p, x = 0.5, y = 0.6) => { const r = await boite(p, '#br-cv'); await p.mouse.click(r.x + r.width * x, r.y + r.height * y); await p.waitForTimeout(150); };
  const icone = p => p.evaluate(() => { BR.outil = BR.dernier = 'icone'; BR.couleur = '#2F80ED'; brMajSalle(); });
  const phase = async (p, t) => { if (!await p.locator('[data-act="br-phase"]').count()) await volet(p, 'phase'); await p.locator('[data-act="br-phase"]').filter({ hasText: t }).first().click(); await p.waitForTimeout(350); };
  // L'hôte change de phase depuis un autre appareil.
  const phaseHote = (p, id) => p.evaluate(id => { const s = window.FAUSSE_BASE.briefing_seances[0], avant = s.calque_id; s.calque_id = id; window.FAUX_DIRECT({ type: 'calque', carte_id: 400, calque_id: avant, acteur: 0, membre_id: 6, donnees: { calque_id: id } }); }, id);
  const vider = async (p, portee) => { if (await p.locator('[data-act="br-volet-fermer"]:visible').count()) await p.click('[data-act="br-volet-fermer"]'); await p.locator('[data-act="br-vider"][data-p="' + portee + '"]').click(); };
  essai('Changer de carte sans avertissement : les dessins reviennent avec la carte', ORDINATEUR, 6, async p => {
    const avant = await peint(p); vrai(avant > 100, 'dessin absent');
    await p.selectOption('#br-carte-s', '401'); await p.waitForTimeout(500);
    vrai(await p.locator('#modal').isHidden() && await p.textContent('#br-lieu') === 'Autre carte', 'carte non changée');
    vrai((await msg(p)).includes('restent disponibles jusqu’à la fermeture'), await msg(p));
    vrai(await peint(p) < 50, 'dessin de l’autre carte affiché');
    await p.selectOption('#br-carte-s', '400'); await p.waitForTimeout(400); vrai(await peint(p) < 50, '« Sans phase » montre le dessin de la phase A');
    await phase(p, /^Phase A$/); vrai(await peint(p) === avant, 'dessin non retrouvé');
  });
  essai('Un dessin par phase : affichage, historique, deux effacements', ORDINATEUR, 6, async p => {
    await icone(p); await poser(p); const un = await rose(p); vrai(un > 50, 'icône absente');
    await phase(p, 'D1 / D2'); vrai(await rose(p) === 0 && await peint(p) < 50, 'dessins de la phase A en D');
    await poser(p, 0.4); await poser(p, 0.6); vrai(await rose(p) > un, 'icônes de D absentes');
    await p.click('.br-direct [data-act="br-annuler"]:visible'); await p.waitForTimeout(200);
    await phase(p, /^Phase A$/); vrai(await rose(p) === un, 'phase A changée');
    vrai(await p.locator('[data-act="br-retablir"]:visible').first().isDisabled(), 'historique de D en A');
    await phase(p, 'D1 / D2'); await p.locator('[data-act="br-retablir"]:visible').first().click(); await p.waitForTimeout(200);
    vrai(await traits(p) === '400/410/6 400/411/6 400/411/6 400/411/6', await traits(p));
    await phase(p, 'Sans phase'); await poser(p); vrai((await traits(p)).endsWith('400//6'), await traits(p));
    await phase(p, 'D1 / D2');
    await vider(p, 'phase');
    vrai((await p.textContent('#modal-b')).includes('« Phase D1 / D2 » (Essai)') && await p.locator('#modal-f button').first().textContent() === 'Annuler', await p.textContent('#modal-b'));
    await cap(p, 'effacer-phase');
    await p.click('#modal-f button:has-text("Effacer cette phase")'); await p.waitForTimeout(250); vrai(await rose(p) === 0, 'phase non effacée');
    await phase(p, /^Phase A$/); vrai(await rose(p) === un, 'phase A effacée aussi');
    await vider(p, 'carte'); await p.click('#modal-f button:has-text("Tout effacer")'); await p.waitForTimeout(250);
    vrai(await rose(p) === 0, 'A non effacée'); await phase(p, 'Sans phase'); vrai(await rose(p) === 0, 'Sans phase non effacée');
  });
  essai('Envoi perdu avant la base : gardé, renvoyé, un seul dessin', TELEPHONE, 2, async p => {
    await icone(p); await p.evaluate(() => { window.FAUX_PERTE = 'avant'; }); await poser(p);
    await p.waitForSelector('#br-msg :text("Dessin non confirmé")'); vrai(await rose(p) > 0, 'aperçu absent'); await cap(p, 'non-confirme');
    await p.evaluate(() => window.FAUX_STATUT('CHANNEL_ERROR')); await taille(p, 320, 568); vrai(!(await defauts(p)).length, '320 : ' + (await defauts(p)).join(' ; ')); await cap(p, 'non-confirme-320'); await taille(p, 380, 800); await p.evaluate(() => window.FAUX_STATUT('SUBSCRIBED')); await p.waitForTimeout(200);
    vrai(!(await defauts(p)).length, (await defauts(p)).join(' ; '));
    await p.waitForTimeout(1900); vrai(await traits(p) === '', await traits(p)); await poser(p, 0.3);
    await p.waitForSelector('#br-msg :text("2 dessins non confirmés")');
    await p.click('[data-act="br-abandonner"]'); await p.click('#modal-f button:has-text("Annuler")');
    await p.evaluate(() => { window.FAUX_PERTE = ''; }); await p.click('#br-msg [data-act="br-reessayer"]');
    await p.waitForFunction(() => !document.querySelector('#br-msg').textContent); vrai(await traits(p) === '400/410/2 400/410/2', await traits(p));
    await p.evaluate(() => { window.FAUX_PERTE = 'avant'; }); await poser(p, 0.7); await p.waitForSelector('[data-act="br-abandonner"]');
    await p.click('[data-act="br-abandonner"]'); await p.click('#modal-f button:has-text("Abandonner")'); await p.waitForFunction(() => !document.querySelector('#br-msg').textContent);
    await p.evaluate(() => { window.FAUX_PERTE = ''; window.FAUX_TOUR(); }); await p.waitForTimeout(300); vrai((await traits(p)).split(' ').length === 2, 'dessin abandonné envoyé');
  });
  essai('Réponse perdue après l’écriture : un seul dessin, annulable', TELEPHONE, 2, async p => {
    await icone(p); await p.evaluate(() => { window.FAUX_PERTE = 'apres'; window.FAUX_SANS_ECHO = true; }); await poser(p);
    await p.waitForSelector('#br-msg :text("Dessin non confirmé")'); vrai(await traits(p) === '400/410/2', await traits(p));
    await p.evaluate(() => { window.FAUX_PERTE = ''; }); await p.waitForFunction(() => !document.querySelector('#br-msg').textContent);
    vrai(await traits(p) === '400/410/2' && await p.evaluate(() => BR.traits.size) === 2, 'doublon : ' + await traits(p));
    await p.click('.br-direct [data-act="br-annuler"]:visible'); await p.waitForTimeout(250); vrai(await rose(p) === 0 && await flux(p, 'efface') === 1, 'non annulé');
  });
  essai('Réponse perdue, écho du direct reçu : confirmé tout seul', TELEPHONE, 2, async p => {
    await icone(p); await p.evaluate(() => { window.FAUX_PERTE = 'apres'; }); await poser(p); await p.waitForTimeout(300);
    vrai(await msg(p) === '' && await traits(p) === '400/410/2' && await p.evaluate(() => BR.traits.size) === 2, await msg(p));
  });
  essai('Phase changée par l’hôte : geste arrêté, dessin en attente et texte gardés dans leur phase', TELEPHONE, 2, async p => {
    await icone(p); await p.evaluate(() => { window.FAUX_PERTE = 'avant'; }); await poser(p); await p.waitForSelector('[data-act="br-abandonner"]');
    await p.evaluate(() => { BR.outil = 'stylo'; }); const r = await boite(p, '#br-cv');
    await p.mouse.move(r.x + 60, r.y + 300); await p.mouse.down(); await p.mouse.move(r.x + 160, r.y + 340, { steps: 4 });
    await p.evaluate(() => { window.FAUX_PERTE = ''; }); await phaseHote(p, 411); await p.waitForTimeout(400);
    vrai((await msg(p)).includes('La phase a changé'), await msg(p)); await p.mouse.move(r.x + 200, r.y + 360); await p.mouse.up(); await p.waitForTimeout(200);
    vrai(await traits(p) === '400/410/2' && await rose(p) === 0, await traits(p));
    await p.evaluate(() => { BR.outil = 'texte'; }); await poser(p, 0.4, 0.4); await p.fill('#br-txt', 'Point B'); await phaseHote(p, 410); await p.waitForTimeout(300);
    await p.click('#modal-f button:has-text("Placer")'); await p.waitForTimeout(300); vrai(await traits(p) === '400/410/2 400/411/2', await traits(p));
    vrai((await msg(p)).includes('Texte gardé'), await msg(p));
  });
  essai('File pleine, puis droit de dessiner retiré', TELEPHONE, 2, async p => {
    await icone(p); await p.evaluate(() => { window.FAUX_PERTE = 'avant'; }); for (let i = 0; i < 11; i++) await poser(p, 0.2 + i * 0.05);
    vrai((await msg(p)).includes('Attends que tes derniers dessins') && await p.evaluate(() => BR.file.ops.length) === 10, await msg(p));
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_seances[0].dessin_invites = false; window.FAUX_DIRECT({ type: 'dessin', donnees: { invites: false } }); window.FAUX_PERTE = ''; window.FAUX_TOUR(); }); await p.waitForTimeout(400);
    vrai(await p.evaluate(() => BR.file.ops.length) === 0 && await traits(p) === '' && await rose(p) === 0, 'dessins envoyés sans le droit');
  });
  essai('Phase effacée par l’hôte pendant une coupure : dessin refusé et retiré', TELEPHONE, 2, async p => {
    await icone(p); await p.evaluate(() => { window.FAUX_PERTE = 'avant'; }); await poser(p); await p.waitForSelector('[data-act="br-abandonner"]');
    await p.evaluate(() => { window.FAUX_DIRECT({ type: 'vide', membre_id: 6, donnees: { portee: 'phase' } }); window.FAUX_PERTE = ''; window.FAUX_TOUR(); });
    await p.waitForSelector('#br-msg :text("effacée entre-temps")'); vrai(await traits(p) === '' && await rose(p) === 0, await traits(p));
  });
  essai('Hôte : dessin d’un invité gommé puis remis à son nom, place presque pleine', ORDINATEUR, 6, async p => {
    await p.evaluate(() => window.FAUX_DIRECT({ type: 'trait', membre_id: 2, donnees: { o: 'icone', i: 'objectif', c: '#2F80ED', e: 4, p: [[0.5, 0.6]] } })); await p.waitForTimeout(200);
    const c = await p.evaluate(() => { const r = document.querySelector('#br-cv').getBoundingClientRect(), i = BR.img; BR.outil = 'gomme'; return [r.x + BR.v.tx + 0.5 * i.naturalWidth * BR.v.s, r.y + BR.v.ty + 0.6 * i.naturalHeight * BR.v.s]; });
    await p.mouse.click(...c); await p.waitForTimeout(250); vrai(await rose(p) === 0, 'non gommé');
    await p.keyboard.press('Control+z'); await p.waitForTimeout(250); vrai(await traits(p) === '400/410/2 400/410/2' && await rose(p) > 0, await traits(p));
    await p.evaluate(() => { window.FAUX_PLACE = 85; window.FAUX_STATUT('SUBSCRIBED'); }); await p.waitForSelector('#br-msg :text("85 %")');
  });
  essai('Coupure du réseau : carte et dessins gardés, puis reprise', TELEPHONE, 3, async p => {
    const avant = await peint(p); vrai(avant > 100, 'dessin absent');
    await p.evaluate(() => { localStorage.setItem('faux-hors-ligne', '1'); window.FAUX_STATUT('CHANNEL_ERROR'); });
    vrai((await msg(p)).includes('Direct interrompu'), await msg(p));
    await p.evaluate(() => { window.FAUX_TOUR(); });
    await p.waitForSelector('#br-msg :text("Connexion perdue")');
    vrai(await peint(p) === avant && await p.textContent('#br-lieu') === 'Essai / Phase A', 'carte vidée');
    vrai(await p.locator('#br-msg [data-act="br-reessayer"]').isVisible(), 'pas de reprise');
    await cap(p, 'coupure');
    await p.evaluate(() => { localStorage.removeItem('faux-hors-ligne'); window.FAUX_STATUT('SUBSCRIBED'); });
    await p.waitForFunction(() => !document.querySelector('#br-msg').textContent);
    vrai(await peint(p) === avant, 'dessins perdus');
  });
  essai('Hors ligne à l’entrée, puis « Réessayer »', TELEPHONE, 3, async p => {
    await p.click('.br-haut a'); await p.waitForSelector('#br-zone a[href="#briefing-1"]');
    await p.evaluate(() => localStorage.setItem('faux-hors-ligne', '1'));
    await p.click('#br-zone a[href="#briefing-1"]');
    await p.waitForSelector('#br-msg :text("Internet est nécessaire pour le briefing.")');
    await cap(p, 'hors-ligne-entree');
    await p.evaluate(() => { localStorage.removeItem('faux-hors-ligne'); });
    await p.click('[data-act="br-reessayer"]'); await p.waitForFunction(() => document.querySelector('#br-lieu').textContent === 'Essai / Phase A');
    vrai(await msg(p) === '', await msg(p));
  });
  essai('Accès retiré : tout s’efface, retour aux séances', TELEPHONE, 3, async p => {
    await p.evaluate(async () => { window.FAUSSE_BASE.briefing_invites = []; await window.FAUX_TOUR(); }); await p.waitForTimeout(300);
    vrai((await msg(p)).includes('Séance terminée ou accès retiré.') && await peint(p) === 0 && !await p.locator('#br-bas .br-b').count(), 'reste à l’écran');
    await cap(p, 'acces-retire');
    await p.click('#br-msg a'); await p.waitForTimeout(400);
    vrai(await p.evaluate(() => location.hash) === '#briefing' && !await p.locator('.br-direct').count(), 'liste non rouverte');
  });
  essai('Dessin retiré pendant un itinéraire : retour à « Déplacer »', TELEPHONE, 2, async p => {
    await volet(p, 'outils'); await p.click('#br-volet [data-o="route"]');
    const r = await boite(p, '#br-cv'); await p.touchscreen.tap(r.x + 100, r.y + 300); await p.waitForTimeout(400); await p.touchscreen.tap(r.x + 200, r.y + 350); await p.waitForTimeout(200);
    vrai((await p.textContent('#br-actif')).includes('2 points placés') && await p.locator('[data-act="br-route-fin"]').isVisible(), await p.textContent('#br-actif'));
    await cap(p, 'itineraire');
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_seances[0].dessin_invites = false; window.FAUX_DIRECT({ type: 'dessin', membre_id: 6, donnees: { invites: false } }); }); await p.waitForTimeout(300);
    vrai((await msg(p)).includes('Tu peux regarder et parler.') && await p.textContent('#br-actif') === '' && !await p.locator('[data-act="br-outil"]').count(), 'outils encore là');
    vrai(await flux(p, 'trait') === 1, 'itinéraire envoyé');
  });
  essai('Retour d’Android : panneau, plein écran, puis liste', TELEPHONE, 6, async p => {
    await p.click('#br-plein'); await volet(p, 'outils'); await p.waitForTimeout(200);
    await p.goBack(); await p.waitForTimeout(300);
    vrai(await p.locator('#br-volet').isHidden() && await p.locator('.br-sortie').isVisible(), 'premier retour');
    await p.goBack(); await p.waitForTimeout(300);
    vrai(await p.locator('#br-plein').isVisible() && await p.evaluate(() => location.hash) === '#briefing-1', 'deuxième retour');
    // Un panneau fermé à la main ne laisse pas de retour à vide.
    await volet(p, 'outils'); await p.click('[data-act="br-volet-fermer"]'); await p.waitForTimeout(300);
    await p.goBack(); await p.waitForTimeout(500);
    vrai(await p.evaluate(() => location.hash) === '#briefing' && !await p.locator('.br-direct').count(), 'troisième retour');
  });
  essai('Clavier : Ctrl+Z, Ctrl+Maj+Z, Échap une étape à la fois', ORDINATEUR, 6, async p => {
    await p.click('#br-bas [data-o="stylo"]'); const r = await boite(p, '#br-cv');
    await p.mouse.move(r.x + 300, r.y + 300); await p.mouse.down(); await p.mouse.move(r.x + 400, r.y + 320, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(300);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(300); vrai(await flux(p, 'efface') === 1, 'Ctrl+Z');
    await p.keyboard.press('Control+Shift+Z'); await p.waitForTimeout(300); vrai(await flux(p, 'trait') === 3, 'Ctrl+Maj+Z');
    // Masquer puis réafficher la colonne, la carte s'élargit.
    await p.click('[data-act="br-volet-fermer"]'); await p.waitForTimeout(300);
    vrai((await boite(p, '#br-cv')).width === 1280, 'colonne non repliée');
    await p.click('#br-montrer'); await p.waitForTimeout(300); vrai((await boite(p, '#br-cv')).width === 968, 'colonne non rouverte');
    await p.click('#br-plein'); await volet(p, 'outils');
    await p.keyboard.press('Escape'); vrai(await p.locator('#br-volet').isHidden() && await p.locator('.br-sortie').isVisible(), 'premier Échap');
    await p.keyboard.press('Escape'); vrai(await p.locator('#br-plein').isVisible(), 'deuxième Échap');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); vrai(await p.evaluate(() => location.hash) === '#briefing', 'troisième Échap');
  });
  essai('Tourner deux fois garde le point visé ; geste interrompu sans trait', TELEPHONE, 6, async p => {
    await volet(p, 'plus'); for (let i = 0; i < 3; i++) await p.click('[data-act="br-zoom"][data-k="1.4"]'); await p.click('[data-act="br-volet-fermer"]'); await p.waitForTimeout(300);
    let r = await boite(p, '#br-cv');
    await p.mouse.move(r.x + 190, r.y + 300); await p.mouse.down(); await p.mouse.move(r.x + 110, r.y + 260, { steps: 4 }); await p.mouse.up();
    await p.click('#br-bas [data-o="stylo"]');
    const viser = async () => { const r = await boite(p, '#br-cv'), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 3, y); await p.mouse.up(); await p.waitForTimeout(250);
      return p.evaluate(() => window.FAUSSE_BASE.briefing_flux.filter(f => f.type === 'trait').at(-1).donnees.p[0]); };
    const a = await viser(); await taille(p, 800, 380); const c = await viser(); await taille(p, 380, 800); const d = await viser();
    for (const q of [c, d]) vrai(Math.hypot(q[0] - a[0], q[1] - a[1]) < 0.01, JSON.stringify([a, c, d]));
    const n = await flux(p, 'trait'); r = await boite(p, '#br-cv');
    await p.mouse.move(r.x + 100, r.y + 300); await p.mouse.down(); await p.mouse.move(r.x + 160, r.y + 300);
    await p.evaluate(() => document.querySelector('#br-cv').dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, pointerType: 'mouse', bubbles: true }))); await p.mouse.up(); await p.waitForTimeout(250);
    vrai(await flux(p, 'trait') === n, 'geste interrompu envoyé');
  });
  essai('Hôte sans carte : « Choisir une carte » mène à la liste', TELEPHONE, 6, async p => {
    await p.click('.br-haut a'); await p.waitForSelector('#br-zone a[href="#briefing-1"]');
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_seances[0].carte_id = null; }); await p.click('#br-zone a[href="#briefing-1"]'); await p.click('#br-vide .br-b');
    vrai(await p.evaluate(() => document.activeElement.id) === 'br-carte-s', 'liste sans focus');
    await p.selectOption('#br-carte-s', '400'); await p.waitForTimeout(400);
    vrai(await p.textContent('#br-lieu') !== '' && !await p.locator('#br-vide .br-b').count(), 'carte absente');
  });
  essai('« Fermer la séance » depuis la salle ramène à la liste', TELEPHONE, 6, async p => {
    await volet(p, 'plus'); await p.click('[data-act="br-fermer"]'); await cap(p, 'fermer-confirmation'); await p.click('#modal-f button:has-text("Fermer sans enregistrer")'); await p.waitForTimeout(600);
    vrai(await p.evaluate(() => location.hash) === '#briefing' && (await p.textContent('#br-zone')).includes('Rouvrir'), 'liste');
  });
  essai('Visiteur extérieur : en anglais, écoute seule', TELEPHONE, 3, async p => {
    const t = await p.innerText('.br-direct');
    for (const m of ['Listen', 'More']) vrai(t.includes(m), m + ' absent : ' + t);
    await volet(p, 'plus'); const v = await p.innerText('#br-volet');
    for (const m of ['Zoom in', 'Help', 'Sign out', 'Close']) vrai(v.includes(m), m + ' absent : ' + v);
    vrai(!/Conduire|Tout effacer/.test(v), 'commandes de l’hôte'); await cap(p, 'visiteur-plus');
  }, { FAUX_VISITEUR_BR: true });

  // ----- Session 2 : couches, véhicules, sources, voix, participants, pastille -----
  // Laissez-passer imité : FAUX_VOIX_REPONSE peut le remplacer (refus) ou FAUX_VOIX_ATTENTE le retenir.
  const voixPrete = p => p.evaluate(() => { window.FAUX_INVOKE = async (n, o) => {
    if (window.FAUX_VOIX_ATTENTE) await window.FAUX_VOIX_ATTENTE;
    if (window.FAUX_VOIX_REPONSE) return window.FAUX_VOIX_REPONSE;
    return window.FAUX_LAISSEZ_PASSER(o.body.seance);
  }; });
  const etatVoix = p => p.evaluate(() => ({ connecte: !!window.FAUX_VOIX.connecte, micro: !!window.FAUX_VOIX.micro }));
  const rejoindre = async p => { await voixPrete(p); await p.click('#br-bas [data-act="br-voix"]'); await p.waitForTimeout(300); };
  const parPlus = async (p, v) => { await p.locator('.br-direct [data-v="plus"]:visible').first().click(); await p.click('#br-volet-c [data-v="' + v + '"]'); await p.waitForSelector('#br-volet[data-v="' + v + '"]'); };
  for (const moi of [6, 3]) essai('Couches, véhicules, sources, voix et participants sur chaque écran : ' + role[moi], TELEPHONE, moi, async p => {
    await p.evaluate(() => { const d = window.FAUSSE_BASE; d.briefing_cartes[0].nom = 'TFH - Cyclone'; d.briefing_calques[0].donnees = { src: 'tfh', z: [{ t: 'verte', p: [[.1, .1], [.4, .1], [.4, .4]] }], m: [] }; window.FAUX_STATUT('SUBSCRIBED'); });
    await rejoindre(p); await p.waitForTimeout(300);
    for (const t of ['380x800', '320x568', '800x380', '568x320', '1280x800']) {
      const [w, H] = t.split('x').map(Number); await taille(p, w, H);
      const liens = await p.locator('#br-source a').evaluateAll(l => l.map(e => { const r = e.getBoundingClientRect(); return [e.textContent, r.height >= 44, Math.round(r.top)]; }));
      vrai(liens.length === 2 && liens.every(l => l[1]) && liens[0][2] === liens[1][2], 'crédits ' + t + ' : ' + JSON.stringify(liens));
      for (const v of ['couches', 'vehicules', 'sources', 'voix', 'gens']) {
        if (v === 'couches') await volet(p, v); else if (v !== 'gens' || w < 1024) await parPlus(p, v); else continue;
        await p.waitForTimeout(100);
        const d = await defauts(p); vrai(!d.length, t + ' ' + v + ' : ' + d.join(' ; '));
        vrai(await p.$eval('#br-volet-c', e => e.scrollWidth <= e.clientWidth), 'panneau trop large ' + t + ' ' + v);
        vrai(await p.locator('.br-cases label').evaluateAll(l => l.every(e => e.offsetHeight >= 44)), 'case trop petite ' + t);
        await cap(p, 's2-' + role[moi] + '-' + t + '-' + v);
        await p.click('[data-act="br-volet-fermer"]'); await p.waitForTimeout(100);
      }
      await p.click('#br-plein'); await p.waitForTimeout(250);
      vrai(await p.locator('#br-source a:visible').count() === 2 && await p.locator('#br-cote [data-v="couches"]').isVisible(), 'plein écran ' + t);
      vrai(!(await defauts(p)).length, 'plein écran ' + t); await cap(p, 's2-' + role[moi] + '-' + t + '-plein');
      await p.click('.br-sortie'); await p.waitForTimeout(150);
    }
  });
  essai('Couches : sur mon écran seulement, au clavier, focus gardé', ORDINATEUR, 3, async p => {
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_calques[0].donnees = { z: [{ t: 'rouge', p: [[.1, .5], [.9, .5], [.9, .9], [.1, .9]] }], m: [] }; window.FAUX_STATUT('SUBSCRIBED'); }); await p.waitForTimeout(400);
    const n = await p.evaluate(() => [window.FAUSSE_BASE.briefing_flux.length, window.APPELS.length]);
    const centre = () => p.evaluate(() => { const v = document.querySelector('#br-cv'); return [...v.getContext('2d').getImageData(v.width / 2, v.height * .7, 1, 1).data].join(); });
    const avant = await centre(); await volet(p, 'couches');
    await p.focus('[data-couche="zones"]'); await p.keyboard.press('Space'); await p.waitForTimeout(200);
    vrai(await p.evaluate(() => document.activeElement.dataset.couche) === 'zones', 'focus perdu');
    vrai(await centre() !== avant, 'zone encore visible'); vrai(await p.innerText('[data-act="br-couches"]') === 'Tout afficher', 'bouton');
    await p.click('[data-act="br-couches"]'); await p.waitForTimeout(200); vrai(await centre() === avant, 'zone absente');
    vrai((await p.evaluate(() => [window.FAUSSE_BASE.briefing_flux.length, window.APPELS.length])).join() === n.join(), 'choix envoyé aux autres');
    await p.keyboard.press('Escape'); vrai(await p.evaluate(() => document.activeElement.dataset.v) === 'couches', 'focus non rendu');
  });
  essai('Participants : voix et invitation séparées, parole sans déplacer les lignes', ORDINATEUR, 6, async p => {
    const lire = () => p.innerText('#br-volet-c');
    let t = await lire(); vrai(t.includes('Invités à la séance · 3') && t.includes('Rejoins la voix pour voir qui y est.') && !t.includes('Dans la voix'), t);
    await rejoindre(p); t = await lire(); vrai(t.includes('Dans la voix · 2') && t.includes('Pas dans la voix · 1'), t);
    await p.evaluate(() => { const r = window.FAUX_VOIX; r.events.ActiveSpeakersChanged([{ identity: 'm2' }]); });
    const ordre = () => p.locator('.br-p').evaluateAll(l => l.map(e => e.dataset.voix).join());
    vrai(await ordre() === 'hote,m2,m3' && (await p.innerText('.br-p[data-voix="m2"]')).includes('Parle maintenant'), await lire());
    await cap(p, 's2-participants'); await p.click('#br-volet-c [data-act="br-invites"]'); vrai(await p.locator('#modal').isVisible(), 'invités');
  });
  essai('Micro refusé : message avec « Réessayer », écoute gardée', TELEPHONE, 6, async p => {
    await p.evaluate(() => { window.FAUX_MICRO_REFUS = 'NotAllowedError'; }); await rejoindre(p);
    vrai((await msg(p)).includes('Micro bloqué. Autorise-le dans les réglages') && (await etatVoix(p)).connecte && !(await etatVoix(p)).micro, await msg(p));
    vrai(!(await defauts(p)).length, (await defauts(p)).join()); await cap(p, 's2-micro-bloque');
    await p.evaluate(() => { window.FAUX_MICRO_REFUS = ''; }); await p.click('[data-act="br-micro-reessayer"]'); await p.waitForTimeout(200);
    vrai((await etatVoix(p)).micro && await msg(p) === '', 'micro ' + await msg(p));
  });
  essai('Voix coupée ou indisponible : « Rejoindre », « Réessayer », carte gardée', TELEPHONE, 2, async p => {
    await rejoindre(p); vrai(!(await etatVoix(p)).micro, 'micro ouvert seul');
    await p.evaluate(() => { window.FAUX_VOIX.connecte = false; window.FAUX_VOIX.events.Disconnected(); }); await p.waitForTimeout(200);
    vrai((await msg(p)).includes('La voix s’est coupée.') && await peint(p) > 100, await msg(p));
    await p.evaluate(() => { window.FAUX_VOIX_REPONSE = { data: null, error: { message: 'x', context: { status: 503, json: async () => ({ erreur: 'secrets LiveKit' }) } } }; });
    await p.click('[data-act="br-voix-reessayer"]'); await p.waitForTimeout(300);
    vrai((await msg(p)).includes('Voix indisponible') && !(await msg(p)).includes('LiveKit'), await msg(p)); await cap(p, 's2-voix-indisponible');
    await p.click('[data-act="br-msg-fermer"]'); vrai(await msg(p) === '', 'message resté');
    await p.evaluate(() => { window.FAUX_VOIX_REPONSE = null; }); await p.click('#br-bas [data-act="br-voix"]'); await p.waitForTimeout(300); vrai((await etatVoix(p)).connecte, 'pas de reprise');
    // Passé en écoute pendant l'appel : micro coupé.
    await p.click('#br-bas [data-act="br-micro"]'); await p.waitForTimeout(200); vrai((await etatVoix(p)).micro, 'micro');
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_invites[0].role = 'ecoute'; window.FAUX_STATUT('SUBSCRIBED'); }); await p.waitForTimeout(500);
    vrai(!(await etatVoix(p)).micro && !await p.locator('[data-act="br-micro"]').count(), 'micro resté ouvert en écoute');
  });
  essai('Pastille : revenir, micro, quitter ; une seule voix en changeant de séance', TELEPHONE, 6, async p => {
    await rejoindre(p); await p.evaluate(() => { location.hash = '#accueil'; }); await p.waitForSelector('#br-pastille:visible');
    for (const w of [320, 380]) {
      await taille(p, w, 700);
      const d = await p.evaluate(() => { const b = document.querySelector('#br-pastille').getBoundingClientRect(), nav = document.querySelector('.nav').getBoundingClientRect();
        return [b.left >= 0 && b.right <= innerWidth, !nav.height || b.bottom <= nav.top, [...document.querySelectorAll('#br-pastille :is(a, button)')].every(e => e.offsetHeight >= 44 && e.offsetWidth >= 44)]; });
      vrai(d.every(Boolean), 'pastille ' + w + ' : ' + d); await cap(p, 's2-pastille-' + w);
    }
    await p.focus('#br-pastille [data-act="br-micro"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    vrai(!(await etatVoix(p)).micro && await p.evaluate(() => document.activeElement.getAttribute('aria-label')) === 'Ouvrir le micro', 'micro ou focus');
    await p.evaluate(() => { location.hash = '#briefing-2'; }); await p.waitForSelector('#br-lieu:has-text("Autre carte")');
    vrai(await p.locator('#br-pastille').isVisible(), 'pastille de l’autre séance');
    await p.click('#br-bas [data-act="br-voix"]'); await p.waitForTimeout(400);
    const a = await p.evaluate(() => window.FAUX_VOIX.appels.filter(x => /connect/.test(x)).map(x => x.split(':')[0]).join());
    vrai(a === 'connect,disconnect,connect' && (await etatVoix(p)).connecte && !await p.locator('#br-pastille').isVisible(), a);
    await p.evaluate(() => { location.hash = '#accueil'; }); await p.click('#br-pastille [data-act="br-voix-quitter"]'); await p.waitForTimeout(200);
    vrai(!(await etatVoix(p)).connecte && !await p.locator('#br-pastille').isVisible(), 'voix gardée');
  });
  essai('Accès retiré pendant la connexion : la voix ne s’ouvre pas', TELEPHONE, 3, async p => {
    await p.evaluate(() => { window.FAUX_VOIX_ATTENTE = new Promise(r => { window.LACHER = r; }); }); await rejoindre(p);
    await p.evaluate(async () => { window.FAUSSE_BASE.briefing_invites = []; await window.FAUX_TOUR(); }); await p.waitForTimeout(200);
    await p.evaluate(() => window.LACHER()); await p.waitForTimeout(400);
    vrai(!(await etatVoix(p)).connecte && (await msg(p)).includes('Séance terminée'), await msg(p));
  });
  essai('Visiteur extérieur : couches et voix en anglais, voix quittée en sortant', TELEPHONE, 3, async p => {
    await volet(p, 'couches'); let t = await p.innerText('#br-volet'); vrai(/Layers/.test(t) && !/Couches|Masquer/.test(t), t); await cap(p, 's2-visiteur-couches');
    await rejoindre(p); await parPlus(p, 'gens'); t = await p.innerText('#br-volet'); vrai(t.includes('Visitor (you)') && t.includes('In the voice call'), t);
    await parPlus(p, 'voix'); t = await p.innerText('#br-volet'); vrai(t.includes('Estimated audio') && !/Durée|Qualité/.test(t), t);
    await p.click('[data-act="br-volet-fermer"]'); await p.waitForTimeout(200); await p.click('.br-haut a'); await p.waitForTimeout(400); vrai(!(await etatVoix(p)).connecte, 'voix gardée hors de la salle');
  }, { FAUX_VISITEUR_BR: true });

  // ----- Session 5 : main levée, droits de la voix en direct -----
  const barre = p => p.locator('#br-bas .br-b').evaluateAll(l => l.map(e => e.textContent).join('|'));
  const connexions = p => p.evaluate(() => window.FAUX_VOIX.appels.filter(x => x.startsWith('connect:')).length);
  const etatParole = p => p.evaluate(() => (window.FAUSSE_BASE.briefing_parole || []).map(x => x.membre_id + ':' + x.etat).join());
  const aucunDessin = async p => { await volet(p, 'plus'); const n = await p.locator('.br-direct :is([data-act="br-outil"], [data-act="br-outil-bascule"], [data-v="outils"])').count(); await p.click('[data-act="br-volet-fermer"]'); return !n; };
  essai('Spectateur : lever la main, accord sans micro ouvert, parler, retrait, jamais de dessin', TELEPHONE, 3, async p => {
    vrai(await barre(p) === 'Écouter la voix|Lever la main|Plus', await barre(p));
    await rejoindre(p); await p.click('#br-bas [data-act="br-main"]'); await p.waitForTimeout(300);
    vrai(await etatParole(p) === '3:demande' && (await barre(p)).includes('Baisser la main') && (await msg(p)).includes('Main levée'), await barre(p) + ' ' + await msg(p));
    await cap(p, 's5-main-levee');
    await p.click('#br-bas [data-act="br-main"]'); await p.waitForTimeout(300); vrai(await etatParole(p) === '' && (await msg(p)).includes('Main baissée'), 'main non baissée');
    await p.click('#br-bas [data-act="br-main"]'); await p.waitForTimeout(300);
    // Refus.
    await p.evaluate(() => window.FAUX_PAROLE(3, null)); await p.waitForTimeout(500);
    vrai((await barre(p)).includes('Lever la main') && (await msg(p)).includes('n’a pas accordé'), await msg(p)); vrai(await connexions(p) === 1, 'refus : reconnexion inutile');
    await p.click('#br-bas [data-act="br-main"]'); await p.waitForTimeout(300);
    await p.evaluate(() => window.FAUX_PAROLE(3, 'accordee')); await p.waitForTimeout(700);
    vrai((await msg(p)).includes('Tu peux ouvrir ton micro.') && await connexions(p) === 2, await msg(p) + await connexions(p));
    vrai((await etatVoix(p)).connecte && !(await etatVoix(p)).micro && await barre(p) === 'Micro coupé|Rendre la parole|Plus', 'micro ouvert seul ou barre : ' + await barre(p));
    vrai(await p.textContent('#br-role') === 'Tu as la parole', await p.textContent('#br-role')); await cap(p, 's5-parole-accordee');
    await p.click('#br-bas [data-act="br-micro"]'); await p.waitForTimeout(200); vrai((await etatVoix(p)).micro, 'micro impossible'); vrai(await aucunDessin(p), 'dessin offert');
    await p.evaluate(() => window.FAUX_PAROLE(3, null)); await p.waitForTimeout(700);
    vrai(!(await etatVoix(p)).micro && (await etatVoix(p)).connecte && await connexions(p) === 3, 'retrait'); vrai((await msg(p)).includes('L’hôte a repris la parole') && !await p.locator('[data-act="br-micro"]').count(), await msg(p));
    await cap(p, 's5-parole-retiree'); vrai(await aucunDessin(p), 'dessin offert après retrait');
    // Rendre la parole soi-même : aucun message de retrait.
    await p.click('#br-bas [data-act="br-main"]'); await p.waitForTimeout(200); await p.evaluate(() => window.FAUX_PAROLE(3, 'accordee')); await p.waitForTimeout(600);
    await p.evaluate(() => { BR.reprises = []; }); await p.click('#br-bas [data-act="br-main"]'); await p.waitForTimeout(500);
    vrai((await msg(p)).includes('Tu as rendu la parole.') && !(await etatVoix(p)).micro && await etatParole(p) === '', await msg(p));
  });
  essai('Spectateur sur chaque écran : main, parole et plein écran tiennent', TELEPHONE, 3, async p => {
    for (const etat of [null, 'demande', 'accordee']) {
      await p.evaluate(e => window.FAUX_PAROLE(3, e), etat); await p.waitForTimeout(500);
      if (etat) vrai(await p.evaluate(() => BR.s.parole.etat) === etat, 'état ' + etat);
      for (const t of ['320x568', '380x800', '800x380', '568x320', '1280x800']) {
        const [w, H] = t.split('x').map(Number); await taille(p, w, H);
        vrai(!(await defauts(p)).length, t + ' ' + etat + ' : ' + (await defauts(p)).join(' ; '));
        const coupes = await p.locator('#br-bas .br-b span').evaluateAll(l => l.filter(e => e.scrollWidth > e.clientWidth).map(e => e.textContent).join()); vrai(!coupes, 'texte coupé ' + t + ' : ' + coupes);
        await cap(p, 's5-spectateur-' + (etat || 'sans') + '-' + t);
        await p.click('#br-plein'); await p.waitForTimeout(250); vrai(await p.locator('#br-flot [data-act="br-main"]').isVisible() && !(await defauts(p)).length, 'plein écran ' + t + (await defauts(p)).join());
        await cap(p, 's5-spectateur-' + (etat || 'sans') + '-' + t + '-plein'); await p.click('.br-sortie'); await p.waitForTimeout(150);
      }
    }
  });
  essai('Hôte : deux demandes ensemble, accorder, refuser, retirer, coupure à confirmer', TELEPHONE, 6, async p => {
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_invites.push({ seance_id: 1, membre_id: 4, role: 'ecoute' }, { seance_id: 1, membre_id: 5, role: 'ecoute' }); window.FAUX_STATUT('SUBSCRIBED'); }); await p.waitForTimeout(400);
    await p.evaluate(() => window.FAUX_PAROLE(3, 'demande')); await p.waitForTimeout(400); vrai((await msg(p)).includes('Faux 3 demande la parole'), await msg(p));
    await p.evaluate(() => window.FAUX_PAROLE(4, 'demande')); await p.waitForTimeout(400); vrai((await msg(p)).includes('2 membres demandent la parole'), await msg(p)); await cap(p, 's5-hote-demande');
    await p.click('[data-act="br-demandes"]'); await p.waitForTimeout(200);
    let t = await p.innerText('#br-volet-c'); vrai(t.includes('Demandes de parole · 2') && await msg(p) === '', t);
    for (const e of ['320x568', '800x380', '1280x800', '380x800']) { const [w, H] = e.split('x').map(Number); await taille(p, w, H); vrai(!(await defauts(p)).length, e + (await defauts(p)).join()); vrai(await p.$eval('#br-volet-c', x => x.scrollWidth <= x.clientWidth), 'panneau trop large ' + e); await cap(p, 's5-hote-' + e); }
    await p.click('[data-act="br-parole"][data-m="3"][data-d="accorder"]'); await p.waitForTimeout(300);
    await p.click('[data-act="br-parole"][data-m="4"][data-d="refuser"]'); await p.waitForTimeout(300);
    vrai(await etatParole(p) === '3:accordee', await etatParole(p)); vrai(await p.evaluate(() => document.activeElement.id) === 'br-volet-t', 'focus perdu');
    t = await p.innerText('#br-volet-c'); vrai(t.includes('Parole accordée · 1') && t.includes('Retirer la parole') && !t.includes('Demandes de parole') && (await p.innerText('.br-p[data-voix="m3"]')).includes('Parle, sans dessin'), t);
    await cap(p, 's5-hote-accordee');
    // Demande baissée juste avant l'accord : message clair, liste relue.
    await p.evaluate(() => window.FAUX_PAROLE(5, 'demande')); await p.waitForTimeout(400);
    await p.evaluate(() => { window.FAUX_PAROLE_MUETTE = true; window.FAUX_PAROLE(5, null); window.FAUX_PAROLE_MUETTE = false; }); await p.click('[data-act="br-parole"][data-m="5"][data-d="accorder"]'); await p.waitForTimeout(500);
    vrai((await msg(p)).includes('Cette demande a été retirée.') && !await p.locator('[data-m="5"][data-act="br-parole"]').count(), await msg(p)); await p.click('[data-act="br-msg-fermer"]');
    // Retrait que le serveur ne confirme pas, puis confirme.
    await p.evaluate(() => { window.FAUX_COUPURE = true; const s = window.setTimeout; window.setTimeout = (f, d, ...a) => s(f, d === 12000 || d === 45000 ? 700 : d, ...a); });
    await p.click('[data-act="br-parole"][data-m="3"][data-d="retirer"]'); await p.waitForTimeout(1100);
    vrai(await etatParole(p) === '' && (await msg(p)).includes('Coupure de la voix à confirmer. Nouvel essai chaque minute.'), await msg(p)); await cap(p, 's5-coupure');
    await p.evaluate(() => { window.FAUX_COUPURE = false; }); await p.waitForTimeout(900); vrai((await msg(p)).includes('Coupure de la voix confirmée.'), await msg(p));
  });
  essai('Ordinateur : les demandes sont déjà dans la colonne', ORDINATEUR, 6, async p => {
    await p.evaluate(() => window.FAUX_PAROLE(3, 'demande')); await p.waitForTimeout(400);
    vrai((await p.innerText('#br-volet-c')).startsWith('Demandes de parole · 1') && await msg(p) === '', await p.innerText('#br-volet-c')); await cap(p, 's5-hote-ordinateur');
    await p.click('[data-act="br-volet-fermer"]'); await p.waitForTimeout(200); vrai((await msg(p)).includes('Faux 3 demande la parole'), await msg(p));
    await p.click('[data-act="br-demandes"]'); await p.waitForTimeout(200); vrai((await p.innerText('#br-volet-c')).startsWith('Demandes de parole'), 'colonne');
  });
  essai('Un participant ne voit ni demande ni bouton ; passé en écoute, il peut lever la main', TELEPHONE, 2, async p => {
    await p.evaluate(() => window.FAUX_PAROLE(3, 'demande')); await p.waitForTimeout(400); await volet(p, 'gens');
    vrai(await msg(p) === '' && !/Demande|Accorder/.test(await p.innerText('#br-volet')) && !await p.locator('[data-act="br-main"]').count(), await p.innerText('#br-volet'));
    await p.click('[data-act="br-volet-fermer"]');
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_invites[0].role = 'ecoute'; return window.FAUX_TOUR(); }); await p.waitForTimeout(400); vrai((await barre(p)).includes('Lever la main'), await barre(p));
  });
  essai('Visiteur extérieur : aucune main', TELEPHONE, 3, async p => {
    vrai(!await p.locator('[data-act="br-main"]').count() && !/main/i.test(await barre(p)), await barre(p));
  }, { FAUX_VISITEUR_BR: true });
  essai('Retiré par le serveur : retour en écoute, ou fin d’accès', TELEPHONE, 3, async p => {
    await rejoindre(p); await p.evaluate(() => window.FAUX_VOIX.salon.exclure(4)); await p.waitForTimeout(500);
    vrai((await etatVoix(p)).connecte && await connexions(p) === 2 && await msg(p) === '', 'pas revenu : ' + await msg(p));
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_invites = []; window.FAUX_VOIX.salon.exclure(4); }); await p.waitForTimeout(500);
    vrai(!(await etatVoix(p)).connecte && (await msg(p)).includes('Séance terminée ou accès retiré.') && await connexions(p) === 2, await msg(p));
  });
  essai('Retraits en boucle : trois retours au plus, puis « Rejoindre »', TELEPHONE, 3, async p => {
    await rejoindre(p); for (let i = 0; i < 4; i++) { await p.evaluate(() => window.FAUX_VOIX.salon.exclure(4)); await p.waitForTimeout(350); }
    vrai(await connexions(p) === 4 && !(await etatVoix(p)).connecte && (await msg(p)).includes('La voix s’est coupée.'), await connexions(p) + await msg(p));
  });
  essai('Voix gardée sur une autre page : droit retiré, puis accès retiré', TELEPHONE, 3, async p => {
    await p.evaluate(() => window.FAUX_PAROLE(3, 'accordee')); await p.waitForTimeout(400); await rejoindre(p); await p.click('#br-bas [data-act="br-micro"]'); await p.waitForTimeout(200);
    await p.evaluate(() => { location.hash = '#accueil'; }); await p.waitForSelector('#br-pastille:visible'); vrai((await etatVoix(p)).micro, 'micro perdu en changeant de page');
    await p.evaluate(() => { window.FAUX_PAROLE(3, null); return window.FAUX_VEILLE(); }); await p.waitForTimeout(500);
    vrai((await etatVoix(p)).connecte && !(await etatVoix(p)).micro && !await p.locator('#br-pastille [data-act="br-micro"]').count(), 'micro gardé'); await cap(p, 's5-pastille-ecoute');
    vrai((await p.textContent('#toast')).includes('ton micro est coupé') && await p.evaluate(() => document.querySelector('#toast').getBoundingClientRect().bottom <= document.querySelector('#br-pastille').getBoundingClientRect().top), 'message caché par la pastille');
    await p.evaluate(() => { localStorage.setItem('faux-hors-ligne', '1'); return window.FAUX_VEILLE(); }); vrai((await etatVoix(p)).connecte, 'coupé faute de réseau'); await p.evaluate(() => localStorage.removeItem('faux-hors-ligne'));
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_invites = []; return window.FAUX_VEILLE(); }); await p.waitForTimeout(300);
    vrai(!(await etatVoix(p)).connecte && !await p.locator('#br-pastille').isVisible() && (await p.textContent('#toast')).includes('Séance terminée ou accès retiré.'), await p.textContent('#toast'));
  });
  essai('Séance fermée ailleurs : l’hôte est prévenu, rouverte elle est vierge', TELEPHONE, 6, async p => {
    await p.evaluate(() => window.FAUX_PAROLE(3, 'demande')); await rejoindre(p); vrai((await etatVoix(p)).micro, 'micro de l’hôte');
    await p.evaluate(() => { const d = window.FAUSSE_BASE; d.briefing_seances[0].statut = 'fermee'; d.briefing_parole = []; window.FAUX_VOIX.salon.exclure(5); }); await p.waitForTimeout(600);
    vrai((await msg(p)).includes('Rouvre la séance pour utiliser la voix.') && !(await etatVoix(p)).connecte, await msg(p));
    await p.click('#br-bas [data-act="br-voix"]'); await p.waitForTimeout(200); vrai(!(await etatVoix(p)).connecte, 'voix ouverte, séance fermée');
    await p.evaluate(() => { window.FAUSSE_BASE.briefing_seances[0].statut = 'ouverte'; window.FAUX_STATUT('SUBSCRIBED'); }); await p.waitForTimeout(400); await volet(p, 'gens'); vrai(!/Demandes/.test(await p.innerText('#br-volet')), 'demande gardée');
  });
  essai('Envoi perdu : message clair, état inchangé', TELEPHONE, 3, async p => {
    await p.evaluate(() => { window.FAUX_PERTE_RPC = 'briefing_main'; window.FAUX_PERTE = 'avant'; }); await p.click('#br-bas [data-act="br-main"]'); await p.waitForTimeout(500);
    vrai((await msg(p)).includes('Envoi impossible') && (await barre(p)).includes('Lever la main'), await msg(p));
    await p.evaluate(() => { window.FAUX_PERTE = 'apres'; }); await p.click('#br-bas [data-act="br-main"]'); await p.waitForTimeout(600); vrai((await barre(p)).includes('Baisser la main'), 'réponse perdue : état non relu');
  });

  // Contrôle général (session 8) : mémoire et échanges.
  essai('Dix rotations : même canevas, ni éléments ni mémoire qui montent', TELEPHONE, 6, async p => {
    const cdp = await p.context().newCDPSession(p), lire = async () => { await cdp.send('HeapProfiler.collectGarbage'); const m = await cdp.send('Memory.getDOMCounters'), h = await cdp.send('Runtime.getHeapUsage'); return { noeuds: m.nodes, ecoutes: m.jsEventListeners, Mo: h.usedSize / 1048576 }; };
    const tour = async () => { await taille(p, 800, 380); await taille(p, 380, 800); };
    await p.evaluate(() => { document.querySelector('#br-cv').marque = 1; }); await tour(); const d = await lire(); for (let i = 0; i < 5; i++) await tour(); const f = await lire();
    console.log('    ' + JSON.stringify({ avant: d, apres: f }));
    vrai(await p.evaluate(() => document.querySelector('#br-cv').marque === 1), 'canevas remplacé'); vrai(f.noeuds < d.noeuds + 200 && f.ecoutes <= d.ecoutes + 5 && f.Mo < d.Mo + 2, 'montée : ' + JSON.stringify([d, f]));
  });
  essai('40 contrôles de 45 s : 30 légers, 10 lectures complètes, plans jamais lus', TELEPHONE, 3, async p => {
    const n = nom => p.evaluate(k => (window.APPELS || []).filter(x => x[0] === k).length, nom), avant = [await n('briefing_paroles'), await n('briefing_seance')];
    for (let i = 0; i < 40; i++) { await p.clock.runFor(45000); await p.waitForTimeout(30); }
    const L = [await n('briefing_paroles') - avant[0], await n('briefing_seance') - avant[1]]; vrai(L.join() === '30,10' && !await n('briefing_plans'), 'légers, complets : ' + L);
  }, { HORLOGE: true });

  await Promise.all([1, 2, 3].map(async () => { while (essais.length) await essais.shift()(); }));
  await b.close(); srv.close();
  if (erreurs.length) { echecs++; console.log('ERREURS DE LA PAGE :\n' + erreurs.join('\n')); }
  console.log((echecs ? 'ÉCHEC : ' + echecs : 'RÉUSSI') + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

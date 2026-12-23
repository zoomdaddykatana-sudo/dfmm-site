// Essai des plans privés de la salle de briefing (docs/REFONTE-BRIEFING.md, session 4) : liste, éditeur, enregistrement (réponse perdue,
// deux appareils, place), phase montrée en séance, dessins gardés par l'hôte, fermeture, invité sans accès.
// Fausse base en mémoire (faux-supabase.js + briefing-faux.js) : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/briefing-plans.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), CAPTURES = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-plans-')));
fs.mkdirSync(CAPTURES, { recursive: true });
const PORT = Number(process.env.DFMM_PLANS_PORT || 8786), URL0 = 'http://localhost:' + PORT + '/';
const base = { saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], cagnotte_compteur: [{ id: 1, dernier: 0 }] };
for (const t of ['parametres', 'periodes', 'comptes_jeu', 'comptes_periodes', 'pseudos_historique', 'sanctions', 'dossiers', 'convocations', 'messages_litige', 'lots', 'actualites', 'messages', 'publications', 'matchs', 'matchs_exceptions', 'match_lignes', 'captures', 'registre', 'journal', 'demandes', 'notifications', 'volsever_appels', 'parametres_historique', 'membres_prives', 'jours_match', 'salles', 'participations', 'evenements', 'contributions', 'creneaux', 'disponibilites']) base[t] = [];
base.membres = [1, 2, 3, 4, 5, 6].map(i => ({ id: i, matricule: 99450 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' }));
base.briefing_cartes = [{ id: 400, nom: 'TFH - Essai', fichier: 'essai.jpg', largeur: 600, hauteur: 450 }, { id: 401, nom: 'Autre carte', fichier: 'autre.jpg', largeur: 600, hauteur: 450 }];
base.briefing_calques = [['TFH · A', 1], ['TFH · D1 / D2', 2], ['Phase A', 3]].map(([nom, ordre], i) => ({ id: 410 + i, carte_id: 400, nom, ordre, donnees: { z: [], m: [] } }));
base.briefing_seances = [{ id: 1, titre: 'Briefing Alpha', carte_id: 400, calque_id: 410, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T15:00:00Z' },
  { id: 2, titre: 'Briefing Bravo', carte_id: 401, calque_id: null, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T14:00:00Z' }];
base.briefing_invites = [{ seance_id: 1, membre_id: 2, role: 'parle' }, { seance_id: 1, membre_id: 3, role: 'ecoute' }];
base.briefing_plans = [{ id: 420, nom: 'Attaque éclair', carte_id: 400, version: 1, modifie_le: '2026-12-13T15:00:00Z', phases: [
  { calque: 410, traits: [{ o: 'cercle', c: '#2F80ED', e: 6, p: [[0.5, 0.5]], r: 0.1 }, { o: 'texte', c: '#2F80ED', e: 6, t: 'Ici', p: [[0.4, 0.3]] }] }, { calque: 411, traits: [{ o: 'stylo', c: '#2F80ED', e: 6, p: [[0.2, 0.5], [0.8, 0.5]] }] }] }];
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
  const ouvrir = async (opts, moi, depart, extra) => {
    const c = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await c.addInitScript(([moi, extra]) => { if (moi !== 6) { localStorage.setItem('faux-membre', '1'); window.FAUX_MOI = moi; } Object.assign(window, extra); }, [moi, extra || {}]);
    const p = await c.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) erreurs.push(m.text()); });
    await p.clock.setFixedTime(new Date('2026-12-14T15:00:00Z'));
    await p.goto(URL0 + '#briefing'); await p.waitForSelector('#br-zone a[href="#briefing-1"]');
    if (depart !== '#briefing') { await p.evaluate(h => { location.hash = h; }, depart); await p.waitForSelector(depart === '#briefing-plans' ? '[data-act="bp-nouveau"]' : '#br-bas .br-b'); await p.waitForTimeout(300); }
    return { c, p };
  };
  // Une fenêtre par essai, trois à la fois : aucun essai ne dépend d'un autre.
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

  // Points bleus (dessins du plan) ; les dessins de la séance sont rouges (« peint »).
  const bleu = p => p.evaluate(() => { const v = document.querySelector('#br-cv'), d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > d[i] + 70 && d[i + 2] > d[i + 1] + 30) n++; return n; });
  const poser = async (p, x = 0.5, y = 0.6) => { const r = await boite(p, '#br-cv'); await p.mouse.click(r.x + r.width * x, r.y + r.height * y); await p.waitForTimeout(150); };
  const icone = p => p.evaluate(() => { BR.outil = BR.dernier = 'icone'; BR.couleur = '#2F80ED'; brMajSalle(); });
  const phase = async (p, t) => { if (!await p.locator('[data-act="br-phase"]').count()) await volet(p, 'phase'); await p.locator('[data-act="br-phase"]').filter({ hasText: t }).first().click(); await p.waitForTimeout(350); };
  const plans = p => p.evaluate(() => window.FAUSSE_BASE.briefing_plans.map(x => x.nom + ' v' + x.version + ' ' + x.phases.map(f => f.calque + ':' + f.traits.length).sort().join(',')).join(' | '));
  const bouton = async (p, t) => { await p.locator('#modal-f button').filter({ hasText: t }).first().click(); await p.waitForTimeout(250); };
  const appels = (p, nom) => p.evaluate(n => (window.APPELS || []).filter(a => a[0] === n).length, nom);
  const carte = (p, id) => p.locator('[data-plan="' + id + '"]');
  const visibles = p => p.evaluate(() => [...BR.traits.values()].map(t => t.membre_id + t.d.o).join(' '));
  const perdre = (p, nom, quand) => p.evaluate(([n, q]) => { window.FAUX_PERTE_RPC = n; window.FAUX_PERTE = q; }, [nom, quand]);
  const choisirPlan = async p => { if (await p.locator('[data-act="br-volet-fermer"]:visible').count()) await p.click('[data-act="br-volet-fermer"]'); await p.locator('[data-act="br-volet"][data-v="plans"]:visible').click(); await p.click('[data-act="bp-choisir"]'); await p.waitForTimeout(150); };
  const direct = (p, membre_id, o = 'cercle') => p.evaluate(([m, o]) => window.FAUX_DIRECT({ type: 'trait', membre_id: m, donnees: { o, c: '#E53935', e: 5, r: 0.05, i: 'objectif', p: [[0.7, 0.7]] } }), [membre_id, o]);

  essai('Liste : place, plan créé, dessiné par phase, enregistré, retrouvé', TELEPHONE, 6, '#briefing-plans', async p => {
    const t = await p.innerText('#br-zone'); vrai(/1 plan sur 20/.test(t) && t.includes('Phase A : 2 dessins · Phase D1 / D2 : 1 dessin'), t); await cap(p, 'liste');
    await p.click('[data-act="bp-nouveau"]'); await bouton(p, 'Créer'); vrai(await p.locator('#modal').isVisible(), 'plan sans nom');
    await p.fill('#bp-nom', 'Défense'); await p.selectOption('#bp-carte', '400'); await bouton(p, 'Créer'); await p.waitForSelector('#br-bas .br-b');
    vrai((await p.textContent('.br-haut')).includes('Plan privé') && await p.textContent('#br-lieu') === 'Essai / Phase A', await p.textContent('.br-haut'));
    vrai(!await p.locator('.br-direct :is([data-act="br-voix"], [data-v="gens"], [data-v="voix"], [data-act="br-me-suivent"], [data-act="br-invites"])').count(), 'voix ou participants dans un plan');
    vrai(await p.locator('#br-bas [data-act="bp-enregistrer"]').getAttribute('aria-disabled') === 'true', 'rien à enregistrer');
    await icone(p); await poser(p); await poser(p, 0.3); await p.click('#br-cote [data-act="br-annuler"]'); await p.waitForTimeout(150);
    await phase(p, 'Sans phase'); vrai(await bleu(p) === 0, 'dessin d’une autre phase'); await poser(p); await phase(p, /^Phase A$/); vrai(await bleu(p) > 50, 'dessin perdu'); await cap(p, 'editeur');
    vrai(await flux(p, 'trait') === 1 && await flux(p, 'calque') === 0 && !await appels(p, 'briefing_envoyer'), 'le plan touche au direct');
    await p.click('#br-bas [data-act="bp-enregistrer"]'); await p.waitForSelector('#br-bas :text("Enregistré ✓")');
    vrai((await plans(p)).endsWith('Défense v2 410:1,null:1'), await plans(p));
    await p.click('#br-cote [data-act="br-annuler"]'); await p.waitForSelector('#br-bas :text("Enregistrer le plan")');
    await p.click('[data-act="bp-retour"]'); await cap(p, 'non-enregistre'); await bouton(p, 'Abandonner'); await p.waitForSelector('.br-plans');
    vrai((await p.innerText('.br-plans')).includes('Sans phase : 1 dessin · Phase A : 1 dessin') || (await p.innerText('.br-plans')).includes('Phase A : 1 dessin'), await p.innerText('.br-plans'));
    await p.locator('.br-plans a:has-text("Préparer")').first().click(); await p.waitForSelector('#br-bas .br-b'); await p.waitForTimeout(300); vrai(await bleu(p) > 50, 'dessin non retrouvé');
  });
  for (const [t, opts] of [['petit téléphone', TELEPHONE], ['ordinateur', ORDINATEUR]])
    essai('Éditeur et panneaux sur chaque format : ' + t, opts, 6, '#briefing-p420', async p => {
      for (const d of opts === TELEPHONE ? ['320x568', '380x800', '568x320', '800x380'] : ['1280x800', '800x1280']) {
        const [w, h] = d.split('x').map(Number); await taille(p, w, h); vrai(!(await defauts(p)).length, d + ' : ' + (await defauts(p)).join(' ; ')); await cap(p, 'editeur-' + d);
        await volet(p, 'plus'); await p.waitForTimeout(150); vrai(!(await defauts(p)).length, d + ' plus : ' + (await defauts(p)).join(' ; ')); await cap(p, 'editeur-' + d + '-plus');
        await p.click('[data-act="br-volet-fermer"]'); await p.click('#br-plein'); await p.waitForTimeout(250); vrai(!(await defauts(p)).length, d + ' plein : ' + (await defauts(p)).join(' ; ')); await cap(p, 'editeur-' + d + '-plein'); await p.click('.br-sortie'); await p.waitForTimeout(200);
      }
    });
  essai('Tout effacer dans un plan : toutes ses phases, et elles seules', ORDINATEUR, 6, '#briefing-p420', async p => {
    await p.locator('[data-act="br-vider"][data-p="carte"]').click(); vrai((await p.textContent('#modal-b')).includes('dans ce plan') && !(await p.textContent('#modal-b')).includes('tout le monde'), await p.textContent('#modal-b'));
    await bouton(p, 'Tout effacer'); vrai(await bleu(p) === 0, 'phase A'); await phase(p, 'D1 / D2'); vrai(await bleu(p) === 0, 'phase D');
    await p.click('#br-bas [data-act="bp-enregistrer"]'); await p.waitForSelector('#br-bas :text("Enregistré ✓")'); vrai(await plans(p) === 'Attaque éclair v2 ', await plans(p)); vrai(await flux(p, 'vide') === 0, 'séance touchée');
  });
  essai('Quitter sans enregistrer : brouillon gardé, puis repris', TELEPHONE, 6, '#briefing-p420', async p => {
    await icone(p); await poser(p); await p.evaluate(() => { location.hash = '#briefing-plans'; }); await p.waitForSelector('.br-plans');
    vrai((await carte(p, 420).textContent()).includes('Non enregistré') && (await p.textContent('#toast')).includes('non enregistré'), await carte(p, 420).innerText());
    await carte(p, 420).locator('a').click(); await p.waitForSelector('#br-bas :text("Enregistrer le plan")'); vrai(await p.evaluate(() => BR.traits.size) === 3, 'brouillon perdu');
    await p.click('[data-act="bp-retour"]'); await bouton(p, 'Rester'); await p.click('[data-act="bp-retour"]'); await bouton(p, /^Enregistrer$/); await p.waitForSelector('.br-plans'); vrai(await plans(p) === 'Attaque éclair v2 410:3,411:1', await plans(p));
  });
  essai('Réponse perdue après l’écriture : relue, jamais récrite', TELEPHONE, 6, '#briefing-p420', async p => {
    await icone(p); await poser(p); await perdre(p, 'briefing_plan_enregistrer', 'apres'); await p.click('#br-bas [data-act="bp-enregistrer"]'); await p.waitForSelector('#br-bas :text("Enregistré ✓")');
    vrai(await plans(p) === 'Attaque éclair v2 410:3,411:1' && await appels(p, 'briefing_plan_enregistrer') === 1, await plans(p));
  });
  essai('Envoi perdu avant la base : rien d’affirmé, puis « Réessayer »', TELEPHONE, 6, '#briefing-p420', async p => {
    await icone(p); await poser(p); await perdre(p, 'briefing_plan_enregistrer', 'avant'); await p.click('#br-bas [data-act="bp-enregistrer"]'); await p.waitForSelector('#br-msg :text("Enregistrement non confirmé")');
    vrai(!(await msg(p)).includes('Rien n’a été remplacé') && !(await defauts(p)).length, await msg(p)); await cap(p, 'non-confirme');
    await perdre(p, 'briefing_plan_enregistrer', ''); await p.click('#br-msg :text("Réessayer")'); await p.waitForSelector('#br-bas :text("Enregistré ✓")'); vrai((await plans(p)).includes('v2'), await plans(p));
  });
  essai('Dessin ajouté pendant l’enregistrement : reste à enregistrer', TELEPHONE, 6, '#briefing-p420', async p => {
    await icone(p); await poser(p); await p.evaluate(() => { window.FAUX_PERTE_RPC = 'briefing_plan_enregistrer'; window.FAUX_ENVOI = new Promise(r => { window.LACHER = r; }); });
    await p.click('#br-bas [data-act="bp-enregistrer"]'); await poser(p, 0.3); await p.evaluate(() => { window.FAUX_ENVOI = null; window.LACHER(); }); await p.waitForTimeout(300);
    vrai((await plans(p)).includes('v2 410:3') && (await p.textContent('#br-bas')).includes('Enregistrer le plan'), await plans(p) + await p.textContent('#br-bas'));
  });
  essai('Deux appareils : autre version jamais écrasée, copie gardée', TELEPHONE, 6, '#briefing-p420', async p => {
    await icone(p); await poser(p); await p.evaluate(() => { const P = window.FAUSSE_BASE.briefing_plans[0]; P.version = 2; P.phases.pop(); });
    await p.click('#br-bas [data-act="bp-enregistrer"]'); await p.waitForSelector('#modal-t:has-text("Une autre version existe")'); await cap(p, 'conflit');
    await bouton(p, 'Enregistrer une copie'); await bouton(p, 'Enregistrer'); await p.waitForTimeout(300);
    vrai(await plans(p) === 'Attaque éclair v2 410:2 | Copie de Attaque éclair v1 410:3,411:1' && await p.textContent('#br-t') === 'Copie de Attaque éclair', await plans(p));
  });
  essai('Plan trop lourd : refus clair, rien de remplacé', TELEPHONE, 6, '#briefing-p420', async p => {
    await icone(p); await poser(p); await p.evaluate(() => { window.FAUX_RPC.briefing_plan_enregistrer = () => { throw Error('Espace insuffisant pour ce plan. Réduis ses dessins.'); }; });
    await p.click('#br-bas [data-act="bp-enregistrer"]'); await p.waitForSelector('#br-msg :text("Rien n’a été remplacé.")'); vrai((await msg(p)).includes('Espace insuffisant') && await p.evaluate(() => BR.traits.size) === 3, await msg(p));
  });
  essai('Dupliquer, aperçu, supprimer', TELEPHONE, 6, '#briefing-plans', async p => {
    await carte(p, 420).locator('[data-act="bp-dupliquer"]').click(); await bouton(p, 'Dupliquer'); vrai((await plans(p)).endsWith('Copie de Attaque éclair v1 410:2,411:1'), await plans(p));
    await p.locator('[data-plan="420"] [data-act="bp-apercu"]').click(); await p.waitForSelector('.bp-apercu canvas'); await cap(p, 'apercu');
    const n = () => p.evaluate(() => { const v = document.querySelector('.bp-apercu canvas'), d = v.getContext('2d').getImageData(0, 0, v.width, v.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > d[i] + 70 && d[i + 2] > d[i + 1] + 30) n++; return n; });
    const a = await n(); await p.selectOption('#bp-ph', '1'); vrai(a > 50 && await n() > 50 && await n() !== a, 'aperçu'); await bouton(p, 'Fermer');
    await carte(p, 420).locator('[data-act="bp-supprimer"]').click(); await bouton(p, 'Annuler'); await carte(p, 420).locator('[data-act="bp-supprimer"]').click(); await bouton(p, 'Supprimer'); vrai(!(await plans(p)).startsWith('Attaque'), await plans(p));
    vrai(await flux(p, 'trait') === 1, 'séance touchée');
  });
  essai('Utiliser en séance : rien de montré avant le choix, remplacement confirmé, invité intact', TELEPHONE, 6, '#briefing-plans', async p => {
    await carte(p, 420).locator('[data-act="bp-seance"]').click(); await cap(p, 'utiliser'); await p.selectOption('#bp-s', '1'); await bouton(p, 'Continuer'); await p.waitForSelector('[data-act="bp-montrer"]'); await p.waitForTimeout(300);
    vrai(await flux(p, 'trait') === 1 && await flux(p, 'plan') === 0, 'montré trop tôt'); await cap(p, 'appliquer'); vrai(!(await defauts(p)).length, (await defauts(p)).join(' ; '));
    await direct(p, 2); await p.waitForTimeout(150);
    await p.locator('[data-act="bp-montrer"][data-calque="410"]').click(); await p.waitForSelector('#modal-t:has-text("Remplacer mes dessins")'); vrai((await p.textContent('#modal-b')).includes('Ton dessin') && await flux(p, 'efface') === 0, await p.textContent('#modal-b')); await cap(p, 'remplacer');
    await bouton(p, 'Annuler'); vrai(await visibles(p) === '6stylo 2cercle', await visibles(p));
    await p.locator('[data-act="bp-montrer"][data-calque="410"]').click(); await p.waitForSelector('#modal-t:has-text("Remplacer mes dessins")'); await bouton(p, 'Remplacer'); await p.waitForTimeout(400);
    vrai(await visibles(p) === '2cercle 6cercle 6texte' && await flux(p, 'plan') === 1, await visibles(p)); vrai(await plans(p) === 'Attaque éclair v1 410:2,411:1', 'plan changé'); await cap(p, 'montree');
    // Changement de phase : proposé à l'hôte, jamais envoyé seul.
    await phase(p, 'D1 / D2'); await p.waitForSelector('#br-msg :text("Plan disponible")'); vrai((await msg(p)).includes('Plan disponible') && await visibles(p) === '', await msg(p)); await cap(p, 'disponible'); vrai(!(await defauts(p)).length, (await defauts(p)).join(' ; '));
    await p.click('#br-msg [data-act="bp-montrer"]'); await p.waitForTimeout(400); vrai(await visibles(p) === '6stylo' && !(await msg(p)).includes('disponible'), await visibles(p) + await msg(p));
    // Annuler retire le dessin montré, le plan ne change pas.
    await p.click('#br-cote [data-act="br-annuler"]'); await p.waitForTimeout(250); vrai(await visibles(p) === '' && await plans(p) === 'Attaque éclair v1 410:2,411:1', await visibles(p));
  });
  essai('Montrer, réponse perdue : « Réessayer » ne renvoie rien aux participants', ORDINATEUR, 6, '#briefing-1', async p => {
    await phase(p, 'D1 / D2'); await choisirPlan(p); await perdre(p, 'briefing_plan_montrer', 'apres'); await p.locator('[data-act="bp-montrer"][data-calque="411"]').click(); await p.waitForSelector('#br-msg :text("non confirmé")');
    const n = await p.evaluate(() => window.FAUSSE_BASE.briefing_flux.length); await perdre(p, '', ''); await p.click('#br-msg :text("Réessayer")'); await p.waitForTimeout(300);
    vrai((await msg(p)).includes('déjà montrée') && await p.evaluate(() => window.FAUSSE_BASE.briefing_flux.length) === n && await visibles(p) === '6stylo', await msg(p));
  });
  essai('Plan d’une autre carte : changement confirmé', TELEPHONE, 6, '#briefing-plans', async p => {
    await carte(p, 420).locator('[data-act="bp-seance"]').click(); await p.selectOption('#bp-s', '2'); await bouton(p, 'Continuer'); await p.waitForSelector('[data-act="bp-carte"]');
    await p.click('[data-act="bp-carte"]'); await bouton(p, 'Annuler'); vrai(await flux(p, 'carte') === 0, 'carte changée'); await p.click('[data-act="bp-carte"]'); await bouton(p, 'Changer de carte'); await p.waitForSelector('[data-act="bp-montrer"]'); vrai(await p.textContent('#br-lieu') === 'Essai', await p.textContent('#br-lieu'));
  });
  essai('Nouvelle séance ouverte depuis un plan', TELEPHONE, 6, '#briefing-p420', async p => {
    await p.click('#br-bas [data-act="bp-seance"]'); await p.waitForSelector('#bp-s'); await p.selectOption('#bp-s', ''); await bouton(p, 'Continuer'); await p.waitForSelector('[data-act="bp-montrer"]');
    vrai(await p.textContent('#br-t') === 'Attaque éclair' && await p.textContent('#br-lieu') === 'Essai', await p.textContent('#br-t'));
  });
  essai('Garder ses dessins : phase affichée cochée, invités jamais copiés, phases non cochées intactes', TELEPHONE, 6, '#briefing-1', async p => {
    await direct(p, 2); await p.waitForTimeout(150); await volet(p, 'plus'); await p.click('[data-act="bp-garder"]'); await p.waitForSelector('#bg-n');
    vrai(await p.locator('.bp-cases input:checked').count() === 1 && await p.locator('.bp-cases input:checked').getAttribute('value') === '410', 'cases'); await cap(p, 'garder');
    await bouton(p, 'Enregistrer'); vrai((await plans(p)).endsWith('Briefing Alpha v1 410:1'), await plans(p));
    await p.click('[data-act="bp-garder"]'); await p.waitForSelector('#bg-p'); await p.selectOption('#bg-p', '420'); await p.check('.bp-cases input[value="411"]'); await bouton(p, 'Enregistrer');
    vrai((await p.textContent('#bg-msg')).includes('« Phase D1 / D2 »') && (await plans(p)).startsWith('Attaque éclair v1'), await p.textContent('#bg-msg')); await cap(p, 'vider');
    await p.uncheck('.bp-cases input[value="411"]'); await perdre(p, 'briefing_plan_garder', 'apres'); await bouton(p, 'Enregistrer'); vrai((await plans(p)).startsWith('Attaque éclair v2 410:1,411:1') && await p.locator('#modal').isHidden(), await plans(p));
  });
  essai('Fermer la séance : garder d’abord, retour à la confirmation, plan conservé', TELEPHONE, 6, '#briefing-1', async p => {
    await volet(p, 'plus'); await p.click('[data-act="br-fermer"]'); await p.waitForSelector('#modal-b :text("Essai (1)")'); await cap(p, 'fermer');
    const t = await p.textContent('#modal-b'); vrai(t.includes('Les dessins du direct seront supprimés. Seuls tes dessins peuvent être gardés dans un plan.'), t);
    vrai((await p.locator('#modal-f button').allTextContents()).join() === 'Retour,Enregistrer le plan,Fermer sans enregistrer', 'choix');
    await bouton(p, 'Enregistrer le plan'); await p.waitForSelector('#bg-n'); await bouton(p, 'Retour'); await p.waitForSelector('#modal-t:has-text("Fermer la séance")'); await bouton(p, 'Enregistrer le plan'); await p.waitForSelector('#bg-n'); await bouton(p, 'Enregistrer');
    await p.waitForSelector('#modal-b :text("Enregistré : « Briefing Alpha »")'); await bouton(p, 'Fermer la séance'); await p.waitForTimeout(400);
    vrai(await p.evaluate(() => location.hash) === '#briefing' && (await plans(p)).endsWith('Briefing Alpha v1 410:1'), await plans(p));
  });
  essai('Invité : phase montrée reçue en direct, aucun accès aux plans', TELEPHONE, 2, '#briefing-1', async p => {
    const lectures = await appels(p, 'briefing_seance');
    await p.evaluate(() => { const l = (type, donnees) => window.FAUX_DIRECT({ type, membre_id: 6, donnees }); l('trait', { o: 'cercle', c: '#2F80ED', e: 6, p: [[0.5, 0.5]], r: 0.1 }); l('plan', { total: 2 }); }); await p.waitForTimeout(250);
    vrai(await bleu(p) > 50 && await appels(p, 'briefing_seance') === lectures, 'relecture inutile'); await p.evaluate(() => window.FAUX_DIRECT({ type: 'plan', membre_id: 6, donnees: { total: 9 } })); await p.waitForTimeout(300); vrai(await appels(p, 'briefing_seance') === lectures + 1, 'relecture attendue');
    vrai(!(await msg(p)).includes('Plan'), await msg(p)); await volet(p, 'plus'); vrai(!/plan(?! de| s)/i.test((await p.innerText('#br-volet')).replace(/plein écran/gi, '')), await p.innerText('#br-volet'));
    await p.evaluate(() => { location.hash = '#briefing-p420'; }); await p.waitForTimeout(400); vrai((await p.textContent('#br-zone')).includes('réservés à l’administration') || !await p.locator('#br-cv').count(), 'plan ouvert');
    await p.evaluate(() => { location.hash = '#briefing-plans'; }); await p.waitForTimeout(400); vrai(!await p.locator('[data-act="bp-nouveau"]').count() && !await appels(p, 'briefing_plans') && !await appels(p, 'briefing_plan'), 'liste lue');
  });
  essai('Aucun plan gardé sur l’appareil ; recherche rapide', TELEPHONE, 6, '#briefing-plans', async p => {
    await carte(p, 420).locator('a').click(); await p.waitForSelector('#br-bas .br-b'); vrai(!await p.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }).includes('éclair')), 'copie locale');
    await p.evaluate(() => { location.hash = '#accueil'; }); await p.keyboard.press('Control+k'); await p.waitForTimeout(200); await p.fill('#cherche-q', 'plans briefing'); await p.waitForTimeout(300); vrai((await p.textContent('#cherche-res')).includes('Plans de briefing'), await p.textContent('#cherche-res'));
  });

  if (process.env.SEUL) essais.splice(0, essais.length, ...essais.filter(e => e.nom.includes(process.env.SEUL)));
  await Promise.all([1, 2, 3].map(async () => { while (essais.length) await essais.shift()(); }));
  await b.close(); srv.close();
  if (erreurs.length) { echecs++; console.log('ERREURS DE LA PAGE :\n' + erreurs.join('\n')); }
  console.log((echecs ? 'ÉCHEC : ' + echecs : 'RÉUSSI') + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

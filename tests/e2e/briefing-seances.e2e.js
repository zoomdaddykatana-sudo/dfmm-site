// Essai de la page « Séances » (docs/REFONTE-BRIEFING.md, session 8) : séances prévues (heure de Madagascar), ouverture, annulation,
// attente des invités, invitations par lot, visiteur extérieur, clavier et formats d'écran.
// Fausse base en mémoire (faux-supabase.js + briefing-faux.js) : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/briefing-seances.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), CAPTURES = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-seances-')));
fs.mkdirSync(CAPTURES, { recursive: true });
const PORT = Number(process.env.DFMM_SEANCES_PORT || 8789), URL0 = 'http://localhost:' + PORT + '/';
const base = { saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], cagnotte_compteur: [{ id: 1, dernier: 0 }] };
for (const t of ['parametres', 'periodes', 'comptes_jeu', 'comptes_periodes', 'pseudos_historique', 'sanctions', 'dossiers', 'convocations', 'messages_litige', 'lots', 'actualites', 'messages', 'publications', 'matchs', 'matchs_exceptions', 'match_lignes', 'captures', 'registre', 'journal', 'demandes', 'notifications', 'volsever_appels', 'parametres_historique', 'membres_prives', 'jours_match', 'salles', 'participations', 'evenements', 'contributions', 'creneaux', 'disponibilites']) base[t] = [];
base.membres = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => ({ id: i, matricule: 99460 + i, nom_gamer: i === 9 ? 'UnPseudoVraimentTrèsLongSansEspacePourVoirLaCoupure' : 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' }));
base.briefing_cartes = [{ id: 400, nom: 'TFH - Essai', fichier: 'essai.jpg', largeur: 600, hauteur: 450 }];
base.briefing_calques = [{ id: 410, carte_id: 400, nom: 'Phase A', ordre: 1, donnees: { z: [], m: [] } }];
// 15 h 00 UTC = 18 h 00 à Madagascar. Séance 2 : demain 20 h 30 ; séance 3 : prévue il y a une heure, pas encore ouverte.
base.briefing_seances = [{ id: 1, titre: 'Briefing Alpha', carte_id: 400, calque_id: 410, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T14:30:00Z' },
  { id: 2, titre: 'Briefing Bravo', carte_id: 400, statut: 'prevue', dessin_invites: true, prevu_le: '2026-12-15T17:30:00Z' },
  { id: 3, titre: 'Briefing Charlie', carte_id: null, statut: 'prevue', dessin_invites: true, prevu_le: '2026-12-14T14:00:00Z' },
  { id: 4, titre: 'Briefing Delta', carte_id: 400, statut: 'fermee', dessin_invites: true, ouvert_le: '2026-12-13T14:00:00Z', ferme_le: '2026-12-13T15:00:00Z' }];
base.briefing_invites = [[2, 2, 'parle'], [2, 3, 'ecoute'], [3, 2, 'ecoute'], [1, 5, 'parle']].map(([seance_id, membre_id, role]) => ({ seance_id, membre_id, role }));
base.briefing_flux = [];
const TYPES = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8' };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html';
  if (u === '/base.js') { r.writeHead(200, { 'Content-Type': TYPES['.js'] }); r.end('window.FAUSSE_BASE = ' + JSON.stringify(base) + ';'); return; }
  fs.readFile(/^\/(faux-supabase|discussions-faux|briefing-faux)\.js$/.test(u) ? path.join(__dirname, u) : path.join(SITE, u), (e, d) => {
    if (e) { r.writeHead(404); r.end(); return; }
    if (u === '/index.html') d = d.toString().replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, ['base', 'faux-supabase', 'discussions-faux', 'briefing-faux'].map(f => '<script src="' + f + '.js"></script>').join(''));
    if (u === '/js/app.js') d = d.toString().replace(/\ndemarrer\(\);\n/, '\nObject.assign(window, { BR, PARAM });$&');   // état de la page, lisible par l'essai seulement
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
    if (extra?.HORLOGE) await p.clock.install({ time: new Date('2026-12-14T15:00:00Z') }); else await p.clock.setFixedTime(new Date('2026-12-14T15:00:00Z'));
    await p.goto(URL0 + depart); await p.waitForSelector(extra?.FAUX_VISITEUR_BR ? '.br-guest' : '#br-seances', { timeout: 15000 }); await p.waitForTimeout(200);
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
  const cap = (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png') });
  const txt = (p, s = '#br-zone') => p.locator(s).first().textContent();
  const a = async (p, s, ...L) => { const t = await txt(p, s); for (const x of L) vrai(t.includes(x), '« ' + x + ' » absent : ' + t.slice(0, 400)); };
  const appels = (p, nom) => p.evaluate(n => (window.APPELS || []).filter(x => x[0] === n).map(x => x[1]), nom);
  const enBase = (p, id) => p.evaluate(i => window.FAUSSE_BASE.briefing_seances.find(s => s.id === i), id);
  const invites = (p, id) => p.evaluate(i => window.FAUSSE_BASE.briefing_invites.filter(x => x.seance_id === i).map(x => x.membre_id + x.role[0]).sort().join(), id);
  const fiche = (p, t) => p.locator('#br-seances .eq-carte', { hasText: t });
  const inviter = async (p, t) => { await fiche(p, t).getByText('Invités', { exact: true }).click(); await p.waitForSelector('#bi-choix label'); };
  const cocher = (p, id) => p.check('#bi-choix input[value="' + id + '"]');
  const envoye = p => p.waitForFunction(() => !window.BR.inv.envoi && document.querySelector('#bi-etat').textContent);
  const defauts = p => p.evaluate(() => {
    const L = document.documentElement.scrollWidth > innerWidth ? ['débordement'] : [], fen = document.querySelector('#modal:not([hidden]) .modal-c'), z = fen || document.querySelector('#br-zone');
    if (fen) for (const s of ['.modal-c', '.modal-b', '.modal-f']) { const e = document.querySelector(s); if (e.scrollWidth > e.clientWidth + 1) L.push('déborde ' + s); }
    for (const e of z.querySelectorAll('button, a.btn, .br-onglets a, select, input, summary')) {
      let r = e.getBoundingClientRect(); if (!r.width || !e.checkVisibility()) continue;
      const lab = e.matches('[type=checkbox],[type=radio]') && e.closest('label'); if (lab) r = lab.getBoundingClientRect();
      if (r.height < 43.5 || r.width < 43.5) L.push('petit : ' + (e.id || e.textContent) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      if (r.left < -0.5 || r.right > innerWidth + 1) L.push('dehors : ' + (e.id || e.textContent));
      if (!(e.getAttribute('aria-label') || e.textContent.trim() || e.closest('label') || e.labels?.length)) L.push('sans nom : ' + e.outerHTML.slice(0, 80));
    }
    return L;
  });
  const PARIS = { timezoneId: 'America/New_York' };

  // ----- Hôte : séances prévues -----
  essai('Page : trois groupes, heure de Madagascar, attente, fermées repliées', { ...TELEPHONE, ...PARIS }, 6, '#briefing', async p => {
    await a(p, '#br-seances', 'mardi', '15/12/2026', '1 parle · 1 écoute', 'En attente de l’hôte', 'Fermées (1)', 'Sans carte'); await cap(p, 'page');
    vrai(/20\s?[h:]\s?30/.test(await txt(p, '#br-seances')), 'heure de Madagascar : ' + await txt(p, '#br-seances')); vrai(!await fiche(p, 'Delta').isVisible(), 'fermée visible');
    await p.click('.br-fermees summary'); vrai(await fiche(p, 'Delta').isVisible(), 'dépliée'); await p.evaluate(() => window.BR.liste.seances.length); await cap(p, 'page-fermees');
  });
  essai('Programmer depuis un autre fuseau, puis fenêtre des invités', { ...TELEPHONE, ...PARIS }, 6, '#briefing', async p => {
    await p.click('#br-nouvelle'); vrai(await p.evaluate(() => document.activeElement.id === 'br-titre'), 'focus'); vrai(!await p.locator('#br-p-d').isVisible(), 'date visible');
    await p.click('#br-creer'); await p.fill('#br-titre', 'Briefing Écho'); await p.locator('#br-form label', { hasText: 'Programmer' }).click(); await a(p, '#br-form', 'Madagascar (UTC+3)', 'Programmer la séance'); await cap(p, 'programmer');
    await p.click('#br-creer'); await p.fill('#br-p-d', '2026-12-14'); await p.fill('#br-p-h', '17:59'); await p.click('#br-creer'); await p.waitForTimeout(150);
    vrai(!(await appels(p, 'briefing_programmer')).length && !(await appels(p, 'briefing_creer')).length, 'envoi avec une heure passée'); vrai(await p.inputValue('#br-titre') === 'Briefing Écho', 'saisie perdue');
    await p.fill('#br-p-h', '18:30'); await p.click('#br-creer'); await p.waitForSelector('#bi-choix label'); const s = await enBase(p, 5);
    vrai(s.statut === 'prevue' && s.prevu_le === '2026-12-14T15:30:00.000Z', JSON.stringify(s)); await cap(p, 'invites-vide'); await p.click('.modal-x'); await a(p, '#br-seances', 'Briefing Écho', '0 parle · 0 écoute');
    vrai(await p.inputValue('#br-titre') === '', 'formulaire non vidé');
  });
  essai('Réponse perdue en programmant : la liste relue, aucune double séance envoyée', TELEPHONE, 6, '#briefing', async p => {
    await p.click('#br-nouvelle'); await p.fill('#br-titre', 'Perdue'); await p.locator('#br-form label', { hasText: 'Programmer' }).click(); await p.fill('#br-p-d', '2026-12-16'); await p.fill('#br-p-h', '20:00');
    await p.evaluate(() => { window.FAUX_PERTE_RPC = 'briefing_programmer'; window.FAUX_PERTE = 'apres'; }); await p.click('#br-creer'); await p.waitForTimeout(500);
    await a(p, '#br-seances', 'Perdue'); vrai(await p.inputValue('#br-titre') === 'Perdue' && (await appels(p, 'briefing_programmer')).length <= 1, 'saisie ou envoi');
  });
  essai('Modifier l’heure, ouvrir maintenant, annuler', { ...TELEPHONE, ...PARIS }, 6, '#briefing', async p => {
    await fiche(p, 'Bravo').getByText('Modifier l’heure').click(); vrai(await p.inputValue('#br-m-d') === '2026-12-15' && await p.inputValue('#br-m-h') === '20:30', 'heure proposée'); await cap(p, 'heure');
    await p.fill('#br-m-h', '21:45'); await p.locator('#modal-f button', { hasText: 'Enregistrer' }).click(); await p.waitForTimeout(400); vrai((await enBase(p, 2)).prevu_le === '2026-12-15T18:45:00.000Z' && await invites(p, 2) === '2p,3e', 'heure ou invités');
    await fiche(p, 'Bravo').getByText('Ouvrir maintenant').click(); await p.waitForTimeout(400); vrai((await enBase(p, 2)).statut === 'ouverte' && await fiche(p, 'Bravo').getByText('Entrer', { exact: true }).isVisible(), 'pas ouverte');
    await fiche(p, 'Charlie').getByText('Annuler la séance').click(); await p.locator('#modal-f button', { hasText: 'Garder' }).click(); vrai(await enBase(p, 3), 'annulée sans accord');
    await fiche(p, 'Charlie').getByText('Annuler la séance').click(); await p.locator('#modal-f button', { hasText: 'Annuler la séance' }).click(); await p.waitForTimeout(400); vrai(!await enBase(p, 3) && !await fiche(p, 'Charlie').count(), 'toujours là');
  });
  essai('Adresse directe d’une séance prévue : retour à la liste (hôte), refus (invité)', TELEPHONE, 6, '#briefing', async p => {
    await p.evaluate(() => { location.hash = '#briefing-2'; }); await p.waitForFunction(() => location.hash === '#briefing'); await p.waitForSelector('#br-seances');
  });

  // ----- Membre invité -----
  essai('Membre : prévue visible, pas de bouton pour entrer, adresse directe refusée', { ...TELEPHONE, ...PARIS }, 2, '#briefing', async p => {
    await a(p, '#br-seances', 'À venir', 'Briefing Bravo', 'Tu parles', 'heure de Madagascar', 'En attente de l’hôte'); vrai(!await p.locator('#br-seances a').count(), 'entrée possible'); await cap(p, 'membre');
    await p.evaluate(() => { location.hash = '#briefing-2'; }); await p.waitForTimeout(600); await a(p, '#br-msg', 'Séance terminée ou accès retiré'); vrai(!(await txt(p)).includes('Bravo'), 'séance montrée'); await cap(p, 'membre-refus');
  });
  essai('Membre : la salle apparaît seule après l’ouverture', TELEPHONE, 2, '#briefing', async p => {
    vrai(!await p.locator('#br-seances a').count(), 'déjà ouverte'); await p.evaluate(() => { Object.assign(window.FAUSSE_BASE.briefing_seances[2], { statut: 'ouverte', ouvert_le: '2026-12-14T15:00:00Z', prevu_le: null }); });
    await p.clock.runFor(31000); await p.waitForSelector('#br-seances a[href="#briefing-3"]');
  }, { HORLOGE: true });
  essai('Membre non invité : rien de prévu montré', TELEPHONE, 4, '#briefing', async p => { await a(p, '#br-seances', 'Aucune invitation en cours'); vrai(!(await txt(p)).includes('Bravo'), 'titre montré'); });

  // ----- Invitations par lot -----
  essai('Lot : trois membres en deux recherches, rôle commun, rôle changé, retrait', TELEPHONE, 6, '#briefing', async p => {
    await inviter(p, 'Bravo'); await a(p, '#modal-b', '1 parle · 1 écoute · 18 places restantes'); vrai(await p.locator('#bi-envoyer').isDisabled(), 'envoi sans choix');
    await p.fill('#br-inv-q', 'faux 4'); await p.waitForFunction(() => document.querySelector('#bi-n').textContent === '1 membre'); await cocher(p, 4); await p.fill('#br-inv-q', '99465'); await p.waitForTimeout(100); await cocher(p, 5); await p.fill('#br-inv-q', ''); await cocher(p, 7);
    vrai(await txt(p, '#bi-envoyer') === 'Inviter (3)', await txt(p, '#bi-envoyer')); await p.locator('#modal-f label', { hasText: 'Écoute' }).click(); await cap(p, 'lot');
    await p.click('#bi-envoyer'); await envoye(p); vrai(await invites(p, 2) === '2p,3e,4e,5e,7e' && (await txt(p, '#bi-etat')).startsWith('3 membres invités'), await invites(p, 2)); await cap(p, 'lot-fait');
    if (!await p.locator('#bi-inv').isVisible()) await p.click('#bi-deja summary');
    await p.selectOption('[data-br-role="4"]', 'parle'); await p.waitForTimeout(300); await p.click('[data-act="br-inv-retirer"][data-m="5"]'); await p.waitForTimeout(400); vrai(await invites(p, 2) === '2p,3e,4p,7e', await invites(p, 2));
    vrai(await p.locator('#bi-choix input[value="5"]').count() === 1, 'retiré absent de la liste'); await p.click('.modal-x'); await p.waitForTimeout(200); await a(p, '#br-seances', '2 parlent · 2 écoutent');
  });
  essai('Lot : un refus gardé, les autres invités, puis repris sans doublon', TELEPHONE, 6, '#briefing', async p => {
    await inviter(p, 'Bravo'); for (const i of [4, 5, 7]) await cocher(p, i); await p.click('#bi-envoyer'); await envoye(p);
    await a(p, '#bi-etat', '2 membres invités · 1 à réessayer'); await a(p, '#bi-choix label[data-m="5"]', 'Seuls les membres actifs'); vrai(await txt(p, '#bi-envoyer') === 'Inviter (1)', 'sélection'); await cap(p, 'lot-refus');
    await p.evaluate(() => { window.FAUX_REFUS_INVITE = []; }); await p.click('#bi-envoyer'); await p.waitForTimeout(500); vrai(await invites(p, 2) === '2p,3e,4p,5p,7p', await invites(p, 2));
  }, { FAUX_REFUS_INVITE: [5] });
  essai('Lot : réponse perdue, le reste à réessayer, aucun doublon', TELEPHONE, 6, '#briefing', async p => {
    await inviter(p, 'Bravo'); for (const i of [4, 5, 7]) await cocher(p, i); await p.evaluate(() => { window.FAUX_PERTE_RPC = 'briefing_inviter'; window.FAUX_PERTE = 'apres'; }); await p.click('#bi-envoyer'); await envoye(p);
    await p.evaluate(() => { window.FAUX_PERTE = ''; }); await cap(p, 'lot-reseau'); await p.click('#bi-envoyer'); await p.waitForTimeout(600); vrai(await invites(p, 2) === '2p,3e,4p,5p,7p', await invites(p, 2));
  });
  essai('Lot : plus de cochés que de places', TELEPHONE, 6, '#briefing', async p => {
    await p.evaluate(() => { window.PARAM.briefing_invites_max = 4; }); await inviter(p, 'Bravo'); for (const i of [4, 5, 7]) await cocher(p, i);
    vrai(await p.locator('#bi-envoyer').isDisabled(), 'envoi permis'); await a(p, '#bi-etat', '2 places restantes, 3 membres cochés'); await p.uncheck('#bi-choix input[value="7"]'); await p.click('#bi-envoyer'); await envoye(p); await a(p, '#modal-b', '0 place restante');
  }, { FAUX_INVITES_MAX: 4 });
  essai('Visiteur extérieur : compte et accès séparés, accès fermé avant l’ouverture', TELEPHONE, 6, '#briefing', async p => {
    await inviter(p, 'Bravo'); await p.click('.bi-ext summary'); vrai(await p.locator('[data-act="br-guest"][data-mode="1"]').isDisabled(), 'accès avant l’ouverture'); await cap(p, 'visiteur-prevue'); await p.click('.modal-x');
    await inviter(p, 'Alpha'); await p.click('.bi-ext summary'); await p.click('[data-mode="0"]'); await a(p, '#bi-ext-0', 'Vérifie l’adresse'); await p.fill('#br-mail', 'visiteur@test.invalid'); await p.fill('#br-secret', 'essai'); await p.click('[data-mode="0"]'); await a(p, '#bi-ext-0', 'de 8 à 72');
    await p.evaluate(() => { window.FAUX_INVOKE = () => ({ data: { ok: true }, error: null }); }); await p.fill('#br-secret', 'essai-faux-1'); await p.click('[data-mode="0"]'); await p.waitForTimeout(200); await a(p, '#bi-ext-0', 'Compte créé'); vrai(await p.inputValue('#br-secret') === '', 'mot de passe gardé');
  });
  essai('Visiteur : attente en anglais, une seule carte', TELEPHONE, 4, '#briefing', async p => {
    await a(p, '.br-guest', 'Guest access', 'Listen only', 'No invitation yet.', 'Refresh', 'Sign out'); vrai(!(await defauts(p)).length, (await defauts(p)).join(' ; ')); await cap(p, 'visiteur-attente');
  }, { FAUX_VISITEUR_BR: true });

  // ----- Clavier et formats -----
  essai('Clavier : focus dans la fenêtre, Échap, retour au bouton', ORDINATEUR, 6, '#briefing', async p => {
    await fiche(p, 'Bravo').getByText('Invités', { exact: true }).focus(); await p.keyboard.press('Enter'); await p.waitForSelector('#bi-choix label'); vrai(await p.evaluate(() => document.querySelector('.modal-c').contains(document.activeElement)), 'focus dehors');
    for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); vrai(await p.evaluate(() => document.querySelector('.modal-c').contains(document.activeElement)), 'sorti après ' + i + ' ' + await p.evaluate(() => document.activeElement.outerHTML.slice(0, 160))); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); vrai(await p.locator('#modal').isHidden() && await p.evaluate(() => (document.activeElement.getAttribute('aria-label') || '') === 'Invités : Briefing Bravo'), 'retour : ' + await p.evaluate(() => document.activeElement.outerHTML.slice(0, 120)));
  });
  essai('Une relecture ne perd ni la saisie, ni le focus', TELEPHONE, 6, '#briefing', async p => {
    await p.click('#br-nouvelle'); await p.fill('#br-titre', 'En cours'); await p.evaluate(() => { window.FAUSSE_BASE.briefing_seances[0].titre = 'Renommée'; });
    await fiche(p, 'Charlie').getByText('Ouvrir maintenant').click(); await p.waitForTimeout(400); await a(p, '#br-seances', 'Renommée'); vrai(await p.inputValue('#br-titre') === 'En cours' && await p.locator('#br-form').isVisible(), 'saisie perdue');
  });
  for (const [w, h] of [[320, 568], [380, 800], [568, 320], [800, 380], [1280, 800], [800, 1280]])
    essai('Format ' + w + 'x' + h, { viewport: { width: w, height: h } }, 6, '#briefing', async p => {
      const voir = async nom => { await p.waitForTimeout(120); const d = await defauts(p); vrai(!d.length, nom + ' : ' + d.join(' ; ')); await cap(p, 'format-' + w + 'x' + h + '-' + nom); };
      await voir('liste'); if (w < 1024) await p.click('#br-nouvelle'); await p.locator('#br-form label', { hasText: 'Programmer' }).click(); await voir('programmer');
      await inviter(p, 'Bravo'); await cocher(p, 4); await cocher(p, 9); await voir('invites'); await p.locator('.bi-ext summary').click(); await p.locator('.bi-ext').scrollIntoViewIfNeeded(); await voir('visiteur'); await p.click('.modal-x');
      await fiche(p, 'Bravo').getByText('Modifier l’heure').click(); await voir('heure');
    });

  if (process.env.SEUL) essais.splice(0, essais.length, ...essais.filter(e => e.nom.includes(process.env.SEUL)));
  await Promise.all([1, 2, 3, 4].map(async () => { while (essais.length) await essais.shift()(); }));
  await b.close(); srv.close();
  if (erreurs.length) { echecs++; console.log('ERREURS DE LA PAGE :\n' + erreurs.join('\n')); }
  console.log((echecs ? 'ÉCHEC : ' + echecs : 'RÉUSSI') + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

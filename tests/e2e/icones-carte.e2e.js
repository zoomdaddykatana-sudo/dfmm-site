// Page « Modifier les icônes » (migration 0101, docs/REFONTE-BRIEFING.md, session 7) : ajouter, déplacer, tourner, retirer, annuler,
// enregistrer (réponse perdue, deux appareils), brouillon, limites, sorties, formats d'écran, puis vérifier la salle.
// Fausse base en mémoire, aucune donnée réelle. Lancer : node tests/e2e/icones-carte.e2e.js [dossier des captures]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), CAPTURES = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-icones-')));
fs.mkdirSync(CAPTURES, { recursive: true });
const lire = f => JSON.parse(fs.readFileSync(path.join(SITE, 'cartes', f), 'utf8'));
const officiel = lire('officiel/cyclone.json'), PORT = Number(process.env.DFMM_ICONES_PORT || 8793), URL0 = 'http://localhost:' + PORT + '/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const base = { parametres: [], periodes: [], saisons: [], discussions_messages: [], discussions_groupes: [], briefing_flux: [], briefing_icones: [],
  membres: [1, 6].map(i => ({ id: i, matricule: 99450 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' })),
  briefing_cartes: Object.keys({ cyclone: 1, zenithport: 1 }).map((c, i) => ({ id: i + 1, nom: 'TFH - ' + (i ? 'Zenith Port' : 'Cyclone'), fichier: 'tfh-' + c + '-local.jpg', largeur: 4096, hauteur: 4096 })),
  briefing_calques: ['cyclone', 'zenithport'].flatMap((c, i) => lire('tacforcehub/' + c + '.json').map((p, n) => ({ id: (i + 1) * 100 + n + 1, carte_id: i + 1, nom: p.nom, ordre: n + 1, donnees: p.donnees }))),
  briefing_seances: [{ id: 1, titre: 'Essai', carte_id: 1, calque_id: 101, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T15:00:00Z' }],
  briefing_invites: [{ seance_id: 1, membre_id: 1, role: 'ecoute' }] };
base.briefing_calques.push({ id: 150, carte_id: 1, nom: 'Occupation', ordre: 6, donnees: { z: officiel.mobile.occupation.zones, m: [] } });
const FAUX = ['faux-supabase.js', 'discussions-faux.js', 'briefing-faux.js'];
const srv = http.createServer((q, r) => {
  const f = decodeURIComponent(q.url.split('?')[0]).slice(1) || 'index.html';
  try {
    let d = f === 'base.js' ? 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';' : fs.readFileSync(path.join(FAUX.includes(f) ? __dirname : SITE, path.normalize('/' + f)));
    if (f === 'index.html') d = d.toString().replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, ['base.js', ...FAUX].map(s => '<script src="' + s + '"></script>').join(''));
    // Fonctions internes rendues visibles à l'essai seulement.
    if (f === 'js/app.js') d = d.toString().replace('// ----- Voix (LiveKit) -----', () => 'Object.assign(window, { TQ, BR, brSources, tqSources, BRI, brcMasques, briVisibles, briLire, briNoms: () => briNoms, icListe, icSel, icEcran, icHist, icChange, icBarre, icPhases });\n');
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end(); }
});
let echecs = 0; const erreurs = [];
const vrai = (ok, m) => { if (!ok) throw Error(m); };
const etape = async (nom, fn) => { try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n').slice(0, process.env.SEUL ? 25 : 1).join('\n')); } };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const TEL = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, PC = { viewport: { width: 1280, height: 800 } };
  async function ouvrir(opts, membre, hash, attente, avant) {
    const c = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await c.addInitScript(m => { if (m) localStorage.setItem('faux-membre', '1'); window.FAUX_ROLE = m ? 'membre' : 'admin'; window.FAUX_MOI = m ? 1 : 6; }, membre);
    if (avant) await c.addInitScript(avant.fn, avant.arg);
    const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => erreurs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) erreurs.push(m.text()); });
    await p.goto(URL0 + hash); await p.waitForSelector(attente); await p.waitForTimeout(300);
    return { c, p };
  }
  const vue = async p => { await p.waitForFunction(() => TQ.img && TQ.pret && TQ.ic?.lu); await p.waitForTimeout(150); };
  const icones = async (opts, avant, n = 1) => { const o = await ouvrir(opts, false, '#briefing-i' + n, '#tq', avant); await vue(o.p); return o; };
  const corr = p => p.evaluate(() => JSON.parse(JSON.stringify(TQ.ic.corr)));
  const nb = p => p.evaluate(() => icListe().length);
  const act = async (p, a, plus = '') => { await p.locator('#tq [data-act="' + a + '"]' + plus + ':visible').first().click(); await p.waitForTimeout(120); };
  const ecran = async (p, x, y) => { const r = await p.locator('#tq-cv').boundingBox(), e = await p.evaluate(([x, y]) => icEcran({ x, y }), [x, y]); return [r.x + e[0], r.y + e[1]]; };
  const toucher = async (p, x, y) => { await p.mouse.click(...await ecran(p, x, y)); await p.waitForTimeout(200); };
  const glisser = async (p, x, y, dx, dy) => { const e = await ecran(p, x, y); await p.mouse.move(...e); await p.mouse.down(); await p.mouse.move(e[0] + dx, e[1] + dy, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(120); };
  const catalogue = async p => { if (!await p.locator('.ic-choix').first().isVisible().catch(() => false)) await act(p, 'ic-ajouter'); };
  const poser = async (p, t, x, y) => { await catalogue(p); await act(p, 'ic-poser', '[data-t="' + t + '"]'); await toucher(p, x, y); };
  const onglet = async (p, v) => { if (await p.locator('[data-act="ic-onglet"]:visible').count()) await act(p, 'ic-onglet', '[data-v="' + v + '"]'); };
  const msg = p => p.textContent('#br-msg');
  const bouton = async (p, t) => { await p.locator('#modal-f button').filter({ hasText: t }).first().click(); await p.waitForTimeout(250); };
  const sauve = p => p.waitForSelector('#tq-sauver :text("Enregistré ✓")');
  const brouillon = p => p.evaluate(() => JSON.parse(localStorage.getItem('dfmm-icones-1')));
  const enBase = p => p.evaluate(() => FAUSSE_BASE.briefing_icones.map(i => i.version + ':' + i.donnees.a.length + '/' + i.donnees.r.length).join());
  const perdre = (p, quand) => p.evaluate(q => { window.FAUX_PERTE_RPC = 'briefing_icones_enregistrer'; window.FAUX_PERTE = q; }, quand);
  const cap = (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png') });
  const defauts = p => p.evaluate(() => {
    const L = document.documentElement.scrollWidth > innerWidth ? ['débordement'] : [], corps = document.querySelector('#br-volet-c');
    for (const e of document.querySelectorAll('.br-direct :is(.br-b, select, input:not([type="checkbox"], [hidden]))')) {
      const r = e.getBoundingClientRect(); if (r.width < 2) continue;
      if (e.closest('.br-volet-h') && getComputedStyle(e.closest('.br-volet-h')).position === 'absolute') continue;
      if (e.matches('.br-rond') && ![...e.querySelectorAll('svg')].some(x => x.getBoundingClientRect().width >= 16)) L.push('vide : ' + e.textContent);
      if (r.height < 44 || r.width < 44) L.push('petit : ' + (e.id || e.textContent) + Math.round(r.width) + 'x' + Math.round(r.height));
      if (e.matches('.br-b') && e.scrollWidth > e.clientWidth + 1) L.push('coupé : ' + e.textContent);
      if (r.left < 0 || r.right > innerWidth + 1 || (!corps.contains(e) && (r.top < 0 || r.bottom > innerHeight + 1))) L.push('dehors : ' + (e.id || e.textContent));
      if (!(e.getAttribute('aria-label') || e.textContent.trim() || e.closest('label'))) L.push('sans nom : ' + e.outerHTML.slice(0, 80));
    }
    return L;
  });
  const sain = async (p, ou) => { const d = await defauts(p); vrai(!d.length, ou + ' : ' + d.join(' | ')); };
  const L = officiel.mobile.attaque.icones.filter(i => i.phases.includes(1)), depart = L.length;
  // Icône officielle éloignée des autres et des bords, pour la toucher sans hésitation.
  const o = L.filter(i => Math.min(i.x, i.y, 1 - i.x, 1 - i.y) > .12).map(i => [Math.min(...L.filter(j => j !== i).map(j => Math.hypot(i.x - j.x, i.y - j.y))), i]).sort((a, b) => b[0] - a[0])[0][1];

  const lots = [], lot = fn => { if (!process.env.SEUL) lots.push(fn); }, seul = (nom, fn) => { if (nom.includes(process.env.SEUL || '')) lots.push(() => etape(nom, fn)); };
  for (const [nom, opts] of [['téléphone', TEL], ['ordinateur', PC]]) lot(async () => {
    const { c, p } = await icones(opts);
    await etape(nom + ' : icônes officielles de la phase, carte dès l’entrée', async () => {
      vrai(await nb(p) === depart, 'nombre'); vrai(await p.textContent('#tq-p') === 'Phase A', await p.textContent('#tq-p')); vrai(await p.locator('.ic-choix').first().isVisible() === (opts === PC), 'catalogue');
      await sain(p, 'entrée'); await cap(p, nom + '-1-entree'); await catalogue(p); await sain(p, 'catalogue'); await cap(p, nom + '-2-catalogue');
    });
    await etape(nom + ' : ajouter une artillerie, hors carte refusé et pose gardée', async () => {
      await act(p, 'ic-poser', '[data-t="artillerie"]'); await cap(p, nom + '-3-pose');
      await act(p, 'tq-recadrer'); const r = await p.locator('#tq-cv').boundingBox(); await p.mouse.click(...(opts === PC ? [r.x + 8, r.y + 300] : [r.x + 100, r.y + 20])); await p.waitForTimeout(100);
      vrai((await msg(p)).includes('intérieur de la carte') && !(await corr(p)).a.length && await p.evaluate(() => TQ.ic.arme) === 'artillerie', 'hors carte : ' + await msg(p));
      await toucher(p, .6, .6); const [a] = (await corr(p)).a; vrai(a.t === 'artillerie' && Math.abs(a.x - .6) < .003 && Math.abs(a.y - .6) < .003 && a.p.join() === '1', JSON.stringify(a)); vrai(await nb(p) === depart + 1, 'non affichée');
      await sain(p, 'fiche'); await cap(p, nom + '-4-fiche');
    });
    await etape(nom + ' : tourner (360 = 0), noter, cocher une phase, ajuster aux flèches', async () => {
      await p.locator('#ic-angle').fill('360'); vrai(await p.inputValue('#ic-angle') === '0' && (await corr(p)).a[0].r === 0, '360'); await p.locator('#ic-angle').fill('90');
      await onglet(p, 'note'); await p.locator('#ic-note').pressSequentially('Côte nord '); await cap(p, nom + '-5-note'); await p.locator('#ic-note').blur();
      await onglet(p, 'phases'); await cap(p, nom + '-6-phases'); await p.locator('.ic-phases input[value="0"]').check(); await onglet(p, 'position'); await act(p, 'ic-bouger', '[data-x="1"]');
      const [a] = (await corr(p)).a; vrai(a.r === 90 && a.n === 'Côte nord' && a.p.slice().sort().join() === '0,1' && a.x > .6, JSON.stringify(a));
      const n = await p.evaluate(() => TQ.ic.hist.length); vrai(n <= 6, n + ' états pour 5 réglages'); await act(p, 'ic-annuler'); vrai(await p.evaluate(() => !!icSel()) && (await corr(p)).a[0].x < a.x, 'annuler perd la sélection'); await act(p, 'ic-refaire');
      await act(p, 'ic-fermer');
    });
    await etape(nom + ' : déplacer une icône officielle, ses phases gardées', async () => {
      await toucher(p, o.x, o.y); vrai((await p.innerText('#br-volet')).includes('Icône officielle'), 'pas choisie');
      await glisser(p, o.x, o.y, 20, 10); const k = await corr(p), a = k.a[1]; vrai(k.r.length === 1 && a.t === o.type && a.x > o.x && a.y > o.y && a.p.join() === o.phases.join(), JSON.stringify(k)); vrai(await nb(p) === depart + 1, 'icône en double');
      await act(p, 'ic-annuler'); vrai((await corr(p)).r.length === 0, 'annuler'); await act(p, 'ic-refaire'); vrai((await corr(p)).r.length === 1, 'rétablir');
    });
    await etape(nom + ' : remettre une officielle encore corrigée prévient, puis retirer et remettre', async () => {
      await act(p, 'tq-volet', '[data-v="plus"]'); await sain(p, 'plus'); await cap(p, nom + '-7-plus'); await act(p, 'ic-remettre'); vrai((await msg(p)).includes('double emploi'), await msg(p)); await act(p, 'ic-annuler'); await act(p, 'ic-annuler'); vrai((await corr(p)).r.length === 0, 'retour');
      if (opts === TEL) await act(p, 'tq-volet-fermer'); await toucher(p, o.x, o.y); await act(p, 'ic-retirer'); let k = await corr(p); vrai(k.r.length === 1 && k.a.length === 1 && await nb(p) === depart, JSON.stringify(k));
      await act(p, 'tq-volet', '[data-v="plus"]'); await act(p, 'ic-remettre'); vrai((await corr(p)).r.length === 0, 'remettre'); await act(p, 'ic-annuler'); vrai((await corr(p)).r.length === 1, 'annuler');
      if (opts === TEL) await act(p, 'tq-volet-fermer');
    });
    await etape(nom + ' : travail non enregistré repris après une coupure', async () => {
      const avant = JSON.stringify(await corr(p)); await p.reload(); await p.waitForSelector('#tq'); await vue(p);
      vrai(JSON.stringify(await corr(p)) === avant && (await msg(p)).includes('repris'), 'perdu');
    });
    await etape(nom + ' : enregistrer, salle à jour, icône lue au toucher', async () => {
      await act(p, 'ic-enregistrer'); await sauve(p); vrai(await enBase(p) === '1:1/1', await enBase(p)); vrai(await brouillon(p) === null, 'copie locale restée');
      await p.evaluate(() => { location.hash = '#briefing-1'; }); await p.waitForFunction(() => BR.s && BR.img && BRI.lu && briVisibles().length);
      const v = await p.evaluate(() => { brcMasques.clear(); return briVisibles().map(i => [i.type, i.x, i.y, i.cond]); });
      vrai(v.length === depart, v.length + ' / ' + depart); vrai(v.some(i => i[0] === 'artillerie' && i[3] === 'Côte nord'), 'ajout absent'); vrai(!v.some(i => i[1] === o.x && i[2] === o.y), 'retirée visible');
      vrai(await p.evaluate(() => brSources().some(l => l[1].includes('complétées par DFMM'))), 'crédit');
      await p.evaluate(() => { BR.s.calque = BR.s.calques.map(k => ({ ...k, donnees: {} })).find(k => k.nom === 'Occupation'); });
      vrai(await p.evaluate(() => briVisibles().some(i => i.cond === 'Côte nord')), 'absente de l’occupation');
    });
    await c.close();
  });
  seul('Téléphone : retour du téléphone ferme la feuille, puis demande avant de quitter', async () => {
    const { c, p } = await ouvrir(TEL, false, '#briefing-cartes', '#bc-q'); await p.evaluate(() => { location.hash = '#briefing-i1'; }); await vue(p);
    await act(p, 'ic-ajouter'); await p.goBack(); await p.waitForTimeout(200); vrai(!await p.locator('#br-volet').isVisible() && await p.locator('#tq').isVisible(), 'catalogue');
    await poser(p, 'artillerie', .5, .5); vrai(await p.locator('#br-volet').isVisible(), 'fiche'); await p.goBack(); await p.waitForTimeout(200); vrai(!await p.locator('#br-volet').isVisible() && await p.evaluate(() => TQ.ic.sel) === null, 'fiche ouverte');
    await p.goBack(); await p.waitForSelector('#modal-t:has-text("Changements non enregistrés")'); vrai((await p.textContent('#modal-b')).includes('restent sur cet appareil'), 'texte'); await cap(p, 'sortie'); await bouton(p, 'Rester'); vrai(await p.locator('#tq').isVisible() && p.url().endsWith('#briefing-i1'), 'rester');
    await p.click('#tq-retour'); await bouton(p, 'Quitter'); await p.waitForSelector('#bc-q'); vrai((await brouillon(p)).corr.a.length === 1 && await enBase(p) === '', 'brouillon');
    await p.evaluate(() => { location.hash = '#briefing-i1'; }); await vue(p); vrai((await corr(p)).a.length === 1, 'repris');
    await act(p, 'tq-volet', '[data-v="plus"]'); await p.click('#br-volet a[href="#briefing-t1"]'); await bouton(p, 'Enregistrer'); await p.waitForFunction(() => TQ.adresse === 'briefing-t1' && TQ.pret); vrai(await enBase(p) === '1:1/0', await enBase(p)); await c.close();
  });
  seul('Pincement : ni pose ni déplacement ; glissement sur le fond : la carte bouge', async () => {
    const { c, p } = await icones(TEL); await catalogue(p); await act(p, 'ic-poser', '[data-t="artillerie"]');
    const pincer = (x, y) => p.evaluate(([x, y]) => { const c = document.querySelector('#tq-cv'); c.setPointerCapture = () => {}; const e = (t, id, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true }));
      e('pointerdown', 11, x, y); e('pointerdown', 12, x + 60, y); e('pointermove', 12, x + 120, y); e('pointerup', 12, x + 120, y); e('pointerup', 11, x, y); }, [x, y]);
    const s0 = await p.evaluate(() => TQ.v.s); await pincer(...await ecran(p, .4, .4)); vrai(!(await corr(p)).a.length && await p.evaluate(() => TQ.v.s) > s0 * 1.5, 'pose');
    await toucher(p, .45, .5); const avant = JSON.stringify(await corr(p)); await pincer(...await ecran(p, .45, .5)); vrai(JSON.stringify(await corr(p)) === avant, 'déplacée');
    const v = await p.evaluate(() => TQ.v.tx), r = await p.locator('#tq-cv').boundingBox(); await p.mouse.move(r.x + 60, r.y + 60); await p.mouse.down(); await p.mouse.move(r.x + 120, r.y + 90, { steps: 4 }); await p.mouse.up(); vrai(await p.evaluate(() => TQ.v.tx) !== v && JSON.stringify(await corr(p)) === avant, 'fond'); await c.close();
  });
  seul('Recherche sans accents, vide, effacer ; toutes les icônes ; Zenith Port sans occupation ; sources', async () => {
    const { c, p } = await icones(PC, null, 2), noms = lire('officiel/noms.json'), att = Object.keys(noms.types).length + Object.values(noms.vehicules).filter(v => v.image).length;
    vrai(await p.locator('.ic-choix button').count() === att, await p.locator('.ic-choix button').count() + ' / ' + att); const t = await p.locator('.ic-choix button').first().boundingBox(); vrai(t.width >= 88 && t.height >= 74, JSON.stringify(t));
    await p.locator('#ic-q').pressSequentially('VEHICULE'); vrai(await p.inputValue('#ic-q') === 'VEHICULE' && await p.evaluate(() => document.activeElement.id === 'ic-q'), 'saisie'); const n = await p.locator('.ic-choix button').count(); vrai(n > 0 && n < att, n + ' résultats');
    await p.fill('#ic-q', 'zzz'); vrai((await p.textContent('#br-volet-c')).includes('Aucun résultat'), 'vide'); await act(p, 'ic-effacer'); vrai(await p.locator('.ic-choix button').count() === att && await p.inputValue('#ic-q') === '', 'effacer');
    let f = 0; for (const k of Object.keys(noms.familles)) { await p.selectOption('#ic-famille', k); f += await p.locator('.ic-choix button').count(); } vrai(f === att, 'familles ' + f);
    await p.click('#tq-titre'); vrai(!(await p.innerText('#br-volet-c')).includes('Occupation') && await p.locator('[data-act="ic-phase"]').count() === 4, 'phases'); vrai(await p.evaluate(() => tqSources().some(l => l[1].includes('Données de cette carte : TacForce Hub'))), 'sources');
    await p.goto(URL0 + '#briefing-cartes'); await p.waitForSelector('a[href="#briefing-i1"]'); await c.close();
  });
  seul('Phases : changer, décocher la phase affichée, garder au moins une phase', async () => {
    const { c, p } = await icones(PC); await poser(p, 'artillerie', .5, .5); await p.locator('.ic-phases input[value="1"]').click(); vrai(await p.locator('.ic-phases input[value="1"]').isChecked() && (await msg(p)).includes('au moins une phase'), 'dernière');
    await p.locator('.ic-phases input[value="2"]').check(); await p.locator('.ic-phases input[value="1"]').click(); vrai(await nb(p) === depart && (await msg(p)).includes('autres phases'), await msg(p));
    await p.click('#tq-titre'); await cap(p, 'ordinateur-phases'); await act(p, 'ic-phase', '[data-id="102"]'); vrai(await p.textContent('#tq-p') === 'Phase B1' && await p.evaluate(() => icListe().filter(i => i.rang === 0).length === 1), 'absente de B1');
    await p.click('#tq-titre'); await act(p, 'ic-phase', '[data-id="150"]'); vrai(await nb(p) === officiel.mobile.occupation.icones.length, 'occupation'); await c.close();
  });
  seul('Clavier : flèches, Ctrl+Z, Ctrl+Maj+Z, Échap par étapes', async () => {
    const { c, p } = await icones(PC); await poser(p, 'artillerie', .5, .5); const x = (await corr(p)).a[0].x; await p.keyboard.press('ArrowRight'); const y = (await corr(p)).a[0].x; vrai(y > x, 'flèche');
    await p.keyboard.press('Control+z'); vrai((await corr(p)).a[0].x === x, 'annuler'); await p.keyboard.press('Control+Shift+z'); vrai((await corr(p)).a[0].x === y, 'rétablir');
    await p.locator('#ic-angle').focus(); await p.keyboard.press('ArrowRight'); vrai((await corr(p)).a[0].r === 1 && (await corr(p)).a[0].x === y, 'curseur'); await p.evaluate(() => document.activeElement.blur());
    await p.keyboard.press('Escape'); vrai(await p.evaluate(() => TQ.ic.sel) === null && (await corr(p)).a.length === 1, 'désélection'); await act(p, 'ic-poser', '[data-t="phalanx"]'); await p.keyboard.press('Escape'); vrai(await p.evaluate(() => TQ.ic.arme) === '', 'pose');
    await p.keyboard.press('Escape'); await p.waitForSelector('#modal-t:has-text("Changements non enregistrés")'); await bouton(p, 'Rester'); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await sauve(p); vrai(await brouillon(p) === null, 'tout annulé : plus de brouillon'); await p.keyboard.press('Escape'); await p.waitForSelector('#bc-q'); await c.close();
  });
  seul('Réponse perdue : envoi reconnu, jamais écrit deux fois ; envoi jamais arrivé : gardé', async () => {
    const { c, p } = await icones(PC); await poser(p, 'artillerie', .5, .5); await perdre(p, 'apres'); await act(p, 'ic-enregistrer'); await sauve(p); vrai(await enBase(p) === '1:1/0', await enBase(p));
    await poser(p, 'artillerie', .6, .5); await perdre(p, 'avant'); await act(p, 'ic-enregistrer'); await p.waitForSelector('#br-msg:has-text("non confirmé")'); vrai(await enBase(p) === '1:1/0' && (await brouillon(p)).corr.a.length === 2, 'avant'); await cap(p, 'non-confirme');
    await perdre(p, ''); await p.click('#br-msg [data-act="ic-enregistrer"]'); await sauve(p); vrai(await enBase(p) === '2:2/0' && await brouillon(p) === null, await enBase(p)); await c.close();
  });
  seul('Changement fait pendant l’envoi : reste à enregistrer, brouillon gardé', async () => {
    const { c, p } = await icones(PC); await poser(p, 'artillerie', .5, .5); await p.evaluate(() => { window.FAUX_PERTE_RPC = 'briefing_icones_enregistrer'; window.FAUX_ENVOI = new Promise(r => { window.LACHER = r; }); });
    await act(p, 'ic-enregistrer'); await act(p, 'ic-bouger', '[data-x="1"]'); await p.evaluate(() => { window.LACHER(); window.FAUX_ENVOI = null; }); await p.waitForFunction(() => TQ.ic.version === 1 && !TQ.ic.envoi);
    vrai(await p.evaluate(() => TQ.ic.modif) && (await brouillon(p)).version === 1, 'perdu'); await act(p, 'ic-enregistrer'); await sauve(p); vrai(await enBase(p) === '2:1/0', await enBase(p)); await c.close();
  });
  seul('Deux appareils : jamais écrasé, travail gardé, rechargé après accord', async () => {
    const { c, p } = await icones(PC); await poser(p, 'phalanx', .5, .5); await p.evaluate(() => FAUSSE_BASE.briefing_icones.push({ carte_id: 1, version: 4, donnees: { a: [], r: [] } }));
    await act(p, 'ic-enregistrer'); await p.waitForSelector('#br-msg:has-text("Une autre version")'); vrai(await enBase(p) === '4:0/0' && await p.evaluate(() => TQ.ic.modif) && (await brouillon(p)).corr.a.length === 1, 'écrasée'); await cap(p, 'conflit');
    await p.click('#br-msg [data-act="ic-recharger"]'); await bouton(p, 'Garder'); vrai((await corr(p)).a.length === 1, 'garder'); await act(p, 'ic-enregistrer'); vrai(await enBase(p) === '4:0/0', 'écrasée au second essai');
    await p.waitForSelector('#br-msg [data-act="ic-recharger"]'); await p.click('#br-msg [data-act="ic-recharger"]'); await bouton(p, 'Recharger'); await sauve(p); vrai(!(await corr(p)).a.length && await brouillon(p) === null && await p.evaluate(() => TQ.ic.version) === 4, 'rechargée'); await c.close();
  });
  const B = (version, a, tentes) => ({ fn: b => { if (!sessionStorage.getItem('mis')) { sessionStorage.setItem('mis', '1'); localStorage.setItem('dfmm-icones-1', JSON.stringify(b)); } }, arg: { version, corr: { a, r: [] }, tentes } });
  seul('Brouillon périmé : gardé, ne remplace rien', async () => {
    const { c, p } = await icones(TEL, B(3, [{ t: 'artillerie', x: .5, y: .5, r: 0, n: '', p: [1] }])); vrai((await corr(p)).a.length === 1 && (await msg(p)).includes('Une autre version'), await msg(p)); await sain(p, 'conflit'); await cap(p, 'brouillon-perime');
    await act(p, 'ic-enregistrer'); vrai(await enBase(p) === '' && (await brouillon(p)).version === 3, 'écrit'); await c.close();
  });
  seul('Stockage du téléphone refusé : dit, et la sortie prévient de la perte', async () => {
    const { c, p } = await icones(TEL, { fn: () => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('dfmm-icones-')) throw Error('plein'); s.call(this, k, v); }; } }); await poser(p, 'artillerie', .5, .5);
    vrai((await msg(p)).includes('Brouillon local indisponible'), await msg(p)); await p.click('#tq-retour'); vrai((await p.textContent('#modal-b')).includes('perdus'), 'sortie'); await bouton(p, 'Abandonner'); await p.waitForSelector('#bc-q'); await c.close();
  });
  seul('Limite de 300 vérifiée avant de convertir ; retrait encore possible ; réinitialiser puis annuler', async () => {
    const { c, p } = await icones(PC); await p.evaluate(() => { icHist(); TQ.ic.corr.a = Array.from({ length: 300 }, () => ({ t: 'artillerie', x: .02, y: .98, r: 0, n: '', p: [2] })); icChange(); icBarre(); });
    await toucher(p, o.x, o.y); await act(p, 'ic-bouger', '[data-x="1"]'); vrai((await msg(p)).includes('300 icônes') && !(await corr(p)).r.length && (await corr(p)).a.length === 300, await msg(p)); await glisser(p, o.x, o.y, 20, 10); vrai(!(await corr(p)).r.length, 'glissée');
    await act(p, 'ic-retirer'); vrai((await corr(p)).r.length === 1 && (await corr(p)).a.length === 300, 'retrait'); await act(p, 'tq-volet', '[data-v="plus"]'); await act(p, 'ic-officielles'); await cap(p, 'reinitialiser'); await bouton(p, 'Annuler'); vrai((await corr(p)).a.length === 300, 'annulé');
    await act(p, 'ic-officielles'); await bouton(p, 'Réinitialiser'); vrai(!(await corr(p)).a.length && await nb(p) === depart, 'réinitialisé'); await act(p, 'ic-annuler'); vrai((await corr(p)).a.length === 300, 'rétabli'); await c.close();
  });
  seul('Variante écrite deux fois par la source (Shafted, Monument) : angle et phases de l’autre gardés', async () => {
    const S = lire('officiel/monument.json'); const { c, p } = await icones(PC); const r = await p.evaluate(d => {
      TQ.carte = { ...TQ.carte, nom: 'TFH - Monument', fichier: 'tfh-monument-local.jpg' }; TQ.ic.lu = briLire(d, briNoms(), 'monument'); TQ.calques = [{ id: 101, nom: 'TFH · A', donnees: {} }, { id: 102, nom: 'TFH · B1', donnees: {} }]; TQ.ic.sel = { type: 'chasseur_chars', x: .11184, y: .57867 }; icBarre();
      document.querySelector('[data-act="ic-bouger"][data-x="1"]').click(); return { ...JSON.parse(JSON.stringify(TQ.ic.corr)), sel: TQ.ic.sel };
    }, S); vrai(r.r.length === 1 && r.a.length === 2 && r.sel === 0 && r.a[0].x > r.a[1].x && r.a[0].p.join() === '1' && r.a[1].p.join() === '2' && r.a[1].n.includes('230'), JSON.stringify(r)); await c.close();
  });
  seul('Lecture impossible : aucune sauvegarde, puis « Réessayer »', async () => {
    const { c, p } = await ouvrir(TEL, false, '#briefing-cartes', '#bc-q'); let panne = true; await p.route('**/cartes/officiel/cyclone.json', r => panne ? r.abort() : r.continue());
    await p.evaluate(() => { location.hash = '#briefing-i1'; }); await p.waitForSelector('#br-msg:has-text("Icônes non lues")'); vrai(await p.getAttribute('#tq-sauver button', 'aria-disabled') === 'true', 'sauvegarde'); await sain(p, 'panne'); panne = false; await p.click('#br-msg [data-act="tq-relire"]'); await vue(p); vrai(await nb(p) === depart, 'relu'); await c.close();
  });
  seul('Tous les formats : rien coupé ni dehors, icône choisie toujours visible', async () => {
    const { c, p } = await icones(PC); const loin = L.slice().sort((a, b) => b.y - a.y)[0];
    for (const [w, h] of [[320, 568], [380, 800], [568, 320], [800, 380], [800, 1280], [1280, 800]]) {
      const n = w + 'x' + h; await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(350); await sain(p, n + ' repos'); await cap(p, n + '-repos'); await catalogue(p); await sain(p, n + ' catalogue'); await cap(p, n + '-catalogue');
      await act(p, 'ic-poser', '[data-t="antiaerien"], #tq .ic-choix [data-act="ic-poser"]'); await sain(p, n + ' pose'); await cap(p, n + '-pose'); await act(p, 'ic-fermer');
      await act(p, 'tq-recadrer'); await toucher(p, loin.x, loin.y); vrai(await p.evaluate(() => !!icSel()), n + ' pas choisie'); const e = await p.evaluate(() => [...icEcran(icSel()), TQ.dim.W, TQ.dim.H]); vrai(e[0] > 0 && e[0] < e[2] && e[1] > 0 && e[1] < e[3], n + ' hors vue ' + e); await sain(p, n + ' fiche'); await cap(p, n + '-fiche');
      for (const k of ['phases', 'note']) { await onglet(p, k); await sain(p, n + ' ' + k); } await onglet(p, 'position');
      if (w > h) { await act(p, 'tq-volet-fermer'); await sain(p, n + ' replié'); await cap(p, n + '-replie'); vrai(await p.locator('#tq-bande [data-act="ic-bouger"]').count() === 4, n + ' flèches'); await act(p, 'tq-volet-montrer'); }
      await act(p, 'ic-fermer'); await p.click('#tq-titre'); await sain(p, n + ' phase'); if (h > w) await act(p, 'tq-volet-fermer'); else await act(p, 'ic-ajouter');
    }
    vrai(!(await corr(p)).a.length, 'modifié'); await c.close();
  });
  seul('Séance ouverte : correction reçue en direct par un invité, sans lien pour modifier', async () => {
    const { c, p } = await ouvrir(TEL, true, '#briefing-1', '#br-cote [data-v="couches"]');
    await p.waitForFunction(() => BRI.lu); const n = await p.evaluate(() => briVisibles().length);
    await p.evaluate(() => { FAUSSE_BASE.briefing_icones.push({ carte_id: 1, version: 1, donnees: { a: [{ t: 'artillerie', x: .5, y: .5, r: 0, n: '', p: [1] }, { t: 'inconnu', x: .5, y: .5, r: 0, n: '', p: [1] }], r: [] } });
      window.FAUX_DIRECT({ seance_id: 1, type: 'calque', donnees: { calque_id: 101 } }); });
    await p.waitForFunction(n => briVisibles().length === n + 1, n, { timeout: 5000 });
    vrai(!await p.locator('a[href^="#briefing-i"]').count(), 'lien visible');
    await p.goto(URL0 + '#briefing-i1'); await p.waitForSelector('text=réservé à l’administration'); await c.close();
  });
  // Quatre à la fois : aucun lot ne dépend d'un autre (SEUL=mot : seulement les essais qui le contiennent).
  await Promise.all([1, 2, 3, 4].map(async () => { while (lots.length) await lots.shift()(); }));
  await b.close(); srv.close();
  if (erreurs.length) { echecs++; console.log('Erreurs de page : ' + [...new Set(erreurs)].join(' | ')); }
  console.log((echecs ? echecs + ' ÉCHEC(S)' : 'RÉUSSI') + '. Captures : ' + CAPTURES);
  process.exitCode = echecs ? 1 : 0;
});

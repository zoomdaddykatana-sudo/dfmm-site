// Page « Modifier les icônes » (migration 0101) : ajouter, déplacer, tourner, retirer, annuler, enregistrer, puis vérifier la salle.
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
    if (f === 'js/app.js') d = d.toString().replace('// ----- Voix (LiveKit) -----', () => 'Object.assign(window, { TQ, BR, brSources, BRI, brcMasques, briVisibles, icListe, icEcran, icHist, icChange, icBarre });\n');
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d);
  } catch { r.writeHead(404); r.end(); }
});
let echecs = 0; const erreurs = [];
const vrai = (ok, m) => { if (!ok) throw Error(m); };
const etape = async (nom, fn) => { try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const TEL = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, PC = { viewport: { width: 1280, height: 900 } };
  async function ouvrir(opts, membre, hash, attente) {
    const c = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await c.addInitScript(m => { if (m) localStorage.setItem('faux-membre', '1'); window.FAUX_ROLE = m ? 'membre' : 'admin'; window.FAUX_MOI = m ? 1 : 6; }, membre);
    const p = await c.newPage(); p.on('pageerror', e => erreurs.push(e.message));
    await p.goto(URL0 + hash); await p.waitForSelector(attente); await p.waitForTimeout(300);
    return { c, p };
  }
  const corr = p => p.evaluate(() => JSON.parse(JSON.stringify(TQ.ic.corr)));
  const nb = p => p.evaluate(() => icListe().length);
  const ecran = async (p, x, y) => { await p.locator('#tq-cv').scrollIntoViewIfNeeded(); const r = await p.locator('#tq-cv').boundingBox(), e = await p.evaluate(([x, y]) => icEcran({ x, y }), [x, y]); return [r.x + e[0], r.y + e[1]]; };
  const vue = p => p.waitForFunction(() => TQ.img && TQ.calques.length);
  const depart = officiel.mobile.attaque.icones.filter(i => i.phases.includes(1)).length;

  for (const [nom, opts] of [['téléphone', TEL], ['ordinateur', PC]]) {
    const { c, p } = await ouvrir(opts, false, '#briefing-i1', '.ic-choix'); await vue(p);
    const toucher = async (x, y) => { const e = await ecran(p, x, y); if (opts.hasTouch) await p.touchscreen.tap(...e); else await p.mouse.click(...e); };
    const act = (a, plus = '') => p.click('[data-act="' + a + '"]' + plus);
    await etape(nom + ' : icônes officielles de la phase, sans débordement', async () => {
      vrai(await nb(p) === depart, 'nombre'); vrai(!await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), 'débordement');
      await p.screenshot({ path: path.join(CAPTURES, nom + '-1-choix.png'), fullPage: true });
    });
    await etape(nom + ' : ajouter une artillerie dans la phase affichée', async () => {
      await act('ic-poser', '[data-t="artillerie"]'); await toucher(.6, .6);
      const [a] = (await corr(p)).a; vrai(a.t === 'artillerie' && Math.abs(a.x - .6) < .003 && Math.abs(a.y - .6) < .003 && a.p.join() === '1', JSON.stringify(a));
      vrai(await nb(p) === depart + 1, 'non affichée');
    });
    await etape(nom + ' : tourner, noter, cocher une phase, ajuster aux flèches', async () => {
      await p.locator('#ic-angle').fill('90'); await p.locator('#ic-note').fill('Côte nord'); await p.locator('#ic-note').blur();
      await p.locator('.ic-phases input[value="0"]').check(); await act('ic-bouger', '[data-x="1"]');
      const [a] = (await corr(p)).a; vrai(a.r === 90 && a.n === 'Côte nord' && a.p.slice().sort().join() === '0,1' && a.x > .6, JSON.stringify(a));
      await p.screenshot({ path: path.join(CAPTURES, nom + '-2-reglages.png'), fullPage: true });
      await act('ic-fermer');
    });
    // Icône officielle éloignée des autres, pour la toucher sans hésitation.
    const L = officiel.mobile.attaque.icones.filter(i => i.phases.includes(1));
    const o = L.map(i => [Math.min(...L.filter(j => j !== i).map(j => Math.hypot(i.x - j.x, i.y - j.y))), i]).sort((a, b) => b[0] - a[0])[0][1];
    await etape(nom + ' : déplacer une icône officielle, ses phases gardées', async () => {
      await toucher(o.x, o.y); vrai((await p.innerText('#ic-panneau')).includes('Icône officielle'), 'pas choisie');
      // Le doigt imité ne sait pas glisser : même suite d'événements à la souris.
      const e = await ecran(p, o.x, o.y); await p.mouse.move(...e); await p.mouse.down(); await p.mouse.move(e[0] + 20, e[1] + 10, { steps: 4 }); await p.mouse.up();
      const k = await corr(p), a = k.a[1]; vrai(k.r.length === 1 && a.t === o.type && a.x > o.x && a.y > o.y && a.p.join() === o.phases.join(), JSON.stringify(k));
      vrai(await nb(p) === depart + 1, 'icône en double');
      await act('ic-annuler'); vrai((await corr(p)).r.length === 0, 'annuler'); await act('ic-refaire'); vrai((await corr(p)).r.length === 1, 'rétablir');
    });
    await etape(nom + ' : retirer puis remettre une icône officielle', async () => {
      await act('ic-annuler'); await toucher(o.x, o.y); await act('ic-retirer');
      let k = await corr(p); vrai(k.r.length === 1 && k.a.length === 1 && await nb(p) === depart, JSON.stringify(k));
      await p.click('#ic-panneau details summary'); await act('ic-remettre'); vrai((await corr(p)).r.length === 0, 'remettre');
      await act('ic-annuler');
    });
    await etape(nom + ' : travail non enregistré repris après une coupure', async () => {
      const avant = JSON.stringify(await corr(p)); await p.reload(); await p.waitForSelector('.ic-choix'); await vue(p);
      vrai(JSON.stringify(await corr(p)) === avant, 'perdu');
    });
    await etape(nom + ' : enregistrer, salle à jour, icône lue au toucher', async () => {
      await act('ic-enregistrer'); await p.waitForSelector('text=Enregistré ✓');
      const B = await p.evaluate(() => FAUSSE_BASE.briefing_icones); vrai(B.length === 1 && B[0].version === 1 && B[0].donnees.a.length === 1, JSON.stringify(B));
      vrai(await p.evaluate(() => localStorage.getItem('dfmm-icones-1') === null), 'copie locale restée');
      await p.evaluate(() => { location.hash = '#briefing-1'; });
      await p.waitForFunction(() => BR.s && BR.img && BRI.lu && briVisibles().length);
      const v = await p.evaluate(() => { brcMasques.clear(); return briVisibles().map(i => [i.type, i.x, i.y, i.cond]); });
      vrai(v.length === depart, v.length + ' / ' + depart); vrai(v.some(i => i[0] === 'artillerie' && i[3] === 'Côte nord'), 'ajout absent'); vrai(!v.some(i => i[1] === o.x && i[2] === o.y), 'retirée visible');
      vrai(await p.evaluate(() => brSources().some(l => l[1].includes('complétées par DFMM'))), 'crédit');
      await p.evaluate(() => { BR.s.calque = BR.s.calques.map(k => ({ ...k, donnees: {} })).find(k => k.nom === 'Occupation'); });
      vrai(await p.evaluate(() => briVisibles().some(i => i.cond === 'Côte nord')), 'absente de l’occupation');
    });
    await c.close();
  }
  await etape('Séance ouverte : correction reçue en direct par un invité, sans lien pour modifier', async () => {
    const { c, p } = await ouvrir(TEL, true, '#briefing-1', '#br-cote [data-v="couches"]');
    await p.waitForFunction(() => BRI.lu); const n = await p.evaluate(() => briVisibles().length);
    await p.evaluate(() => { FAUSSE_BASE.briefing_icones.push({ carte_id: 1, version: 1, donnees: { a: [{ t: 'artillerie', x: .5, y: .5, r: 0, n: '', p: [1] }, { t: 'inconnu', x: .5, y: .5, r: 0, n: '', p: [1] }], r: [] } });
      window.FAUX_DIRECT({ seance_id: 1, type: 'calque', donnees: { calque_id: 101 } }); });
    await p.waitForFunction(n => briVisibles().length === n + 1, n, { timeout: 5000 });
    vrai(!await p.locator('a[href^="#briefing-i"]').count(), 'lien visible');
    await p.goto(URL0 + '#briefing-i1'); await p.waitForSelector('text=réservé à l’administration'); await c.close();
  });
  await etape('Deux appareils : version plus récente jamais écrasée', async () => {
    const { c, p } = await ouvrir(PC, false, '#briefing-i1', '.ic-choix'); await vue(p);
    await p.evaluate(() => FAUSSE_BASE.briefing_icones.push({ carte_id: 1, version: 4, donnees: { a: [], r: [] } }));
    await p.click('[data-t="phalanx"], #ic-famille'); await p.evaluate(() => { icHist(); TQ.ic.corr.a.push({ t: 'phalanx', x: .5, y: .5, r: 0, n: '', p: [1] }); icChange(); icBarre(); });
    await p.click('[data-act="ic-enregistrer"]'); await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('autre appareil'));
    vrai(await p.evaluate(() => FAUSSE_BASE.briefing_icones[0].version === 4 && TQ.ic.modif), 'écrasée'); await c.close();
  });
  await etape('Toutes les icônes de l’outil proposées ; Zenith Port sans occupation ; lien dans la liste', async () => {
    const { c, p } = await ouvrir(PC, false, '#briefing-i2', '.ic-choix'); await vue(p);
    const noms = lire('officiel/noms.json'), att = Object.keys(noms.types).length + Object.values(noms.vehicules).filter(v => v.image).length; let n = 0;
    for (const f of Object.keys(noms.familles)) { await p.selectOption('#ic-famille', f); n += await p.locator('.ic-choix button').count(); if (f === 'vehicules') await p.screenshot({ path: path.join(CAPTURES, 'vehicules.png'), fullPage: true }); }
    vrai(n === att, n + ' / ' + att); vrai(!(await p.innerText('#ic-phase')).includes('Occupation'), 'occupation');
    await p.goto(URL0 + '#briefing-cartes'); await p.waitForSelector('a[href="#briefing-i1"]'); await p.screenshot({ path: path.join(CAPTURES, 'liste.png') }); await c.close();
  });
  await b.close(); srv.close();
  if (erreurs.length) { echecs++; console.log('Erreurs de page : ' + [...new Set(erreurs)].join(' | ')); }
  console.log((echecs ? echecs + ' ÉCHEC(S)' : 'RÉUSSI') + '. Captures : ' + CAPTURES);
  process.exitCode = echecs ? 1 : 0;
});

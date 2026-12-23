// Icônes et véhicules des 15 cartes dans la vraie salle de briefing (docs/CARTES-OFFICIELLES-PLAN.md, sessions 2 et 3) :
// chaque phase et l'occupation comparées aux fichiers de cartes/ (icônes, véhicules, zones), planches de contrôle, invité, image enregistrée, panne du réseau.
// Fausse base en mémoire, aucune donnée réelle. Quatre pages à la fois.
// Lancer : node tests/e2e/cartes-officielles.e2e.js [dossier des captures]   (Playwright et Chromium requis)
//   DFMM_SITE=https://… : mêmes contrôles sur les fichiers du site publié (scripts, cartes et icônes lus en ligne).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), EN_LIGNE = process.env.DFMM_SITE;
const CAPTURES = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-officiel-')));
fs.mkdirSync(CAPTURES, { recursive: true });
const lire = f => JSON.parse(fs.readFileSync(path.join(SITE, 'cartes', f), 'utf8'));
const noms = lire('officiel/noms.json');
const cles = fs.readdirSync(path.join(SITE, 'cartes/tacforcehub')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
const PORT = Number(process.env.DFMM_OFFICIEL_PORT || 8791), URL0 = 'http://localhost:' + PORT + '/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

const tables = 'parametres membres periodes comptes_jeu comptes_periodes pseudos_historique saisons sanctions dossiers convocations messages_litige lots actualites messages publications matchs matchs_exceptions match_lignes captures registre journal demandes notifications volsever_appels parametres_historique membres_prives jours_match salles participations evenements contributions cagnotte_compteur creneaux disponibilites briefing_cartes briefing_calques briefing_seances briefing_invites briefing_flux';
const base = Object.fromEntries(tables.split(' ').map(t => [t, []]));
base.membres = [1, 6].map(i => ({ id: i, matricule: 99450 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' }));
// Les phases dans l'ordre, plus une phase personnelle glissée au milieu : elle ne doit rien décaler.
cles.forEach((cle, i) => {
  const carte_id = i + 1;
  base.briefing_cartes.push({ id: carte_id, nom: 'Essai', fichier: 'tfh-' + cle + '-local.jpg', largeur: 4096, hauteur: 4096 });
  lire('tacforcehub/' + cle + '.json').forEach((p, n) => base.briefing_calques.push({ id: carte_id * 100 + n + 1, carte_id, nom: p.nom, ordre: n + 1, donnees: p.donnees }));
  const O = lire('officiel/' + cle + '.json').mobile.occupation;
  if (O) base.briefing_calques.push({ id: carte_id * 100 + 50, carte_id, nom: 'Occupation', ordre: 6, donnees: { z: O.zones, m: [] } });
  base.briefing_calques.push({ id: carte_id * 100 + 99, carte_id, nom: 'Plan de Katana', ordre: 1.5, donnees: { z: [], m: [] } });
  base.briefing_seances.push({ id: carte_id, titre: cle, carte_id, calque_id: carte_id * 100 + 1, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T15:00:00Z' });
  base.briefing_invites.push({ seance_id: carte_id, membre_id: 1, role: 'ecoute' });
});
const FAUX = ['faux-supabase.js', 'discussions-faux.js', 'briefing-faux.js'];
const srv = http.createServer(async (q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]).slice(1) || 'index.html';
  const rendre = d => { r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); };
  try {
    if (f === 'base.js') return rendre('window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
    if (FAUX.includes(f)) return rendre(fs.readFileSync(path.join(__dirname, f)));
    if (f.includes('..')) throw Error();
    let d;
    if (EN_LIGNE) { const rep = await fetch(EN_LIGNE + f, { cache: 'no-store' }); if (!rep.ok) throw Error(); d = Buffer.from(await rep.arrayBuffer()); }
    else d = fs.readFileSync(path.join(SITE, f));
    if (f === 'index.html') d = d.toString().replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, ['base.js', ...FAUX].map(s => '<script src="' + s + '"></script>').join(''));
    rendre(d);
  } catch { r.writeHead(404); r.end(); }
});

const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };
const erreurs = []; let echecs = 0;
const etape = async (nom, fn) => { try { const t = Date.now(); const info = await fn(); console.log('OK  ' + nom + (info ? ' : ' + info : '') + ' (' + (Date.now() - t) + ' ms)'); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  async function ouvrir(opts, role, id, avant) {
    const c = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await c.addInitScript(role => { const invite = role !== 'admin'; if (invite) localStorage.setItem('faux-membre', '1'); if (role === 'visiteur') window.FAUX_VISITEUR_BR = true; window.FAUX_ROLE = invite ? 'membre' : role; window.FAUX_MOI = invite ? 1 : 6;
      // Relevé du vrai dessin : icônes de la dernière image peinte, en fractions du fond. Autres canevas = image enregistrée.
      window.VUES = []; window.EXPORT = { n: 0, texte: '' };
      const D = CanvasRenderingContext2D.prototype, image = D.drawImage, texte = D.fillText; let fond = null;
      D.drawImage = function (im) {
        const f = im.src?.split('/cartes/officiel/')[1], t = this.getTransform();
        if (this.canvas.id !== 'br-cv') { if (f) window.EXPORT.n++; }
        else if (im.src?.includes('/cartes/tacforcehub/')) { fond = { t, l: im.naturalWidth }; window.VUES = []; window.ZONES = []; }
        else if (f && fond) window.VUES.push([f, ((t.e - fond.t.e) / fond.t.a / fond.l).toFixed(4), ((t.f - fond.t.f) / fond.t.a / fond.l).toFixed(4),
          Math.round(Math.atan2(t.b, t.a) * 180 / Math.PI + 360) % 360].join());
        return image.apply(this, arguments);
      };
      // Zones : contours réellement tracés, avec leur couleur et leurs points en fractions du fond.
      const P = Path2D.prototype, contour = D.stroke;
      for (const f of ['moveTo', 'lineTo']) { const o = P[f]; P[f] = function (x, y) { (this.pts = this.pts || []).push([x, y]); return o.call(this, x, y); }; }
      window.ZONES = [];
      D.stroke = function (c) { if (this.canvas.id === 'br-cv' && fond && c?.pts?.length > 2) window.ZONES.push([this.strokeStyle, ...c.pts.flat().map(v => (v / fond.l).toFixed(5))].join()); return contour.apply(this, arguments); };
      D.fillText = function (t) { if (this.canvas.id !== 'br-cv') window.EXPORT.texte += t; return texte.apply(this, arguments); };
    }, role);
    const p = await c.newPage();
    p.on('pageerror', e => erreurs.push(e.message));
    if (avant) await avant(p);
    await p.goto(URL0 + '#briefing-' + id);
    // Un visiteur extérieur arrive toujours sur la liste de ses séances.
    if (role === 'visiteur') await p.waitForSelector('#br-zone :text("Guest access")').then(() => p.evaluate(i => { location.hash = '#briefing-' + i; }, id));
    await p.waitForFunction(() => window.FAUX_SEANCE_LUE && document.querySelector('#br-cote [data-v="couches"]'));
    return { c, p };
  }
  // n : rang de la phase, 0 sans phase, 'occ' pour l'occupation.
  const attendues = (d, n, familles) => (n === 'occ' ? d.mobile.occupation : d.mobile.attaque).icones.filter(i => (n === 'occ' || (n ? i.phases.includes(n) : i.phases.length === d.phases)) && familles.includes(noms.types[i.type].famille))
    .map(i => [noms.types[i.type].image, i.x.toFixed(4), i.y.toFixed(4), Math.round(i.r || 0) % 360].join()).sort();
  // Écart d'un arrondi toléré : comparer icône par icône.
  const comparer = (vues, att, ou) => {
    const reste = vues.map(v => v.split(','));
    for (const a of att.map(v => v.split(','))) {
      const i = reste.findIndex(v => v[0] === a[0] && [1, 2].every(k => Math.abs(v[k] - a[k]) < .0003) && [0, 1, 359].includes(Math.abs(v[3] - a[3])));
      if (i < 0) throw Error(ou + ' : manque ' + a);
      reste.splice(i, 1);
    }
    if (reste.length) throw Error(ou + ' : en trop ' + reste[0]);
    return att.length;
  };
  // Laisser le temps aux images d'arriver, puis exiger exactement les icônes attendues.
  const verifier = async (p, att, ou) => {
    await p.waitForFunction(n => window.VUES.length === n, att.length, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(120);
    return comparer(await p.evaluate(() => window.VUES), att, ou);
  };
  const TRAITS = { grise: 'rgba(237, 234, 224, 0.55)', verte: '#5fc27e', rouge: '#e0503c', objectif: 'rgba(237, 234, 224, 0.6)' };
  const verifierZones = async (p, Z, ou) => {
    const att = Z.map(z => [TRAITS[z.t], ...z.p.flat().map(v => v.toFixed(5))].join()).sort(), lues = (await p.evaluate(() => window.ZONES)).sort();
    if (lues.join('|') !== att.join('|')) throw Error(ou + ' : zones différentes (' + lues.length + ' / ' + att.length + ')');
  };
  // Changement de phase reçu en direct, comme quand Katana la choisit.
  const phase = async (p, id, calque) => {
    await p.evaluate(([id, calque]) => {
      window.FAUX_SEANCE_LUE = null; FAUSSE_BASE.briefing_seances.find(s => s.id === id).calque_id = calque;
      window.FAUX_DIRECT({ seance_id: id, type: 'calque', donnees: { calque_id: calque } });
    }, [id, calque]);
    await p.waitForFunction(c => window.FAUX_SEANCE_LUE && (window.FAUX_SEANCE_LUE.calque?.id ?? null) === c, calque);
  };
  // Ouvrir un panneau (bouton direct ou « Plus »), puis le refermer.
  const volet = async (p, v) => { const b = p.locator('.br-direct [data-act="br-volet"][data-v="' + v + '"]:visible'); if (!await b.count()) await p.click('#br-plus'); await b.first().click(); await p.waitForSelector('#br-volet[data-v="' + v + '"]'); };
  const fermerVolet = p => p.click('[data-act="br-volet-fermer"]');
  const TOUTES = Object.keys(noms.familles), DEPART = ['objectifs', 'vehicules', 'armes'], images = { telephone: [], ordinateur: [] };
  async function carte(cle, id, appareil) {
    const d = lire('officiel/' + cle + '.json'), tel = appareil === 'telephone';
    await etape(cle + ', ' + appareil, async () => {
      const { c, p } = await ouvrir(tel ? TELEPHONE : ORDINATEUR, tel ? 'membre' : 'admin', id);
      try {
        const familles = tel ? DEPART : TOUTES; let total = 0;
        const zones = lire('tacforcehub/' + cle + '.json').map(x => x.donnees.z), O = d.mobile.occupation;
        for (const n of [...zones.keys()].map(i => i + 1).concat(O ? 'occ' : [])) {
          await phase(p, id, id * 100 + (n === 'occ' ? 50 : n));
          total += await verifier(p, attendues(d, n, familles), cle + ' phase ' + n);
          await verifierZones(p, n === 'occ' ? O.zones : zones[n - 1], cle + ' phase ' + n);
          const V = n === 'occ' ? O.vehicules : d.mobile.attaque.vehicules.filter(v => v.phase === n);
          await volet(p, 'vehicules');
          const lus = await p.locator('#br-volet-c li').evaluateAll(l => l.map(e => e.textContent).sort());
          const att = V.map(v => noms.vehicules[v.type].nom + [v.nombre ? 'Nombre : ' + v.nombre : 'Nombre inconnu', v.delai && 'Délai : ' + v.delai + ' s'].filter(Boolean).join(' · ')).sort();
          if (lus.join() !== att.join()) throw Error(cle + ' phase ' + n + ', véhicules : ' + lus);
          if ((await p.innerText('#br-volet-c')).includes('Aucun véhicule indiqué pour cette phase.') !== !V.length) throw Error('panneau des véhicules, phase ' + n);
          if (n === 'occ') {
            const titres = await p.locator('#br-volet-c h3').evaluateAll(l => l.map(e => e.textContent)), tenus = [...new Set(V.map(v => v.objectif).filter(Boolean))].sort();
            if (V.length && titres.join() !== ['Attaquants', 'Défenseurs', ...tenus.map(o => 'Objectif ' + o + ' tenu')].join()) throw Error('titres : ' + titres);
            await fermerVolet(p); await volet(p, 'sources');
            const credit = await p.innerText('#br-volet-c');
            if (!credit.includes('Cartes et données : Delta Force') || !credit.includes('Maps by TacForce Hub') || credit.includes('Zones et phases')) throw Error('crédit occupation : ' + credit);
          }
          await fermerVolet(p);
          const capture = async () => images[appareil].push([cle + ' ' + n, (await p.locator('#br-scene').screenshot({ type: 'jpeg', quality: 80 })).toString('base64')]);
          await capture();
        }
        await phase(p, id, null);
        await verifier(p, attendues(d, 0, familles), cle + ' sans phase');
        await phase(p, id, id * 100 + 99);
        await verifier(p, attendues(d, 0, familles), cle + ' phase personnelle');
        const liens = await p.innerText('#br-source');
        if (!liens.includes('Delta Force') || !liens.includes('Maps by TacForce Hub')) throw Error('crédit de la carte : ' + liens);
        await volet(p, 'sources'); const credit = await p.innerText('#br-volet-c'); await fermerVolet(p);
        if (credit.includes('Cartes et données : Delta Force') !== (d.source === 'officiel') || credit.includes('Données de cette carte : TacForce Hub') === (d.source === 'officiel') || !credit.includes('Maps by TacForce Hub')) throw Error('crédit : ' + credit);
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error('débordement');
        return total + ' icônes';
      } finally { await c.close(); }
    });
  }
  const file = cles.flatMap((cle, i) => ['ordinateur', 'telephone'].map(a => [cle, i + 1, a]));
  await Promise.all(Array.from({ length: 4 }, async () => { for (let t; (t = file.shift());) await carte(...t); }));

  await etape('Image enregistrée : toutes les icônes visibles et le crédit', async () => {
    const { c, p } = await ouvrir(ORDINATEUR, 'admin', cles.indexOf('ascension') + 1);
    try {
      const att = attendues(lire('officiel/ascension.json'), 1, TOUTES);
      await verifier(p, att, 'ascension');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="br-image"]')]);
      await dl.saveAs(path.join(CAPTURES, 'image-enregistree.jpg'));
      const e = await p.evaluate(() => window.EXPORT);
      if (e.n !== att.length || !e.texte.includes('Cartes et données : Delta Force')) throw Error(e.n + ' / ' + att.length + ' ' + e.texte);
    } finally { await c.close(); }
  });
  await etape('Occupation : image enregistrée, icônes masquées et nom au toucher', async () => {
    const id = cles.indexOf('ascension') + 1, d = lire('officiel/ascension.json'), { c, p } = await ouvrir(ORDINATEUR, 'admin', id);
    try {
      await phase(p, id, id * 100 + 50);
      const att = attendues(d, 'occ', TOUTES);
      await verifier(p, att, 'occupation');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="br-image"]')]);
      await dl.saveAs(path.join(CAPTURES, 'image-occupation.jpg'));
      const e = await p.evaluate(() => window.EXPORT);
      if (e.n !== att.length || !e.texte.includes('Cartes et données : Delta Force') || e.texte.includes('Zones et phases')) throw Error(e.n + ' / ' + att.length + ' ' + e.texte);
      await volet(p, 'vehicules'); await p.screenshot({ path: path.join(CAPTURES, 'occupation-vehicules.png') });
      await volet(p, 'couches'); await p.uncheck('[data-couche="bri-munitions"]');
      await verifier(p, attendues(d, 'occ', TOUTES.filter(f => f !== 'munitions')), 'munitions masquées');
      await fermerVolet(p);
      await p.click('#br-bas [data-act="br-outil"][data-o="main"]');
      await p.waitForTimeout(250);   // la carte reprend sa taille après la fermeture du panneau
      const b = d.mobile.occupation.icones.find(i => i.type === 'objectif_c'), r = await p.locator('#br-cv').boundingBox(), t = Math.min(r.width, r.height);
      await p.mouse.click(r.x + (r.width - t) / 2 + b.x * t, r.y + (r.height - t) / 2 + b.y * t);
      if (!(await p.textContent('#br-msg')).includes('Objectif C')) throw Error(await p.textContent('#br-msg'));
    } finally { await c.close(); }
  });
  await etape('Visiteur extérieur : occupation affichée', async () => {
    const id = cles.indexOf('cyclone') + 1, { c, p } = await ouvrir(TELEPHONE, 'visiteur', id);
    try {
      await phase(p, id, id * 100 + 50);
      await verifier(p, attendues(lire('officiel/cyclone.json'), 'occ', DEPART), 'visiteur');
    } finally { await c.close(); }
  });
  await etape('Panne du réseau : message dans le menu, puis reprise à la synchronisation suivante', async () => {
    let panne = true;
    const { c, p } = await ouvrir(TELEPHONE, 'membre', 1, p => p.route('**/cartes/officiel/noms.json', r => panne ? r.abort() : r.continue()));
    try {
      await volet(p, 'couches'); await p.waitForSelector('#br-volet-c :text("Icônes indisponibles")');
      panne = false; await p.click('[data-act="br-icones-reessayer"]');
      await verifier(p, attendues(lire('officiel/' + cles[0] + '.json'), 1, DEPART), 'réessayer');
      await phase(p, 1, 102);
      await verifier(p, attendues(lire('officiel/' + cles[0] + '.json'), 2, DEPART), 'reprise');
      if ((await p.textContent('#br-volet-c')).includes('indisponibles')) throw Error('pas de reprise');
    } finally { await c.close(); }
  });

  // Planches : toutes les phases sur une page par appareil.
  for (const [appareil, l] of Object.entries(images)) {
    l.sort((a, b) => a[0].localeCompare(b[0]));
    const parPage = appareil === 'telephone' ? 20 : 12;
    await Promise.all(Array.from({ length: Math.ceil(l.length / parPage) }, async (_, i) => {
      const p = await b.newPage({ viewport: { width: 1900, height: 800 } });
      await p.setContent('<body style="margin:0;background:#000;color:#fff;font:14px sans-serif;display:grid;gap:4px;grid-template-columns:repeat(' + (appareil === 'telephone' ? 5 : 3) + ',1fr)">'
        + l.slice(i * parPage, (i + 1) * parPage).map(([t, d]) => '<div>' + t + '<img style="width:100%;display:block" src="data:image/jpeg;base64,' + d + '"></div>').join(''));
      await p.screenshot({ path: path.join(CAPTURES, 'planche-' + appareil + '-' + (i + 1) + '.jpg'), type: 'jpeg', quality: 80, fullPage: true });
      await p.close();
    }));
  }
  await b.close(); srv.close();
  if (erreurs.length) { echecs++; console.log('Erreurs de page : ' + [...new Set(erreurs)].join(' | ')); }
  console.log((echecs ? echecs + ' ÉCHEC(S)' : 'RÉUSSI') + '. Captures : ' + CAPTURES);
  process.exitCode = echecs ? 1 : 0;
});

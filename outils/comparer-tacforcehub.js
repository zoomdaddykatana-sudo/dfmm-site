// Compare, phase par phase, l'affichage de TacForce Hub et celui de la salle de briefing (même cadrage, icônes masquées).
//   node outils/comparer-tacforcehub.js <clé> <dossier des captures>        (Playwright, Chromium et accès à tacforcehub.com)
// Écrit <clé>-pc.jpg et <clé>-telephone.jpg : une ligne par phase, TacForce Hub à gauche, DFMM à droite.
// Affiche l'écart moyen des couleurs (0 à 255) avec les zones, puis sans elles : la différence des deux vient des zones.
// Le second nombre n'est jamais nul, car les deux sites ne réduisent pas la photo du fond de la même façon.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const SITE = path.join(__dirname, '..'), E2E = path.join(SITE, 'tests', 'e2e');
const [cle, dossier] = process.argv.slice(2);
if (!/^[a-z]+$/.test(cle || '') || !dossier) { console.error('Usage : node outils/comparer-tacforcehub.js <clé> <dossier>'); process.exit(1); }
fs.mkdirSync(dossier, { recursive: true });
const phases = JSON.parse(fs.readFileSync(path.join(SITE, 'cartes/tacforcehub', cle + '.json'), 'utf8'));
const base = { parametres: [], membres: [{ id: 6, matricule: 99456, nom_gamer: 'Faux 6', statut: 'actif' }], notifications: [],
  briefing_cartes: [{ id: 1, nom: 'TFH - ' + cle, fichier: 'tfh-' + cle + '-local.jpg', largeur: 4096, hauteur: 4096 }],
  briefing_calques: phases.map((p, i) => ({ id: i + 1, carte_id: 1, nom: p.nom, ordre: p.ordre, donnees: p.donnees })),
  briefing_seances: [{ id: 1, titre: 'Comparaison', carte_id: 1, calque_id: 1, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-22T00:00:00Z' }],
  briefing_invites: [], briefing_flux: [] };
const FAUX = ['faux-supabase.js', 'discussions-faux.js', 'briefing-faux.js'];
const TYPES = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]).slice(1) || 'index.html';
  let corps;
  try {
    if (u === 'base.js') corps = 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';';
    else if (FAUX.includes(u)) corps = fs.readFileSync(path.join(E2E, u));
    else {
      const f = path.join(SITE, u);
      if (!f.startsWith(SITE + path.sep)) throw Error();
      corps = fs.readFileSync(f);
      if (u === 'index.html') corps = String(corps).replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, ['base.js', ...FAUX].map(s => '<script src="' + s + '"></script>').join(''));
      // Copie servie ici seulement : la vue de la salle est accessible au comparateur.
      if (u === 'js/app.js') corps = String(corps).replace(/\}\)\(\);\s*$/, 'Object.assign(window, { BR, brRecharger, brTaille, brPeindre });\n})();');
    }
  } catch { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(u)] || 'application/octet-stream' }); r.end(corps);
});
const ECRANS = { pc: { viewport: { width: 1280, height: 900 } }, telephone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };

async function comparer(b, ecran, url) {
  const c = await b.newContext({ ...ECRANS[ecran], serviceWorkers: 'block' }), eux = await c.newPage(), nous = await c.newPage(), feuille = await c.newPage();
  await Promise.all([
    eux.goto('https://tacforcehub.com/warfare.html?map=' + cle, { waitUntil: 'domcontentloaded' })
      .then(() => eux.waitForFunction(() => document.querySelector('polygon.wf-zone') && document.getElementById('mapImage').naturalWidth === 4096, null, { timeout: 20000 })),
    nous.goto(url + '#briefing-1').then(() => nous.waitForFunction(() => window.BR?.img?.naturalWidth === 4096 && BR.s?.calque, null, { timeout: 20000 }))]);
  await eux.evaluate(() => {
    document.getElementById('layerPanel').classList.remove('open');
    const st = document.createElement('style');
    st.textContent = '#wfMarkers,#wfSectorBar,.floating,.wf-tip{display:none!important} body>*:not(:has(#mapStage)){visibility:hidden!important}';
    document.head.append(st);
  });
  // Photo entièrement décodée et peinte avant la première capture (sinon la phase 1 peut sortir sans fond).
  await eux.evaluate(async () => { await document.getElementById('mapImage').decode(); await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f))); });
  const lignes = [], mesures = [];
  for (let i = 0; i < phases.length; i++) {
    const nom = phases[i].nom.replace('TFH · ', '');
    await eux.evaluate(i => { document.querySelectorAll('.wf-sector-btn')[i].click(); document.getElementById('zoomReset').click(); }, i);
    await eux.waitForTimeout(500);
    const vue = await eux.evaluate(() => {
      const s = document.getElementById('mapStage').getBoundingClientRect(), m = document.getElementById('mapImage').getBoundingClientRect();
      return { x: s.x, y: s.y, w: s.width, h: s.height, s: m.width / 4096, tx: m.x - s.x, ty: m.y - s.y };
    });
    await nous.evaluate(async ([v, id]) => {
      const sc = document.getElementById('br-scene');
      for (const e of sc.children) if (e.id !== 'br-cv') e.style.display = 'none';
      sc.style.cssText = 'position:fixed!important;inset:0 auto auto 0;border:0;z-index:99999;width:' + v.w + 'px!important;height:' + v.h + 'px!important';
      window.FAUSSE_BASE.briefing_seances[0].calque_id = id;
      await brRecharger(); brTaille();
      BR.v = { s: v.s, tx: v.tx, ty: v.ty }; brPeindre();
    }, [vue, i + 1]);
    const clip = { x: vue.x, y: vue.y, width: vue.w, height: vue.h }, clipN = { ...clip, x: 0, y: 0 };
    const photo = async () => (await Promise.all([eux.screenshot({ clip }), nous.screenshot({ clip: clipN })])).map(x => 'data:image/png;base64,' + x.toString('base64'));
    const avec = await photo();
    await eux.evaluate(() => { document.getElementById('wfZones').style.visibility = 'hidden'; });
    await nous.evaluate(() => { BR.s.calque = null; brPeindre(); });
    const sans = await photo();
    await eux.evaluate(() => { document.getElementById('wfZones').style.visibility = ''; });
    const [a, s] = await feuille.evaluate(async paires => Promise.all(paires.map(async urls => {
      const D = await Promise.all(urls.map(async u => {
        const im = new Image(); im.src = u; await im.decode();
        const cv = new OffscreenCanvas(im.width, im.height), x = cv.getContext('2d'); x.drawImage(im, 0, 0);
        return x.getImageData(0, 0, im.width, im.height).data;
      }));
      let t = 0; for (let i = 0; i < D[0].length; i++) t += Math.abs(D[0][i] - D[1][i]);
      return t / (D[0].length * .75);
    })), [avec, sans]);
    mesures.push(ecran + ' ' + nom + ' : ' + a.toFixed(2) + ' avec les zones, ' + s.toFixed(2) + ' sans');
    lignes.push('<h2>' + nom + '</h2><div><img src="' + avec[0] + '"><img src="' + avec[1] + '"></div>');
  }
  await feuille.setViewportSize({ width: ecran === 'pc' ? 1600 : 800, height: 900 });
  await feuille.setContent('<style>body{margin:12px;background:#111;color:#fff;font:16px system-ui}h1,h2{margin:8px 0;font-size:18px}div{display:flex;gap:8px}img{width:calc(50% - 4px)}</style><h1>'
    + cle + ' · à gauche TacForce Hub, à droite DFMM</h1>' + lignes.join(''));
  await feuille.screenshot({ path: path.join(dossier, cle + '-' + ecran + '.jpg'), fullPage: true, type: 'jpeg', quality: 88 });
  await c.close();
  return mesures;
}
srv.listen(0, async () => {
  const b = await chromium.launch();
  try { (await Promise.all(Object.keys(ECRANS).map(e => comparer(b, e, 'http://localhost:' + srv.address().port + '/')))).flat().forEach(m => console.log(m)); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
  finally { await b.close(); srv.close(); }
});

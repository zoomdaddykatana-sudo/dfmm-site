// Compare cartes/officiel/ avec le vrai outil de cartes Delta Force, ouvert dans Chromium.
//   node outils/comparer-cartes-officielles.js [<clé>…]        (Playwright et accès à playdeltaforce.com ; sans clé : les 14 cartes)
// Pour chaque carte, plateforme et phase, puis en occupation : lit ce que le site dessine à l'ouverture et après avoir coché
// toutes les icônes (image, position, angle), les contours de l'occupation et les véhicules montrés en touchant chaque base.
// Résultat attendu : 0 écart. Les « exceptions prévues » suivent la section 2 de docs/CARTES-OFFICIELLES-PLAN.md.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DOSSIER = path.join(__dirname, '..', 'cartes', 'officiel');
const lire = f => JSON.parse(fs.readFileSync(path.join(DOSSIER, f), 'utf8'));
const NOMS = lire('noms.json'), image = i => i && path.basename(i, '.webp');
const pres = (a, b) => Math.abs(a - b) < 1.1e-5; // cinq décimales : moins de 0,05 pixel sur 4096
const memeAngle = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180) < .11;
const meme = (a, b) => a.image === b.image && pres(a.x, b.x) && pres(a.y, b.y) && memeAngle(a.r, b.r);
const COULEURS = { objectif: 'white', grise: 'white', verte: 'green', rouge: 'red' }; // en occupation, côté attaquants

// Exécuté dans leur page.
function relever({ code, plateforme, phase, noms }) {
  const parNom = Object.fromEntries(Object.entries(noms).flatMap(([type, liste]) => liste.map(n => [tText(n), type])));
  const lireMarqueurs = () => cacheMarker.map(m => {
    const html = m.options.icon.options.html, rot = html.match(/rotate\((-?[\d.e+-]+|NaN)deg\)/);
    return { nom: m.options.icon.name, image: html.match(/dzc_i\/([^"]*)\.png/)[1], x: m._latlng.lng / 256, y: -m._latlng.lat / 256,
      r: rot && Number.isFinite(Number(rot[1])) ? Number(rot[1]) : 0, m };
  });
  const toucher = liste => liste.filter(k => /基地|据点/.test(k.nom)).map(k => {
    document.querySelector('.swiper-wrapper').innerHTML = '';
    k.m.fire('click');
    return { ...k, vehicules: [...document.querySelectorAll('.swiper-wrapper .swiper-slide')].map(s => ({
      type: parNom[s.querySelector('.slide-name').getAttribute('title')] || s.textContent, nombre: Number(s.querySelector('.slide-num').textContent.match(/(\d+)\s*$/)[1]),
      delai: parseInt(s.querySelector('.slide-tiem').textContent) || 0 })) };
  });
  const propre = l => l.map(({ m, ...k }) => k);
  cacheMarker.forEach(m => m.remove()); cacheMarker = [];
  window.occupy = phase === null; window.viewChange = true; window.warLv = phase ?? 0;
  currWarMap = code; currWarType = plateforme;
  changeWarMap(code, plateforme);
  const ouverture = lireMarqueurs(), bases = toucher(ouverture);
  const contours = borderList.filter(b => !(b instanceof L.Polygon)).map(b => ({ couleur: b.options.color, p: b.getLatLngs().flat(3).map(q => [q.lng / 256, -q.lat / 256]) }));
  const bouton = document.querySelector('.btn-choose-all-icon');
  for (let i = 0; i < 2 && !bouton.classList.contains('img_all_open'); i++) bouton.click();
  if (!bouton.classList.contains('img_all_open')) throw Error('« tout cocher » impossible');
  const tout = lireMarqueurs();
  bases.push(...toucher(tout));
  return { ouverture: propre(ouverture), tout: propre(tout), bases: propre(bases), contours, phases: window[code].info.sector };
}

function comparer(d, plateforme, phase, site) {
  const E = [], prevu = [], M = phase === null ? d[plateforme].occupation : d[plateforme].attaque;
  const n = phase + 1, dePhase = l => phase === null ? l : l.filter(x => (x.phases || [x.phase]).includes(n));
  const nous = dePhase(M.icones).map(i => ({ image: image(NOMS.types[i.type].image), x: i.x, y: i.y, r: i.r || 0, type: i.type }));
  const eux = [...site.ouverture, ...site.tout];
  for (const i of nous) if (!eux.some(k => meme(i, k))) E.push('absente du site : ' + JSON.stringify(i));
  for (const k of eux) {
    if (nous.some(i => meme(i, k))) continue;
    const texte = k.nom + ' ' + k.x.toFixed(5) + ', ' + k.y.toFixed(5);
    if (k.x < 0 || k.x > 1 || k.y < 0 || k.y > 1) prevu.push('hors de la carte : ' + texte);
    // Même objectif ou même base placée ailleurs par la liste « tout coché » : celle de l'ouverture est gardée.
    else if (/基地|据点/.test(k.nom) && !site.ouverture.includes(k) && site.ouverture.some(o => o.nom === k.nom)) prevu.push('autre place que celle de l’ouverture : ' + texte);
    else E.push('absente de nos fichiers : ' + texte + ' ' + k.image + ' ' + k.r);
  }
  // Véhicules : par camp (ou par objectif en occupation), mêmes nom, nombre et délai, autant de fois que la base qui en montre le plus.
  const cle = v => [v.type, v.nombre, v.delai || 0].join('/'), combien = (l, c) => l.filter(v => cle(v) === c).length;
  const lieu = k => /进攻/.test(k.nom) ? 'attaque' : /防守/.test(k.nom) ? 'defense' : k.nom.slice(2);
  const lieux = new Set([...site.bases.map(lieu), ...dePhase(M.vehicules).map(v => v.camp || v.objectif)]);
  let vehicules = 0;
  for (const l of lieux) {
    const V = dePhase(M.vehicules).filter(v => (v.camp || v.objectif) === l), S = site.bases.filter(b => lieu(b) === l);
    vehicules += V.length;
    for (const c of new Set([...V, ...S.flatMap(b => b.vehicules)].map(cle))) {
      // Deux bases du même camp peuvent montrer chacune le même véhicule : leur somme est le maximum possible.
      // Une base dessinée deux fois (à l'ouverture et tout coché) garde sa liste la plus complète.
      const parBase = new Map(), ici = combien(V, c);
      for (const b of S) parBase.set(b.x + ',' + b.y, Math.max(parBase.get(b.x + ',' + b.y) || 0, combien(b.vehicules, c)));
      if (ici < Math.max(0, ...parBase.values()) || ici > [...parBase.values()].reduce((a, n) => a + n, 0)) E.push('véhicule différent : ' + l + ', ' + c + ', ' + ici + ' contre ' + [...parBase.values()].join(' et '));
    }
  }
  let zones = 0;
  if (phase === null) {
    zones = M.zones.length;
    const pareil = (z, c) => COULEURS[z.t] === c.couleur && z.p.length === c.p.length && z.p.every((q, i) => pres(q[0], c.p[i][0]) && pres(q[1], c.p[i][1]));
    for (const z of M.zones) if (!site.contours.some(c => pareil(z, c))) E.push('zone absente du site : ' + z.t + ' ' + z.n);
    for (const c of site.contours) if (!M.zones.some(z => pareil(z, c))) E.push('zone absente de nos fichiers : ' + c.couleur + ', ' + c.p.length + ' points');
  }
  return { E, prevu: [...new Set(prevu)], icones: nous.length, vehicules, zones };
}

(async () => {
  const { CARTES, SOURCE, VEHICULES } = await import('./cartes-officielles.mjs');
  const choix = process.argv.slice(2), cles = choix.length ? choix : Object.keys(CARTES).filter(c => CARTES[c]);
  const b = await chromium.launch(), reste = cles.filter(c => CARTES[c] || (console.error(c + ' : absente de la source'), process.exitCode = 1, false));
  const noms = Object.fromEntries(Object.entries(VEHICULES).map(([type, [, , ...n]]) => [type, n]));
  const T = { icones: 0, vehicules: 0, zones: 0, ecarts: 0, vues: 0 };
  // Quatre pages à la fois, une carte par page.
  await Promise.all([1, 2, 3, 4].slice(0, reste.length).map(async () => {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto(SOURCE + 'en/index.html', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForFunction(() => typeof enterWarMap === 'function' && typeof I18N_DICT === 'object' && document.readyState !== 'loading', null, { timeout: 90000 });
    await p.evaluate(() => enterWarMap());
    for (let cle; (cle = reste.shift());) {
      const d = lire(cle + '.json'), lignes = [];
      for (const plateforme of ['mobile', 'pc']) for (const phase of [...Array(d.phases).keys(), null]) {
        const site = await p.evaluate(relever, { code: CARTES[cle], plateforme, phase, noms }), c = comparer(d, plateforme, phase, site);
        if (site.phases !== d.phases) c.E.push('nombre de phases');
        T.icones += c.icones; T.vehicules += c.vehicules; T.zones += c.zones; T.ecarts += c.E.length; T.vues++;
        lignes.push(cle + ', ' + plateforme + ', ' + (phase === null ? 'occupation' : 'phase ' + (phase + 1)) + ' : ' + c.icones + ' icônes, ' + c.vehicules + ' véhicules, ' + c.zones + ' zones, ' + c.E.length + ' écart(s)',
          ...c.E.slice(0, 12).map(e => '  - ' + e), ...c.prevu.map(e => '  (exception prévue) ' + e));
      }
      console.log(lignes.join('\n'));
    }
  }));
  await b.close();
  console.log('TOTAL : ' + T.vues + ' vues, ' + T.icones + ' icônes, ' + T.vehicules + ' véhicules, ' + T.zones + ' zones, ' + T.ecarts + ' écart(s)');
  if (T.ecarts) process.exitCode = 1;
})();

// Essai de bout en bout de la Salle de briefing (14/12/2026, migration 0045) : cartes automatiques, séance,
// invités (parle, écoute), carte partagée zoomable, outils de dessin (stylo, itinéraire, cercle, rectangle, icône, texte, gomme),
// direct (Realtime imité), vue de l'hôte suivie, droit de dessiner retiré, voix (LiveKit imité), pastille « Briefing en cours ».
// Fausse base en mémoire (faux-supabase.js + briefing-faux.js) : faux membres, aucune donnée réelle.
// Lancer : node tests/e2e/briefing.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-briefing-')), WWW = path.join(ICI, 'www');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !s.includes('/.git') && !s.includes('/tests') && !s.includes('/docs') });
const PARAMS = {}; const dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
PARAMS.inscriptions_ouvertes.valeur = true; PARAMS.version_test.valeur = false;
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [],
  briefing_cartes: [], briefing_calques: [], briefing_seances: [], briefing_invites: [], briefing_flux: [] };
for (let i = 1; i <= 6; i++) base.membres.push({ id: i, matricule: 99450 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
for (const f of ['faux-supabase.js', 'discussions-faux.js', 'briefing-faux.js']) fs.copyFileSync(path.join(__dirname, f), path.join(WWW, f));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="discussions-faux.js"></script><script src="briefing-faux.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = Number(process.env.DFMM_BRIEFING_PORT || 8779), URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  let ETAT = null;
  async function fenetre(opts, role, moi, voixPrete) {
    const c = await b.newContext(opts);
    await c.addInitScript(([role, moi, etat, voixPrete]) => {
      if (role === 'visiteur') localStorage.setItem('faux-visiteur', '1');
      if (role === 'membre') localStorage.setItem('faux-membre', '1');
      window.FAUX_ROLE = role; window.FAUX_MOI = moi; window.ETAT_BR = etat;
      window.FAUX_INVOKE = async (n, o) => {
        if (n !== 'briefing-voix') return { data: null, error: null };
        if (!voixPrete) return { data: null, error: { message: 'Edge Function returned a non-2xx status code', context: { json: async () => ({ erreur: 'La voix n’est pas encore configurée (secrets LiveKit à placer par Katana).', non_configuree: true }) } } };
        const r = role === 'admin' ? 'hote' : (window.FAUX_ROLE_VOIX || 'parle');
        return { data: { url: 'wss://essai.livekit.cloud', jeton: (r === 'hote' ? 'hote' : 'm' + moi) + '|jeton-essai', role: r, parle: r !== 'ecoute' }, error: null };
      };
      document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); });
    }, [role, moi || 1, ETAT, !!voixPrete]);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-14T15:00:00Z'));
    p.on('pageerror', e => erreurs.push(role + ' page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push(role + ' console : ' + m.text()); });
    return { c, p };
  }
  const fermer = async (c, p) => { ETAT = await p.evaluate(() => { const D = window.FAUSSE_BASE, o = {}; Object.keys(D).filter(k => k.indexOf('briefing_') === 0 || k === 'notifications').forEach(k => { o[k] = D[k]; }); return o; }); await c.close(); };
  const cap = async (p, nom, page) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: !!page });
  const zone = async p => (await p.textContent('#br-zone')).replace(/\s+/g, ' ');
  const aller = async (p, h) => { await p.goto(URL0 + h); await p.waitForTimeout(900); };
  const hash = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(600); };
  const contient = (t, mots) => { for (const m of mots) if (t.indexOf(m) < 0) throw new Error('« ' + m + ' » absent : ' + t.slice(0, 400)); };
  const absent = (t, mots) => { for (const m of mots) if (t.indexOf(m) >= 0) throw new Error('« ' + m + ' » affiché à tort'); };
  const visible = async (p, sel) => p.$eval(sel, e => !!(e.offsetWidth || e.offsetHeight)).catch(() => false);
  const clic = async (p, sel) => { await p.click(sel, { timeout: 5000 }); await p.waitForTimeout(400); };
  const bouton = async (p, txt) => { await p.click('#modal-f button:has-text("' + txt + '")', { timeout: 5000 }); await p.waitForTimeout(500); };
  const flux = p => p.evaluate(() => window.FAUSSE_BASE.briefing_flux.map(f => f.type + (f.donnees && f.donnees.o ? ':' + f.donnees.o : '')));
  const toastTxt = p => p.textContent('#toast').catch(() => '');
  // Rectangle de la carte à l'écran (le canevas couvre toute la scène).
  const scene = p => p.$eval('#br-cv', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  async function pincer(p, distance) {
    const r = await scene(p), session = await p.context().newCDPSession(p);
    const points = d => [-1, 1].map((sens, id) => ({ id, x: r.x + r.w / 2 + sens * d, y: r.y + r.h / 2 }));
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(50) });
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(distance) });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    await p.waitForTimeout(300);
  }
  async function commandesPortrait(p, dessin) {
    // La carte reprend sa taille après le changement de largeur (ResizeObserver) : attendre deux images.
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    await p.$eval('#br-cv', e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('débordement horizontal');
    if (await visible(p, '[data-act="br-zoom"]')) throw new Error('zoom visible en portrait');
    // Mesurer dans la même frame, même pendant le défilement vers la carte.
    const positions = await p.evaluate(() => {
      const carte = document.querySelector('#br-cv').getBoundingClientRect();
      return ['br-micro', 'br-retablir', 'br-annuler'].flatMap(act => {
        const bouton = document.querySelector('.br-commandes [data-act="' + act + '"]');
        if (!bouton?.offsetWidth) return [];
        const r = bouton.getBoundingClientRect();
        return [{ act, droite: carte.right - r.right, bas: carte.bottom - r.bottom }];
      });
    });
    if (positions.length !== (dessin ? 3 : 1)) throw new Error('commandes inattendues');
    positions.forEach(({ act, droite, bas }, i) => {
      if (Math.abs(droite - 8) > 1 || Math.abs(bas - 8 - 50 * i) > 1) throw new Error([act, droite, bas].join());
    });
  }
  const glisser = async (p, pts) => { await p.mouse.move(pts[0][0], pts[0][1]); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(q[0], q[1], { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300); };
  // Couleur d'un pixel du canevas (pour vérifier qu'un dessin est bien peint).
  const pixel = (p, x, y) => p.evaluate(([x, y]) => { const cv = document.getElementById('br-cv'), r = cv.getBoundingClientRect(), k = cv.width / r.width; return [...cv.getContext('2d').getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data]; }, [x, y]);
  try {
    // ---------- Visiteur ----------
    let { c, p } = await fenetre(TELEPHONE, 'visiteur');
    await aller(p, '#briefing');
    await etape('Visiteur : salle réservée aux membres connectés', async () => { contient(await zone(p), ['Salle de briefing', 'réservée aux membres connectés', 'Se connecter']); });
    await fermer(c, p);

    ({ c, p } = await fenetre(TELEPHONE, 'membre', 4));
    await c.addInitScript(() => { window.FAUX_VISITEUR_BR = true; });
    await aller(p, '#compte');
    await etape('Visiteur externe : redirection, attente et déconnexion', async () => {
      await p.waitForSelector('#br-zone [data-act="br-refresh-guest"]', { timeout: 5000 });
      await clic(p, '[data-act="br-refresh-guest"]');
      await p.evaluate(() => { location.hash = '#admin'; });
      await p.waitForTimeout(300);
      contient(await zone(p), ['Guest access', 'Sign out', 'No invitation yet']);
      if (await visible(p, '#br-zone [data-act="br-creer"]')) throw new Error('Création accessible');
    });
    await fermer(c, p);

    // ---------- Katana, ordinateur : cartes, séance, invités ----------
    ({ c, p } = await fenetre(ORDINATEUR, 'admin', 6, true));
    await aller(p, '#discussions');
    await etape('Discussions : carte « Salle de briefing » pour Katana', async () => { if (!(await visible(p, '#di-zone a[href="#briefing"]'))) throw new Error('carte absente'); });
    await aller(p, '#briefing');
    await etape('Séances : quinze cartes et 56 phases automatiques, sans import ni galerie', async () => {
      await p.waitForSelector('#br-carte');
      contient(await zone(p), ['Ouvrir une séance', 'Aucune séance pour le moment', 'Cyclone', 'Cracked', 'Trench Lines', 'Ascension', 'Trainwreck', 'Fault', 'Threshold', 'Shafted', 'Knife Edge', 'Monument', 'Aftershock', 'Akh Canal', 'Coliseum', 'The Mog', 'Zenith Port']);
      absent(await zone(p), ['Importer', 'Tracer les phases']);
      const total = await p.evaluate(() => {
        const { briefing_cartes: c, briefing_calques: k } = window.FAUSSE_BASE;
        return [c.length, ...c.map(f => k.filter(x => x.carte_id === f.id).length).sort(),
          ...['z','m','v'].map(t => k.reduce((n, x) => n + (x.donnees[t] || []).length, 0))];
      });
      if (total.join() !== '15,3,3,3,3,3,3,4,4,4,4,4,4,4,5,5,308,0,0') throw Error(total.join());
    });
    await etape('Cartes et phases : reprise sans doublon et conservation des tracés', async () => {
      const ancien = ETAT;
      ETAT = await p.evaluate(() => {
        const { briefing_cartes, briefing_calques } = window.FAUSSE_BASE;
        briefing_calques.splice(briefing_calques.findIndex(k => k.nom !== 'TFH · A'), 1);
        briefing_calques[0].donnees.z[0].p[0][0] = .12345;
        const cyclone = briefing_calques.find(k => k.nom === 'TFH · A' && k.carte_id === briefing_cartes.find(c => c.nom === 'TFH - Cyclone').id);
        cyclone.donnees.m = [{ t: 'tfh', i: 'artillerie', x: .45, y: .5, c: '#FFFFFF' }, { t: 'lettre', n: 'A', x: .55, y: .5, c: '#FFFFFF' }];
        cyclone.donnees.v = [{ s: 'attaque', n: 'Essai' }];
        briefing_calques.unshift({ id: 777, carte_id: briefing_cartes.find(c => c.nom === 'TFH - Cyclone').id,
          nom: 'Phase A', ordre: 1, donnees: { z: [], m: [] } });
        return { briefing_cartes, briefing_calques };
      });
      const essai = await fenetre(TELEPHONE, 'admin', 6);
      ETAT = ancien;
      const page = essai.p;
      try {
        await aller(page, '#briefing-cartes');
        await page.waitForSelector('.br-carte-l:nth-child(15)');
        absent(await zone(page), ['Importer', 'Ouvrir une séance', 'Supprimer']);
        // Vignettes légères, jamais les fonds entiers (4096 × 4096).
        const vignettes = await page.locator('.br-apercu img').evaluateAll(async t => Promise.all(t.map(async i => { i.loading = 'eager'; await i.decode(); return i.naturalWidth; })));
        if (vignettes.length !== 15 || vignettes.some(l => l !== 320)) throw Error('vignettes : ' + vignettes.join());
        contient(await zone(page), ['Tracer les phases', 'Zones et phases : TacForce Hub', 'Maps by TacForce Hub']);
        if (await page.getAttribute('.br-credit', 'href') !== 'https://tacforcehub.com/') throw Error('lien du crédit');
        const k = await page.evaluate(() => window.FAUSSE_BASE.briefing_calques);
        if (k.length !== 57 || k[1].donnees.z[0].p[0][0] !== .12345 || !k.some(x => x.id === 777)) throw Error('reprise incorrecte');
        for (const width of [320, 380, 1280]) {
          await page.setViewportSize({ width, height: 820 });
          if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error('débordement à ' + width);
          if (width !== 320) await page.locator('#br-zone').screenshot({ path: path.join(CAPTURES, 'cartes-' + width + '.png'), scale: 'css' });
        }
        await clic(page, '.br-carte-l:has-text("Cyclone")');
        await page.waitForSelector('#tq-phase option:has-text("TFH · A")', { state: 'attached' });
        absent(await zone(page), ['Importer']);
        if (await page.inputValue('#tq-nom') !== 'TFH · A' || !await page.locator('#tq-phase option[value="777"]').count()) throw Error('phase initiale ou ancien tracé');
        if (!await page.locator('#tq-nom').evaluate(e => e.readOnly)) throw Error('nom intégré modifiable');
        contient(await zone(page), ['4 zones', '0 repère']);
        await clic(page, '[data-o="objet"]');
        if (await page.locator('.tq-objets img').evaluateAll(imgs => imgs.length !== 10 || imgs.some(i => !i.naturalWidth))) throw Error('découpes absentes');
        await clic(page, '[data-t="artillerie"]');
        const poser = async dx => {
          const r = await page.locator('#tq-cv').boundingBox();
          await page.locator('#tq-cv').tap({ position: { x: r.width / 2 + dx, y: r.height / 2 } });
        };
        await poser(0);
        await page.locator('#tq-angle').fill('90', { timeout: 3000 });
        if (await page.inputValue('#tq-degres') !== '90') throw Error('curseur sans effet');
        await page.fill('#tq-degres', '87');
        await page.fill('#tq-objet-nom', 'Canon');
        await poser(45);
        await clic(page, '[data-act="tq-enregistrer"]');
        const id = await page.inputValue('#tq-phase');
        const d = await page.evaluate(id => window.FAUSSE_BASE.briefing_calques.find(k => k.id === Number(id)).donnees, id);
        if (d.m.length !== 1 || d.v?.length || d.z.length !== 4 || d.m[0].i !== 'pose_artillerie' || d.m[0].n !== 'Canon'
          || d.m[0].r !== 87 || d.m[0].x <= .5) throw Error('placement ou orientation incorrecte');
        await page.selectOption('#tq-phase', '777');
        await page.selectOption('#tq-phase', id);
        await poser(45);
        if (await page.inputValue('#tq-angle') !== '87' || await page.inputValue('#tq-objet-nom') !== 'Canon') throw Error('objet perdu');
        await page.waitForSelector('#toast', { state: 'hidden', timeout: 5000 });
        for (const width of [1280, 380, 320]) {
          await page.setViewportSize({ width, height: 820 });
          await clic(page, '[data-act="tq-recadrer"]');
          if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error('objets trop larges à ' + width);
          await page.locator('#br-zone .br-salle').screenshot({ path: path.join(CAPTURES, 'objets-' + width + '.png'), scale: 'css' });
        }
        await clic(page, '[data-act="tq-retirer"]');
        contient(await zone(page), ['0 repère']);
        await clic(page, '[data-act="tq-annuler"]');
        contient(await zone(page), ['1 repère']);
      } finally { await essai.c.close(); }
    });
    await etape('Phase invalide : les autres cartes restent disponibles, reprise à la prochaine ouverture', async () => {
      const essai = await fenetre(TELEPHONE, 'admin', 6);
      const page = essai.p;
      try {
        await page.route('**/cyclone.json', route => route.fulfill({ json: [
          { carte: 'cyclone', nom: 'TFH · A', ordre: 1, donnees: { m: [{ t: 'attaque', x: 5, y: .5, c: '#FFFFFF' }] } }
        ] }), { times: 1 });
        await aller(page, '#briefing');
        contient(await zone(page), ['Préparation incomplète pour Cyclone', 'Cracked', 'Trench Lines']);
        if (await page.locator('#br-carte option').count() !== 15) throw Error('fond ajouté avant validation');
        await clic(page, 'a[href="#briefing-cartes"]');
        await page.waitForSelector('.br-carte-l:nth-child(15)');
        if (await page.evaluate(() => window.FAUSSE_BASE.briefing_calques.length) !== 56) throw Error('reprise incomplète');
      } finally { await essai.c.close(); }
    });
    await etape('Ascension : zones TacForce Hub, sélecteur sur téléphone et ordinateur, icônes de la carte', async () => {
      const ancien = ETAT;
      ETAT = await p.evaluate(() => {
        const { briefing_cartes, briefing_calques } = window.FAUSSE_BASE, c = briefing_cartes.find(c => c.nom === 'TFH - Ascension');
        const k = briefing_calques.find(k => k.carte_id === c.id && k.nom === 'TFH · A');
        return { briefing_cartes, briefing_calques, briefing_invites: [], briefing_flux: [], briefing_seances: [{ id: 1, titre: 'Essai Ascension',
          carte_id: c.id, calque_id: k.id, statut: 'ouverte', dessin_invites: true, ouvert_le: '2026-12-14T15:00:00Z' }] };
      });
      // t : demi-côté du carré lu (le centre d’une icône peut être transparent).
      const lire = (page, x, y, t = 0) => page.evaluate(([x, y, t]) => {
        const cv = document.getElementById('br-cv'), s = Math.min(cv.width, cv.height), q = [(cv.width - s) / 2 + x * s, (cv.height - s) / 2 + y * s];
        return [...cv.getContext('2d').getImageData(Math.round(q[0]) - t, Math.round(q[1]) - t, 2 * t + 1, 2 * t + 1).data];
      }, [x, y, t]);
      try {
        for (const [nom, opts] of [['telephone', TELEPHONE], ['ordinateur', ORDINATEUR]]) {
          const essai = await fenetre(opts, 'admin', 6), page = essai.p, demandes = [];
          page.on('request', r => { const f = r.url().split('/cartes/officiel/')[1]; if (f?.endsWith('.json')) demandes.push(f); });
          // Deux icônes inventées, pour l'essai seulement : une dans toutes les phases, une en phase 1 seule.
          await page.route('**/cartes/officiel/ascension.json', r => r.fulfill({ json: { carte: 'ascension', source: 'officiel', phases: 4, mobile: { attaque: {
            icones: [{ type: 'antiaerien', x: .8, y: .15, phases: [1, 2, 3, 4] }, { type: 'artillerie', x: .8, y: .85, r: 90, cond: 'Essai de condition', phases: [1] }],
            vehicules: [{ phase: 1, camp: 'attaque', type: 'quad', nombre: 3, delai: 15 }] } } } }));
          try {
            await aller(page, '#briefing-1');
            await page.waitForFunction(() => window.FAUX_SEANCE_LUE?.calque); await page.waitForTimeout(700);
            const phases = await page.locator('#br-phase-s option').allTextContents();
            if (phases.join() !== 'Aucune,TFH · A,TFH · B1 / B2,TFH · C1 / C2,TFH · D') throw Error(phases.join());
            contient(await page.innerText('#br-source'), ['Cartes et données : Delta Force', 'Zones et phases : TacForce Hub', 'Maps by TacForce Hub']);
            if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error('débordement ' + nom);
            // Trois copies vertes superposées à 10 % : fond nettement vert, comme chez TacForce Hub.
            const zone = [.12, .3], teinte = v => v[1] - v[0];
            const choisir = async t => { await page.selectOption('#br-phase-s', { label: t }); await page.waitForFunction(t => (window.FAUX_SEANCE_LUE.calque?.nom || 'Aucune') === t, t); await page.waitForTimeout(400); };
            const phaseA = await lire(page, ...zone);
            const libelle = await page.locator('label[for="br-phase-s"]').boundingBox(), liste = await page.locator('#br-phase-s').boundingBox();
            if (Math.abs(libelle.y + libelle.height / 2 - liste.y - liste.height / 2) > 6) throw Error('« Phase » séparé de sa liste');
            await page.$eval('#br-scene', e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(200);
            await cap(page, 'ascension-' + nom);
            await choisir('Aucune');
            const vide = await lire(page, ...zone);
            if (teinte(phaseA) < teinte(vide) + 20) throw Error('zone verte absente : ' + phaseA + ' / ' + vide);
            contient(await page.innerText('#br-source'), ['Maps by']); absent(await page.innerText('#br-source'), ['Zones et phases']);
            // Icônes : celles de toutes les phases restent sans phase, l'autre seulement en phase A. Mobile seulement.
            const ico = [.8, .15, 8], seule = [.8, .85, 8], avecIcone = await lire(page, ...ico), sansSeule = await lire(page, ...seule);
            if (await visible(page, '#br-vehicules')) throw Error('véhicules sans phase');
            await clic(page, '#br-couches summary');
            const menu = await page.innerText('#br-couches');
            contient(menu, ['Objectifs et bases', 'Véhicules', 'Armes fixes', 'Ravitaillement', 'Munitions', 'Déplacements']); absent(menu, ['Plateforme', 'PC', 'Version', 'Attaque', 'Autres repères']);
            const coches = await page.locator('#br-couches input:checked').evaluateAll(l => l.map(i => i.value));
            if (coches.join() !== (nom === 'telephone' ? 'bri-objectifs,bri-vehicules,bri-armes' : 'bri-objectifs,bri-vehicules,bri-armes,bri-ravitaillement,bri-munitions,bri-deplacements')) throw Error('départ : ' + coches);
            await page.uncheck('#br-couches input[value="bri-armes"]'); await page.waitForTimeout(200);
            const sansIcone = await lire(page, ...ico);
            await page.check('#br-couches input[value="bri-armes"]'); await page.waitForTimeout(200);
            if (avecIcone.join() === sansIcone.join()) throw Error('icône non dessinée');
            await clic(page, '#br-couches summary');
            await choisir('TFH · A');
            if ((await lire(page, ...ico)).join() !== avecIcone.join()) throw Error('icône commune absente en phase A');
            if ((await lire(page, ...seule)).join() === sansSeule.join()) throw Error('icône de la phase A absente');
            await clic(page, '[data-act="br-outil"][data-o="main"]').catch(() => {});
            const R = await scene(page), cote = Math.min(R.w, R.h);
            await page.mouse.click(R.x + (R.w - cote) / 2 + .8 * cote, R.y + (R.h - cote) / 2 + .85 * cote);
            contient(await toastTxt(page), ['Artillerie côtière', 'Essai de condition']);
            await clic(page, '#br-vehicules summary');
            contient(await page.innerText('#br-vehicules'), ['Attaquants', 'Quad', 'Nombre : 3', 'Délai : 15 s', 'Défenseurs', 'Aucun véhicule']);
            await clic(page, '#br-vehicules summary');
            await choisir('TFH · D');
            if ((await lire(page, ...seule)).join() !== sansSeule.join()) throw Error('icône de la phase A montrée en phase D');
            await clic(page, '#br-couches summary');
            await page.uncheck('#br-couches input[value="bri-armes"]'); await page.waitForTimeout(200);
            if ((await lire(page, ...ico)).join() !== sansIcone.join()) throw Error('icône non masquée');
            await cap(page, 'ascension-couches-' + nom);
            if (demandes.sort().join() !== 'ascension.json,noms.json') throw Error(demandes.join());
          } finally { await essai.c.close(); }
        }
      } finally { ETAT = ancien; }
    });
    // Ancien fond personnel avec le cadrage 600 × 450 des tests de dessin.
    await p.evaluate(() => window.FAUSSE_BASE.briefing_cartes.unshift({ id: 400, nom: 'TFH - Essai', fichier: 'essai.jpg', largeur: 600, hauteur: 450 }));
    await hash(p, '#briefing-cartes');
    await hash(p, '#briefing');
    await etape('Katana : ouvre une séance, la fenêtre des invités s’ouvre', async () => {
      await p.fill('#br-titre', 'Briefing contre 7G');
      await p.selectOption('#br-carte', { label: 'TFH - Essai' });
      await clic(p, 'button[data-act="br-creer"]'); await p.waitForTimeout(500);
      contient((await p.textContent('#modal-b')).replace(/\s+/g, ' '), ['Aucun invité pour le moment', 'Inviter un membre']);
    });
    await etape('Katana : invite Faux 2 (parle) et Faux 3 (écoute), recherche par nom', async () => {
      await p.fill('#br-inv-q', 'faux 2');
      const vis = await p.$$eval('#br-inv-m option', o => o.filter(x => !x.hidden).map(x => x.textContent));
      if (vis.length !== 1 || vis[0].indexOf('Faux 2') < 0) throw new Error(JSON.stringify(vis));
      await p.selectOption('#br-inv-m', '2'); await p.selectOption('#br-inv-r', 'parle'); await clic(p, 'button[data-act="br-inv-ajouter"]'); await p.waitForTimeout(400);
      await p.selectOption('#br-inv-m', '3'); await p.selectOption('#br-inv-r', 'ecoute'); await clic(p, 'button[data-act="br-inv-ajouter"]'); await p.waitForTimeout(400);
      const inv = await p.evaluate(() => window.FAUSSE_BASE.briefing_invites.map(i => i.membre_id + ':' + i.role));
      if (inv.join() !== '2:parle,3:ecoute') throw new Error(inv.join());
      contient((await p.textContent('#modal-b')).replace(/\s+/g, ' '), ['Faux 2', 'Faux 3', '1 parle · 1 écoute']);
      await cap(p, 'briefing-1-invites');
      await bouton(p, 'Fermer');
      contient(await zone(p), ['Briefing contre 7G', 'Ouverte', '1 parle', '1 écoute']);
      await cap(p, 'briefing-2-liste-katana', true);
    });

    // ---------- Katana dans la salle ----------
    await hash(p, '#briefing-1'); await p.waitForTimeout(500);
    await etape('Séance ouverte : la carte intégrée figure dans le choix de l’hôte', async () => {
      if (await p.locator('#br-carte-s option', { hasText: 'TFH - Cracked' }).count() !== 1) throw Error('carte absente');
    });
    let R = await scene(p);
    await etape('Salle : carte affichée, outils de l’hôte, participants', async () => {
      contient(await zone(p), ['Briefing contre 7G', 'Hôte', 'Tout le monde me suit', 'Les invités dessinent', 'Tout effacer', 'Enregistrer l’image', 'L’administration', 'Faux 2', 'Faux 3', 'Rejoindre la voix']);
      if (R.h < 300) throw new Error('scène trop petite : ' + R.h);
      const px = await pixel(p, R.x + R.w / 2, R.y + 30);
      if (px[0] > 120) throw new Error('carte non peinte : ' + px);
    });
    await etape('Stylo : un trait rouge envoyé et peint', async () => {
      await clic(p, 'button[data-act="br-outil"][data-o="stylo"]');
      R = await scene(p);
      await glisser(p, [[R.x + R.w * 0.3, R.y + R.h * 0.5], [R.x + R.w * 0.4, R.y + R.h * 0.52], [R.x + R.w * 0.5, R.y + R.h * 0.5]]);
      const f = await flux(p); if (f.join() !== 'trait:stylo') throw new Error(f.join());
      const px = await pixel(p, R.x + R.w * 0.4, R.y + R.h * 0.52);
      if (!(px[0] > 150 && px[1] < 110)) throw new Error('trait non peint : ' + px);
    });
    await etape('Itinéraire (3 points + Terminer), cercle, icône, texte', async () => {
      await clic(p, 'button[data-act="br-outil"][data-o="route"]');
      R = await scene(p);
      for (const [a, bb] of [[0.2, 0.2], [0.3, 0.3], [0.45, 0.25]]) { await p.mouse.click(R.x + R.w * a, R.y + R.h * bb); await p.waitForTimeout(150); }
      contient(await zone(p), ['3 points placés', 'Terminer l’itinéraire']);
      await clic(p, 'button[data-act="br-route-fin"]');
      await clic(p, 'button[data-act="br-couleur"][data-c="#FFC107"]');
      await clic(p, 'button[data-act="br-outil"][data-o="cercle"]');
      R = await scene(p);
      await glisser(p, [[R.x + R.w * 0.7, R.y + R.h * 0.6], [R.x + R.w * 0.76, R.y + R.h * 0.66]]);
      await clic(p, 'button[data-act="br-outil"][data-o="icone"]');
      contient(await zone(p), ['Objectif', 'Attaque', 'Défense', 'Ennemi', 'Tireur']);
      await clic(p, 'button[data-act="br-icone"][data-i="attaque"]');
      R = await scene(p);
      await p.mouse.click(R.x + R.w * 0.6, R.y + R.h * 0.3); await p.waitForTimeout(300);
      await clic(p, 'button[data-act="br-outil"][data-o="texte"]');
      R = await scene(p);
      await p.mouse.click(R.x + R.w * 0.6, R.y + R.h * 0.75); await p.waitForTimeout(300);
      await p.fill('#br-txt', 'Point A'); await bouton(p, 'Placer');
      const f = await flux(p); if (f.join() !== 'trait:stylo,trait:route,trait:cercle,trait:icone,trait:texte') throw new Error(f.join());
      const ic = await p.evaluate(() => window.FAUSSE_BASE.briefing_flux.find(x => x.donnees.o === 'icone').donnees);
      if (ic.i !== 'attaque' || ic.c !== '#FFC107') throw new Error(JSON.stringify(ic));
      await cap(p, 'briefing-3-salle-katana');
    });
    await etape('Historique : gommer A laisse B, annuler restaure A, puis retire B et A dans cet ordre', async () => {
      const verifier = async attendu => {
        const textes = await p.evaluate(() => {
          const f = window.FAUSSE_BASE.briefing_flux;
          const effaces = new Set(f.filter(x => x.type === 'efface').map(x => x.donnees.id));
          return f.filter(x => x.type === 'trait' && x.donnees.o === 'texte' && !effaces.has(x.id))
            .map(x => x.donnees.t).sort().join();
        });
        if (textes !== attendu) throw new Error('attendu « ' + attendu + ' », obtenu « ' + textes + ' »');
      };
      const annuler = () => clic(p, '[data-act="br-annuler"]:visible');
      const retablir = () => clic(p, '[data-act="br-retablir"]:visible');
      R = await scene(p);
      await p.mouse.click(R.x + R.w * 0.4, R.y + R.h * 0.75);
      await p.fill('#br-txt', 'Point B'); await bouton(p, 'Placer');
      await verifier('Point A,Point B');
      await clic(p, 'button[data-act="br-outil"][data-o="gomme"]');
      R = await scene(p);
      await p.mouse.click(R.x + R.w * 0.6, R.y + R.h * 0.75); await p.waitForTimeout(400);
      await verifier('Point B');
      await annuler(); await verifier('Point A,Point B');
      await annuler(); await verifier('Point A');
      await annuler(); await verifier('');
      await retablir(); await verifier('Point A');
      await retablir(); await verifier('Point A,Point B');
      await retablir(); await verifier('Point B');
      await annuler(); await annuler(); await verifier('Point A');
    });
    await etape('Gomme : touche le trait rouge, il est effacé', async () => {
      await clic(p, 'button[data-act="br-outil"][data-o="gomme"]');
      R = await scene(p); await p.mouse.click(R.x + R.w * 0.4, R.y + R.h * 0.52); await p.waitForTimeout(400);
      const f = await flux(p); if (f[f.length - 1] !== 'efface') throw new Error(f.join());
      const px = await pixel(p, R.x + R.w * 0.4, R.y + R.h * 0.52);
      if (px[0] > 150 && px[1] < 110) throw new Error('trait encore peint : ' + px);
      if (!await p.isDisabled('[data-act="br-retablir"]:visible')) throw new Error('ancien rétablissement disponible');
    });
    await etape('Rectangle tracé en sens inverse, remplissage translucide, gomme et annulation', async () => {
      await clic(p, 'button[data-act="br-outil"][data-o="rectangle"]');
      R = await scene(p);
      const x = R.x + R.w * 0.44, y = R.y + R.h * 0.55;
      const fond = await pixel(p, x, y);
      await glisser(p, [[x + 75, y + 40], [x - 75, y - 40]]);
      const t = await p.evaluate(() => window.FAUSSE_BASE.briefing_flux.at(-1));
      const d = t.donnees;
      if (d.o !== 'stylo' || d.forme !== 'rectangle' || d.p.length !== 5 || d.p[0].join() !== d.p[4].join()) throw new Error('contour incorrect');
      const centre = await pixel(p, x, y);
      if (Math.abs(centre[0] - (fond[0] * 0.84 + 255 * 0.16)) > 2) throw new Error('opacité incorrecte');
      await cap(p, 'rectangle-ordinateur');
      await clic(p, 'button[data-act="br-outil"][data-o="gomme"]');
      R = await scene(p);
      await p.mouse.click(R.x + R.w * 0.44, R.y + R.h * 0.55 - 40);
      await p.waitForTimeout(350);
      if (!await p.evaluate(id => window.FAUSSE_BASE.briefing_flux.at(-1).donnees.id === id, t.id)) throw new Error('rectangle non effacé');
      await clic(p, '[data-act="br-annuler"]:visible');
      R = await scene(p);
      if ((await pixel(p, R.x + R.w * 0.44, R.y + R.h * 0.55))[0] !== centre[0]) throw new Error('rectangle non restauré');
    });
    await etape('Zoom : la vue de l’hôte est envoyée aux participants (une seule gardée)', async () => {
      await clic(p, 'button[data-act="br-zoom"][data-k="1.4"]'); await clic(p, 'button[data-act="br-zoom"][data-k="1.4"]'); await p.waitForTimeout(600);
      const v = await p.evaluate(() => window.FAUSSE_BASE.briefing_flux.filter(f => f.type === 'vue').map(f => f.donnees));
      if (v.length !== 1 || !(v[0].z > 1.9 && v[0].z < 2.0) || Math.abs(v[0].x - 0.5) > 0.01) throw new Error(JSON.stringify(v));
    });
    await etape('Voix : Katana rejoint (micro ouvert d’office), puis la pastille suit hors de la salle', async () => {
      await clic(p, 'button[data-act="br-voix"]'); await p.waitForTimeout(500);
      const V = await p.evaluate(() => window.FAUX_VOIX);
      if (!V.connecte || !V.micro || V.appels.indexOf('connect:wss://essai.livekit.cloud') < 0) throw new Error(JSON.stringify(V));
      contient(await zone(p), ['Micro ouvert', 'Quitter la voix']);
      const { audioCaptureDefaults: capture, publishDefaults: voix } = await p.evaluate(() => window.FAUX_VOIX.options);
      if (capture.channelCount.ideal !== 1 || !capture.echoCancellation || !capture.noiseSuppression || !capture.autoGainControl)
        throw new Error('capture mono ou traitement du micro incorrect');
      if (voix.audioPreset.maxBitrate !== 12000 || voix.forceStereo !== false || !voix.dtx || !voix.red)
        throw new Error('réglages de publication vocale incorrects');
      if (!(await p.$eval('.br-p[title^="Parle"]', e => e.classList.contains('la')))) throw new Error('Faux 2 pas montré dans la voix');
      await p.evaluate(() => {
        const { events, options } = window.FAUX_VOIX;
        if (!options.publishDefaults.stopMicTrackOnMute) throw new Error('capture maintenue après coupure');
        const bouton = document.querySelector('#br-voix [data-act="br-micro"]');
        const voix = [{ identity: 'hote' }, { identity: 'm2' }];
        const pistes = Array.from({ length: 10 }, () => ({
          kind: 'audio', attach: () => document.createElement('audio'), detach: () => {},
          getRTCStatsReport: async () => [{ id: 'son', type: 'inbound-rtp', bytesReceived: 95000, packetsReceived: 100 }]
        }));
        pistes.forEach(t => events.TrackSubscribed(t));
        events.TrackSubscribed(pistes[0]);
        events.ActiveSpeakersChanged(voix);
        events.ActiveSpeakersChanged(voix.slice().reverse());
        if (document.querySelectorAll('#br-voix .br-p.parle').length !== 2 || !bouton.isConnected)
          throw new Error('voix simultanées ou bouton remplacé');
        events.ActiveSpeakersChanged([]);
        if (document.querySelector('#br-voix .br-p.parle') || !window.FAUX_VOIX.micro ||
            document.querySelectorAll('#br-audio audio').length !== 10) throw new Error('flux interrompu ou dupliqué');
        pistes.forEach(t => events.TrackUnsubscribed(t));
        if (document.querySelector('#br-audio audio')) throw new Error('sortie audio restante');
      });
      await cap(p, 'briefing-4-voix-katana');
      await clic(p, '[data-act="br-mode"]');
      if (await p.inputValue('[name="br-mode"]:checked') !== '12') throw new Error('défaut économique');
      contient(await p.textContent('#br-stats'), ['Bonne', '1,30 Mo', 'Envoyé 300 ko', 'Reçu 1,00 Mo']);
      await cap(p, 'compteur-ordinateur');
      await p.evaluate(() => { window.FAUX_VOIX.octets += 100000; });
      await p.waitForFunction(() => document.querySelector('#br-total').textContent === '1,40 Mo', null, { timeout: 3500 });
      await p.evaluate(() => { window.FAUX_VOIX.octets = 50000; });
      await p.waitForFunction(() => document.querySelector('#br-total').textContent === '1,50 Mo', null, { timeout: 3500 });
      await p.check('[name="br-mode"][value="16"]');
      await bouton(p, 'Annuler');
      if (await p.evaluate(() => window.FAUX_VOIX.debit) !== 12000) throw new Error('annulation ignorée');
      for (const width of [320, 380]) {
        await p.setViewportSize({ width, height: 800 });
        await commandesPortrait(p, true);
      }
      await cap(p, 'briefing-portrait');
      await clic(p, '.br-historique [data-act="br-annuler"]');
      await clic(p, '.br-historique [data-act="br-retablir"]');
      await clic(p, '[aria-label="Couper le micro"]');
      if (await p.evaluate(() => window.FAUX_VOIX.micro)) throw new Error('micro hôte toujours ouvert');
      await clic(p, '[aria-label="Ouvrir le micro"]');
      await p.setViewportSize(ORDINATEUR.viewport);
      await hash(p, '#accueil');
      if (!(await visible(p, '#br-pastille'))) throw new Error('pastille absente');
      contient(await p.textContent('#br-pastille'), ['Briefing en cours', 'Briefing contre 7G']);
      if (await p.evaluate(() => window.FAUX_NB_CANAUX()) !== 0) throw new Error('direct non arrêté hors de la salle');
      await cap(p, 'briefing-5-pastille');
      await clic(p, '#br-pastille a'); await p.waitForTimeout(500);
      if (await visible(p, '#br-pastille')) throw new Error('pastille encore là dans la salle');
      if (await p.evaluate(() => window.FAUX_NB_CANAUX()) !== 1) throw new Error('direct non repris');
      await clic(p, 'button[data-act="br-micro"]');
      if (await p.evaluate(() => window.FAUX_VOIX.micro)) throw new Error('micro toujours ouvert');
      contient(await zone(p), ['Micro coupé']);
      await clic(p, 'button[data-act="br-voix-quitter"]');
      if (await p.evaluate(() => window.FAUX_VOIX.connecte)) throw new Error('toujours connecté');
    });
    await fermer(c, p);

    // ---------- Faux 2 (parle), téléphone ----------
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 2, true));
    await aller(p, '#discussions');
    await etape('Faux 2 : carte « Salle de briefing » dans Discussions', async () => { if (!(await visible(p, '#di-zone a[href="#briefing"]'))) throw new Error('carte absente'); });
    await aller(p, '#briefing');
    await etape('Faux 2 : sa séance (« Tu parles »)', async () => { const t = await zone(p); contient(t, ['Briefing contre 7G', 'Tu parles', 'Entrer dans la salle']); absent(t, ['Ouvrir une séance', 'Cartes du jeu']); });
    await clic(p, '#br-zone a[href="#briefing-1"]'); await p.waitForTimeout(600);
    R = await scene(p);
    await etape('Faux 2 : dessins en place, vue de l’hôte suivie, outils sans réglages de l’hôte', async () => {
      const t = await zone(p); contient(t, ['Tu parles', 'Rejoindre la voix']); absent(t, ['Tout effacer', 'Tout le monde me suit']);
      if (!(await visible(p, 'button[data-act="br-outil"][data-o="stylo"]'))) throw new Error('outils absents');
      await cap(p, 'briefing-6-telephone-faux2');
    });
    await etape('Salle sans débordement à 320, 380 et 1 280 px', async () => {
      for (const width of [320, 1280, 380]) {
        await p.setViewportSize({ width, height: 800 });
        await p.waitForTimeout(250);
        if (!(await visible(p, '#br-source a[href="https://tacforcehub.com/"]'))) throw new Error('crédit absent');
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(width + ' px');
      }
    });
    await etape('Faux 2 : dessine au doigt (stylo)', async () => {
      await clic(p, 'button[data-act="br-outil"][data-o="stylo"]');
      R = await scene(p);
      await glisser(p, [[R.x + R.w * 0.2, R.y + R.h * 0.8], [R.x + R.w * 0.5, R.y + R.h * 0.85]]);
      const d = await p.evaluate(() => window.FAUSSE_BASE.briefing_flux.filter(f => f.membre_id === 2).map(f => f.type));
      if (d.join() !== 'trait') throw new Error(d.join());
    });
    await etape('Faux 2 : ne gomme pas un dessin de Katana', async () => {
      await clic(p, 'button[data-act="br-outil"][data-o="gomme"]');
      const avant = (await flux(p)).length;
      R = await scene(p);
      await p.mouse.click(R.x + R.w * 0.5, R.y + R.h * 0.5); await p.waitForTimeout(300);
      if ((await flux(p)).length !== avant) throw new Error('gomme acceptée');
    });
    await etape('Faux 2 : tourner le téléphone garde le centre de la carte (Plein écran sur demande, puis Retour)', async () => {
      // Un petit trait au centre de l'écran avant, pendant et après la rotation : il doit tomber au même endroit de la carte.
      await pincer(p, 70); await clic(p, 'button[data-act="br-outil"][data-o="stylo"]');
      const auCentre = async () => {
        const r = await p.$eval('#br-cv', e => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
        await glisser(p, [[r.x, r.y], [r.x + 2, r.y]]);
        const t = await p.evaluate(() => window.FAUSSE_BASE.briefing_flux.filter(f => f.membre_id === 2 && f.type === 'trait').pop().donnees.p[0]);
        return t;
      };
      // Sans « Plein écran », tourner le téléphone garde la page normale.
      await p.setViewportSize({ width: 800, height: 380 }); await p.waitForTimeout(400);
      if (!(await visible(p, '#br-plein'))) throw new Error('bouton Plein écran absent');
      if ((await p.$eval('#br-scene', e => e.getBoundingClientRect().height)) === 380) throw new Error('plein écran sans demande');
      await p.setViewportSize({ width: 380, height: 800 }); await p.waitForTimeout(400);
      await clic(p, '#br-plein'); await p.waitForTimeout(300);
      if (!(await visible(p, '.br-sortie'))) throw new Error('bouton Retour absent');
      const avant = await auCentre();
      await p.setViewportSize({ width: 800, height: 380 }); await p.waitForTimeout(500);
      const etat = await p.evaluate(() => ({ r: document.querySelector('#br-scene').getBoundingClientRect().toJSON(), panneau: getComputedStyle(document.querySelector('#br-panneau')).display }));
      await cap(p, 'briefing-6b-paysage');
      const pay = await auCentre();
      await p.setViewportSize({ width: 380, height: 800 }); await p.waitForTimeout(500);
      if (!(await visible(p, '.br-sortie'))) throw new Error('mode plein écran perdu à la rotation');
      const apres = await auCentre();
      if (etat.r.width !== 800 || etat.r.height !== 380) throw new Error('carte pas en plein écran : ' + JSON.stringify(etat.r));
      if (etat.panneau !== 'none') throw new Error('panneau Outils ouvert d’office');
      if (await visible(p, 'button[data-act="br-suivre"]')) await clic(p, 'button[data-act="br-suivre"]');
      const proche = (u, v) => Math.abs(u[0] - v[0]) < 0.01 && Math.abs(u[1] - v[1]) < 0.01;
      if (!proche(avant, pay) || !proche(avant, apres)) throw new Error('centre perdu : ' + JSON.stringify([avant, pay, apres]));
      await clic(p, '.br-sortie'); await p.waitForTimeout(300);
      if (await visible(p, '.br-sortie') || !(await visible(p, '#br-plein'))) throw new Error('Retour ne réaffiche pas la séance');
      if (await visible(p, '[data-act="br-zoom"]') || !(await visible(p, '[data-act="br-recadrer"]'))) throw new Error('commandes incorrectes après Retour');
    });
    await etape('Direct : un dessin de Katana arrive, puis le droit de dessiner est retiré', async () => {
      await p.evaluate(() => window.FAUX_DIRECT({ type: 'trait', membre_id: 6, donnees: { o: 'stylo', c: '#2F80ED', e: 8, p: [[0.05, 0.05], [0.95, 0.05]] } }));
      await p.waitForTimeout(300);
      await p.evaluate(() => { window.FAUSSE_BASE.briefing_seances[0].dessin_invites = false; window.FAUX_DIRECT({ type: 'dessin', membre_id: 6, donnees: { invites: false } }); });
      await p.waitForTimeout(400);
      const t = await zone(p); contient(t, ['L’administration a retiré le droit de dessiner']);
      if (await visible(p, 'button[data-act="br-outil"][data-o="stylo"]')) throw new Error('outils encore là');
      await cap(p, 'briefing-7-droit-retire');
    });
    await etape('Faux 2 bouge la carte : « Revenir à la vue de l’hôte », puis retour', async () => {
      await p.evaluate(() => window.FAUX_DIRECT({ type: 'vue', membre_id: 6, donnees: { x: 0.25, y: 0.25, z: 3 } })); await p.waitForTimeout(300);
      await pincer(p, 35);
      if (!(await visible(p, 'button[data-act="br-suivre"]'))) throw new Error('bouton absent');
      await clic(p, 'button[data-act="br-suivre"]');
      if (await visible(p, 'button[data-act="br-suivre"]')) throw new Error('bouton encore là');
    });
    await etape('Réglage du micro avant l’appel sur téléphone', async () => {
      await p.setViewportSize({ width: 320, height: 800 });
      await clic(p, '[data-act="br-mode"]');
      if (await p.$eval('#modal-b', el => el.scrollWidth > el.clientWidth)) throw new Error('débordement du réglage');
      await p.waitForSelector('#toast', { state: 'hidden', timeout: 5000 });
      await cap(p, 'modes-telephone');
      await p.check('[name="br-mode"][value="16"]');
      await bouton(p, 'Appliquer');
      await p.setViewportSize(TELEPHONE.viewport);
    });
    await etape('Voix de Faux 2 : micro coupé à l’arrivée, l’ouvrir', async () => {
      await clic(p, 'button[data-act="br-voix"]'); await p.waitForTimeout(500);
      await commandesPortrait(p, false);
      if (!(await visible(p, '[aria-label="Ouvrir le micro"]'))) throw new Error('micro coupé absent');
      if (await p.evaluate(() => window.FAUX_VOIX.micro)) throw new Error('micro ouvert d’office');
      await clic(p, 'button[data-act="br-micro"]');
      if (!(await p.evaluate(() => window.FAUX_VOIX.micro))) throw new Error('micro pas ouvert');
      if (await p.evaluate(() => window.FAUX_VOIX.debit) !== 16000) throw new Error('standard ignoré');
      await clic(p, '[data-act="br-mode"]');
      await p.setViewportSize({ width: 320, height: 800 });
      if (await p.$eval('#modal-b', el => el.scrollWidth > el.clientWidth)) throw new Error('débordement du compteur');
      await cap(p, 'compteur-telephone');
      await p.setViewportSize(TELEPHONE.viewport);
      await p.check('[name="br-mode"][value="32"]');
      await bouton(p, 'Appliquer');
      if (!await p.evaluate(() => window.FAUX_VOIX.micro && window.FAUX_VOIX.debit === 32000 && window.FAUX_VOIX.connecte))
        throw new Error('changement en cours de voix');
      await clic(p, '[data-act="br-mode"]');
      await p.check('[name="br-mode"][value="12"]');
      await p.evaluate(() => { window.FAUX_VOIX.refus = true; });
      await bouton(p, 'Appliquer');
      if (!await visible(p, '#modal') || !await p.evaluate(() => window.FAUX_VOIX.debit === 32000 && window.FAUX_VOIX.micro))
        throw new Error('échec de publication non signalé');
      await p.evaluate(() => { window.FAUX_VOIX.refus = false; });
      await bouton(p, 'Annuler');
      await p.tap('[aria-label="Couper le micro"]', { timeout: 5000 });
      await p.waitForSelector('[aria-label="Ouvrir le micro"]', { timeout: 5000 });
      if (await p.evaluate(() => window.FAUX_VOIX.micro)) throw new Error('micro invité toujours ouvert');
    });
    await etape('Changer à micro coupé, rouvrir puis retrouver le choix après rechargement', async () => {
      await clic(p, '[data-act="br-mode"]');
      if (await p.inputValue('[name="br-mode"]:checked') !== '32') throw new Error('choix perdu après un échec');
      await p.check('[name="br-mode"][value="16"]');
      await bouton(p, 'Appliquer');
      if (await p.evaluate(() => window.FAUX_VOIX.micro)) throw new Error('réouverture involontaire');
      await clic(p, '[data-act="br-micro"]');
      if (await p.evaluate(() => window.FAUX_VOIX.debit) !== 16000) throw new Error('débit après coupure');
      await p.reload(); await p.waitForSelector('[data-act="br-mode"]', { timeout: 5000 });
      await clic(p, '[data-act="br-mode"]');
      if (await p.inputValue('[name="br-mode"]:checked') !== '16') throw new Error('choix oublié');
      await bouton(p, 'Annuler');
    });
    await fermer(c, p);

    // ---------- Faux 3 (spectateur), téléphone, voix pas encore configurée ----------
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 3, false));
    await aller(p, '#briefing-1');
    await etape('Faux 3 : spectateur, pas d’outils de dessin, « Écouter la voix »', async () => {
      const t = await zone(p); contient(t, ['Spectateur', 'Écouter la voix']);
      if (await p.$('button[data-act="br-outil"]')) throw new Error('outils affichés');
      if (await p.$('[data-act="br-mode"]')) throw new Error('réglage micro en écoute seule');
    });
    await etape('Voix pas encore configurée : message clair', async () => {
      await clic(p, 'button[data-act="br-voix"]'); await p.waitForTimeout(500);
      contient(await toastTxt(p), ['La voix n’est pas encore configurée']);
      contient(await zone(p), ['Écouter la voix']);
      await cap(p, 'briefing-8-spectateur');
    });
    await fermer(c, p);

    ({ c, p } = await fenetre(TELEPHONE, 'membre', 3, true));
    await aller(p, '#briefing-1');
    await etape('Écoute seule : compteur, durée, données indisponibles et nouvel appel', async () => {
      await p.evaluate(() => { window.FAUX_ROLE_VOIX = 'ecoute'; });
      await clic(p, '[data-act="br-voix"]');
      await p.evaluate(() => window.FAUX_VOIX.events.TrackSubscribed({
        kind: 'audio', attach: () => document.createElement('audio'), detach: () => {},
        getRTCStatsReport: async () => { throw new Error('Statistiques absentes'); }
      }));
      await p.clock.setFixedTime(new Date('2026-12-14T15:05:12Z'));
      await clic(p, '[data-act="br-mode"]');
      contient(await p.textContent('#br-stats'), ['00:05:12', 'Mesure indisponible']);
      if (await p.$('[name="br-mode"]')) throw new Error('réglage du micro proposé en écoute');
      await bouton(p, 'Fermer');
      await clic(p, '[data-act="br-voix-quitter"]');
      await clic(p, '[data-act="br-voix"]');
      await clic(p, '[data-act="br-mode"]');
      contient(await p.textContent('#br-stats'), ['00:00:00', 'En attente de données audio']);
      await p.evaluate(() => window.FAUX_VOIX.events.Disconnected());
      if (await visible(p, '#modal')) throw new Error('compteur visible après déconnexion');
    });
    await fermer(c, p);

    // ---------- Katana : tracer les phases (migration 0046) ----------
    ({ c, p } = await fenetre(ORDINATEUR, 'admin', 6));
    await aller(p, '#briefing');
    await p.evaluate(() => {
      window.FAUX_FONDS = 0;
      const original = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      Object.defineProperty(HTMLImageElement.prototype, 'src', { ...original, set(url) {
        if (this.crossOrigin === 'anonymous' && url.startsWith('data:image/png')) window.FAUX_FONDS++;
        original.set.call(this, url);
      } });
    });
    await clic(p, 'a[href="#briefing-cartes"]');
    const carteId = 400;
    await etape('Traceur : accès depuis Cartes et phases', async () => {
      if (!(await visible(p, 'a[href="#briefing-t' + carteId + '"]'))) throw new Error('bouton absent');
      await clic(p, 'a[href="#briefing-t' + carteId + '"]'); await p.waitForTimeout(800);
      if (!(await visible(p, '#tq-scene .br-credit'))) throw new Error('crédit absent');
      contient(await zone(p), ['Tracer les phases — TFH - Essai', 'Poser la capture de la phase', '0 zone', '0 repère']);
      if ((await p.inputValue('#tq-nom')) !== 'Phase A') throw new Error('nom proposé : ' + (await p.inputValue('#tq-nom')));
    });
    const tqScene = () => p.$eval('#tq-cv', e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const tqPixel = (x, y) => p.evaluate(([x, y]) => { const cv = document.getElementById('tq-cv'), r = cv.getBoundingClientRect(), k = cv.width / r.width; return [...cv.getContext('2d').getImageData(Math.round((x - r.left) * k), Math.round((y - r.top) * k), 1, 1).data]; }, [x, y]);
    await etape('Traceur : capture de référence posée en transparence puis déplacée', async () => {
      const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 225; const x = c.getContext('2d'); x.fillStyle = '#ff00ff'; x.fillRect(0, 0, 300, 225); return c.toDataURL('image/png').split(',')[1]; });
      await p.setInputFiles('#tq-ref', { name: 'phase-a.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.waitForTimeout(500);
      const R = await tqScene(); const avant = await tqPixel(R.x + R.w / 2, R.y + R.h / 2);
      if (!(avant[0] > 120 && avant[2] > 120 && avant[1] < 100)) throw new Error('capture non visible : ' + avant);
      const r0 = await p.evaluate(() => [window.TQ_REF_X = null]);
      await glisser(p, [[R.x + R.w / 2, R.y + R.h / 2], [R.x + R.w / 2 + 40, R.y + R.h / 2 + 10]]);
      contient(await zone(p), ['Transparence', 'Retirer la capture']);
    });
    await etape('Traceur : zone verte de 4 coins fermée en touchant le premier point', async () => {
      await clic(p, 'button[data-act="tq-outil"][data-o="zone"]');
      await clic(p, 'button[data-act="tq-zt"][data-t="verte"]');
      const R = await tqScene();
      const pts = [[0.2, 0.2], [0.5, 0.2], [0.5, 0.6], [0.2, 0.6]];
      for (const q of pts) { await p.mouse.click(R.x + R.w * q[0], R.y + R.h * q[1]); await p.waitForTimeout(120); }
      contient(await zone(p), ['4 points', 'Fermer la zone']);
      await p.mouse.click(R.x + R.w * 0.2, R.y + R.h * 0.2); await p.waitForTimeout(300);
      contient(await zone(p), ['1 zone']);
    });
    await etape('Traceur : un glissé avec l’outil Zone déplace la carte sans poser de point', async () => {
      const R = await tqScene();
      await glisser(p, [[R.x + R.w * 0.8, R.y + R.h * 0.8], [R.x + R.w * 0.7, R.y + R.h * 0.7]]);
      contient(await zone(p), ['Touche le premier coin']);
      await clic(p, 'button[data-act="tq-recadrer"]');
    });
    await etape('Traceur : zone rouge (bouton « Fermer la zone »), lettres D1 puis D2', async () => {
      await clic(p, 'button[data-act="tq-zt"][data-t="rouge"]');
      const R = await tqScene();
      for (const q of [[0.6, 0.2], [0.85, 0.2], [0.85, 0.6]]) { await p.mouse.click(R.x + R.w * q[0], R.y + R.h * q[1]); await p.waitForTimeout(120); }
      await clic(p, 'button[data-act="tq-zone-fermer"]');
      await clic(p, 'button[data-act="tq-outil"][data-o="repere"]');
      await p.fill('#tq-mn', 'D1');
      const R2 = await tqScene();
      await p.mouse.click(R2.x + R2.w * 0.35, R2.y + R2.h * 0.4); await p.waitForTimeout(200);
      if ((await p.inputValue('#tq-mn')) !== 'D2') throw new Error('lettre suivante : ' + (await p.inputValue('#tq-mn')));
      await p.mouse.click(R2.x + R2.w * 0.7, R2.y + R2.h * 0.35); await p.waitForTimeout(200);
      contient(await zone(p), ['2 zones', '2 repères']);
      await cap(p, 'briefing-9-traceur');
    });
    await etape('Traceur : la gomme retire un repère, « Annuler » le remet', async () => {
      await clic(p, 'button[data-act="tq-outil"][data-o="gomme"]');
      const R = await tqScene();
      await p.mouse.click(R.x + R.w * 0.7, R.y + R.h * 0.35); await p.waitForTimeout(200);
      contient(await zone(p), ['1 repère']);
      await clic(p, 'button[data-act="tq-annuler"]');
      contient(await zone(p), ['2 repères']);
    });
    await etape('Traceur : « Enregistrer » garde la phase A (2 zones, 2 repères)', async () => {
      await clic(p, 'button[data-act="tq-enregistrer"]'); await p.waitForTimeout(400);
      const k = await p.evaluate(() => window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400));
      if (k.length !== 1 || k[0].nom !== 'Phase A' || k[0].donnees.z.length !== 2 || k[0].donnees.m.map(m => m.n).join() !== 'D1,D2') throw new Error(JSON.stringify(k));
      if (k[0].donnees.z[0].t !== 'verte' || k[0].donnees.z[1].t !== 'rouge') throw new Error('types : ' + k[0].donnees.z.map(z => z.t));
      contient(await toastTxt(p), ['Phase « Phase A » enregistrée']);
      contient(await zone(p), ['Enregistré ✓']);
    });
    await etape('Traceur : « Dupliquer » prépare la phase B avec les mêmes tracés', async () => {
      await clic(p, 'button[data-act="tq-dupliquer"]');
      if ((await p.inputValue('#tq-nom')) !== 'Phase B') throw new Error('nom : ' + (await p.inputValue('#tq-nom')));
      await clic(p, 'button[data-act="tq-enregistrer"]'); await p.waitForTimeout(400);
      const k = await p.evaluate(() => window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400).map(x => x.nom + ':' + x.donnees.z.length));
      if (k.join() !== 'Phase A:2,Phase B:2') throw new Error(k.join());
    });
    await etape('Traceur : changer de phase avec des changements non enregistrés demande confirmation', async () => {
      await p.fill('#tq-nom', 'Phase B bis');
      const idA = await p.evaluate(() => String(window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400)[0].id));
      await p.selectOption('#tq-phase', idA); await p.waitForTimeout(300);
      contient((await p.textContent('#modal-b')), ['changements non enregistrés']);
      await bouton(p, 'Abandonner les changements');
      if ((await p.inputValue('#tq-nom')) !== 'Phase A') throw new Error('phase ouverte : ' + (await p.inputValue('#tq-nom')));
    });
    await etape('Traceur : ajout manuel sur une ancienne phase personnalisée', async () => {
      await p.evaluate(d => {
        window.FAUSSE_BASE.briefing_calques.push(
          { id: 9001, carte_id: 400, nom: 'Phase C', ordre: 3, donnees: { src: 'tfh', m: [{ t: 'tfh', i: 'supply', x: .5, y: .5, c: '#FFFFFF', r: 45 },
            { t: 'tfh', i: 'pose_artillerie', x: .7, y: .5, c: '#FFFFFF', n: 'Canon', r: 90 }], v: [{ s: 'attaque', n: 'Bus', cd: 40 }] } },
          { id: 9002, carte_id: 400, nom: 'Exemple fictif', ordre: 4, donnees: d });
      }, require('../../outils/exemple-phase-dfmm.json').donnees);
      await hash(p, '#briefing-cartes');
      await hash(p, '#briefing-t400');
      await p.selectOption('#tq-phase', '9002');
      await clic(p, '[data-act="tq-outil"][data-o="repere"]');
      await clic(p, '[data-act="tq-mt"][data-t="ravitaillement"]');
      await p.fill('#tq-libelle', 'Dépôt');
      const R = await tqScene();
      await p.mouse.click(R.x + R.w * .4, R.y + R.h * .4);
      await clic(p, '[data-act="tq-enregistrer"]');
      const d = await p.evaluate(() => window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400)[3].donnees);
      if (d.m[5].i !== 'ravitaillement' || d.m[5].n !== 'Dépôt' || d.v.length !== 2) throw Error('repère ou véhicules absents');
    });
    // Séance : Katana affiche la phase A, les participants la voient.
    await hash(p, '#briefing'); await p.waitForTimeout(300);
    if (!(await p.evaluate(() => window.FAUSSE_BASE.briefing_seances[0].statut === 'ouverte'))) throw new Error('séance fermée');
    await hash(p, '#briefing-1'); await p.waitForTimeout(700);
    await etape('Couches locales : ravitaillement interactif et véhicules par camp', async () => {
      await p.selectOption('#br-phase-s', await p.evaluate(() => String(window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400)[2].id)));
      await p.waitForSelector('#br-couches summary:has-text("Phase C")');
      await clic(p, '[data-act="br-recadrer"]');
      await clic(p, '[data-act="br-outil"][data-o="main"]');
      const R = await scene(p), x = R.x + R.w / 2, y = R.y + R.h / 2;
      await p.mouse.click(x, y);
      contient(await toastTxt(p), ['Ravitaillement']);
      const canon = x + .2 * Math.min(R.w, R.h * 4 / 3);
      await p.mouse.click(canon, y);
      contient(await toastTxt(p), ['Canon', '90°']);
      const couleur = await pixel(p, canon, y);
      const avant = await pixel(p, x, y);
      await clic(p, '#br-couches summary');
      contient(await p.innerText('#br-couches'), ['Bus · 40 s']);
      await clic(p, '#br-couches input[value="contours"]');
      if (!await p.isChecked('#br-couches input[value="zones"]')) throw Error('zones masquées avec les frontières');
      await clic(p, '#br-couches input[value="attaque"]');
      absent(await p.innerText('#br-couches'), ['Bus']);
      await clic(p, '#br-couches input[value="ravitaillement"]');
      if (avant.join() === (await pixel(p, x, y)).join()) throw Error('repère encore visible');
      await clic(p, '#br-couches input[value="autres"]');
      if (couleur.join() === (await pixel(p, canon, y)).join()) throw Error('artillerie inchangée');
      await clic(p, '#br-couches button');
      if (avant.join() !== (await pixel(p, x, y)).join()) throw Error('repère absent');
      await cap(p, 'couches-bureau');
    });
    await etape('Salle : l’hôte choisit la phase affichée', async () => {
      contient(await zone(p), ['Phase']);
      const idA = await p.evaluate(() => String(window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400)[0].id));
      const avant = await p.evaluate(() => window.APPELS.filter(([n]) => n === 'briefing_seance').length);
      await p.selectOption('#br-phase-s', idA); await p.waitForTimeout(700);
      const apres = await p.evaluate(() => window.APPELS.filter(([n]) => n === 'briefing_seance').length);
      if (apres !== avant + 1) throw new Error('double lecture de phase');
      const s = await p.evaluate(() => window.FAUSSE_BASE.briefing_seances[0].calque_id);
      if (String(s) !== idA) throw new Error('phase de la séance : ' + s);
      const f = await flux(p); if (f[f.length - 1] !== 'calque') throw new Error(f.join());
      await clic(p, 'button[data-act="br-recadrer"]');
      const R = await scene(p), px = await pixel(p, R.x + R.w * 0.5, R.y + R.h * 0.5);
      if (!px) throw new Error('pixel');
      if (await p.evaluate(() => window.FAUX_FONDS) !== 1) throw new Error('fond rechargé entre traceur et salle');
      await cap(p, 'briefing-10-phase-hote');
    });
    await fermer(c, p);
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 3));
    await aller(p, '#briefing-1'); await p.waitForTimeout(600);
    await etape('Spectateur : voit la phase A choisie par Katana', async () => {
      const k = await p.evaluate(() => (window.FAUX_SEANCE_LUE || {}).calque && window.FAUX_SEANCE_LUE.calque.nom);
      if (k !== 'Phase A') throw new Error('phase reçue : ' + k);
      if (await visible(p, '#br-phase-s')) throw new Error('le spectateur ne choisit pas la phase');
      await cap(p, 'briefing-11-phase-spectateur');
      await clic(p, '#br-couches summary');
      for (const width of [320, 380, 1280]) {
        await p.setViewportSize({ width, height: 800 });
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error('débordement ' + width);
        if (width === 380) await cap(p, 'couches-mobile');
      }
      await p.setViewportSize(TELEPHONE.viewport);
      await clic(p, '#br-couches button');
      if (await p.locator('#br-couches input:checked').count()) throw Error('couches encore actives');
      await clic(p, '#br-couches summary');
    });
    await etape('Direct stable : 40 contrôles dont 10 lectures complètes', async () => {
      const stats = await p.evaluate(async () => {
        const debut = window.APPELS.length;
        for (let i = 0; i < 40; i++) await window.FAUX_TOUR();
        const suite = window.APPELS.slice(debut);
        return ['briefing_role', 'briefing_seance'].map(n => suite.filter(([f]) => f === n).length);
      });
      if (stats.join() !== '30,10') throw new Error('contrôles : ' + stats);
    });
    await etape('Direct interrompu : relecture de secours puis rattrapage à la reconnexion', async () => {
      const n = await p.evaluate(async () => {
        const debut = window.APPELS.length;
        window.FAUX_STATUT('CHANNEL_ERROR');
        await window.FAUX_TOUR();
        window.FAUX_STATUT('SUBSCRIBED');
        return window.APPELS.slice(debut).filter(([f]) => f === 'briefing_seance').length;
      });
      if (n !== 2) throw new Error('lectures de secours : ' + n);
    });
    await etape('Spectateur : la phase change en direct quand Katana en choisit une autre', async () => {
      const idB = await p.evaluate(() => window.FAUSSE_BASE.briefing_calques.filter(k => k.carte_id === 400)[1].id);
      await p.evaluate(id => { window.FAUSSE_BASE.briefing_seances[0].calque_id = id; window.FAUX_DIRECT({ seance_id: 1, membre_id: 6, type: 'calque', donnees: { calque_id: id } }); }, idB);
      await p.waitForTimeout(600);
      const k = await p.evaluate(() => (window.FAUX_SEANCE_LUE || {}).calque && window.FAUX_SEANCE_LUE.calque.nom);
      if (k !== 'Phase B') throw new Error('phase reçue : ' + k);
    });
    await etape('Phase reçue pendant une relecture lente et retrait des droits', async () => {
      await p.evaluate(() => {
        window.FAUX_RETARD = new Promise(resolve => { window.FAUX_LIBERER = resolve; });
        window.FAUX_STATUT('SUBSCRIBED');
      });
      await p.evaluate(() => {
        window.FAUSSE_BASE.briefing_seances[0].calque_id = null;
        window.FAUX_DIRECT({ type: 'calque', donnees: { calque_id: null } });
      });
      await p.waitForTimeout(100);
      await p.evaluate(() => { window.FAUX_RETARD = null; window.FAUX_LIBERER(); });
      await p.waitForFunction(() => window.FAUX_SEANCE_LUE.calque === null, null, { timeout: 3000 });
      await p.evaluate(async () => {
        const s = window.FAUSSE_BASE.briefing_seances[0];
        s.statut = 'fermee';
        await window.FAUX_TOUR();
        s.statut = 'ouverte';
      });
      contient(await p.textContent('#br-msg'), ['réservée aux invités']);
    });
    await fermer(c, p);
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 2));
    await aller(p, '#briefing-t' + carteId);
    await etape('Membre : le traceur lui est fermé', async () => { contient(await zone(p), ['réservé à l’administration']); });
    await fermer(c, p);

    // ---------- Faux 4 (non invité) ----------
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 4));
    await aller(p, '#briefing');
    await etape('Faux 4 (non invité) : aucune séance, pas de carte dans Discussions', async () => {
      contient(await zone(p), ['Aucune séance ouverte pour toi']);
      await aller(p, '#discussions');
      if (await visible(p, '#di-zone a[href="#briefing"]')) throw new Error('carte visible');
    });
    await aller(p, '#briefing-1');
    await etape('Faux 4 : adresse directe refusée', async () => { contient(await p.textContent('#br-msg'), ['réservée aux invités']); });
    await fermer(c, p);

    // ---------- Katana : fermer la séance ----------
    ({ c, p } = await fenetre(ORDINATEUR, 'admin', 6));
    await aller(p, '#briefing');
    await etape('Katana : fermer la séance efface ses dessins', async () => {
      await clic(p, 'button[data-act="br-fermer"]'); await bouton(p, 'Fermer la séance');
      const f = await flux(p); if (f.length) throw new Error(f.join());
      contient(await zone(p), ['Fermée', 'Rouvrir', 'Supprimer']);
    });
    await etape('Recherche rapide : « briefing » trouve la salle', async () => {
      await p.keyboard.press('Control+k'); await p.waitForTimeout(200); await p.fill('#cherche-q', 'briefing'); await p.waitForTimeout(300);
      contient(await p.textContent('#cherche-res'), ['Salle de briefing']);
      await p.fill('#cherche-q', 'cyclone'); await p.waitForTimeout(300);
      contient(await p.textContent('#cherche-res'), ['Cartes et phases']);
    });
    await fermer(c, p);
  } catch (e) { echecs++; console.log('ARRÊT : ' + e.message); }
  await b.close(); srv.close();
  const err = erreurs.filter(e => !/Failed to load resource|favicon/.test(e));
  if (err.length) { echecs++; console.log('ERREURS DE LA PAGE :\n' + err.join('\n')); }
  console.log((echecs ? 'ÉCHEC' : 'RÉUSSI') + ' : ' + (n - Math.min(echecs, n)) + ' étape(s) sur ' + n + '. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

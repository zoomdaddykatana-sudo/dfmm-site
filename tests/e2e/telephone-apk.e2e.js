// Essai de bout en bout de l'écran « Mon téléphone » de l'application Android (sessions 9 et 11 du projet APPDROID).
// Un faux Capacitor imite le module natif « DfmmTelephone » (app-android/natif/TelephonePlugin.java) : valeurs lues,
// regroupement des fréquences, RAM annoncée, copie ; ancien APK sans le module ; lecture en échec ; site sans l'écran.
// Sans APK construit, version-appli.json et donnees-embarquees.json manquent (404 attendus, ignorés).
// Lancer : node tests/e2e/telephone-apk.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-telephone-apk-')), WWW = path.join(ICI, 'www');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !/\/(\.git|tests|docs|supabase|outils|app-android|node_modules)(\/|$)/.test(s.slice(SITE.length)) });
const PARAMS = {}; const dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)\)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [] };
// Outil « Mon téléphone » (session 11) : quelques puces et les exigences de la migration 0065, réglages de la migration 0066.
const pu = (id, nom, codes, coeurs, gpu, note) => ({ id, nom, codes, coeurs, gpu, arm64: true, note_soc: note, nature_note: 'estimation', confiance_note: 'D' });
base.tel_puces = [pu('QC-SD450', 'Snapdragon 450', ['SDM450'], '8xA53@1.8', 'Adreno 506', 15), pu('QC-SD865', 'Snapdragon 865', ['SM8250'], '1xA77@2.84+3xA77@2.42+4xA55@1.8', 'Adreno 650', 60),
  pu('QC-SD865P', 'Snapdragon 865+', ['SM8250-AB'], '1xA77@3.1+3xA77@2.42+4xA55@1.8', 'Adreno 650', 60), pu('QC-SD870', 'Snapdragon 870', ['SM8250-AC'], '1xA77@3.2+3xA77@2.42+4xA55@1.8', 'Adreno 650', 61)];
base.tel_exigences = [['android_version', 'minimum', '7.1'], ['android_version', 'recommended', '10'], ['ram_physical', 'minimum', '3'], ['ram_physical', 'recommended', '8'],
  ['storage_free', 'minimum', '7'], ['soc_reference', 'minimum', 'QC-SD450'], ['soc_reference', 'recommended', 'QC-SD865'], ['min_sdk_apk', 'technique', '24'], ['abi', 'technique', 'arm64-v8a']]
  .map(([type, niveau, valeur]) => ({ type, niveau, valeur, statut: 'retenu' }));
base.tel_reglages = [{ id: 'P06', categorie: 'Confortable', profil: 'fluidite', qualite: 'Standard', frequence: 'Haut, ou 90 FPS si proposé (non grisé)', autres: 'Profondeur de champ désactivée', verifie: true },
  { id: 'P07', categorie: 'Confortable', profil: 'equilibre', qualite: 'HD', frequence: 'Moyen ou Haut', autres: 'Anti-aliasing activé', verifie: true },
  { id: 'P03', categorie: 'Jouable', profil: 'fluidite', qualite: 'Lisse', frequence: 'Moyen', autres: null, verifie: true }];
base.membres.push({ id: 1, user_id: 'admin-faux', matricule: 99001, nom_gamer: 'Faux Joueur', statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
base.periodes.push({ id: 101, membre_id: 1, debut: '2026-11-17T21:00:00Z', fin: null });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);
const PORT = 8784, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); }); });
// Faux Capacitor (window.Capacitor.nativePromise et PluginHeaders, comme native-bridge.js et JSExport.java).
function fauxCapacitor(o) {
  window.FAUX_TEL = { appels: 0 };
  window.Capacitor = {
    PluginHeaders: o.module ? [{ name: 'DfmmTelephone', methods: [{ name: 'lire', rtype: 'promise' }] }] : [],
    nativePromise: async (plugin, m) => {
      if (plugin !== 'DfmmTelephone' || !o.module) throw new Error('module absent');
      window.FAUX_TEL.appels++;
      if (o.echec && window.FAUX_TEL.appels === 1) throw new Error('module en panne');
      return { fabricant: 'Xiaomi', marque: 'POCO', modele: 'POCO F2 Pro', appareil: 'lmi', android: '12', sdk: 31, socFabricant: 'QTI', socModele: 'SM8250',
        hardware: 'qcom', carte: 'kona', plateforme: 'kona', chipname: '', cpuinfo: '', abis: ['arm64-v8a', 'armeabi-v7a'], coeurs: 8,
        frequences: [1804800, 1804800, 1804800, 1804800, 2419200, 2419200, 2419200, 2841600], ramTotale: 7999999000, ramDisponible: 3221225472, androidGo: false,
        glesVersion: '3.2', stockageTotal: 256e9, stockageLibre: o.libre || 41.5e9, vulkan: '1.1', ecranLargeur: 1080, ecranHauteur: 2400, ecranDpi: 440, ecranHz: 60, ecranHzMax: 120,
        gpu: 'Adreno (TM) 650', gpuFabricant: 'Qualcomm', gpuVersion: 'OpenGL ES 3.2 V@0502.0',
        ...(o.jeu ? { jeuInstalle: true, jeuPaquet: 'com.proxima.dfm', jeuVersion: '1.202.37108.5301' } : o.jeu === false ? { jeuInstalle: false } : {}) };
    },
    addListener: () => ({ remove: async () => {} })
  };
}

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  async function telephone(ua, opts) {
    const c = await b.newContext({ viewport: { width: 380, height: 800 }, isMobile: true, hasTouch: true, userAgent: ua });
    await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL0.slice(0, -1) });
    if (opts && opts.visiteur) await c.addInitScript(() => localStorage.setItem('faux-visiteur', '1')); else await c.addInitScript(() => localStorage.setItem('faux-membre', '1'));
    if (opts) await c.addInitScript(fauxCapacitor, opts);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-20T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const UA = 'Mozilla/5.0 (Linux; Android 12) Chrome/131.0 Mobile Safari/537.36 DFMMAndroid/400';
  try {
    const { c, p } = await telephone(UA, { module: true });
    await etape('Mon compte dans l’application : bouton « Mon téléphone »', async () => {
      await p.goto(URL0 + '#compte'); await p.waitForSelector('.cm-appli a[href="#telephone"]');
      await p.click('.cm-appli a[href="#telephone"]');
      await p.waitForSelector('#tel-zone .tel-res');
    });
    await etape('Note et conseils : Snapdragon 865 reconnu, 60/100, « Confortable », réglages du jeu', async () => {
      const t = await p.textContent('#tel-zone');
      for (const x of ['Confortable', '60/100', 'Snapdragon 865', 'nom de la puce', 'pas une mesure', 'Fluidité', 'Équilibre', 'Standard', '90 FPS si proposé', 'Wikipedia', 'Rien n’est envoyé ni gardé'])
        if (!t.includes(x)) throw new Error('absent : ' + x);
      if (/Snapdragon 865\+|Snapdragon 870/.test(t)) throw new Error('variante non départagée');
      if (await p.isVisible('#tel-zone details .tel-liste')) throw new Error('valeurs dépliées');
      await cap(p, 'telephone-0-note');
      await p.click('#tel-zone details summary');
    });
    await etape('Valeurs lues : puce, fréquences regroupées, RAM annoncée, stockage, écran, puce graphique', async () => {
      const t = await p.textContent('#tel-zone');
      for (const x of ['QTI SM8250', 'kona', '1 × 2,84 GHz + 3 × 2,42 GHz + 4 × 1,8 GHz', '7,45 Go (environ 8 Go annoncés)', '41,5 Go', '256 Go', '1080 × 2400 pixels', '60 Hz (jusqu’à 120 Hz)', 'Adreno (TM) 650', '1.1', 'Android Go', 'non lu'])
        if (!t.includes(x)) throw new Error('absent : ' + x);
      if (await p.evaluate(() => window.FAUX_TEL.appels) !== 1) throw new Error('lecture répétée');
      await cap(p, 'telephone-1-valeurs');
    });
    await etape('« Copier les valeurs » : texte complet dans le presse-papiers', async () => {
      await p.click('[data-act="tel-copier"]');
      await p.waitForFunction(async () => /SM8250/.test(await navigator.clipboard.readText()));
      const t = await p.evaluate(() => navigator.clipboard.readText());
      if (!/^Mon téléphone \(application DFMM\)\nRésultat · Confortable · note 60\/100 · Snapdragon 865\nJeu déjà installé : non\nAppareil · Fabricant : Xiaomi/.test(t) || !/Écran · Densité : 440 dpi/.test(t)) throw new Error(t.slice(0, 200));
    });
    await etape('« Relire » : nouvelle lecture du téléphone', async () => {
      await p.click('[data-act="tel-relire"]');
      await p.waitForFunction(() => window.FAUX_TEL.appels === 2);
      await p.waitForSelector('#tel-zone .tel-res');
    });
    await etape('Hors connexion : note calculée avec la copie des tables gardée sur l’appareil', async () => {
      await p.evaluate(() => localStorage.setItem('faux-hors-ligne', '1'));
      await p.reload(); await p.waitForSelector('#tel-zone .tel-res');
      const t = await p.textContent('#tel-zone');
      if (!t.includes('60/100') || !/Données de l’outil du \d\d\/12\/2026/.test(t)) throw new Error(t.slice(0, 300));
      await p.evaluate(() => localStorage.removeItem('faux-hors-ligne'));
    });
    await etape('Recherche : « Mon téléphone » proposé dans l’application', async () => {
      await p.evaluate(() => { location.hash = '#accueil'; });
      await p.keyboard.press('Control+K'); await p.fill('#cherche-q', 'telephone processeur');
      await p.waitForFunction(() => /Mon téléphone/.test(document.querySelector('#cherche-res').textContent));
    });
    await c.close();

    const tv = await telephone(UA, { module: true, visiteur: true, libre: 4.3e9 });
    await etape('Visiteur sans compte dans l’application : « Tester mon téléphone » sur l’accueil', async () => {
      await tv.p.goto(URL0 + '#accueil'); await tv.p.waitForSelector('#tel-accueil a[href="#telephone"]', { state: 'visible' });
      if (await tv.p.locator('a[href="#admin"]:visible').count()) throw new Error('connecté');
      await cap(tv.p, 'telephone-3-accueil-visiteur');
      await tv.p.click('#tel-accueil a[href="#telephone"]'); await tv.p.waitForSelector('#tel-zone .tel-res');
    });
    await etape('Stockage plein : « Incompatible » ; case « déjà installé » cochée : place du jeu non demandée, gardée sur l’appareil', async () => {
      let t = await tv.p.textContent('#tel-zone');
      if (!t.includes('Incompatible') || !t.includes('libérez de la place')) throw new Error('avant : ' + t.slice(0, 200));
      if (await tv.p.isChecked('#tel-jeu')) throw new Error('cochée par défaut');
      await tv.p.check('#tel-jeu');
      await tv.p.waitForFunction(() => /Confortable/.test(document.querySelector('#tel-zone .tel-res').textContent));
      t = await tv.p.textContent('#tel-zone');
      if (!t.includes('déjà installé : la place qu’il occupe n’est pas demandée') || t.includes('libérez de la place')) throw new Error('après : ' + t.slice(0, 300));
      await cap(tv.p, 'telephone-4-jeu-installe');
      await tv.p.reload(); await tv.p.waitForSelector('#tel-zone .tel-res');
      if (!(await tv.p.isChecked('#tel-jeu'))) throw new Error('réponse non gardée');
      await tv.p.click('[data-act="tel-copier"]');
      await tv.p.waitForFunction(async () => /Jeu déjà installé : oui/.test(await navigator.clipboard.readText()));
    });
    await tv.c.close();

    const tj = await telephone(UA, { module: true, visiteur: true, libre: 4.3e9, jeu: true });
    await etape('Jeu détecté automatiquement : ligne « installé », pas de case, stockage plein sans effet', async () => {
      await tj.p.goto(URL0 + '#telephone'); await tj.p.waitForSelector('#tel-zone .tel-res');
      const t = await tj.p.textContent('#tel-zone');
      if (!(await tj.p.isVisible('#tel-jeu-detecte')) || await tj.p.locator('#tel-jeu').count()) throw new Error('affichage');
      for (const x of ['Confortable', 'Delta Force Mobile est installé sur ce téléphone (version 1.202.37108.5301)', 'n’est pas demandée en plus', 'installé, version 1.202.37108.5301'])
        if (!t.includes(x)) throw new Error('absent : ' + x);
      if (t.includes('libérez de la place')) throw new Error('stockage encore exigé');
      await cap(tj.p, 'telephone-5-jeu-detecte');
      await tj.p.click('[data-act="tel-copier"]');
      await tj.p.waitForFunction(async () => /Jeu déjà installé : oui \(détecté\)\n[\s\S]*Jeu · Delta Force Mobile : installé, version/.test(await navigator.clipboard.readText()));
    });
    await tj.c.close();
    const tn = await telephone(UA, { module: true, visiteur: true, libre: 4.3e9, jeu: false });
    await etape('Jeu non trouvé : « non trouvé » et la case reste proposée', async () => {
      await tn.p.goto(URL0 + '#telephone'); await tn.p.waitForSelector('#tel-zone .tel-res');
      if (!(await tn.p.isVisible('#tel-jeu'))) throw new Error('case absente');
      if (!(await tn.p.textContent('#tel-zone')).includes('Incompatible')) throw new Error('catégorie');
      await tn.p.click('#tel-zone details summary');
      if (!(await tn.p.textContent('#tel-zone')).includes('non trouvé')) throw new Error('ligne Jeu');
    });
    await tn.c.close();

    const t2 = await telephone(UA, { module: true, echec: true });
    await etape('Lecture en échec : message et « Réessayer »', async () => {
      await t2.p.goto(URL0 + '#telephone'); await t2.p.waitForSelector('[data-act="tel-relire"]');
      if (!/Lecture impossible : module en panne/.test(await t2.p.textContent('#tel-zone'))) throw new Error('message absent');
      await t2.p.click('[data-act="tel-relire"]'); await t2.p.waitForSelector('#tel-zone .tel-res');
    });
    await t2.c.close();

    const t3 = await telephone(UA, { module: false });
    await etape('Ancien APK (sans le module) : « Télécharger l’application »', async () => {
      await t3.p.goto(URL0 + '#telephone'); await t3.p.waitForSelector('#tel-zone a[href*="DFMM-Community.apk"]');
      await cap(t3.p, 'telephone-2-ancien');
    });
    await t3.c.close();

    const t4 = await telephone('Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36', null);
    await etape('Site dans le navigateur : ni écran, ni bouton, ni recherche', async () => {
      await t4.p.goto(URL0 + '#telephone'); await t4.p.waitForSelector('[data-view="accueil"]:not([hidden])');
      if (await t4.p.isVisible('[data-view="telephone"]')) throw new Error('écran visible sur le site');
      await t4.p.goto(URL0 + '#compte'); await t4.p.waitForSelector('.cm-appli');
      if (await t4.p.locator('a[href="#telephone"]:visible').count()) throw new Error('bouton visible sur le site');
      await t4.p.goto(URL0 + '#accueil'); await t4.p.waitForSelector('[data-view="accueil"]:not([hidden])');
      if (await t4.p.isVisible('#tel-accueil')) throw new Error('encadré de l’outil visible sur le site');
      await t4.p.keyboard.press('Control+K'); await t4.p.fill('#cherche-q', 'telephone processeur'); await t4.p.waitForTimeout(300);
      if (/Mon téléphone/.test(await t4.p.textContent('#cherche-res'))) throw new Error('proposé par la recherche du site');
    });
    await t4.c.close();
  } finally {
    await b.close(); srv.close();
  }
  if (erreurs.length) { echecs++; console.log('ERREURS JS : ' + erreurs.join(' | ')); }
  console.log((n - echecs) + ' / ' + n + ' étapes réussies. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

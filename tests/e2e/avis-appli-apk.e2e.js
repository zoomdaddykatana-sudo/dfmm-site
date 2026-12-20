// Essai de bout en bout de l'écran « Test de l'application » (session 13 du projet APPDROID, test pilote) :
// bouton dans Mon compte, liste des points, brouillon gardé, envoi dans la messagerie (ecrire_a_katana) avec ou sans
// le résultat de « Mon téléphone », hors connexion, visiteur non connecté, site sans l'écran.
// Sans APK construit, version-appli.json et donnees-embarquees.json manquent (404 attendus, ignorés).
// Lancer : node tests/e2e/avis-appli-apk.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-avis-appli-apk-')), WWW = path.join(ICI, 'www');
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
const PORT = 8786, URL0 = 'http://localhost:' + PORT + '/';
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
        glesVersion: '3.2', stockageTotal: 256e9, stockageLibre: 41.5e9, vulkan: '1.1', ecranLargeur: 1080, ecranHauteur: 2400, ecranDpi: 440, ecranHz: 60, ecranHzMax: 120,
        gpu: 'Adreno (TM) 650', gpuFabricant: 'Qualcomm', gpuVersion: 'OpenGL ES 3.2 V@0502.0' };
    },
    addListener: () => ({ remove: async () => {} })
  };
}

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  async function telephone(ua, opts, membre = true) {
    const c = await b.newContext({ viewport: { width: 380, height: 800 }, isMobile: true, hasTouch: true, userAgent: ua });
    await c.addInitScript(m => localStorage.setItem(m ? 'faux-membre' : 'faux-visiteur', '1'), membre);
    if (opts) await c.addInitScript(fauxCapacitor, opts);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-20T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const envois = p => p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'ecrire_a_katana').map(a => a[1]));
  const UA = 'Mozilla/5.0 (Linux; Android 12) Chrome/131.0 Mobile Safari/537.36 DFMMAndroid/400';
  try {
    const { c, p } = await telephone(UA, { module: true });
    await etape('Mon compte dans l’application : bouton « Donner mon avis »', async () => {
      await p.goto(URL0 + '#compte'); await p.waitForSelector('.cm-appli a[href="#avis-appli"]');
      await p.click('.cm-appli a[href="#avis-appli"]');
      await p.waitForSelector('#avis-zone [data-act="avis-envoyer"]');
      if (await p.locator('#avis-zone select').count() !== 12) throw new Error('12 points attendus');
      if (await p.isChecked('#avis-tel')) throw new Error('case du téléphone cochée par défaut');
      await cap(p, 'avis-0-formulaire');
    });
    await etape('Aucune réponse : envoi refusé avec un message', async () => {
      await p.click('[data-act="avis-envoyer"]'); await p.waitForTimeout(200);
      if ((await envois(p)).length) throw new Error('envoi parti');
    });
    await etape('Brouillon : réponses remises après rechargement', async () => {
      await p.selectOption('#avis-install', 'oui'); await p.selectOption('#avis-bulle', 'non');
      await p.fill('#avis-txt', 'La bulle ne s’ouvre pas sur mon téléphone.');
      await p.reload(); await p.waitForSelector('#avis-zone .br-note');
      if (await p.inputValue('#avis-bulle') !== 'non' || !/bulle/.test(await p.inputValue('#avis-txt'))) throw new Error('réponses perdues');
    });
    await etape('Hors connexion : « Disponible quand vous serez connecté. », rien envoyé', async () => {
      await p.context().setOffline(true);
      await p.click('[data-act="avis-envoyer"]'); await p.waitForTimeout(200);
      await p.context().setOffline(false);
      if ((await envois(p)).length) throw new Error('envoi parti hors ligne');
    });
    await etape('Envoi sans le téléphone : compte rendu dans la messagerie, sans modèle ni puce', async () => {
      await p.click('[data-act="avis-envoyer"]'); await p.waitForSelector('#avis-zone .note');
      const e = await envois(p); if (e.length !== 1) throw new Error(e.length + ' envoi(s)');
      const t = e[0].p_texte;
      for (const x of ['[Test de l’application]', 'Application : ', '✔ Installation', '✘ Bulles de discussion', '– Notifications : pas essayé', 'Remarques : La bulle'])
        if (!t.includes(x)) throw new Error('absent : ' + x + ' dans ' + t);
      if (/POCO|SM8250|Téléphone :/.test(t)) throw new Error('téléphone joint sans la case');
      if (!/Merci/.test(await p.textContent('#avis-zone'))) throw new Error('remerciement absent');
      await cap(p, 'avis-1-merci');
    });
    await etape('Brouillon effacé après l’envoi ; envoi avec le résultat de « Mon téléphone »', async () => {
      await p.evaluate(() => { location.hash = '#compte'; }); await p.waitForSelector('.cm-appli');
      await p.reload(); await p.evaluate(() => { location.hash = '#avis-appli'; }); await p.waitForSelector('#avis-install');
      if (await p.inputValue('#avis-bulle') !== '' || await p.locator('#avis-zone .br-note').count()) throw new Error('brouillon resté');
      await p.selectOption('#avis-telephone', 'oui'); await p.check('#avis-tel');
      await p.click('[data-act="avis-envoyer"]'); await p.waitForFunction(() => (window.APPELS || []).filter(a => a[0] === 'ecrire_a_katana').length === 1);
      const t = (await envois(p))[0].p_texte;
      if (!/Téléphone : POCO POCO F2 Pro · Android 12 · RAM 8 Go/.test(t)) throw new Error(t);
    });
    await etape('Recherche : « Test de l’application » proposé dans l’application', async () => {
      await p.evaluate(() => { location.hash = '#accueil'; });
      await p.keyboard.press('Control+K'); await p.fill('#cherche-q', 'test pilote');
      await p.waitForFunction(() => /Test de l’application/.test(document.querySelector('#cherche-res').textContent));
    });
    await c.close();

    const t2 = await telephone(UA, { module: false }, false);
    await etape('Non connecté : « Connecte-toi pour envoyer ton avis »', async () => {
      await t2.p.goto(URL0 + '#avis-appli'); await t2.p.waitForSelector('#avis-zone a[href="#compte"]');
      if (await t2.p.locator('#avis-tel').count()) throw new Error('formulaire affiché');
    });
    await t2.c.close();

    const t4 = await telephone('Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36', null);
    await etape('Site dans le navigateur : ni écran, ni bouton, ni recherche', async () => {
      await t4.p.goto(URL0 + '#avis-appli'); await t4.p.waitForSelector('[data-view="accueil"]:not([hidden])');
      if (await t4.p.isVisible('[data-view="avis-appli"]')) throw new Error('écran visible sur le site');
      await t4.p.goto(URL0 + '#compte'); await t4.p.waitForSelector('.cm-appli');
      if (await t4.p.locator('a[href="#avis-appli"]').count()) throw new Error('bouton visible sur le site');
      await t4.p.keyboard.press('Control+K'); await t4.p.fill('#cherche-q', 'test pilote'); await t4.p.waitForTimeout(300);
      if (/Test de l’application/.test(await t4.p.textContent('#cherche-res'))) throw new Error('proposé par la recherche du site');
    });
    await t4.c.close();
  } finally {
    await b.close(); srv.close();
  }
  if (erreurs.length) { echecs++; console.log('ERREURS JS : ' + erreurs.join(' | ')); }
  console.log((n - echecs) + ' / ' + n + ' étapes réussies. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

// Essai de bout en bout des notifications dans l'application Android (session 8 du projet APPDROID, migration 0064).
// Un faux Capacitor imite le téléphone et son module « PushNotifications » (Firebase) : autorisation, jeton, canal,
// notification touchée, jeton renouvelé. Vérifie aussi l'ancien APK (sans Firebase) et le refus de l'autorisation.
// Session 8 bis : fenêtre d'une bulle de discussion (?bulle=1).
// Sans APK construit, version-appli.json et donnees-embarquees.json manquent (404 attendus, ignorés).
// Lancer : node tests/e2e/notifications-apk.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-notifs-apk-')), WWW = path.join(ICI, 'www');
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
base.membres.push({ id: 1, user_id: 'admin-faux', matricule: 99001, nom_gamer: 'Faux Joueur', statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
base.periodes.push({ id: 101, membre_id: 1, debut: '2026-11-17T21:00:00Z', fin: null });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);
const PORT = 8783, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); r.end(d); }); });
const JETON = 'fauxJeton:' + 'a1_-'.repeat(30), JETON2 = 'fauxJeton:' + 'b2_-'.repeat(30);

// Faux Capacitor (window.Capacitor.nativePromise et addListener, comme native-bridge.js) : PushNotifications seulement.
function fauxCapacitor(o) {
  const ecoutes = {}, appels = [];
  window.FAUX_PN = { appels, emettre: (ev, d) => (ecoutes[ev] || []).forEach(f => f(d)), perm: o.perm, refus: o.refus };
  window.Capacitor = {
    PluginHeaders: o.fichiers ? [{ name: 'Filesystem' }, { name: 'Share' }] : [],
    nativePromise: async (plugin, m, opt) => {
      appels.push(plugin + '.' + m);
      if (o.fichiers && plugin === 'Filesystem') {
        const F = window.FAUX_FICHIERS = window.FAUX_FICHIERS || {};
        if (m === 'writeFile') F[opt.path] = atob(opt.data); else if (m === 'appendFile') F[opt.path] += atob(opt.data);
        else if (m === 'stat') return { size: F[opt.path].length }; else if (m === 'getUri') return { uri: 'file:///cache/' + opt.path };
        return {};
      }
      if (o.fichiers && plugin === 'Share') { window.FAUX_PARTAGE = opt; if (o.ferme) throw new Error('Share canceled'); return {}; }
      if (plugin !== 'PushNotifications') throw new Error('module absent');
      if (m === 'checkPermissions') return { receive: window.FAUX_PN.perm };
      if (m === 'requestPermissions') { window.FAUX_PN.perm = window.FAUX_PN.refus ? 'denied' : 'granted'; return { receive: window.FAUX_PN.perm }; }
      if (m === 'register') { setTimeout(() => window.FAUX_PN.emettre('registration', { value: window.FAUX_PN.jeton || o.jeton }), 50); return {}; }
      if (m === 'createChannel') { window.FAUX_PN.canal = opt; return {}; }
      return {};
    },
    addListener: (plugin, ev, f) => { (ecoutes[ev] = ecoutes[ev] || []).push(f); return { remove: async () => {} }; }
  };
}

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  async function telephone(ua, opts) {
    const c = await b.newContext({ viewport: { width: 380, height: 800 }, isMobile: true, hasTouch: true, userAgent: ua });
    if (!(opts && opts.admin)) await c.addInitScript(() => localStorage.setItem('faux-membre', '1'));
    if (opts) await c.addInitScript(fauxCapacitor, opts);
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-20T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const UA = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36 DFMMAndroid/400';
  try {
    const { c, p } = await telephone(UA + ' DFMMFCM', { perm: 'prompt', jeton: JETON });
    await etape('Application avec Firebase : canal « dfmm » créé, bouton « Recevoir les rappels »', async () => {
      await p.goto(URL0 + '#compte-notifs-reglages'); await p.waitForSelector('#cm-rappels [data-act="rap-activer"]');
      const canal = await p.evaluate(() => window.FAUX_PN.canal);
      if (!canal || canal.id !== 'dfmm' || canal.importance !== 4) throw new Error(JSON.stringify(canal));
      if (/Chrome|navigateur/.test(await p.textContent('#cm-rappels'))) throw new Error('texte du navigateur affiché');
      await cap(p, 'notifs-apk-1-proposer');
    });
    await etape('Activation : autorisation, jeton Firebase inscrit (type fcm), choix enregistrés', async () => {
      await p.click('[data-act="rap-activer"]');
      await p.waitForSelector('#cm-rappels [data-act="rap-arreter"]');
      const ab = await p.evaluate(() => window.APPELS.filter(x => x[0] === 'abonner_rappels').map(x => ({ type: x[1].p.type, endpoint: x[1].p.endpoint })));
      if (JSON.stringify(ab) !== JSON.stringify([{ type: 'fcm', endpoint: JETON }])) throw new Error(JSON.stringify(ab));
      const su = await p.evaluate(() => window.APPELS.filter(x => x[0] === 'sujets_telephone' && x[1].p_sujets).map(x => x[1]));
      if (su.length !== 1 || su[0].p_endpoint !== JETON || su[0].p_sujets.join() !== 'compte,resultats,annonces,agenda') throw new Error(JSON.stringify(su));
      if (await p.evaluate(() => localStorage.getItem('dfmm-fcm-jeton')) !== JETON) throw new Error('jeton non gardé');
      await cap(p, 'notifs-apk-2-actives');
    });
    await etape('Notification touchée : la page annoncée s’ouvre', async () => {
      await p.evaluate(() => window.FAUX_PN.emettre('pushNotificationActionPerformed', { actionId: 'tap', notification: { data: { url: './#agenda', tag: 'agenda' } } }));
      await p.waitForFunction(() => location.hash === '#agenda');
      await p.evaluate(() => window.FAUX_PN.emettre('pushNotificationActionPerformed', { notification: { data: { url: 'https://ailleurs.test/' } } }));
      await p.waitForTimeout(200);
      if (await p.evaluate(() => location.hash) !== '#agenda') throw new Error('adresse extérieure suivie');
    });
    await etape('Jeton renouvelé par Firebase : remplacé côté base, choix gardés', async () => {
      await p.evaluate(j => window.FAUX_PN.emettre('registration', { value: j }), JETON2);
      await p.waitForFunction(j => localStorage.getItem('dfmm-fcm-jeton') === j, JETON2);
      const r = await p.evaluate(() => window.APPELS.filter(x => x[0] === 'renouveler_jeton_rappels').map(x => x[1]));
      if (r.length !== 1 || r[0].p_ancien !== JETON || r[0].p_nouveau !== JETON2) throw new Error(JSON.stringify(r));
    });
    await etape('Arrêter : jeton désinscrit et oublié sur l’appareil', async () => {
      await p.goto(URL0 + '#compte-notifs-reglages'); await p.waitForSelector('#cm-rappels [data-act="rap-arreter"]');
      p.once('dialog', d => d.accept());
      await p.click('[data-act="rap-arreter"]');
      await p.waitForSelector('#cm-rappels [data-act="rap-activer"]');
      const d = await p.evaluate(() => window.APPELS.filter(x => x[0] === 'desabonner_rappels').map(x => x[1].p_endpoint));
      if (d.join() !== JETON2) throw new Error(JSON.stringify(d));
      if (!(await p.evaluate(() => window.FAUX_PN.appels)).includes('PushNotifications.unregister')) throw new Error('unregister absent');
      if (await p.evaluate(() => localStorage.getItem('dfmm-fcm-jeton'))) throw new Error('jeton gardé');
    });
    await etape('Se déconnecter : appareil désinscrit, jeton supprimé, notifications affichées retirées', async () => {
      await p.click('[data-act="rap-activer"]'); await p.waitForSelector('#cm-rappels [data-act="rap-arreter"]');
      await p.evaluate(() => { window.APPELS.length = 0; window.FAUX_PN.appels.length = 0; location.hash = '#compte'; });
      await p.click('[data-view="compte"] [data-act="deconnexion"]');
      await p.waitForFunction(() => /notifications sont arrêtées/.test(document.querySelector('#toast').textContent));
      const e = await p.evaluate(() => ({ d: window.APPELS.filter(x => x[0] === 'desabonner_rappels').map(x => x[1].p_endpoint), n: window.FAUX_PN.appels, j: localStorage.getItem('dfmm-fcm-jeton'), c: localStorage.getItem('dfmm-notifs-a-couper') }));
      if (e.d.length !== 1 || e.j || e.c || !e.n.includes('PushNotifications.unregister') || !e.n.includes('PushNotifications.removeAllDeliveredNotifications')) throw new Error(JSON.stringify(e));
    });
    await etape('Se déconnecter sans Internet : jeton supprimé de nouveau au retour du réseau', async () => {
      await p.goto(URL0 + '#compte'); await p.reload();
      await p.waitForSelector('[data-view="compte"] [data-act="deconnexion"]');
      await p.evaluate(() => localStorage.setItem('dfmm-fcm-jeton', 'x'));
      await c.setOffline(true);
      await p.click('[data-view="compte"] [data-act="deconnexion"]');
      await p.waitForFunction(() => /notifications sont arrêtées/.test(document.querySelector('#toast').textContent));
      if (await p.evaluate(() => localStorage.getItem('dfmm-notifs-a-couper')) !== '1') throw new Error('reprise oubliée');
      await p.evaluate(() => { window.FAUX_PN.appels.length = 0; });
      await c.setOffline(false);
      await p.waitForFunction(() => !localStorage.getItem('dfmm-notifs-a-couper'));
      if (!(await p.evaluate(() => window.FAUX_PN.appels)).includes('PushNotifications.unregister')) throw new Error('unregister absent');
    });
    await c.close();

    // Fichiers dans l'application (24/12/2026) : jamais notés au journal sans fichier réellement remis.
    for (const [nom, opts, texte, journal] of [
      ['APK sans partage : sauvegarde refusée, renvoyée au site, rien au journal', {}, /Fais-le sur le site/, 0],
      ['Partage fermé sans choix : sauvegarde non notée au journal', { fichiers: true, ferme: true }, /rien n’est sauvegardé/, 0],
      ['Partage réussi : fichier complet écrit, puis noté au journal', { fichiers: true }, /Sauvegarde téléchargée/, 1]
    ]) {
      const t = await telephone(UA, Object.assign({ admin: true, perm: 'prompt', jeton: JETON }, opts));
      await etape(nom, async () => {
        await t.p.goto(URL0 + '#admin-sauvegarde'); await t.p.click('[data-act="sv2-json"]');
        await t.p.waitForFunction(r => new RegExp(r).test(document.querySelector('#sv-etat').textContent), texte.source);
        const e = await t.p.evaluate(() => ({ j: window.FAUSSE_BASE.journal.filter(x => x.type === 'Sauvegarde').length, f: window.FAUX_FICHIERS || {}, u: window.FAUX_PARTAGE && window.FAUX_PARTAGE.files }));
        if (e.j !== journal) throw new Error('journal : ' + e.j);
        if (journal) { const n = Object.keys(e.f); if (n.length !== 1 || e.u[0] !== 'file:///cache/' + n[0] || !JSON.parse(e.f[n[0]]).tables.membres) throw new Error('fichier : ' + n); }
      });
      await t.c.close();
    }

    const t2 = await telephone(UA + ' DFMMFCM', { perm: 'prompt', jeton: JETON, refus: true });
    await etape('Autorisation refusée : rien d’inscrit, explication des réglages d’Android', async () => {
      await t2.p.goto(URL0 + '#compte-notifs-reglages'); await t2.p.waitForSelector('[data-act="rap-activer"]');
      await t2.p.click('[data-act="rap-activer"]');
      await t2.p.waitForFunction(() => /Applications/.test(document.querySelector('#cm-rappels').textContent));
      if (await t2.p.evaluate(() => window.APPELS.some(x => x[0] === 'abonner_rappels'))) throw new Error('inscrit malgré le refus');
      await cap(t2.p, 'notifs-apk-3-refus');
    });
    await t2.c.close();

    const t3 = await telephone(UA, null);
    await etape('Ancien APK (sans Firebase) : « Télécharger l’application » proposé, rien d’autre', async () => {
      await t3.p.goto(URL0 + '#compte-notifs-reglages'); await t3.p.waitForSelector('#cm-rappels a[href*="DFMM-Community.apk"]');
      if (await t3.p.locator('[data-act="rap-activer"]').count()) throw new Error('bouton d’activation visible');
      await cap(t3.p, 'notifs-apk-4-ancien');
    });
    await t3.c.close();

    // Session 8 bis : fenêtre d'une bulle de discussion (BulleActivity ouvre ?bulle=1#discussions-…).
    const t4 = await telephone(UA + ' DFMMFCM', { perm: 'granted', jeton: JETON });
    await etape('Bulle de discussion : la discussion seule, sans en-tête ni menu, sans inscription aux notifications', async () => {
      await t4.p.goto(URL0 + '?bulle=1#discussions-general'); await t4.p.waitForSelector('[data-view="discussions"]:not([hidden])');
      await t4.p.waitForTimeout(400);
      if (!(await t4.p.evaluate(() => document.body.classList.contains('bulle')))) throw new Error('mode bulle absent');
      if (await t4.p.isVisible('header.top') || await t4.p.isVisible('#nav') || await t4.p.isVisible('.foot')) throw new Error('en-tête, menu ou pied visible');
      const appels = await t4.p.evaluate(() => window.FAUX_PN.appels);
      if (appels.some(a => /createChannel|register/.test(a))) throw new Error('notifications préparées dans la bulle : ' + appels.join());
      await cap(t4.p, 'notifs-apk-5-bulle');
    });
    await t4.c.close();
    const t5 = await telephone('Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36', null);
    await etape('Site dans le navigateur : ?bulle=1 ignoré', async () => {
      await t5.p.goto(URL0 + '?bulle=1#discussions'); await t5.p.waitForSelector('[data-view="discussions"]:not([hidden])');
      if (await t5.p.evaluate(() => document.body.classList.contains('bulle')) || !(await t5.p.isVisible('#nav'))) throw new Error('mode bulle sur le site');
    });
    await t5.c.close();
  } finally {
    await b.close(); srv.close();
  }
  if (erreurs.length) { echecs++; console.log('ERREURS JS : ' + erreurs.join(' | ')); }
  console.log((n - echecs) + ' / ' + n + ' étapes réussies. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

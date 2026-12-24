// Essai de bout en bout du bouton Retour d'Android et des téléphones au moteur web ancien (24/12/2026).
// window.dfmmRetour est appelé comme le fait app-android/natif/Retour.java ; l'horloge avance à la main (règle des 5 secondes).
// Lancer : node tests/e2e/retour-apk.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-retour-')), WWW = path.join(ICI, 'www');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !/\/(\.git|tests|docs|supabase|outils|app-android|node_modules)(\/|$)/.test(s.slice(SITE.length)) });
const T = ['parametres', 'membres', 'periodes', 'comptes_jeu', 'comptes_periodes', 'pseudos_historique', 'sanctions', 'dossiers', 'convocations', 'messages_litige', 'lots', 'actualites', 'publications', 'matchs', 'matchs_exceptions', 'match_lignes', 'captures', 'registre', 'journal', 'demandes', 'notifications', 'jours_match', 'salles', 'participations', 'evenements', 'contributions', 'creneaux', 'disponibilites'];
const base = Object.fromEntries(T.map(t => [t, []]));
base.saisons = [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }];
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
const FAUX = ['faux-supabase.js', 'equipe-faux.js', 'agenda-faux.js', 'discussions-faux.js'];
for (const f of FAUX) fs.copyFileSync(path.join(__dirname, f), path.join(WWW, f));
const html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8')
  .replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script>' + FAUX.map(f => '<script src="' + f + '"></script>').join(''));
fs.writeFileSync(path.join(WWW, 'index.html'), html);
fs.writeFileSync(path.join(WWW, 'casse.html'), html.replace('<script src="js/app.js"></script>', '<script src="js/absent.js"></script>'));
const PORT = 8797, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const CHROME = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36', UA = CHROME + ' DFMMAndroid/700';

srv.listen(PORT, async () => {
  const b = await chromium.launch(), erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const egal = (a, v, quoi) => { if (a !== v) throw new Error((quoi || '') + ' « ' + a + ' » au lieu de « ' + v + ' »'); };
  async function telephone(ua, avant) {
    const c = await b.newContext({ viewport: { width: 380, height: 800 }, isMobile: true, hasTouch: true, userAgent: ua });
    if (avant) await c.addInitScript(avant);
    const p = await c.newPage();
    p.on('pageerror', e => erreurs.push('page : ' + e.message));
    return { c, p };
  }
  const retour = p => p.evaluate(() => window.dfmmRetour());
  const hash = (p, h) => p.waitForFunction(x => (location.hash || '#accueil') === x, h, { timeout: 3000 }).then(() => p.waitForTimeout(100));
  try {
    const { c, p } = await telephone(UA);
    await p.goto(URL0); await p.waitForFunction(() => window.dfmmPret);
    await etape('Accueil : un appui ne quitte pas et l’annonce, le deuxième dans les 5 secondes quitte', async () => {
      egal(await retour(p), 'fait', '1er appui');
      if (!/Appuie encore une fois/.test(await p.textContent('#toast')) || !await p.isVisible('#toast')) throw new Error('message absent');
      await p.screenshot({ path: path.join(CAPTURES, 'retour-1-accueil.png') });
      await p.waitForTimeout(300); egal(await retour(p), 'quitter', '2e appui');
    });
    await etape('Accueil : deuxième appui après plus de 5 secondes = compte repris à zéro', async () => {
      egal(await retour(p), 'fait'); await p.waitForTimeout(5200);
      if (await p.isVisible('#toast')) throw new Error('message encore affiché');
      egal(await retour(p), 'fait'); egal(await retour(p), 'quitter');
    });
    await etape('Accueil : ouvrir une autre page entre les deux appuis remet le compte à zéro', async () => {
      egal(await retour(p), 'fait');
      await p.click('#nav [data-nav="agenda"]'); await hash(p, '#agenda');
      await p.click('#nav [data-nav="accueil"]'); await hash(p, '#accueil');
      egal(await retour(p), 'fait'); egal(await retour(p), 'quitter');
    });
    await etape('Autres pages : la page précédente revient, jusqu’à l’accueil', async () => {
      await p.click('#nav [data-nav="agenda"]'); await hash(p, '#agenda'); await p.click('#nav [data-nav="equipe"]'); await hash(p, '#equipe');
      egal(await retour(p), 'fait'); await hash(p, '#agenda');
      egal(await retour(p), 'fait'); await hash(p, '#accueil');
      egal(await retour(p), 'fait'); egal(await retour(p), 'quitter');
    });
    await etape('Recherche ouverte : elle se ferme, la page reste', async () => {
      await p.evaluate(() => { location.hash = '#agenda'; }); await hash(p, '#agenda');
      await p.click('[data-act="cherche-ouvrir"]'); await p.waitForSelector('#cherche:not([hidden])');
      egal(await retour(p), 'fait'); if (await p.isVisible('#cherche')) throw new Error('recherche ouverte');
      await p.waitForTimeout(600); await hash(p, '#agenda');
    });
    await c.close();
    const n1 = await telephone(UA);
    await etape('Ouverte directement sur une page (notification) : Retour mène à l’accueil', async () => {
      await n1.p.goto(URL0 + '#classements'); await n1.p.waitForFunction(() => window.dfmmPret);
      // Première page de l'onglet : about:blank derrière, retiré ici.
      await n1.p.evaluate(() => { history.back = () => {}; });
      egal(await retour(n1.p), 'fait'); await hash(n1.p, '#accueil');
    });
    await n1.c.close();
    const bu = await telephone(UA);
    await etape('Bulle : Retour la replie', async () => { await bu.p.goto(URL0 + '?bulle=1#discussions-general'); await bu.p.waitForFunction(() => window.dfmmPret); egal(await retour(bu.p), 'quitter'); });
    await bu.c.close();
    const si = await telephone(CHROME);
    await etape('Site dans le navigateur : rien de changé', async () => { await si.p.goto(URL0); await si.p.waitForFunction(() => window.dfmmPret); egal(await si.p.evaluate(() => typeof window.dfmmRetour), 'undefined'); });
    await si.c.close();

    const vieux = await telephone(UA, () => {
      delete Object.fromEntries; delete Object.hasOwn; delete Crypto.prototype.randomUUID; delete Blob.prototype.arrayBuffer;
      [Element, Document, DocumentFragment].forEach(C => { delete C.prototype.replaceChildren; });
    });
    await etape('Moteur ancien (69 à 92) : fonctions absentes ajoutées, le site s’affiche', async () => {
      await vieux.p.goto(URL0); await vieux.p.waitForFunction(() => window.dfmmPret);
      if (!await vieux.p.isVisible('#nav') || await vieux.p.locator('#ancien').count()) throw new Error('site non affiché');
      const e = await vieux.p.evaluate(async () => { const d = document.createElement('p'); d.textContent = 'x'; d.replaceChildren('a', document.createElement('b'));
        return [d.innerHTML, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(crypto.randomUUID()), Object.hasOwn({ a: 1 }, 'a'), JSON.stringify(Object.fromEntries(new Map([['k', 2]]))), (await new Blob(['ab']).arrayBuffer()).byteLength].join('|'); });
      egal(e, 'a<b></b>|true|true|{"k":2}|2');
    });
    await vieux.c.close();
    const tres = await telephone(UA, () => { delete Array.prototype.flat; });
    await etape('Moteur trop vieux : message en français au lieu de l’écran noir', async () => {
      await tres.p.goto(URL0); await tres.p.waitForSelector('#ancien');
      if (!/Android System WebView/.test(await tres.p.textContent('#ancien'))) throw new Error(await tres.p.textContent('#ancien'));
      await tres.p.screenshot({ path: path.join(CAPTURES, 'retour-2-moteur-vieux.png') });
    });
    await tres.c.close();
    const casse = await telephone(UA);
    await etape('js/app.js absent : message et bouton « Réessayer » au lieu de l’écran noir', async () => {
      await casse.p.goto(URL0 + 'casse.html'); await casse.p.waitForSelector('#ancien button');
      if (!/n’a pas pu démarrer/.test(await casse.p.textContent('#ancien'))) throw new Error('texte');
    });
    await casse.c.close();
  } finally { await b.close(); srv.close(); }
  if (erreurs.length) { echecs++; console.log('ERREURS JS : ' + erreurs.join(' | ')); }
  console.log((n - echecs) + ' / ' + n + ' étapes réussies. Captures : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

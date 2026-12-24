// Essai « panne pendant la connexion » (audit du site, problèmes 2 et 3, 24/12/2026), avec la VRAIE bibliothèque Supabase :
// une panne du réseau n'est jamais présentée comme un mauvais mot de passe, ni comme un lien de mot de passe déjà utilisé.
// Toutes les requêtes vers Supabase sont interceptées ici : rien ne part vers la vraie base.
// Lancer : node tests/e2e/connexion-panne.e2e.js [dossier des captures]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const SITE = path.join(__dirname, '..', '..'), CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : null;
const PARAMS = {}, dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',/gm)) try { PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2].replace(/''/g, "'")), type: m[3] }; } catch (e) { /* autre forme */ }
}
const TYPES = { js: 'text/javascript', html: 'text/html; charset=utf-8', css: 'text/css', json: 'application/json', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { let f = path.join(SITE, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const JETON = 'a'.repeat(56), exp = Math.floor(Date.now() / 1000) + 3600, b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const MOI = { id: '00000000-0000-4000-8000-000000000001', email: 'joueur@test.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} };
const SESSION = { access_token: b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: MOI.id, exp, role: 'authenticated' }) + '.faux', refresh_token: 'faux', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: MOI };

srv.listen(8796, async () => {
  const b = await chromium.launch(); let echecs = 0;
  const etape = async (nom, fn) => { try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  async function ouvrir(suite) {
    const c = await b.newContext({ viewport: { width: 380, height: 800 }, serviceWorkers: 'block' }), p = await c.newPage(), etat = { mode: 'ok', appels: [] };
    await c.route('**.supabase.co/**', x => {
      const q = x.request(), ch = new URL(q.url()).pathname, json = (o, status = 200) => x.fulfill({ status, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: JSON.stringify(o) });
      if (q.method() === 'OPTIONS') return x.fulfill({ status: 200, headers: CORS });
      if (ch.startsWith('/auth/')) {
        etat.appels.push(q.method() + ' ' + ch);
        if (etat.mode === 'coupe') return x.abort('internetdisconnected');
        if (etat.mode === 'trop') return json({ code: 429, error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' }, 429);
        if (etat.mode === 'service') return json({ msg: 'panne' }, 500);
        if (etat.mode === 'refus') return ch.endsWith('/verify') ? json({ code: 403, error_code: 'otp_expired', msg: 'Email link is invalid or has expired' }, 403) : json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
        return json(ch.endsWith('/user') ? MOI : SESSION);
      }
      if (ch.endsWith('/parametres')) return json(Object.values(PARAMS));
      return json(ch.includes('/rpc/') ? null : []);
    });
    await p.goto('http://localhost:8796/' + suite); return { c, p, etat };
  }
  const attendre = (p, zone, re) => p.waitForFunction(([z, s]) => new RegExp(s).test((document.querySelector(z) || {}).textContent || ''), [zone, re.source], { timeout: 20000 });
  const texte = (p, zone) => p.textContent(zone);

  await etape('Connexion : réseau coupé, service en panne, trop d’essais et mauvais mot de passe ont chacun leur message', async () => {
    const { c, p, etat } = await ouvrir('#compte');
    await p.waitForSelector('#f-connexion'); await p.fill('#c-email', 'joueur@test.invalid'); await p.fill('#c-mdp', 'un-mot-de-passe');
    for (const [mode, re] of [['coupe', /Pas de connexion Internet/], ['refus', /e-mail ou mot de passe incorrect/], ['service', /ne répond pas/], ['trop', /Trop d’essais/]]) {
      etat.mode = mode; await p.click('#f-connexion button[type=submit]'); await attendre(p, '#c-err', re);
      if (mode !== 'refus' && /incorrect/.test(await texte(p, '#c-err'))) throw new Error(mode + ' : annoncé comme un mauvais mot de passe');
      if (mode === 'coupe' && CAPTURES) await p.screenshot({ path: path.join(CAPTURES, 'panne-connexion.png') });
    }
    await c.close();
  });
  await etape('Lien de nouveau mot de passe : gardé pendant la coupure, puis enregistré au second essai', async () => {
    const { c, p, etat } = await ouvrir('?mdp=' + JETON + '#compte');
    await p.waitForSelector('#f-mdp'); await p.fill('#n-mdp', 'nouveau-mot-de-passe');
    etat.mode = 'coupe'; await p.click('#f-mdp button[type=submit]'); await attendre(p, '#n-err', /Pas de connexion Internet.*Ton lien reste valable/);
    if (await p.inputValue('#n-mdp') !== 'nouveau-mot-de-passe') throw new Error('mot de passe tapé perdu');
    if (CAPTURES) await p.screenshot({ path: path.join(CAPTURES, 'panne-lien.png') });
    etat.mode = 'ok'; etat.appels.length = 0; await p.click('#f-mdp button[type=submit]'); await attendre(p, '#toast', /Nouveau mot de passe enregistré/);
    if (!etat.appels.some(a => /POST .*\/verify$/.test(a)) || !etat.appels.some(a => /PUT .*\/user$/.test(a))) throw new Error(etat.appels.join(', '));
    await c.close();
  });
  await etape('Lien vraiment utilisé ou expiré : toujours annoncé comme tel', async () => {
    const { c, p, etat } = await ouvrir('?mdp=' + JETON + '#compte');
    await p.waitForSelector('#f-mdp'); await p.fill('#n-mdp', 'nouveau-mot-de-passe'); etat.mode = 'refus';
    await p.click('#f-mdp button[type=submit]'); await p.waitForSelector('.cx-perime'); await c.close();
  });
  await b.close(); srv.close();
  console.log(echecs ? echecs + ' ÉCHEC(S).' : 'RÉUSSI.'); process.exit(echecs ? 1 : 0);
});

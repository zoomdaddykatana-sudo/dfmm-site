// Essai de bout en bout de la connexion (demande de Katana du 13/12/2026) : case « Se souvenir de moi sur cet appareil »
// (connexion gardée sur l'appareil, ou seulement dans l'onglet), e-mail proposé au retour, et bouton « Se déconnecter »
// bien visible en bas de « Mon compte » (déconnexion de cet appareil seulement).
// Fausse base en mémoire (tests/e2e/faux-supabase.js) et fausse connexion qui écrit dans le stockage choisi par le site.
// Lancer : node tests/e2e/connexion.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-connexion-')), WWW = path.join(ICI, 'www');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !s.includes('/.git') && !s.includes('/tests') && !s.includes('/docs') });
const PARAMS = {}; const dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)\)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
PARAMS.inscriptions_ouvertes.valeur = true; PARAMS.version_test.valeur = false;
PARAMS.clans_actifs.valeur = true;
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [] };
// Le joueur connecté (« admin-faux » dans la fausse base, joué ici comme simple membre actif).
base.membres.push({ id: 1, user_id: 'admin-faux', matricule: 99001, nom_gamer: 'Faux Joueur', statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
base.periodes.push({ id: 101, membre_id: 1, debut: '2026-11-17T21:00:00Z', fin: null });
base.comptes_jeu.push({ id: 11, membre_id: 1, uid: '9944001', pseudo: 'FauxJoueur', statut: 'actif' });
base.comptes_periodes.push({ id: 201, compte_id: 11, debut: '2026-11-17T21:00:00Z', fin: null });
base.pseudos_historique.push({ id: 301, compte_id: 11, pseudo: 'FauxJoueur', debut: '2026-11-17T21:00:00Z', fin: null });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
// Fausse connexion : garde la session dans le stockage donné par le site (options auth.storage), comme la vraie bibliothèque.
fs.writeFileSync(path.join(WWW, 'fausse-connexion.js'), `(() => {
  const creer = window.supabase.createClient, CLE = 'sb-faux-auth-token';
  window.supabase.createClient = (u, k, o) => {
    const c = creer(u, k, o), S = o.auth.storage, ecoutes = [];
    window.FAUX_DECONNEXIONS = [];
    c.auth.onAuthStateChange = f => { ecoutes.push(f); return { data: { subscription: { unsubscribe() {} } } }; };
    c.auth.getSession = async () => ({ data: { session: JSON.parse(S.getItem(CLE) || 'null') } });
    c.auth.signInWithPassword = async ({ email, password }) => {
      if (password !== 'bon-mot-de-passe') return { data: {}, error: { message: 'Invalid login credentials' } };
      const s = { user: { id: 'admin-faux', email } }; S.setItem(CLE, JSON.stringify(s));
      ecoutes.forEach(f => f('SIGNED_IN', s)); return { data: { session: s }, error: null };
    };
    c.auth.signOut = async opts => { window.FAUX_DECONNEXIONS.push(opts || null); S.removeItem(CLE); ecoutes.forEach(f => f('SIGNED_OUT', null)); return { error: null }; };
    return c;
  };
})();`);
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="fausse-connexion.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8772, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  async function fenetre(opts) {
    const c = await b.newContext(opts);
    await c.addInitScript(() => localStorage.setItem('faux-membre', '1'));
    await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); }));
    return c;
  }
  async function page(c) {
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return p;
  }
  const stock = p => p.evaluate(() => ({ local: localStorage.getItem('sb-faux-auth-token'), onglet: sessionStorage.getItem('sb-faux-auth-token'), souvenir: localStorage.getItem('dfmm-souvenir'), email: localStorage.getItem('dfmm-email') }));
  async function connecter(p, garder) {
    await p.goto(URL0 + '#compte'); await p.waitForSelector('#f-connexion');
    await p.fill('#c-email', 'joueur@test.invalid'); await p.fill('#c-mdp', 'bon-mot-de-passe');
    await p.setChecked('#c-souvenir', garder);
    await p.click('#f-connexion button[type=submit]');
    await p.waitForSelector('.cm-deco');
  }
  try {
    const c = await fenetre(TELEPHONE); let p = await page(c);
    await etape('Formulaire : case « Se souvenir de moi » cochée, champs reconnus par le gestionnaire de mots de passe', async () => {
      await p.goto(URL0 + '#compte'); await p.waitForSelector('#f-connexion');
      if (!(await p.isChecked('#c-souvenir'))) throw new Error('case décochée');
      if (await p.getAttribute('#c-email', 'autocomplete') !== 'username') throw new Error('autocomplete e-mail');
      if (await p.getAttribute('#c-mdp', 'autocomplete') !== 'current-password') throw new Error('autocomplete mot de passe');
      if (await p.inputValue('#c-email') !== '') throw new Error('e-mail déjà rempli');
      await cap(p, 'connexion-1-formulaire');
    });
    await etape('Mauvais mot de passe : message, rien de gardé', async () => {
      await p.fill('#c-email', 'joueur@test.invalid'); await p.fill('#c-mdp', 'faux'); await p.click('#f-connexion button[type=submit]');
      await p.waitForFunction(() => /incorrect/.test(document.querySelector('#c-err').textContent));
      const s = await stock(p); if (s.local || s.onglet || s.email) throw new Error(JSON.stringify(s));
    });
    await etape('Connexion gardée sur l’appareil (case cochée) et e-mail retenu', async () => {
      await connecter(p, true);
      const s = await stock(p); if (!s.local || s.onglet || s.souvenir || s.email !== 'joueur@test.invalid') throw new Error(JSON.stringify(s));
    });
    await etape('Photo de profil : 29 images, choix, remplacement et largeur de la galerie', async () => {
      const taille = p.viewportSize();
      await p.evaluate(() => {
        window.FAUX_RPC = { choisir_photo_profil: ({p_photo}) => { window.FAUSSE_BASE.membres[0].photo_profil = p_photo; } };
      });
      for (const width of [320, 380, 1280]) {
        await p.setViewportSize({ width, height: 800 });
        await p.click('.cm-photo');
        await p.waitForSelector('.photos');
        if (!await p.isDisabled('#photo-valider') || await p.locator('.photos input[value=""]').count()) throw new Error('choix vide');
        if (!await p.isDisabled('.photos input[value="commandant"]') || await p.locator('.photos input:enabled').count() !== 28) throw new Error('réservation');
        const titres = await p.locator('.photos-titre').allTextContents();
        if (titres.join() !== 'Rouge,Jaune,Vert,Bleu,Polyvalent,Gris,Commandant') throw new Error('ordre');
        const images = p.locator('.photos img');
        if (await images.count() !== 29) throw new Error('galerie incomplète');
        await images.evaluateAll(l => Promise.all(l.map(i => i.decode())));
        if (await p.evaluate(() => [document.documentElement, document.querySelector('#modal-b')].some(e => e.scrollWidth > e.clientWidth))) throw new Error('débordement ' + width);
        await p.waitForSelector('#toast', { state: 'hidden' });
        if (width !== 320) await p.screenshot({ path: path.join(CAPTURES, 'photos-' + width + '.png') });
        await p.click('.photos input[value="luna"] + span');
        await p.click('#modal-f button:last-child');
        await p.waitForSelector('.cm-photo img[src$="luna.svg"]');
        await p.click('.cm-photo');
        await p.click('.photos input[value="nox"] + span');
        await p.click('#modal-f button:last-child');
        await p.waitForSelector('.cm-photo img[src$="nox.svg"]');
      }
      await p.setViewportSize(taille);
    });
    await etape('Photo Commandant accessible après nomination', async () => {
      await p.evaluate(() => { window.FAUX_RPC.photo_commandant_autorisee = () => true; });
      await p.click('.cm-photo');
      await p.click('.photos input[value="commandant"] + span');
      await p.click('#photo-valider');
      await p.waitForSelector('.cm-photo img[src$="commandant.svg"]');
    });
    await etape('Mon compte : bouton « Se déconnecter » tout en bas, visible et rouge', async () => {
      const d = await p.evaluate(() => { const bt = document.querySelector('.cm-deco'), z = document.querySelector('#mon-dossier'); const cs = getComputedStyle(bt);
        return { dernier: z.lastElementChild.contains(bt), texte: bt.textContent.trim(), haut: bt.getBoundingClientRect().height, ombre: cs.boxShadow, nb: document.querySelectorAll('[data-act=deconnexion]').length }; });
      if (!d.dernier || d.texte !== 'Se déconnecter' || d.haut < 48 || !/229, 57, 53/.test(d.ombre) || d.nb !== 1) throw new Error(JSON.stringify(d));
      await p.locator('.cm-deco').scrollIntoViewIfNeeded();
      const nav = await p.evaluate(() => { const bt = document.querySelector('.cm-deco').getBoundingClientRect(), bas = document.querySelector('.nav'); const r = bas && getComputedStyle(bas).position === 'fixed' ? bas.getBoundingClientRect().top : innerHeight; return bt.bottom <= r; });
      if (!nav) throw new Error('bouton caché par le menu du bas');
      await cap(p, 'connexion-2-mon-compte-telephone');
    });
    await etape('Mon compte rangé par activité : une ligne par sujet, chaque ligne ouvre sa page', async () => {
      const t = await p.locator('.cm-rub>h2').allTextContents();
      if (t.filter(x => x !== 'Soutenir').join() !== 'Mon profil,Communauté,LEAGUE UV') throw new Error(t.join());
      const rouvrir = await p.evaluate(() => { const l = document.querySelector('.cm-rub-r a[href="#compte-matchs-libres"]'); return !!l && !document.querySelector('#mes-matchs-libres'); });
      if (!rouvrir) throw new Error('matchs libres : une ligne attendue');
      await p.click('.cm-rub a[href="#compte-matchs-libres"]'); await p.waitForSelector('#mes-matchs-libres');
      await p.goto(URL0 + '#compte-comptes'); await p.waitForSelector('#mon-dossier .cm-carte, #mon-dossier .note');
      await p.goto(URL0 + '#compte-demandes'); await p.waitForSelector('#mon-dossier .cm-carte, #mon-dossier .note');
      await p.goto(URL0 + '#compte-infos'); await p.waitForSelector('[data-act="moi-retrait"]');
      // Alias : proposé par le joueur, jamais changé directement (migration 0099).
      await p.evaluate(() => { window.FAUX_RPC = Object.assign(window.FAUX_RPC || {}, { demander_alias: () => 'en_attente', utiliser_ticket_alias: x => { if (x.p_alias === 'Pris') throw new Error('Cet alias n\'est pas disponible (déjà pris, ou trop ressemblant à celui d\'un autre membre). Choisissez-en un autre.'); return x.p_alias; } }); });
      await p.click('[data-act="moi-alias"]'); await p.fill('#d-alias', 'Pris'); await p.click('button:has-text("Utiliser mon ticket")');
      if (!/Coche la case/.test(await p.textContent('#d-err'))) throw new Error('confirmation non demandée');
      await p.check('#d-ok'); await p.click('button:has-text("Utiliser mon ticket")');
      await p.waitForFunction(() => /pas disponible/.test(document.querySelector('#d-err').textContent));
      await cap(p, 'alias-demande');
      await p.fill('#d-alias', 'Tilmokar'); await p.click('button:has-text("Utiliser mon ticket")');
      await p.waitForFunction(() => document.querySelector('#modal').hidden);
      // Ticket utilisé : seulement une demande à l'administration.
      await p.evaluate(() => { window.FAUSSE_BASE.membres.find(x => x.user_id === 'admin-faux').alias_ticket_le = '2026-12-13T06:00:00Z'; location.hash = '#compte'; });
      await p.waitForSelector('.cm-rubs'); await p.goto(URL0 + '#compte-infos');
      await p.waitForFunction(() => { const b = document.querySelector('[data-act="moi-alias"]'); return b && /Demander un autre alias/.test(b.textContent); });
      if (!/Ticket utilisé le/.test(await p.textContent('#mon-dossier'))) throw new Error('ticket utilisé non affiché');
      await p.click('[data-act="moi-alias"]'); await p.fill('#d-alias', 'Bravelune'); if (await p.$('#d-ok')) throw new Error('case du ticket en trop');
      await p.click('button:has-text("Envoyer la demande")'); await p.waitForFunction(() => document.querySelector('#modal').hidden);
      await cap(p, 'alias-infos');
      await p.goto(URL0 + '#compte'); await p.waitForSelector('.cm-rubs');
    });
    await etape('Toujours connecté après rechargement et dans un nouvel onglet', async () => {
      await p.reload(); await p.waitForSelector('.cm-deco');
      const p2 = await page(c); await p2.goto(URL0 + '#compte'); await p2.waitForSelector('.cm-deco'); await p2.close();
    });
    await etape('Clans après connexion, accès du chef et motif de départ obligatoire', async () => {
      await p.goto(URL0 + '#compte');
      await p.evaluate(() => {
        const clan = { id: 1, nom: 'Escouade test', chef: 'Chef fictif', etat:'chef', gestion:true, periode:1, depart:true };
        window.FAUX_RPC = { mes_clans: () => [clan], mes_dossiers_clan: () => ({ dossiers:[] }), sortie_clan: () => null };
      });
      await p.click('#cm-clan [data-act="clans-relire"]');   // la carte a été lue avant l'arrivée du faux clan
      await p.click('a[href="#compte-clans"]');
      await p.waitForSelector('#mc-gestion [data-act="recrutement-clan"]');
      await p.waitForSelector('.mc-page [data-act="effectif-clan"]');
      for (const width of [320,380,1280]) {
        await p.setViewportSize({ width, height: 1100 });
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw Error('Débordement à ' + width);
        if (width !== 380) await cap(p,'clans-' + width);
      }
      await p.setViewportSize(TELEPHONE.viewport);
      await p.click('[data-action="depart"]');
      await p.click('#modal-f button:last-child');
      await p.waitForSelector('#cs-err:not(:empty)');
      await p.selectOption('#cs-motif','Raison personnelle');
      await p.click('#modal-f button:last-child');
      await p.waitForSelector('#modal', {state:'hidden'});
      if (!await p.evaluate(() => window.APPELS.some(([n,x]) => n === 'sortie_clan' && x.p_action === 'depart' && x.p_motif === 'Raison personnelle'))) throw Error('Départ');
    });
    await etape('« Mes informations » : même bouton en bas', async () => {
      await p.goto(URL0 + '#compte-infos'); await p.waitForSelector('#mon-dossier .cm-deco');
    });
    await etape('Se déconnecter : cet appareil seulement, retour à l’accueil, e-mail proposé au retour', async () => {
      await p.goto(URL0 + '#compte'); await p.click('.cm-deco');
      await p.waitForFunction(() => location.hash === '#accueil');
      const dec = await p.evaluate(() => window.FAUX_DECONNEXIONS);
      if (JSON.stringify(dec) !== '[{"scope":"local"}]') throw new Error(JSON.stringify(dec));
      const s = await stock(p); if (s.local || s.onglet || s.email !== 'joueur@test.invalid') throw new Error(JSON.stringify(s));
      await p.goto(URL0 + '#compte'); await p.waitForSelector('#f-connexion');
      if (await p.inputValue('#c-email') !== 'joueur@test.invalid') throw new Error('e-mail non proposé');
      await cap(p, 'connexion-3-retour');
    });
    await etape('Case décochée : connexion dans cet onglet seulement, e-mail oublié', async () => {
      await connecter(p, false);
      const s = await stock(p); if (s.local || !s.onglet || s.souvenir !== 'non' || s.email) throw new Error(JSON.stringify(s));
      await p.reload(); await p.waitForSelector('.cm-deco');
      const p2 = await page(c); await p2.goto(URL0 + '#compte'); await p2.waitForSelector('#f-connexion');
      if (await p2.isChecked('#c-souvenir')) throw new Error('case cochée au retour');
      if (await p2.inputValue('#c-email') !== '') throw new Error('e-mail encore proposé');
      await p2.close();
    });
    await etape('Case recochée : la connexion repasse sur l’appareil', async () => {
      await p.click('.cm-deco'); await p.waitForFunction(() => location.hash === '#accueil');
      await connecter(p, true);
      const s = await stock(p); if (!s.local || s.onglet || s.souvenir) throw new Error(JSON.stringify(s));
    });
    await c.close();

    const o = await fenetre(ORDINATEUR); p = await page(o);
    await etape('Ordinateur : formulaire et Mon compte', async () => {
      await p.goto(URL0 + '#compte'); await p.waitForSelector('#f-connexion'); await cap(p, 'connexion-4-formulaire-ordinateur');
      await connecter(p, true); await cap(p, 'connexion-5-mon-compte-ordinateur');
    });
    await o.close();

    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 3).join(' | ')); });
  } catch (e) { echecs++; console.log('ÉCHEC général : ' + e.message); }
  await b.close(); srv.close();
  console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});

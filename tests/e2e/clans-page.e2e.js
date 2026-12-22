// Page « Clans » (refonte, étapes 1 et 4) : 0, 5 et 50 clans, visiteur et inscrit, contenus extrêmes, réseau lent, déconnexion.
// node tests/e2e/clans-page.e2e.js [dossier de captures] ; LARGEURS=320 pour une seule largeur, PARTIE=pages, extremes ou lent pour une seule partie.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const SITE = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8').replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/,
  '<script src="tests/e2e/faux-supabase.js"></script><script src="tests/e2e/clans-faux.js"></script><script src="tests/e2e/logos-faux.js"></script>');
const param = (cle, valeur) => ({ cle, valeur, type:'texte', libelle:cle, section:'Clans', ordre:1 });
const PRIVE = 'SECRET-PRIVE';   // présent dans tous les champs réservés : ne doit jamais atteindre un visiteur
const LONG = 'X'.repeat(60);
function clans(n) {
  const noms = ['Clan Alpha', 'Clan Bravo', LONG, 'Éclair', '¬¬'];
  const logos = ['blanc', null, 'noir', 'casse', null];
  return Array.from({ length:n }, (_, i) => ({ id:71 + i, nom:noms[i] || 'Équipe ' + (i + 1), logo:logos[i] ? logos[i] + '.webp' : null,
    tag:i === 2 ? '么'.repeat(4) + '¬'.repeat(4) + 'W'.repeat(16) : i % 2 ? null : 'T¬' + i, province:i % 3 ? 'Toliara' : 'Antananarivo',
    modes:{ guerre:i % 2 ? '2' : '1', extraction:i % 2 ? '1' : 'non_pratique' }, recrutement_ouvert:i % 4 !== 3,
    responsables:i === 1 ? [] : [{ nom:i === 2 ? 'N'.repeat(100) : 'Chef ' + PRIVE, role:'chef' }].concat(i ? { nom:'Vice A', role:'vice_chef' } : [], i ? { nom:'Vice B', role:'vice_chef' } : []),
    couleur:i ? 'cyan' : 'valeur-inconnue', devise:PRIVE, conditions_recrutement:(PRIVE + ' ligne\n').repeat(12), description:PRIVE, reglement:(PRIVE + ' ').repeat(384), fondation:'2021',
    liens:['https://exemple.invalid/' + 'a'.repeat(80), 'javascript:alert(1)'], defis_ouverts:true, cree_le:'2026-11-20T09:00:00Z',
    officiels:i ? [] : [{ jour:'2026-11-20', adversaire:'Clan Bravo', resultat:1, finale:true }, { jour:'2026-11-19', adversaire:'Clan Bravo', resultat:-1 }] }));
}
async function ouvrir(browser, width, role, n, mien) {
  const p = await browser.newPage({ viewport:{ width, height:800 }, serviceWorkers:'block', hasTouch:width < 768 });
  const erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message));
  p.setDefaultTimeout(5000); p.setDefaultNavigationTimeout(20000);
  await p.clock.setFixedTime(new Date('2026-11-22T09:00:00Z'));
  await p.addInitScript(({ role, liste, params, mien }) => {
    window.FAUX_MIEN = mien;
    window.FAUSSE_BASE = { parametres:params, saisons:[], publications:[],
      membres:role === 'attente' ? [] : [{ id:1, user_id:'admin-faux', matricule:99711, nom_gamer:'Test', statut:'actif' }] };
    window.FAUX_ROLE = role; window.FAUX_CLANS = liste; window.APPELS = [];
    localStorage.setItem('faux-membre', '1');
    if (role === 'visiteur') localStorage.setItem('faux-visiteur', '1');
  }, { role, liste:clans(n), params:[param('clans_actifs', true), param('version_test', false), param('inscriptions_ouvertes', true),
    param('clan_candidature_jours', 30), param('clan_candidatures_par_jour', 5), param('clan_logo_ko', 300)], mien });
  await p.route('**/*', async r => {
    const url = new URL(r.request().url());
    if (url.origin !== 'https://dfmm.test') return r.abort();
    if (url.pathname === '/') return r.fulfill({ contentType:'text/html', body:html });
    if (url.pathname.endsWith('/logos-faux.js')) return r.fulfill({ contentType:'text/javascript', body:`(() => {
      const c = window.supabase.createClient(), f = c.storage.from;
      c.storage.from = d => Object.assign(f(d), d === 'clans' ? { getPublicUrl:n => ({ data:{ publicUrl:'/logo/' + n } }) } : {});
      const rpc = c.rpc; window.RECUS = [];
      const attendre = () => window.DELAI ? new Promise(ok => setTimeout(ok, window.DELAI)) : null;   // réseau lent
      const table = c.from; c.from = t => { const q = table.call(c, t), lire = q.then; q.then = (...f) => Promise.resolve(attendre()).then(() => lire.call(q, ...f)); return q; };
      c.rpc = async (...a) => { await attendre(); const r = await rpc.apply(c, a); window.RECUS.push([a[0], JSON.stringify(r)]); return r; };
      let suivre = () => {};   // connexion et déconnexion imitées
      Object.assign(c.auth, { onAuthStateChange:f => { suivre = f; return { data:{ subscription:{ unsubscribe() {} } } }; },
        signInWithPassword:async ({ email }) => { suivre('SIGNED_IN', { user:{ id:'admin-faux', email, app_metadata:{} } }); return { error:null }; },
        signOut:async () => { suivre('SIGNED_OUT', null); return {}; } });
      window.EXPIRER = () => suivre('SIGNED_OUT', null);
      window.supabase.createClient = () => c; })();` });
    if (p.logoLent && url.pathname.startsWith('/logo/')) await new Promise(ok => setTimeout(ok, p.logoLent));
    if (url.pathname === '/logo/blanc.webp' || url.pathname === '/logo/noir.webp') return r.fulfill({ contentType:'image/svg+xml',
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="' + (url.pathname.includes('blanc') ? '#fff' : '#000') + '"/></svg>' });
    const f = path.join(SITE, url.pathname);
    return fs.existsSync(f) && !url.pathname.startsWith('/logo/') ? r.fulfill({ path:f }) : r.fulfill({ status:404 });
  });
  return { p, erreurs };
}
const outils = (p, width) => ({
  largeur:async () => assert.deepEqual(await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('#modal:not([hidden]) :is(.modal-h,.modal-b)')]
    .filter(z => z.scrollWidth > z.clientWidth).map(z => (z.className || z.tagName) + ' · ' + document.querySelector('#modal-t').textContent + ' : '
      + [...z.querySelectorAll('*')].filter(e => e.offsetWidth && e.getBoundingClientRect().right > z.getBoundingClientRect().left + z.clientWidth + 1).slice(0, 3).map(e => e.outerHTML.slice(0, 120)).join(' / '))), [], 'Débordement ' + width),
  hash:h => p.waitForFunction(x => location.hash === x, h)
});
async function essai(browser, width, role, n) {
  const { p, erreurs } = await ouvrir(browser, width, role, n), { largeur, hash } = outils(p, width);
  const photo = async nom => { if (!process.argv[2]) return; fs.mkdirSync(process.argv[2], { recursive:true }); await p.waitForTimeout(250);
    await p.screenshot({ path:path.join(process.argv[2], nom + '-' + role + '-' + n + '-' + width + '.png') }); };
  const cartes = p.locator('#cla-cartes .cla-carte');
  // Accueil : une touche mène aux clans.
  await p.goto('https://dfmm.test/#accueil');
  await p.click('.hm-clans a'); await hash('#clans');
  await p.waitForSelector(n ? '#cla-compte:not(:empty)' : '#cla-cartes');
  await p.waitForFunction(() => document.activeElement?.tagName === 'H1');
  await largeur();
  assert.equal(await cartes.count(), Math.min(n, 12));
  if (!n) { await p.getByText('Aucun clan disponible pour le moment.').waitFor(); assert.equal(await p.locator('#cla-q').count(), 0); }
  else {
    assert.equal(await p.textContent('#cla-compte'), n + ' clans');
    assert.deepEqual(await cartes.evaluateAll(l => l.slice(0, 5).map(x => Number(x.dataset.carte))), [71, 72, 73, 74, 75].slice(0, n), 'ordre de la base');
    // Logo cassé remplacé par l'emblème ; initiales tirées du nom.
    await cartes.nth(3).scrollIntoViewIfNeeded();
    await p.waitForFunction(() => !document.querySelector('[data-carte="74"] img'));
    assert.deepEqual(await p.evaluate(() => [72, 74, 75].map(i => document.querySelector('[data-carte="' + i + '"] svg text')?.textContent || '')), ['CB', 'ÉC', '']);
    assert.ok(await cartes.evaluateAll(l => l.every(x => x.getBoundingClientRect().height >= 104)));
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('#clans-zone :is(a,button,input[type=search],select)')].filter(e => e.offsetParent)
      .every(e => e.getBoundingClientRect().height >= 44)), 'cible de 44 px');
    await p.evaluate(() => scrollTo(0, 0)); await photo('annuaire');
    if (n === 50) {
      for (const total of [24, 36, 48, 50]) { await p.click('[data-act="clans-suite"]'); assert.equal(await cartes.count(), total); }
      assert.equal(await p.locator('[data-act="clans-suite"]').count(), 0);
      await largeur();
    }
  }
  if (role !== 'membre') {
    // Rien de privé : ni appel, ni donnée reçue, ni texte dans la page.
    const prive = async () => {
      const r = await p.evaluate(() => ({ appels:window.RECUS.map(x => x[0]), recu:window.RECUS.map(x => x[1]).join(' '), page:document.documentElement.outerHTML }));
      const interdits = role === 'visiteur' ? /^(annuaire|fiche|mes_|recrut|mon_|espace|effectif|performances|recherche_clan)/ : /^(fiche|annuaire)/;
      assert.deepEqual(r.appels.filter(x => interdits.test(x)), []);
      assert.ok(!r.recu.includes(PRIVE) && !r.page.includes(PRIVE), 'donnée privée reçue');
      const publics = await p.evaluate(() => window.RECUS.filter(x => x[0] === 'clans_publics').flatMap(x => JSON.parse(x[1]).data));
      assert.ok(publics.every(c => Object.keys(c).sort().join() === 'id,logo,nom,recrutement_ouvert'));
    };
    assert.equal(await p.locator('#cla-q, .cla-tag, .cla-detail, #clans-zone .clan-aide, #clans-zone [class*="clc-"], .cf-encadrement').count(), 0);
    await prive();
    if (n) {
      await cartes.first().click();
      await p.waitForSelector('#modal:not([hidden])');
      assert.equal(await p.textContent('#modal-t'), role === 'visiteur' ? 'Connecte-toi pour voir cette fiche' : 'Fiche réservée aux inscrits validés');
      await largeur(); await photo('invitation');
      // « Retour » ferme la fenêtre, reste sur la page et rend le focus à la carte.
      await p.goBack(); await p.waitForSelector('#modal', { state:'hidden' });
      assert.equal(await p.evaluate(() => location.hash), '#clans');
      await p.waitForFunction(() => document.activeElement?.dataset.carte === '71');
      await cartes.first().click();
      await p.click('#modal-f .ghost'); await p.waitForSelector('#modal', { state:'hidden' });
      await p.waitForFunction(() => !history.state?.couche);
      // Lien direct vers une fiche : invitation, aucun appel privé.
      await p.evaluate(() => { location.hash = '#clans-71'; });
      await p.waitForSelector('.cf-porte'); await largeur(); await prive();
      await p.goBack(); await p.waitForSelector('#cla-cartes');
      if (role === 'visiteur') {
        // Connexion depuis la carte : la fiche visée s'ouvre ensuite.
        await cartes.nth(1).click();
        await p.click('#modal-f .btn:not(.ghost)'); await hash('#compte');
        await p.fill('#c-email', 'essai@test.invalid'); await p.fill('#c-mdp', 'motdepasse');
        await p.click('#f-connexion button[type=submit], #f-connexion .btn');
        await hash('#clans-72'); await p.waitForSelector('#cf-page');
        assert.equal(await p.textContent('#cf-page h1'), 'Clan Bravo');
        // Déconnexion : plus rien de privé dans la page.
        await p.evaluate(() => { location.hash = '#compte'; });
        await p.click('[data-act="deconnexion"]'); await hash('#accueil');
        await p.waitForFunction(x => !document.documentElement.outerHTML.includes(x), PRIVE);
      }
    }
  } else if (n) {
    // Recherche immédiate, tag avec symboles, accents.
    const compte = t => p.waitForFunction(x => document.querySelector('#cla-compte').textContent === x, t);
    await p.fill('#cla-q', 'eclair'); await compte('1 clan');
    await p.fill('#cla-q', 'T¬0'); await compte('1 clan');
    await p.fill('#cla-q', 'rien du tout'); await compte('0 clan');
    await p.getByText('Aucun clan ne correspond à ta recherche.').waitFor(); await largeur();
    await p.click('.cla-rien [data-act="clans-raz"]'); await compte(n + ' clans');
    const total = clans(n).filter(c => c.province === 'Toliara' && c.modes.guerre === '1' && c.recrutement_ouvert).length;
    const attendu = total + (total > 1 ? ' clans' : ' clan');
    const choisir = async () => { await p.selectOption('#cla-province', 'Toliara'); await p.selectOption('#cla-mode', 'guerre'); await p.check('#cla-ouvert'); };
    if (width < 1080) {
      await p.click('#cla-bouton'); await choisir(); await largeur(); await photo('filtres');
      await p.goBack();   // annule sans appliquer
      await p.waitForSelector('#cla-filtres', { state:'hidden' });
      assert.equal(await p.textContent('#cla-compte'), n + ' clans'); assert.equal(await p.inputValue('#cla-province'), '');
      assert.equal(await p.evaluate(() => location.hash), '#clans');
      await p.click('#cla-bouton'); await choisir(); await p.click('[data-act="clans-appliquer"]');
      await p.waitForFunction(() => !history.state?.couche);
      assert.equal(await p.textContent('#cla-bouton'), 'Filtres · 3');
    } else await choisir();
    await compte(attendu);
    // Fiche, puis retour : filtres, place et carte retrouvés.
    const derniere = cartes.last(), id = await derniere.getAttribute('data-carte');
    await derniere.scrollIntoViewIfNeeded();
    const y = await p.evaluate(() => scrollY);
    await derniere.click(); await p.waitForSelector('#cf-page');
    await p.goBack(); await p.waitForSelector('#cla-cartes');
    assert.equal(await p.textContent('#cla-compte'), attendu);
    await p.waitForFunction(i => document.activeElement?.dataset.carte === i, id);
    assert.ok(Math.abs(await p.evaluate(() => scrollY) - y) <= 2, 'place perdue');
    if (width >= 1080) await p.click('#cla-raz'); else { await p.click('#cla-bouton'); await p.click('.cla-filtres [data-act="clans-raz"]'); }
    await compte(n + ' clans');
    await p.waitForFunction(() => !history.state?.couche);   // retour d'historique terminé avant de changer de page
    // Fiches : la première avec résultats, la troisième avec un nom et un règlement très longs.
    for (const i of [72, 71, 73]) {
      await p.evaluate(x => { location.hash = '#clans-' + x; }, i);
      await p.waitForFunction(x => document.querySelector('#cf-page .clan-logo') && location.hash === '#clans-' + x, i);
      await largeur();
      const cadre = await p.innerText('.cf-encadrement');
      if (i === 72) assert.match(cadre, /Sans chef actif\s*$/);
      assert.equal(await p.locator('.cf-encadrement .cf-ligne').count(), { 71:1, 72:0, 73:3 }[i]);
      assert.equal(await p.locator('.cf-identite').getAttribute('class'), 'panel cf-identite clc-' + (i === 71 ? 'acier' : 'cyan'));
      // Encadrement : après les conditions sur téléphone, sous l'identité à gauche sur ordinateur.
      assert.ok(await p.evaluate(large => { const y = s => document.querySelector(s).getBoundingClientRect(), e = y('.cf-encadrement'), c = y('.cf-conditions');
        return large ? e.right < c.left && e.top > y('.cf-identite').bottom : e.top > c.bottom; }, width >= 768), 'place de l’encadrement');
      assert.equal(await p.locator('#cf-page h2').getByText('Résultats officiels').count(), i === 71 ? 1 : 0);
      if (i === 71) assert.match(await p.innerText('.cf-droite'), /Taux de victoire\s*50 %/);
      assert.equal(await p.locator('#cf-page a[href^="javascript"]').count(), 0);
      await p.evaluate(() => scrollTo(0, 0)); await photo('fiche-' + i);
      await p.click('[data-act="clan-suite"]:visible'); await p.getByText('Réduire').first().waitFor();
      await p.click('.cf-bloc summary'); await largeur();
      // Le bas de la fiche reste lisible au-dessus de la barre et du menu.
      await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      assert.ok(await p.evaluate(() => { const b = document.querySelector('.cf-action'), d = document.querySelector('.foot').getBoundingClientRect();
        return getComputedStyle(b).position !== 'fixed' || d.bottom <= b.getBoundingClientRect().top + 1; }), 'bas de fiche masqué');
      await photo('fiche-bas-' + i);
    }
    // Postuler : « Retour » ferme la confirmation sans rien envoyer.
    await p.click('[data-act="clan-postuler"]'); await largeur(); await photo('postuler');
    await p.goBack(); await p.waitForSelector('#modal', { state:'hidden' });
    assert.equal(await p.evaluate(() => location.hash), '#clans-73');
    assert.equal(await p.evaluate(() => window.RECRUTEMENT_TEST), undefined);
    // Clan retiré, puis hors connexion.
    await p.evaluate(() => { location.hash = '#clans-999'; });
    await p.locator('#clans-zone h1').getByText('Fiche indisponible').waitFor();
    await p.evaluate(() => { localStorage.setItem('faux-hors-ligne', '1'); Object.defineProperty(navigator, 'onLine', { value:false, configurable:true });
      /* appareil sans copie : message de panne */ Object.keys(localStorage).filter(k => k.includes('|l|')).forEach(k => localStorage.removeItem(k)); window.FAUX_RPC.fiche_clan = () => { throw new Error('Failed to fetch'); }; location.hash = '#clans-71'; });
    await p.locator('#cla-panne').getByText('Tu es hors connexion.').waitFor(); await largeur();
  }
  // Recherche rapide, pour tous.
  await p.evaluate(() => { location.hash = '#accueil'; });
  await p.keyboard.press('Control+k'); await p.fill('#cherche-q', 'annuaire des clans');
  await p.locator('#cherche-res').getByText('Annuaire des clans').click(); await hash('#clans');
  assert.deepEqual(erreurs, []);
  await p.close();
  console.log('OK', width, role, n);
}
// Étape 4 : marge du menu Android (48 px), comme dans l'application en plein écran.
let MARGE_ANDROID = 48;
async function margeAndroid(p, width) {
  MARGE_ANDROID = width < 900 ? 48 : 0;   // ordinateur : pas de menu Android
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets:{ bottom:MARGE_ANDROID } });
}
// Tout en bas de la page : rien sous le menu ni sous la barre d'action, et chaque commande se touche vraiment.
async function basAccessible(p, zone, ou) {
  const r = await p.evaluate(({ zone, marge }) => {
    scrollTo(0, document.documentElement.scrollHeight);
    const fixe = s => { const e = document.querySelector(s); return e && getComputedStyle(e).position === 'fixed' ? e.getBoundingClientRect().top : innerHeight - marge; };
    const limite = Math.min(fixe('.nav'), fixe('.cf-action')), pied = document.querySelector('.foot').getBoundingClientRect().bottom, caches = [];
    for (const e of document.querySelectorAll(zone + ' :is(a,button,summary)')) {
      if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
      e.scrollIntoView({ block:'center' });
      const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      if (!e.contains(t) || (e.closest('.cf-action') && b.bottom > innerHeight - marge)) caches.push(e.textContent.slice(0, 40));
    }
    scrollTo(0, document.documentElement.scrollHeight);
    return { limite, pied, caches };
  }, { zone, marge:MARGE_ANDROID });
  assert.ok(r.pied <= r.limite + 1, ou + ' : bas masqué ' + JSON.stringify(r));
  assert.deepEqual(r.caches, [], ou + ' : commandes masquées');
}
// Fenêtre ouverte : boutons du bas au-dessus du menu Android, rien ne dépasse.
async function fenetre(p, ou) {
  await p.waitForSelector('#modal:not([hidden])');
  const r = await p.evaluate(marge => { const c = document.querySelector('.modal-c').getBoundingClientRect(), b = [...document.querySelectorAll('#modal-f button')].map(x => x.getBoundingClientRect().bottom);
    return { haut:c.top, bas:Math.max(...b), limite:innerHeight - marge, titre:document.querySelector('#modal-t').scrollWidth <= document.querySelector('.modal-h').clientWidth,
      large:document.querySelector('#modal-b').scrollWidth <= document.querySelector('#modal-b').clientWidth }; }, MARGE_ANDROID);
  assert.ok(r.haut >= 0 && r.bas <= r.limite && r.titre && r.large, ou + ' : fenêtre ' + JSON.stringify(r));
}
// Clan du joueur avec les contenus les plus longs, dans tous les écrans, avec chaque sorte de logo.
async function extremes(browser, width, role, logo) {
  const mien = { nom:LONG, tag:'么'.repeat(4) + '¬'.repeat(4) + 'W'.repeat(16), logo:logo + '.webp', couleur:'violet', fondation:'F'.repeat(60), devise:'D'.repeat(120), province:'P'.repeat(60),
    description:'d'.repeat(1000), conditions_recrutement:'c '.repeat(500), reglement:'R'.repeat(2500) + '\n'.repeat(4) + 'r '.repeat(1248), joueur:'J'.repeat(40), amicaux_publics:true,
    liens:Array.from({ length:5 }, (_, i) => 'https://exemple.invalid/' + String(i).repeat(200)), modes:{ guerre:'1', extraction:'1', detonation:'3' },
    responsables:[{ nom:'N'.repeat(40), role:'chef' }, { nom:'V'.repeat(40), role:'vice_chef' }, { nom:'Vice B', role:'vice_chef' }],
    officiels:[{ jour:'2026-11-20', adversaire:'O'.repeat(60), resultat:1, finale:true }], matchs:[{ date:'2026-11-19', adversaire:'A'.repeat(60), resultat:-1 }] };
  const { p, erreurs } = await ouvrir(browser, width, role, 5, mien), { largeur, hash } = outils(p, width);
  await margeAndroid(p, width);
  const photo = async nom => { if (process.argv[2]) { fs.mkdirSync(process.argv[2], { recursive:true }); await p.screenshot({ path:path.join(process.argv[2], 'x-' + nom + '-' + role + '-' + logo + '-' + width + '.png'), fullPage:nom === 'espace' }); } };
  const logoBon = async zone => { await p.locator(zone + ' .clan-logo').first().scrollIntoViewIfNeeded();
    await p.waitForFunction(([z, casse]) => { const l = document.querySelector(z + ' .clan-logo'), i = l.querySelector('img'); return casse ? !i && l.querySelector('svg text')?.textContent === 'XX' : i?.naturalWidth; }, [zone, logo === 'casse']);
    assert.ok(await p.locator(zone + ' .clan-logo').first().evaluate(l => l.offsetWidth === l.offsetHeight), 'logo carré'); };
  const chef = role === 'chef';
  const sansCasse = () => p.waitForFunction(() => { const l = [...document.querySelectorAll('#compte-zone img[src^="/logo/"]')]; l.forEach(i => { i.loading = 'eager'; }); return l.every(i => i.complete && i.naturalWidth); });
  // Mon compte puis espace « Mon clan ».
  await p.goto('https://dfmm.test/#compte'); await p.waitForSelector('#cm-clan .clan-logo');
  await largeur(); await logoBon('#cm-clan'); await p.locator('.cm-tete').getByText(LONG + ' ·').waitFor(); await sansCasse(); await photo('compte'); await basAccessible(p, '#compte-zone', 'Mon compte');
  await p.click('#cm-clan a'); await p.waitForSelector('#mc-espace .mc-ligne');
  await p.click('.mc-page .clan-aide summary');
  await largeur(); await logoBon('.mc-id'); await sansCasse(); await photo('espace'); await basAccessible(p, '#compte-zone', 'Mon clan');
  const fenetres = ['effectif-clan', 'performances-clan', 'parcours-clan', 'defis-clan', 'annuaire-joueurs', 'recrutement-clan'].concat(chef ? ['clan-modifier'] : ['sortie-clan']);
  for (const a of fenetres) {
    await p.locator('.mc-page [data-act="' + a + '"]').first().click();
    await p.waitForSelector('#modal:not([hidden])'); await p.waitForFunction(() => !/Chargement/.test(document.querySelector('#modal-b').textContent));
    await largeur(); await fenetre(p, a);
    if (a === 'clan-modifier') {
      assert.equal(await p.inputValue('#cf-reglement').then(t => t.length), 5000); await photo('modifier');
      if (logo === 'casse') await p.waitForFunction(() => document.querySelector('#cf-apercu svg'));
    }
    await p.goBack(); await p.waitForSelector('#modal', { state:'hidden' });
    assert.equal(await p.evaluate(() => location.hash), '#compte-clans');
  }
  // Fiche de son clan : règlement entier, puis tout le bas.
  await p.evaluate(() => { location.hash = '#clans-71'; }); await p.waitForSelector('#cf-page');
  await largeur(); await logoBon('.cf-identite'); await photo('fiche');
  await p.click('#cf-page summary'); assert.equal(await p.locator('details.cf-bloc p').evaluate(x => x.textContent.length), 5000);
  for (const b of await p.locator('[data-act="clan-suite"]:visible').all()) await b.click();
  await largeur(); await basAccessible(p, '#clans-zone', 'Fiche'); await photo('fiche-bas');
  if (chef) {
    await p.evaluate(() => { location.hash = '#clans-73'; }); await p.waitForSelector('[data-action="defier"]');
    await p.click('.cf-action [data-action="defier"]'); await p.waitForSelector('#df-form'); await largeur(); await fenetre(p, 'défi');
    await p.goBack(); await p.waitForSelector('#modal', { state:'hidden' });
  }
  // Annuaire long, menu Android compris.
  await p.evaluate(() => { location.hash = '#clans'; }); await p.waitForSelector('#cla-cartes .cla-carte');
  await largeur(); await basAccessible(p, '#clans-zone', 'Annuaire');
  // Session fermée ailleurs, page par page : il ne reste rien de privé.
  await p.evaluate(() => { location.hash = '#compte-clans'; }); await p.waitForSelector('#mc-espace .mc-ligne');
  await p.locator('[data-act="effectif-clan"]').first().click(); await p.locator('#modal-b').getByText('J'.repeat(40)).first().waitFor();   // fenêtre encore ouverte
  await p.evaluate(() => window.EXPIRER());
  await p.waitForFunction(() => !document.body.classList.contains('connecte') && document.querySelector('#f-connexion'));
  await p.waitForTimeout(300); assert.equal(await p.isVisible('#modal'), false);
  assert.deepEqual((await p.evaluate(() => document.body.outerHTML)).match(/.{0,150}(X{60}|R{50}|J{40}|Rival interne)/g) || [], [], 'reste privé');
  assert.deepEqual(erreurs, []);
  await p.close(); console.log('OK', width, 'extrêmes', role, logo);
}
// Accueil → fiche en deux touches, réseau lent, déconnexion sur chaque page des clans.
async function lent(browser, width) {
  const { p, erreurs } = await ouvrir(browser, width, 'membre', 5), { largeur, hash } = outils(p, width);
  p.setDefaultTimeout(15000);
  await margeAndroid(p, width);
  let touches = 0;
  const toucher = async s => { touches++; if (width < 768) await p.tap(s); else await p.click(s); };
  p.logoLent = 1200;
  await p.addInitScript(() => { window.DELAI = 500; });
  await p.goto('https://dfmm.test/#accueil');
  await p.waitForSelector('body.connecte .hm-clans a');
  await toucher('.hm-clans a');
  await p.getByText('Chargement des clans…').waitFor();
  assert.equal(await p.locator('.cla-vide').count(), 3); await largeur();
  await p.waitForSelector('#cla-cartes [data-carte="71"]');
  // Logo encore absent : la place est déjà réservée, rien ne bouge à son arrivée.
  const places = () => p.evaluate(() => [...document.querySelectorAll('[data-carte]')].slice(0, 3).map(x => { const b = x.getBoundingClientRect(); return [b.y + scrollY, b.height]; }));
  const avant = await places();
  await p.waitForFunction(() => document.querySelector('[data-carte="71"] img')?.naturalWidth);
  assert.deepEqual(await places(), avant, 'cartes déplacées');
  await toucher('[data-carte="71"]');
  await p.getByText('Chargement de la fiche…').waitFor(); await largeur();
  assert.equal(await p.locator('.cf-action').count(), 0);   // aucun bouton avant les droits
  await p.waitForSelector('#cf-page'); assert.equal(touches, 2);
  // Deux fiches demandées coup sur coup, puis retour avant la réponse : toujours la bonne page.
  await p.evaluate(() => { location.hash = '#clans-72'; }); await p.evaluate(() => { location.hash = '#clans-73'; });
  await p.waitForSelector('#cf-page'); await p.waitForTimeout(700);
  assert.equal(await p.textContent('#cf-page h1'), LONG);
  await p.evaluate(() => { location.hash = '#clans-74'; }); await p.goBack();
  await p.waitForSelector('#cf-page'); await p.waitForTimeout(700);
  assert.equal(await p.textContent('#cf-page h1'), LONG);
  // Lien direct : jamais « réservée » ni « connecte-toi » pendant que le compte se charge.
  await p.addInitScript(() => { window.TITRES = []; new MutationObserver(() => { const t = document.querySelector('#clans-zone h1')?.textContent; if (t && !window.TITRES.includes(t)) window.TITRES.push(t); }).observe(document, { childList:true, subtree:true }); });
  await p.goto('https://dfmm.test/?direct=1#clans-71'); await p.waitForSelector('#cf-page');
  assert.doesNotMatch((await p.evaluate(() => window.TITRES)).join(' | '), /réservée|Connecte-toi/);
  // Candidature : double touche sur réseau lent, un seul envoi.
  await p.evaluate(() => { location.hash = '#clans-73'; });
  await p.click('[data-act="clan-postuler"]'); await fenetre(p, 'postuler');
  await p.getByRole('button', { name:'Envoyer ma candidature' }).evaluate(b => { b.click(); b.click(); });
  await p.waitForSelector('#modal', { state:'hidden' });
  assert.equal(await p.evaluate(() => window.RECRUTEMENT_ENVOIS), 1);
  // Déconnexion pendant la lecture d'une fiche, puis fiche ouverte, puis annuaire : seules les cartes publiques restent.
  for (const [ou, attendre] of [['#clans-72', null], ['#clans-71', '#cf-page'], ['#clans', '#cla-q']]) {
    await p.goto('https://dfmm.test/?fin=' + ou.slice(1) + ou); await p.waitForSelector(attendre || '#clans-zone [role=status]');
    if (!attendre) await p.waitForSelector('body.connecte');
    await p.evaluate(() => { window.RECUS.length = 0; window.EXPIRER(); });
    await p.waitForSelector('body:not(.connecte)');
    await p.waitForSelector(ou === '#clans' ? '#cla-cartes button.cla-carte' : '.cf-porte'); await p.waitForTimeout(700);
    assert.equal(await p.locator('#cf-page, #cla-q, .cla-tag').count(), 0);
    assert.ok(!(await p.evaluate(() => document.documentElement.outerHTML)).includes(PRIVE), ou + ' : reste privé');
  }
  // Coupure : les cartes déjà lues restent, avec « Réessayer ».
  await p.evaluate(() => { localStorage.setItem('faux-hors-ligne', '1'); Object.keys(localStorage).filter(k => k.includes('|l|')).forEach(k => localStorage.removeItem(k)); window.FAUX_RPC.clans_publics = () => { throw new Error('Failed to fetch'); }; location.hash = '#accueil'; });
  await p.evaluate(() => { location.hash = '#clans'; });
  await p.locator('#cla-panne').getByText('Tu es hors connexion.').waitFor(); assert.equal(await p.locator('.cla-carte').count(), 5); await largeur();
  assert.deepEqual(erreurs, []);
  await p.close(); console.log('OK', width, 'réseau lent, deux touches, déconnexion');
}
(async () => {
  const browser = await chromium.launch({ executablePath:fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined });
  try {
    for (const width of (process.env.LARGEURS || '320,380,1280').split(',').map(Number)) {
      const partie = p => !process.env.PARTIE || process.env.PARTIE === p;
      if (partie('pages')) for (const n of [0, 5, 50]) for (const role of ['visiteur', 'membre', 'attente']) await essai(browser, width, role, n);
      if (partie('extremes')) for (const [role, logo] of [['chef', 'blanc'], ['affilie', 'noir'], ['chef', 'casse']]) await extremes(browser, width, role, logo);
      if (partie('lent')) await lent(browser, width);
    }
  } finally { await browser.close(); }
})();

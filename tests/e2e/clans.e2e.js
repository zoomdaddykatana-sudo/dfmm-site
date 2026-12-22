// node tests/e2e/clans.e2e.js [dossier de captures]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const SITE = path.resolve(__dirname, '../..');
const lire = f => fs.readFileSync(path.join(SITE, f), 'utf8');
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
base.membres.push({ id: 1, user_id: 'admin-faux', matricule: 99711, nom_gamer: 'Test', statut: 'actif', date_approbation: '2026-11-18T00:00:00Z' });
const html = lire('index.html').replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/,
  '<script src="tests/e2e/faux-supabase.js"></script><script src="tests/e2e/clans-faux.js"></script>');
async function essai(browser, width, role, actif) {
  const p = await browser.newPage({ viewport: { width, height: 800 }, serviceWorkers: 'block' });
  const erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message));
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  await p.clock.setFixedTime(new Date('2026-11-22T09:00:00Z'));
  await p.addInitScript(({ base, role, actif }) => {
    window.FAUSSE_BASE = base;
    window.FAUX_ROLE = role;
    if (role !== 'admin') localStorage.setItem('faux-membre', '1');
    if (role === 'visiteur') {
      localStorage.setItem('faux-visiteur','1');
      const joueur = { mat:'DFMM-99711', nom:'[Déjà] Test', rang:1, n:2, val:15 };
      base.publications.push({ id:1, saison_id:1, type:'final', publie_le:'2026-11-21T12:00:00Z', coupure:'2026-11-21T11:00:00Z',
        contenu:{ nb_matchs:2, nb_joueurs:1, categories:[{ kind:'MOST', label:'MOST Medic', key:'med', lignes:[joueur], laureats:[joueur] }] } });
    }
    if (actif) base.parametres.find(x => x.cle === 'clans_actifs').valeur = true;
  }, { base, role, actif });
  await p.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== 'https://dfmm.test') return r.abort();
    if (url.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html });
    const fichier = path.join(SITE, url.pathname);
    return fs.existsSync(fichier) ? r.fulfill({ path: fichier }) : r.abort();
  });
  // Fenêtre refermée dans l'espace du clan : laisser finir le retour d'historique avant de changer d'adresse.
  const aller = p.goto.bind(p);
  p.goto = async (...x) => { await p.waitForFunction(() => !document.querySelector('#modal') || !document.querySelector('#modal').hidden || !history.state?.couche); return aller(...x); };
  const largeur = async () => assert.ok(await p.evaluate(() => [document.documentElement, document.querySelector('#modal-b')]
    .every(z => z.scrollWidth <= z.clientWidth + 1)), 'Débordement ' + width);
  if (role === 'visiteur') {
    await p.goto('https://dfmm.test/#accueil');
    if (actif) await p.getByText('3 clans reconnus par DFMM').waitFor();
    else assert.equal(await p.isVisible('#home-clans'),false);
    await largeur();
    await p.goto('https://dfmm.test/#reglement');
    await p.click('[data-goto="r-donnees"]');
    await p.waitForSelector('#r-donnees');
    assert.match(await p.innerText('#r-donnees'),/elles figurent|figurent dans la sauvegarde privée/);
    await largeur();
    await p.goto('https://dfmm.test/#classements');
    await p.waitForSelector('.cl-tab b');
    if (actif) {
      await p.waitForSelector('.cl-res .clan-mini');
      await p.locator('.cl-tab .clan-mini').evaluate(img => img.decode());
      assert.equal(await p.locator('.cl-tab b').textContent(),'[Déjà] Test');
      assert.equal(await p.locator('.cl-tab a, .cl-tab button').count(),0);
      assert.doesNotMatch(await p.innerText('#cl-body'),/Clan test|Motif|sanction/i);
      if (width === 1280 && process.argv[2]) {
        fs.mkdirSync(process.argv[2],{recursive:true});
        await p.screenshot({path:path.join(process.argv[2],'classement-f.jpg'),quality:78});
      }
    } else assert.equal(await p.locator('.clan-mini').count(),0);
    await largeur();
    await p.keyboard.press('Control+k');
    await p.fill('#cherche-q','annuaire');
    assert.equal(/Annuaire des clans/.test(await p.innerText('#cherche-res')),actif);
    assert.doesNotMatch(await p.innerText('#cherche-res'),/Joueurs qui cherchent/);
    // Annuaire du visiteur : identifiant, nom, logo et recrutement, rien d'autre ; clans fermés, aucune carte.
    await p.goto('https://dfmm.test/#clans');
    if (actif) {
      await p.waitForSelector('#cla-cartes .cla-carte');
      assert.deepEqual(await p.locator('.cla-carte').evaluateAll(l => l.map(x => [x.tagName, x.dataset.carte, x.querySelector('.cla-texte').innerText.replace(/\s+/g,' ').trim(), !!x.querySelector('.clan-logo')])),
        [['BUTTON','71','Clan test Recrutement ouvert',true],['BUTTON','72','Équipe test Recrutement fermé',true],['BUTTON','73','Autre équipe Recrutement ouvert',true]]);
      assert.deepEqual(await p.evaluate(() => [...new Set(window.FAUX_RPC.clans_publics().flatMap(c => Object.keys(c)))].sort()),['id','logo','nom','recrutement_ouvert']);
      assert.doesNotMatch(await p.evaluate(() => document.querySelector('#clans-zone').outerHTML),/Toliara|Mahajanga|A-B|Chef fictif|Vice fictif/);
    } else {
      await p.getByText('Les clans sont momentanément indisponibles.').waitFor();
      assert.equal(await p.locator('.cla-carte').count(),0);
    }
    await largeur();
    await p.goto('https://dfmm.test/#compte-clans');
    assert.equal(await p.locator('a[href^="#clans-"]:visible').count(),0);
    assert.equal(await p.evaluate(() => (window.APPELS || []).some(([n]) => ['performances_clan','fiche_clan','annuaire_clans','annuaire_joueurs_clan'].includes(n))),false);
    assert.deepEqual(erreurs,[]);
    await p.close();
    console.log('OK',width,role,actif);
    return;
  }
  await p.goto('https://dfmm.test/#compte-clans');
  if (actif || role === 'admin') await p.waitForSelector('.clan-aide');
  else await p.getByText('Les clans sont momentanément indisponibles.').waitFor();
  await largeur();
  assert.equal(await p.locator('[data-act="defis-clan"]').count(), actif || role === 'admin' ? 1 : 0);
  if (!actif && role !== 'admin') {
    assert.equal(await p.locator('#compte-zone a[href^="#clans"]').count(), 0);
    assert.equal(await p.locator('[data-act="effectif-clan"]').count(), 0);
    assert.equal(await p.locator('[data-action="demander"]').count(),0);
  } else {
    assert.equal(await p.locator('#mc-gestion .mc-ligne').count(),['chef','vice_chef'].includes(role) ? 5 : 0);
    await p.click('.clan-aide summary');
    await largeur();
    await p.click('.clan-aide summary');
    if (role === 'chef') {
      await p.click('#mc-gestion a');
      await p.waitForURL('**/#discussions-c-71-general');
      await p.waitForSelector('#di-texte');
      await largeur();
      await p.goto('https://dfmm.test/#compte-clans');
      await p.click('#mc-gestion [data-act="defis-clan"]');
      await p.getByText('Aucun défi pour le moment.').waitFor();
      assert.equal(await p.locator('#modal-b a[href="#agenda"]').count(),1);
      await p.click('#modal-f .btn');
    }
    const equipe = p.locator('[data-act="effectif-clan"]');
    if (role === 'membre') assert.equal(await equipe.count(), 0);
    else {
      if (role === 'admin') { await p.goto('https://dfmm.test/#admin-clans'); await p.locator('.adm-clan summary').first().click(); }
      await equipe.click();
      await p.getByText('Essai · Deux semaines').waitFor();
      await largeur();
      const boutons = await p.locator('[data-act="direction-clan"]').evaluateAll(bs => [...new Set(bs.map(b => b.dataset.action))].sort());
      const attendus = { admin: ['absence','fondateur','refuser','valider'], chef: ['bannissement','essai','fin_essai','role','succession'],
        vice_chef: ['contester','defense','depart'] };
      assert.deepEqual(boutons, attendus[role] || []);
      if (process.argv[2] && width !== 320 && ['chef','admin','vice_chef'].includes(role)) {
        fs.mkdirSync(process.argv[2], { recursive: true });
        await p.screenshot({ path: path.join(process.argv[2], 'roles-' + role + '-' + width + '.jpg') });
      }
      const action = { admin: 'refuser', chef: 'role', vice_chef: 'defense' }[role];
      if (action) {
        await p.click('[data-action="' + action + '"]');
        if (role === 'chef') await p.selectOption('#cl-role', 'capitaine');
        if (role === 'vice_chef') await p.fill('#cl-texte', 'Défense fictive');
        await largeur();
        await p.click('#modal-f .btn:not(.ghost)');
        await p.waitForSelector('#modal', { state: 'hidden' });
        assert.equal(await p.evaluate(() => window.DECISION_TEST.p_action), role === 'chef' ? 'capitaine' : action);
        if (role === 'vice_chef') {
          await equipe.click();
          await p.getByText('La décision de Katana est encore attendue.',{ exact:false }).filter({ visible:true }).last().waitFor();
          assert.equal(await p.locator('[data-act="direction-clan"][data-action="depart"]').count(),0);
          await largeur();
          await p.click('#modal-f .btn');
        }
      } else await p.click('#modal-f .btn');
    }
    const perf = p.locator('[data-act="performances-clan"]');
    const chef = ['chef','vice_chef'].includes(role);
    const direction = chef || role === 'affilie';
    assert.equal(await perf.count(),['admin','membre'].includes(role) ? 0 : 1);
    if (await perf.count()) {
      await perf.click();
      await p.getByText('Performances LEAGUE UV',{exact:true}).filter({visible:true}).last().waitFor();
      await p.waitForSelector('#modal:not([hidden])');
      assert.equal(await p.getByText('Meilleur joueur du clan').count(),direction ? 1 : 0);
      assert.equal(await p.locator('#partage-clan').count(),chef ? 1 : 0);
      if (chef) {
        await p.getByText(/Élim. 12/).waitFor();
        assert.equal(await p.isChecked('#partage-clan'),false);
        if (process.argv[2] && role==='chef') await p.screenshot({path:path.join(process.argv[2],'performances-'+width+'.jpg')});
        await p.check('#partage-clan');
        await p.click('#modal-f .btn:not(.ghost)');
        await p.waitForFunction(()=>window.PARTAGE);
      } else if (!direction) {
        await p.getByText(/n’est pas accessible/).waitFor();
        await p.click('#modal-f .ghost');
        await p.evaluate(()=>{ window.PARTAGE=true; });
        await perf.click();
        await p.getByText('1 · Test 2').waitFor();
        assert.doesNotMatch(await p.innerText('#modal-b'),/Meilleur joueur|Élim. 12/);
      }
      await largeur();
      await p.click('#modal-f .ghost');
    }
    await p.goto('https://dfmm.test/#clans-71');
    await p.waitForSelector('#cf-page');
    await p.getByText('5 affiliés',{ exact:true }).waitFor();
    assert.equal(await p.innerText('.cf-encadrement').then(t => t.replace(/\s+/g,' ')),'Encadrement Chef Chef fictif Vice-chef Vice fictif');
    assert.doesNotMatch(await p.innerText('#cf-page'),/Test [1-5]/);   // jamais la liste des affiliés
    assert.doesNotMatch(await p.innerText('#cf-page'),/Résultats officiels|Tournois gagnés|Taux de victoire/);
    await largeur();
    if (!['chef','vice_chef'].includes(role)) {
      assert.equal(await p.locator('[data-act="clan-modifier"]').count(), 0);
      assert.equal(await p.getByText('Fiche à compléter').count(), 0);
    } else {
      await p.getByText('Fiche à compléter').waitFor();
      await p.click('[data-act="clan-modifier"]');
      await p.fill('#cf-tag', 'a-b¬C');
      assert.equal(await p.textContent('#cf-aide'), 'Tag déjà pris.');
      await p.fill('#cf-tag', 'ABD');
      assert.match(await p.textContent('#cf-aide'), /proches.*ABC/);
      // Couleur : huit choix de 48 px, aperçu immédiat, envoyée avec la fiche.
      assert.equal(await p.locator('.cf-choix label').count(), 8);
      assert.ok(await p.locator('.cf-choix label').evaluateAll(l => l.every(x => x.getBoundingClientRect().height >= 48)));
      assert.equal(await p.isChecked('[name="cf-couleur"][value="acier"]'), true);
      await p.locator('.cf-choix label', { hasText:'Violet' }).click();
      assert.equal(await p.getAttribute('#cf-apercu', 'class'), 'clc-violet');
      if (process.argv[2] && role === 'vice_chef') { fs.mkdirSync(process.argv[2], { recursive:true }); await p.locator('.cf-choix').scrollIntoViewIfNeeded(); await p.screenshot({ path:path.join(process.argv[2], 'couleur-' + width + '.png') }); }
      await p.fill('#cf-fondation', 'Mai 2021');
      await p.fill('#cf-devise', 'Ensemble sur le terrain');
      await p.fill("#cf-conditions_recrutement","Disponible le soir");
      await p.uncheck("#cf-ouvert");
      await p.selectOption('#cf-guerre', '1');
      await p.setInputFiles('#cf-logo', path.join(SITE, 'icons/icone-512.png'));
      await largeur();
      await p.click('#modal-f .btn:not(.ghost)');
      await p.waitForSelector('#modal', { state: 'hidden' });
      assert.deepEqual(await p.evaluate(() => window.LOGO_TEST), ['clans', 'image/webp', 256, 256]);
      // La fiche se relit seule après l'enregistrement.
      await p.getByText('Mai 2021',{ exact:true }).waitFor();
      assert.equal(await p.evaluate(() => window.FICHE_TEST.couleur), 'violet');
      assert.equal(await p.locator('.cf-identite.clc-violet').count(), 1);
      assert.equal(await p.locator('.cf-courbes').evaluate(x => getComputedStyle(x).stroke), 'rgb(194, 167, 255)');
      await p.getByText("Disponible le soir").waitFor();
      await p.locator('#cf-page').getByText("Recrutement fermé").waitFor();
      assert.match(await p.innerText('.cf-mode'),/1\s*Guerre/);
      assert.equal(await p.getByText('Fiche à compléter').count(), 0);
      await largeur();
      if (process.argv[2] && width !== 320) {
        await p.waitForSelector('#toast', { state: 'hidden', timeout: 6000 });
        fs.mkdirSync(process.argv[2], { recursive: true });
        await p.screenshot({ path: path.join(process.argv[2], 'clan-' + width + '.jpg'), quality: 80 });
      }
    }
    await p.goto('https://dfmm.test/#compte-clans');
    await p.waitForSelector('.clan-aide');
  }
  const action = a => p.locator('[data-act="dossier-clan"][data-action="' + a + '"]').first();
  const capture = async nom => {
    if (!process.argv[2]) return;
    fs.mkdirSync(process.argv[2], { recursive:true });
    await p.waitForSelector('#toast', { state:'hidden', timeout:6000 });
    await p.screenshot({ path:path.join(process.argv[2],nom+'.jpg'), quality:78 });
  };
  if (role==='membre' && !actif) assert.equal(await p.locator('[data-act="nouveau-clan"]').count(),0);
  if (role==='affilie') await p.getByText('Dossier expiré').waitFor();
  if (role==='membre' && actif) {
    await action('non').click();
    await p.waitForSelector('[data-id="74"][data-action="non"]', { state:'detached' });
    await action('oui').click();
    await action('oui').waitFor({ state:'detached' });
    // Joueur déjà confirmé : retrait après une question, sans effet si on revient en arrière.
    await p.getByText('Tu as confirmé ta participation.',{ exact:false }).waitFor();
    await action('retirer').click();
    await p.click('#modal-f .ghost');
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_action),'oui');
    await action('retirer').click();
    await largeur();
    await p.click('#modal-f .btn:not(.ghost)');
    await action('retirer').waitFor({ state:'detached' });
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_action),'retirer');
    await p.click('[data-act="nouveau-clan"]');
    assert.equal(await p.locator('.cf-choix').count(),0);   // la couleur se choisit une fois le clan reconnu
    await p.fill('#cf-nom','Clan fictif');
    await p.fill('#cf-tag','CF');
    await p.setInputFiles('#cf-logo',path.join(SITE,'icons/icone-512.png'));
    const choisir = async texte => {
      await p.fill('#cc-nom',texte);
      await p.locator('#cc-resultats button').first().click();
    };
    await choisir('Essai 2');
    await p.locator('#cc-liste input').nth(1).check();
    for (let i=3;i<=8;i++) await choisir('9940'+i);
    await largeur();
    await p.click('#modal-f .btn:not(.ghost)');
    await action('remplacer').waitFor();
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_data.joueurs[1].fondateur),true);
    await p.getByText('6 / 8 confirmations').waitFor();
    await largeur();
    if (width===380) {
      await p.locator('.clan-detail.panel').first().evaluate(z => window.scrollBy(0,z.getBoundingClientRect().top - 70));
      await capture('creation-mobile');
    }
    await action('remplacer').click();
    await choisir('99409');
    await p.click('#modal-f .btn:not(.ghost)');
    await p.getByText('DFMM-99409',{exact:false}).first().waitFor();
    await p.getByText('6 / 8 confirmations').waitFor();
    await largeur();
    await p.getByText('Un joueur s’est retiré.',{ exact:false }).waitFor();
    await action('annuler').click();
    await largeur();
    await p.click('#modal-f .btn:not(.ghost)');
    await action('annuler').waitFor({ state:'detached' });
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_action),'annuler');
  }
  if (role==='admin') {
    await p.goto('https://dfmm.test/#admin');
    const aFaire = p.locator('.adm-actions');
    await aFaire.locator('a[href="#admin-clans-creations"] .adm-n').getByText('4').waitFor();
    assert.match(await aFaire.locator('a[href="#admin-clans"]').innerText(),/Clan test[\s\S]*1/);
    await largeur();
    if (process.argv[2] && width !== 320) await capture('a-faire-' + width);
    await p.click('.adm-bord a[href="#admin-clans-creations"]');
    await action('exception').waitFor();
    await largeur();
    if (width===1280) await capture('creation-admin');
    await action('exception').click();
    await action('exception').waitFor({state:'detached'});
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_action),'exception');
    await action('refuser').click();
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_action),'exception');
    await p.fill('#motif-clan-75','Motif fictif');
    await action('refuser').click();
    await p.locator('#motif-clan-75').waitFor({ state:'detached' });
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_data.motif),'Motif fictif');
    await action('valider').click();
    await p.waitForSelector('[data-id="77"]',{ state:'detached' });
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_action),'valider');
    await action('valider').click();
    await p.getByText(/Clan non créé/).waitFor();
    await p.getByText('Aucun dossier à examiner.').waitFor();
    await p.goto('https://dfmm.test/#admin');
    await p.locator('.adm-a-jour a[href="#admin-clans-creations"]').waitFor();
    // Onglet déjà ouvert : relu à chaque arrivée depuis le tableau de bord.
    const lectures = () => p.evaluate(() => (window.APPELS || []).filter(([n]) => n === 'mes_dossiers_clan').length);
    await p.click('.adm-a-jour a[href="#admin-clans-creations"]'); await p.getByText('Aucun dossier à examiner.').waitFor();
    const avant = await lectures();
    await p.evaluate(() => { location.hash = '#admin'; }); await p.locator('.adm-bord').waitFor();
    await p.click('.adm-a-jour a[href="#admin-clans-creations"]'); await p.getByText('Aucun dossier à examiner.').waitFor();
    assert.equal(await lectures(), avant + 1);
  }
  const perso = p.locator('[data-act="recrutement-clan"]:not([data-clan])');
  const gestion = p.locator('[data-act="recrutement-clan"][data-clan]:not([data-inviter])');
  const decision = a => p.locator('[data-act="decision-recrutement"][data-action="' + a + '"]').first();
  const ferme = () => p.waitForSelector('#modal',{state:'hidden'});
  if (role === 'membre' && !actif) assert.equal(await perso.count(),0);
  if (actif) assert.equal(await gestion.count(),['chef','vice_chef'].includes(role) ? 1 : 0);
  if (role === 'membre' && actif) {
    await p.goto('https://dfmm.test/#clans-71');
    await p.click('[data-act="clan-postuler"]');
    assert.equal(await p.textContent('#modal-t'),'Postuler à Clan test');
    assert.equal(await p.isChecked('#cr-accord'),false);
    const envoi = () => p.getByRole('button',{name:'Envoyer ma candidature',exact:true});
    // Refus de la base (compte suspendu entre-temps) : la fenêtre et le choix restent, l'erreur s'affiche.
    await p.check('#cr-accord');
    await largeur();
    await p.evaluate(() => { window.RECRUTEMENT_REFUS = 'Compte indisponible.'; });
    await envoi().click();
    await p.locator('#toast.err').getByText('Compte indisponible.').waitFor();
    assert.equal(await p.isChecked('#cr-accord'),true);
    // Double touche : un seul envoi. Case cochée, puis décochée après retrait et expiration.
    for (const accord of [true,false]) {
      if (!accord) await p.click('[data-act="clan-postuler"]');
      if (accord !== await p.isChecked('#cr-accord')) await p.click('#cr-accord');
      await p.evaluate(() => { window.RECRUTEMENT_REFUS = ''; window.RECRUTEMENT_ENVOIS = 0; window.RECRUTEMENT_ATTENTE = new Promise(ok => { window.LIBERER = ok; }); });
      await envoi().evaluate(b => { b.click(); b.click(); });
      assert.equal(await envoi().isDisabled(),true);
      assert.equal(await p.evaluate(() => window.RECRUTEMENT_ENVOIS),1);
      // Fenêtre fermée pendant l'envoi : la fiche se met quand même à jour.
      if (!accord) { await p.click('#modal-f .ghost'); await ferme(); }
      await p.evaluate(() => { window.LIBERER(); window.RECRUTEMENT_ATTENTE = null; });
      await ferme();
      await p.getByRole('button',{name:'Suivre ma candidature',exact:true}).waitFor();
      assert.equal(await p.evaluate(() => window.RECRUTEMENT_TEST.p_accord),accord);
      if (accord) {   // candidature expirée : « Postuler » revient
        await p.evaluate(() => { window.FAUX_RPC.recrutement_clan().demandes.shift(); });
        await p.evaluate(() => { location.hash = '#clans'; });
        await p.waitForSelector('#cla-cartes');
        await p.evaluate(() => { location.hash = '#clans-71'; });
        await p.waitForSelector('[data-act="clan-postuler"]');
      }
    }
    await p.getByRole('button',{name:'Suivre ma candidature',exact:true}).waitFor();
    assert.equal(await p.locator('[data-act="clan-postuler"]').count(),0);
    await p.goto('https://dfmm.test/#compte-clans');
    await perso.click();
    await p.getByText('« Bienvenue dans notre équipe ! »').first().waitFor();
    await largeur();
    if (width===380) await capture('recrutement-mobile');
    await p.check('#cr-cherche');
    assert.ok(await p.isDisabled('#cr-refus'));
    await p.click('#modal-f .btn');
    await p.click('[data-act="annuaire-joueurs"]');
    await p.locator('#modal-b').getByText('DFMM-99711',{exact:false}).waitFor();
    assert.doesNotMatch(await p.innerText('#modal-b'),/motif|sanction|banni/i);
    await largeur();
    await p.click('#modal-f .btn');
    await perso.click();
    assert.ok(await p.isChecked('#cr-cherche'));
    await p.uncheck('#cr-cherche');
    await p.check('#cr-refus');
    assert.ok(await p.isDisabled('#cr-cherche'));
    await decision('retirer').click();
    await ferme();
    await perso.click();
    assert.equal(await p.isChecked('#cr-refus'),true);
    await decision('refuser').click();
    await ferme();
    await perso.click();
    await decision('accepter').click();
    await ferme();
    await perso.click();
    await p.locator('.clan-recrutement summary').first().click();
    await p.getByText('Ce joueur appartient déjà à un autre clan').waitFor();
    assert.equal(await decision('accepter').count(),0);
    await largeur();
  }
  if (['chef','vice_chef'].includes(role)) {
    await gestion.click();
    assert.equal(await p.getByText('Parcours partagé').count(),1);
    await p.getByText('Parcours partagé').click();
    await p.getByText('Équipe fictive · Capitaine',{ exact:false }).waitFor();
    assert.doesNotMatch(await p.innerText('#modal-b'),/motif|sanction|bannissement|exclusion/i);
    await p.fill('#cr-nom','Essai 3');
    await p.click('#cr-liste button');
    assert.equal(await p.getAttribute('#cr-message','maxlength'),'200');
    await p.fill('#cr-message','Une place est libre dans notre équipe.');
    await largeur();
    if (width===1280 && role==='chef') await capture('recrutement-ordinateur');
    await p.click('#cr-inviter');
    await ferme();
    await gestion.click();
    await p.getByText('« Une place est libre dans notre équipe. »').waitFor();
    // Correction 3 : le clan annule son invitation, elle passe dans l'historique sans autre bouton.
    assert.equal(await decision('annuler').count(),1);
    await largeur();
    if (width===380 && role==='chef') await capture('invitation-annuler');
    await p.waitForSelector('#toast',{state:'hidden',timeout:8000});   // « Invitation envoyée. » passe devant le bouton
    await decision('annuler').click();
    await ferme();
    assert.deepEqual(await p.evaluate(() => [window.RECRUTEMENT_TEST.p_action,window.RECRUTEMENT_TEST.p_id,window.RECRUTEMENT_TEST.p_clan]),['annuler',17,71]);
    await gestion.click();
    assert.equal(await decision('annuler').count(),0);
    await p.locator('.clan-recrutement > details summary').last().click();
    await p.getByText('Annulée par le clan').waitFor();
    await decision('accepter').click();
    await ferme();
    await gestion.click();
    await decision('refuser').click();
    await ferme();
    assert.equal(await p.evaluate(() => window.RECRUTEMENT_TEST.p_action),'refuser');
  }
  if (!actif && role !== 'admin') {
    assert.equal(await p.locator('[data-act="parcours-clan"]').count(),0);
  } else {
    await p.goto('https://dfmm.test/?session=e#compte-clans');
    await p.click('[data-act="parcours-clan"]');
    await p.getByText(/Ancienneté cumulée · 9 j/).waitFor();
    await largeur();
    if (width===380 && role==='affilie') await capture('parcours-mobile');
    await p.click('#modal-f .btn');
    const sortie = a => p.locator('[data-act="sortie-clan"][data-action="'+a+'"]').first();
    if (role==='chef') {
      assert.equal(await sortie('depart').count(),0);
      for (const a of ['lever','exclusion','bannissement']) {
        await p.click('[data-act="effectif-clan"]');
        if (a==='lever') {
          await p.getByText(/Bannissements en cours/).click();
          await p.getByText('Décision de l’administration · Elle seule peut la lever').waitFor();
          assert.equal(await sortie('lever').count(),1);
        }
        if (a==='exclusion') {
          await p.getByText(/Historique des sorties/).click();
          await largeur();
          if (width===1280) await capture('sorties-ordinateur');
        }
        await sortie(a).click();
        if (a!=='lever') await p.fill('#cs-motif','Motif fictif');
        if (a==='bannissement') {
          assert.deepEqual(await p.locator('#cs-jours option').evaluateAll(os=>os.map(o=>o.value)),['','1','3','7','14','30','90','0']);
          await p.selectOption('#cs-jours','7');
        }
        await largeur();
        await p.click('#modal-f .btn:not(.ghost)');
        await ferme();
        assert.equal(await p.evaluate(()=>window.SORTIE_TEST.p_action),a);
      }
      // Contrôle 2 : un chef qui peut partir (successeur proposé ou dernier affilié) est prévenu.
      await p.evaluate(() => document.querySelector('main').insertAdjacentHTML('beforeend',
        '<button data-act="sortie-clan" data-action="depart" data-chef="1" data-clan="71" data-id="199" data-nom="Clan test">Quitter</button>'));
      await sortie('depart').click();
      await p.getByText(/Si tu es le dernier affilié, le clan est archivé/).waitFor();
      await largeur();
      await p.click('#modal-f .ghost');
    } else if (role==='admin') {
      // Outils de l'administration sortis de Mon compte (22/12/2026) : une ligne par clan dans Administration > Clans.
      assert.equal(await p.locator('#compte-zone').locator('a[href^="#admin"],[data-act="clan"]').count(),0);
      await p.goto('https://dfmm.test/?session=e#admin-clans');
      const ligne = p.locator('.adm-clan').first();
      await ligne.waitFor();
      assert.equal(await p.locator('.adm-clan[open]').count(),0);
      await largeur();
      if (process.argv[2]) await capture('admin-clans-ferme-' + width);
      await ligne.locator('summary').click();
      for (const x of ['Voir la fiche','Gestion et effectif','Changer de chef']) await ligne.getByText(x,{exact:true}).waitFor();
      await largeur();
      if (process.argv[2]) await capture('admin-clans-' + width);
      await p.click('[data-act="effectif-clan"]');
      await p.click('[data-action="valider"]');
      await p.click('#modal-f .btn:not(.ghost)');
      await p.getByText('Choisis une durée.').waitFor();
      await p.selectOption('#cs-jours','0');
      await p.click('#modal-f .btn:not(.ghost)');
      await ferme();
      assert.equal(await p.evaluate(()=>window.DECISION_TEST.p_texte),'0');
      assert.equal(await p.locator('.adm-clan[open]').count(),1);   // la liste relue garde le clan ouvert
      await p.goto('https://dfmm.test/?session=e#admin-clans-defis');
      await p.getByText('Déclaré par Clan test · Victoire de Clan test').waitFor();
      assert.equal(await p.locator('#adm-clans a[href="#discussions-d-5"]').count(),1);
      await largeur();
      if (process.argv[2]) await p.screenshot({ path:path.join(process.argv[2],'trancher-' + width + '.jpg'),quality:75 });
      await p.waitForSelector('#toast',{ state:'hidden',timeout:8000 });   // à 320 px, il couvre le bouton quelques secondes
      await p.click('[data-tranche="sans_resultat"]');
      await p.getByText('Sans résultat. La décision est définitive',{ exact:false }).waitFor();
      await largeur();
      await p.click('#modal-f .btn:not(.ghost)');
      await p.getByText('Aucun défi à trancher.').waitFor();
      assert.deepEqual(await p.evaluate(()=>window.TRANCHE_TEST),{ p_id:5,p_revision:4,p_resultat:'sans_resultat' });
    } else if (role!=='membre') {
      assert.equal(await p.getByText('Pendant ta suspension, tu peux quitter ce clan',{ exact:false }).count(),role==='capitaine' ? 1 : 0);
      await sortie('depart').click();
      assert.deepEqual((await p.locator('#cs-motif option').allTextContents()).slice(1),[
        'Manque de disponibilité','Manque d’activité du clan','Mauvaise ambiance','Problème avec la direction',
        'Conflit avec un membre','Objectifs différents','Souhait de rejoindre un autre clan','Création de son propre clan',
        'Arrêt du jeu','Raison personnelle','Je préfère ne pas préciser']);
      await p.click('#modal-f .ghost');
      assert.equal(await p.evaluate(()=>window.SORTIE_TEST),undefined);
      await sortie('depart').click();
      await p.click('#modal-f .btn:not(.ghost)');
      await p.getByText('Indique un motif.').waitFor();
      await p.selectOption('#cs-motif','Raison personnelle');
      assert.equal(await p.getAttribute('#cs-note','maxlength'),'500');
      await p.fill('#cs-note','Essai privé');
      await largeur();
      await p.click('#modal-f .btn:not(.ghost)');
      await ferme();
      await p.getByText(/Temps restant avant de postuler/).waitFor();
      assert.equal(await p.evaluate(()=>window.SORTIE_TEST.p_commentaire),'Essai privé');
    }
  }
  if (actif && ['membre','chef'].includes(role)) {
    await p.goto('https://dfmm.test/?defi=h#clans-71');
    if (role === 'membre') await p.waitForSelector('[data-action="relever"]');
    if (role === 'chef') {
      await p.waitForSelector('#cf-page');
      assert.equal(await p.locator('[data-action="relever"],[data-action="ouverture"],[data-action="historique"]').count(),0);   // réglages dans l'espace du clan
      // Défi depuis la fiche d'un autre clan.
      await p.goto('https://dfmm.test/#clans-72');
      await p.click('.cf-action [data-action="defier"]');
      await p.waitForSelector('#df-form');
      await largeur();
    } else {
      await p.click('[data-action="relever"]');
      await p.fill('#df-equipe','Équipe fictive');
      await p.selectOption('#df-mode','Détonation');
      await p.fill('#df-taille','5');
      await p.fill('#df-carte','Carte test');
      await p.fill('#df-date','2027-01-10T18:30');
      await largeur();
      await p.click('#modal-f .btn:not(.ghost)');
      await p.getByText(/Détonation · 5v5/).waitFor();
      await largeur();
      if (process.argv[2] && width !== 320) await p.screenshot({ path:path.join(process.argv[2],'defi-' + width + '.jpg'),quality:75 });
      await p.click('#modal-f .btn');
      await p.goto('https://dfmm.test/?defi=h#compte-clans');
      await p.click('[data-act="defis-clan"]');
      const relire = async () => { await p.click('#modal-f .btn'); await p.click('[data-act="defis-clan"]'); };
      await p.evaluate(() => { window.DEFIS[0].date = '2026-11-21T18:30'; });
      await relire();
      await p.getByText('La date est passée.',{ exact:false }).waitFor();
      assert.equal(await p.locator('[data-defi="confirmer"]').count(),0);
      await largeur();
      await p.evaluate(() => { window.DEFIS[0].date = '2027-01-10T18:30'; });
      await relire();
      await p.click('[data-defi="confirmer"]');
      await p.getByText('Le résultat se déclare après le début du match.').waitFor();
      assert.equal(await p.locator('[data-defi="declarer"]').count(),0);
      // Un camp seul annule un défi confirmé (0087), avant le match.
      await p.click('[data-defi="annuler"]');
      await p.getByText('L’autre camp sera prévenu.',{ exact:false }).waitFor();
      await largeur();
      await p.click('#modal-f .btn:not(.ghost)');
      await p.getByText('Défi annulé par Équipe libre').waitFor();
      assert.equal(await p.locator('[data-defi]').count(),0);
      await p.evaluate(() => { Object.assign(window.DEFIS[0],{ termine:false,fin:null,date:'2026-11-21T18:30' }); });
      await relire();
      await p.click('[data-defi="declarer"][data-r="-1"]');
      await p.getByText(/À confirmer/).waitFor();
      assert.equal(await p.locator('[data-defi="valider"]').count(),0);
      await p.evaluate(() => { window.DEFIS[0].declare_a = true; });
      await relire();
      await p.getByText('Défaite',{exact:true}).waitFor();
      // Résultats différents : discussion du litige, puis appel à l'administration.
      assert.equal(await p.locator('[data-defi="appel"]').count(),0);
      await p.click('[data-defi="contester"]');
      await p.getByText('Résultats différents.',{ exact:false }).waitFor();
      assert.equal(await p.locator('#modal-b a[href="#discussions-d-1"]').count(),1);
      await largeur();
      if (process.argv[2]) await p.screenshot({ path:path.join(process.argv[2],'litige-' + width + '.jpg'),quality:75 });
      await p.click('[data-defi="appel"]');
      await p.getByText('Elle pourra lire toute la discussion',{ exact:false }).waitFor();
      await largeur();
      await p.click('#modal-f .btn:not(.ghost)');
      await p.getByText('L’administration est prévenue',{ exact:false }).waitFor();
      assert.equal(await p.locator('[data-defi="appel"]').count(),0);
      await p.evaluate(() => { Object.assign(window.DEFIS[0],{ resultat:1,declare_a:true }); });
      await relire();
      await p.click('[data-defi="valider"]');
      await p.getByText(/Résultat confirmé/).waitFor();
      await largeur();
    }
    await p.click('#modal-f .btn');
  }
  if (actif && role !== 'admin') {   // Espace privé du clan (session G)
    await p.goto('https://dfmm.test/#compte-clans');
    await p.waitForSelector('.clan-aide');
    if (role === 'membre' || await p.textContent('.mc-tete h1') === 'Mon espace') assert.equal(await p.locator('#mc-espace').count(), 0);
    else {
      await p.getByText('Disponible pour jouer maintenant', { exact: true }).first().waitFor();
      const discs = await p.locator('#mc-espace a.mc-ligne').allTextContents();
      assert.equal(discs.some(t => t.startsWith('Dirigeants')), ['chef','vice_chef','affilie'].includes(role), role + ' : ' + discs.join(', '));
      assert.ok(discs.some(t => t === 'Général2 nouveaux'));
      assert.match(await p.innerText('#mc-espace'), /Test 4/);
      await p.click('[data-act="clan-dispo"][data-v="1"]');
      await p.getByText(/Tu es disponible jusqu’à 12:30/).waitFor();
      assert.match(await p.innerText('#mc-espace'), /Toi/);
      await largeur();
      if (process.argv[2] && width !== 320 && role === 'affilie') {
        fs.mkdirSync(process.argv[2], { recursive: true });
        await p.screenshot({ path: path.join(process.argv[2], 'espace-clan-' + width + '.jpg') });
      }
      await p.click('[data-act="clan-dispo"][data-v="0"]');
      await p.getByText('Personne n’est disponible pour le moment.').waitFor({ state: 'detached' }).catch(() => {});
      assert.doesNotMatch(await p.innerText('#mc-espace'), /Toi/);
      await p.click('#mc-espace a[href="#discussions-c-71-general"]');
      assert.equal(new URL(p.url()).hash, '#discussions-c-71-general');
      await p.goto('https://dfmm.test/#discussions');
      await p.getByText('Mon clan', { exact: false }).first().waitFor();
      assert.match(await p.innerText('#di-zone'), /sauf celles des clans/);
      const gestion = ['chef','vice_chef'].includes(role);
      assert.equal(await p.locator('a.di-clan').count(), discs.length + Number(gestion));
      assert.equal(await p.locator('a[href="#discussions-interclans"]').count(), Number(gestion));
      await largeur();
    }
  }
  if (role === 'chef') {
    await p.goto('https://dfmm.test/?profil=f#compte');
    await p.waitForSelector('.cm-tete .clan-mini');
    assert.equal(await p.innerText('.cm-tete h1'),'Test');
    await largeur();
  }
  assert.deepEqual(erreurs, []);
  await p.close();
  console.log('OK', width, role, actif ? 'ouvert' : 'fermé');
}
// Refonte, étape 3 : carte « Mon clan », espace du clan, rien d'interne ailleurs.
async function retrouver(browser, width, cas) {
  const role = { interim:'vice_chef', bloque:'chef', depart:'chef', suspendu:'affilie', dossier:'membre', panne:'affilie' }[cas] || cas;
  const p = await browser.newPage({ viewport:{ width, height:800 }, serviceWorkers:'block' });
  const erreurs = [];
  p.on('pageerror', e => erreurs.push(e.message));
  p.setDefaultTimeout(5000); p.setDefaultNavigationTimeout(20000);
  await p.clock.setFixedTime(new Date('2026-11-22T09:00:00Z'));
  await p.addInitScript(({ base, role, cas }) => {
    window.FAUSSE_BASE = base; window.FAUX_ROLE = role;
    if (role !== 'admin') localStorage.setItem('faux-membre','1');
    base.parametres.find(x => x.cle === 'clans_actifs').valeur = true;
    window.CAS = cas;
  }, { base, role, cas });
  await p.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== 'https://dfmm.test') return r.abort();
    if (url.pathname === '/') return r.fulfill({ contentType:'text/html', body:html.replace('clans-faux.js"></script>','clans-faux.js"></script><script src="tests/e2e/cas-faux.js"></script>') });
    if (url.pathname.endsWith('/cas-faux.js')) return r.fulfill({ contentType:'text/javascript', body:`(() => {
      const F = window.FAUX_RPC, C = F.mes_clans()[0], refus = () => { throw new Error('Accès refusé.'); };
      if (CAS === 'interim') Object.assign(C, { chef:null, responsables:[{ nom:'Vice fictif', role:'vice_chef' }] });
      if (CAS === 'depart') C.depart = true;
      if (CAS === 'suspendu') { Object.assign(C, { suspendu:true, gestion:false }); F.mes_dossiers_clan = refus; F.fiche_clan = () => null; F.performances_clan = () => null;
        const e = F.espace_clan; F.espace_clan = () => ({ ...e(), agir:false }); }
      if (CAS === 'panne') { const m = F.mes_clans; F.mes_clans = () => { if (!window.REPARE) throw new Error('Panne'); return m(); }; }
      if (CAS === 'membre') { F.mes_dossiers_clan = () => ({ moi:1, libre:true, dossiers:[] }); }
    })();` });
    const f = path.join(SITE, url.pathname);
    return fs.existsSync(f) ? r.fulfill({ path:f }) : r.abort();
  });
  const largeur = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Débordement ' + width + ' ' + cas);
  const photo = async nom => { if (!process.argv[2]) return; fs.mkdirSync(process.argv[2], { recursive:true });
    await p.screenshot({ path:path.join(process.argv[2], nom + '-' + cas + '-' + width + '.png'), fullPage:true }); };
  const hash = h => p.waitForFunction(x => location.hash === x, h);
  const texte = s => p.innerText(s).then(t => t.replace(/\s+/g,' ').trim());
  const affilie = !['membre','dossier','admin'].includes(cas);
  // Ligne de Mon compte : première de la rubrique Communauté.
  await p.goto('https://dfmm.test/#compte');
  await p.waitForSelector('#cm-clan:not([aria-busy])');
  assert.equal(await p.evaluate(() => document.querySelector('.cm-rub-v .cm-carte').firstElementChild.id), 'cm-clan');
  if (cas === 'panne') {
    assert.match(await texte('#cm-clan'), /Clan indisponible pour le moment/);
    assert.doesNotMatch(await texte('#cm-clan'), /pas encore de clan/);
    await p.evaluate(() => { location.hash = '#compte-clans'; });
    await p.getByText('Impossible de charger ton clan.').waitFor();
    assert.equal(await p.locator('#compte-zone').getByText('Trouver un clan').count(), 0);
    await p.evaluate(() => { window.REPARE = true; });
    await p.click('[data-act="clans-relire"]'); await p.waitForSelector('#mc-espace .mc-ligne');
  } else {
    const attendu = { chef:'Chef', bloque:'Chef', depart:'Chef', vice_chef:'Vice-chef', interim:'Vice-chef', capitaine:'Capitaine', recrue:'Recrue' }[cas] || 'Affilié';
    if (affilie) { assert.equal(await texte('#cm-clan'), 'Mon clan Clan test · ' + attendu); assert.equal(await p.locator('#cm-clan .clan-logo img').count(), 1); }
    else assert.equal(await texte('#cm-clan'), 'Mon clan ' + (cas === 'dossier' ? 'Suivre ma demande de création' : 'Tu n’as pas encore de clan'));
    assert.deepEqual(await p.locator('#cm-clan a').evaluateAll(l => l.map(x => [x.textContent, x.offsetHeight]).filter(x => x[1] < 44)), []);
    await largeur(); await photo('carte');
    // Mémoire du téléphone (demande de Katana du 22/12/2026 : tout lisible hors connexion) : le clan seulement dans la copie du membre, effacée à la déconnexion.
    assert.deepEqual(await p.evaluate(() => [...Object.entries(localStorage), ...Object.entries(sessionStorage)].filter(([k, x]) => x.includes('Clan test') && !/^dfmm-(perso\||copie\|l\|)/.test(k)).map(x => x[0])), []);
    await p.click(cas === 'dossier' ? '[data-act="clan-dossier"]' : '#cm-clan a[href="#compte-clans"]');
    await hash('#compte-clans');
  }
  await p.waitForSelector('.mc-page');
  assert.equal(await p.textContent('.mc-tete h1'), affilie ? 'Mon clan' : 'Mon espace');
  await largeur(); await photo('espace');
  assert.ok(await p.locator('.mc-page :is(.mc-ligne,.btn:not(.sm))').evaluateAll(l => l.every(x => x.offsetHeight >= 48)), 'ligne de 48 px');
  const page = await texte('.mc-page'), gestion = await p.locator('#mc-gestion').count();
  assert.equal(gestion, Number(['chef','vice_chef','interim','bloque','depart'].includes(cas)));
  assert.equal(await p.locator('#compte-zone').locator('[data-act="clan"],a[href^="#admin"]').count(), 0);
  const quitter = await p.locator('[data-act="sortie-clan"][data-action="depart"]').count();
  assert.equal(quitter, Number(affilie && !['chef','bloque'].includes(cas)));
  if (['chef','bloque'].includes(cas)) assert.match(page, /Avant de partir, propose un successeur/);
  if (cas === 'depart') { await p.click('[data-act="sortie-clan"]'); await p.getByText(/Chef du clan : /).waitFor(); await p.click('#modal-f .ghost'); await p.waitForFunction(() => !history.state?.couche); }
  if (cas === 'interim') assert.match(page, /Vice-chef · Sans chef actif, intérim en cours/);
  if (cas === 'suspendu') {
    assert.match(page, /Pendant ta suspension, tu peux quitter ce clan/);
    assert.equal(await p.locator('[data-act="clan-dispo"],[data-act="parcours-clan"],[data-act="defis-clan"],[data-act="recrutement-clan"]').count(), 0);
    assert.doesNotMatch(page, /Accès refusé/);
  }
  if (cas === 'dossier') {
    assert.equal(await p.evaluate(() => document.activeElement.id), 'mc-dossiers');
    assert.equal(await p.locator('#mc-espace').count(), 0);   // un dossier n'est pas une affiliation
    assert.ok(await p.locator('[data-act="dossier-clan"]').count() > 1);
  }
  // Ordre au téléphone, colonnes à l'ordinateur.
  if (affilie) assert.ok(await p.evaluate(large => { const y = s => document.querySelector(s).getBoundingClientRect(), h = y('.mc-haut'), g = y('.mc-g'), d = y('.mc-d');
    return large ? g.right < h.left && d.top >= h.bottom && Math.abs(g.top - h.top) < 2 : h.bottom <= g.top && g.bottom <= d.top; }, width >= 768), 'place des blocs');
  if (gestion) {
    // Fiche relue puis modifiée sans quitter l'espace ; réglages des défis et de l'historique ici seulement.
    await p.click('#mc-gestion [data-act="clan-modifier"]'); await p.waitForSelector('#cf-nom');
    await p.goBack(); await p.waitForSelector('#modal', { state:'hidden' });   // « Retour » ferme la fenêtre, pas la page
    assert.equal(await p.evaluate(() => location.hash), '#compte-clans');
    await p.click('[data-inviter]'); await p.waitForFunction(() => document.activeElement?.id === 'cr-nom');
    await p.click('#modal-f .ghost'); await p.waitForFunction(() => !history.state?.couche);
    await p.click('[data-action="ouverture"]'); await p.getByText('Ouvrir aux défis',{ exact:true }).waitFor();
    await p.waitForFunction(() => document.activeElement?.dataset.action === 'ouverture');
    assert.match(await texte('#mc-amicaux'), /Historique privé du clan/);
  } else assert.equal(await p.locator('[data-action="ouverture"],[data-action="historique"],[data-act="clan-modifier"],[data-inviter]').count(), 0);
  if (affilie) {
    if (cas !== 'suspendu') assert.match(await texte('#mc-amicaux'), /Rival interne · Victoire/);
    // Aller dans une discussion, puis revenir par le lien du haut et par « Retour ».
    for (const lien of [true,false]) {
      await p.click('#mc-espace a[href="#discussions-c-71-general"]'); await p.waitForSelector('#di-fil');
      assert.doesNotMatch(await p.evaluate(() => document.querySelector('#compte-zone').textContent), /Rival interne|Test 4|Performances/);
      if (lien) { assert.equal(await p.textContent('#di-zone .cm-retour'), '‹ Mon clan'); await p.click('#di-zone .cm-retour'); } else await p.goBack();
      await p.waitForSelector('#mc-espace .mc-ligne');
      await p.waitForFunction(() => document.activeElement?.getAttribute('href') === '#discussions-c-71-general');
    }
    await p.goto('https://dfmm.test/#discussions'); await p.click('a[href="#discussions-c-71-general"]'); await p.waitForSelector('#di-fil');
    assert.equal(await p.textContent('#di-zone .cm-retour'), '‹ Discussions');
  }
  // Rien d'interne sur les autres pages, même caché dans la page.
  for (const h of ['#accueil','#clans','#clans-71','#classements','#compte']) {
    await p.evaluate(x => { location.hash = x; }, h);
    await p.waitForSelector({ '#clans':'#cla-cartes', '#clans-71':'#cf-page, #clans-zone h1:text("Fiche indisponible")', '#compte':'#cm-clan:not([aria-busy])' }[h] || '.view:not([hidden])');
    assert.doesNotMatch(await p.evaluate(() => [...document.querySelectorAll('.view:not([data-view="discussions"])')].map(v => v.textContent).join(' ')),
      /Rival interne|Test 4|Réservé aux affiliés|Ton clan voit|Historique privé|Bannissements en cours|Motif fictif/, h);
  }
  if (cas === 'chef') {   // historique rendu public : la fiche le montre aux inscrits
    await p.evaluate(() => { location.hash = '#compte-clans'; });
    await p.click('[data-action="historique"]'); await p.getByText('Rendre l’historique privé').waitFor();
    await p.evaluate(() => { location.hash = '#clans-71'; }); await p.waitForSelector('#cf-page');
    assert.match(await texte('#cf-page'), /Rival interne · Victoire/);
  }
  assert.deepEqual(erreurs, []);
  await p.close();
  console.log('OK', width, 'espace', cas);
}
(async () => {
  const browser = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined });
  try {
    // LARGEURS=320 (ou 380,1280) : une partie seulement, pour lancer les largeurs en parallèle.
    for (const width of (process.env.LARGEURS || '320,380,1280').split(',').map(Number)) {
      // PARTIE=roles ou espace : une moitié seulement, CAS=chef,suspendu : ces cas seulement (essais en parallèle).
      const partie = process.env.PARTIE, garde = c => !process.env.CAS || process.env.CAS.split(',').includes(c);
      if (partie !== 'espace') for (const [role, actif] of [['visiteur',false],['visiteur',true],['membre',false],['admin',false],['admin',true],['membre',true],
        ...['chef','vice_chef','capitaine','affilie','recrue'].map(r => [r,true])]) if (garde(role)) await essai(browser, width, role, actif);
      if (partie !== 'roles') for (const cas of ['chef','vice_chef','capitaine','affilie','recrue','membre','admin','interim','bloque','depart','suspendu','dossier','panne'])
        if (garde(cas)) await retrouver(browser, width, cas);
    }
  } finally { await browser.close(); }
})();

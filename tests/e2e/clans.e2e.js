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
  await p.clock.setFixedTime(new Date('2026-11-22T09:00:00Z'));
  await p.addInitScript(({ base, role, actif }) => {
    window.FAUSSE_BASE = base;
    window.FAUX_ROLE = role;
    if (role !== 'admin') localStorage.setItem('faux-membre', '1');
    if (actif) base.parametres.find(x => x.cle === 'clans_actifs').valeur = true;
  }, { base, role, actif });
  await p.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== 'https://dfmm.test') return r.abort();
    if (url.pathname === '/') return r.fulfill({ contentType: 'text/html', body: html });
    const fichier = path.join(SITE, url.pathname);
    return fs.existsSync(fichier) ? r.fulfill({ path: fichier }) : r.abort();
  });
  const largeur = async () => assert.ok(await p.evaluate(() => [document.documentElement, document.querySelector('#modal-b')]
    .every(z => z.scrollWidth <= z.clientWidth + 1)), 'Débordement ' + width);
  await p.goto('https://dfmm.test/#compte-clans');
  await p.waitForSelector('.clan-fiche');
  await largeur();
  if (!actif && role !== 'admin') {
    assert.equal(await p.locator('[data-act="fiche-clan"]').count(), 0);
    assert.equal(await p.locator('[data-act="effectif-clan"]').count(), 0);
    await p.click('[data-action="demander"]');
    await p.click('#modal-f .btn:not(.ghost)');
    await p.getByText('Demande en attente').waitFor();
  } else {
    const equipe = p.locator('[data-act="effectif-clan"]');
    if (role === 'membre') assert.equal(await equipe.count(), 0);
    else {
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
      } else await p.click('#modal-f .btn');
    }
    await p.click('[data-act="fiche-clan"]');
    await p.getByText('Fiche à compléter').waitFor();
    await largeur();
    if (!['chef','vice_chef'].includes(role)) {
      assert.equal(await p.getByText('Modifier', { exact: true }).count(), 0);
    } else {
      await p.click('#modal-f .btn:not(.ghost)');
      await p.fill('#cf-tag', 'a-b¬C');
      assert.equal(await p.textContent('#cf-aide'), 'Tag déjà pris.');
      await p.fill('#cf-tag', 'ABD');
      assert.match(await p.textContent('#cf-aide'), /proches.*ABC/);
      await p.fill('#cf-fondation', 'Mai 2021');
      await p.fill('#cf-devise', 'Ensemble sur le terrain');
      await p.selectOption('#cf-guerre', '1');
      await p.setInputFiles('#cf-logo', path.join(SITE, 'icons/icone-512.png'));
      await largeur();
      await p.click('#modal-f .btn:not(.ghost)');
      await p.waitForSelector('#modal', { state: 'hidden' });
      assert.deepEqual(await p.evaluate(() => window.LOGO_TEST), ['clans', 'image/webp', 256, 256]);
      await p.click('[data-act="fiche-clan"]');
      await p.getByText('Fondation · Mai 2021').waitFor();
      await p.getByText('Guerre · Priorité 1').waitFor();
      assert.equal(await p.getByText('Fiche à compléter').count(), 0);
      await largeur();
      if (process.argv[2] && width !== 320) {
        await p.waitForSelector('#toast', { state: 'hidden', timeout: 6000 });
        fs.mkdirSync(process.argv[2], { recursive: true });
        await p.screenshot({ path: path.join(process.argv[2], 'clan-' + width + '.jpg'), quality: 80 });
      }
    }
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
    await p.click('#modal-f .btn');
    await action('non').click();
    await p.waitForSelector('[data-id="74"][data-action="non"]', { state:'detached' });
    await action('oui').click();
    await action('oui').waitFor({ state:'detached' });
    await p.click('[data-act="nouveau-clan"]');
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
  }
  if (role==='admin') {
    await p.click('#modal-f .btn');
    await p.goto('https://dfmm.test/#admin');
    await p.click('.adm-bord [data-act="examiner-clans"]');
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
    await p.getByText('Aucun dossier à examiner.').waitFor();
    assert.equal(await p.evaluate(() => window.CREATION_TEST.p_action),'valider');
  }
  assert.deepEqual(erreurs, []);
  await p.close();
  console.log('OK', width, role, actif ? 'ouvert' : 'fermé');
}
(async () => {
  const browser = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined });
  try {
    for (const width of [320, 380, 1280]) {
      await essai(browser, width, 'membre', false);
      await essai(browser, width, 'admin', false);
      await essai(browser, width, 'membre', true);
      for (const role of ['chef','vice_chef','capitaine','affilie','recrue']) await essai(browser, width, role, true);
    }
  } finally { await browser.close(); }
})();

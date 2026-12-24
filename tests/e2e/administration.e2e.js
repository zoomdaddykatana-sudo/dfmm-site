// Essai de bout en bout de l'Administration après la refonte (maquettes du 05/12/2026) : tableau de bord, rubriques, menu de gauche
// sur ordinateur, onglets Cartes disponibles et Journal. Fausse base en mémoire (tests/e2e/faux-supabase.js) : aucune donnée réelle.
// Lancer : node tests/e2e/administration.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-admin-')), WWW = path.join(ICI, 'www');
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
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [],
  // Outil « Mon téléphone » (migration 0065) : extrait de la base V1.
  tel_sources: [{ id: 'DF-FB-2025', titre: 'Image officielle du lancement', url: 'https://www.facebook.com/share/p/1GxPYhvTmV/' }, { id: 'S02', titre: 'Wikipedia — List of MediaTek systems on chips', url: 'https://en.wikipedia.org/wiki/List_of_MediaTek_systems_on_chips' }],
  tel_puces: [{ id: 'QC-SD450', fabricant: 'Qualcomm', nom: 'Snapdragon 450', codes: ['SDM450'], coeurs: '8xA53@1.8', gpu: 'Adreno 506', arm64: true, note_soc: 15, nature_note: 'estimation', sources: ['S01'] },
    { id: 'MT-G85', fabricant: 'MediaTek', nom: 'Helio G85', annee: 2020, codes: ['MT6769V/CZ', 'MT6769Z'], coeurs: '2xA75@2.0+6xA55@1.8', gpu: 'Mali-G52 MC2', arm64: true, note_soc: 29, nature_note: 'estimation', sources: ['S02'] }],
  tel_exigences: [{ id: 1, version_jeu: 'Lancement mondial mobile (avril 2025)', type: 'ram_physical', niveau: 'minimum', valeur: '3', unite: 'GB', classe: 'A', source: 'DF-FB-2025', statut: 'retenu', bloquant: false },
    { id: 2, version_jeu: 'Lancement mondial mobile (avril 2025)', type: 'soc_reference', niveau: 'minimum', valeur: 'QC-SD450', unite: 'puce', classe: 'A', source: 'DF-FB-2025', statut: 'retenu', bloquant: false }],
  tel_reglages: [{ id: 'P03', categorie: 'Jouable', profil: 'fluidite', qualite: 'Bas', frequence: 'Niveau moyen', autres: 'Ombres désactivées', justification: 'Au-dessus du minimum', confiance: 'C', verifie: false }] };
for (let i = 1; i <= 8; i++) {
  base.membres.push({ id: i, matricule: i, nom_gamer: 'Faux ' + i, alias: 'Surnom ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
  base.comptes_jeu.push({ id: 10 + i, membre_id: i, uid: '99' + i, pseudo: (i === 1 ? 'PKL¬Un' : 'Joueur' + i), statut: 'actif' });
}
base.membres.push({ id: 9, matricule: null, nom_gamer: 'Faux 9', statut: 'en_attente' }, { id: 10, matricule: null, nom_gamer: 'Faux 10', statut: 'precisions' });   // 2 inscriptions à vérifier
base.messages.push({ id: 900, membre_id: 2, de_katana: false, texte: 'Bonjour Katana', publication_id: null, cree_le: '2026-12-05T10:00:00Z', lu_le: null });
base.contributions.push({ id: 6000, numero: 1, saison_id: 1, montant_declare: 1000, statut: 'declaree', hors_lots: false, anonyme: true, declare_le: '2026-12-05T08:00:00Z' });
base.creneaux.push({ id: 701, saison_id: 1, organisateur_id: 3, resp_haavk_id: 3, resp_gti_id: 4, debut: '2026-12-08T15:00:00Z', statut: 'annonce', carte_prevue: 'Seuil', vu_le: null });
base.jours_match.push({ id: 801, jour: '2026-12-09', debut: '2026-12-09T13:00:00Z', carte: 'Accident de train', statut: 'prevu', motif: null }, { id: 802, jour: '2026-12-12', debut: '2026-12-12T13:00:00Z', carte: 'Faille', statut: 'prevu', motif: null }, { id: 803, jour: '2026-12-16', debut: '2026-12-16T13:00:00Z', carte: 'Craqué', statut: 'prevu', motif: null });
base.journal.push({ id: 1, date: '2026-12-05T09:00:00Z', type: 'Match', objet: 'M-99', decision: 'Match validé', motif: null, auteur: 'admin-faux' },
  { id: 2, date: '2026-12-04T09:00:00Z', type: 'Inscription', objet: 'DFMM-99', decision: 'Inscription approuvée', motif: 'Essai', auteur: 'admin-faux' },
  { id: 3, date: '2026-12-03T09:00:00Z', type: 'Rappel', objet: null, decision: 'Rappel du match envoyé aux téléphones', motif: null, auteur: null },
  { id: 4, date: '2026-11-29T05:00:00Z', type: 'Sauvegarde', objet: null, decision: 'Sauvegarde complète téléchargée', motif: null, auteur: 'admin-faux' });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8767, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = [], SEUL = process.env.ESSAI && new RegExp(process.env.ESSAI); let echecs = 0, n = 0;
  const etape = async (nom, fn) => { if (SEUL && !SEUL.test(nom)) return; n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  // Fenêtre où un membre est connecté : `moi` = identifiant du membre relié à la connexion ; `prep` modifie la fausse base.
  async function fenetre(opts, moi, prep, membre = true) {
    const c = await b.newContext(Object.assign({ acceptDownloads: true }, opts));
    await c.addInitScript(([moi, prep, membre]) => {
      if (membre) localStorage.setItem('faux-membre', '1'); window.FAUX_MOI = moi; let v;
      // Fonction préparée tout de suite (avant la règle CSP de la page, qui interdit de fabriquer du code plus tard).
      const fPrep = prep ? new Function('x', prep) : null;
      Object.defineProperty(window, 'FAUSSE_BASE', { configurable: true, get: () => v, set: x => {
        if (moi) x.membres.find(m => m.id === moi).user_id = 'admin-faux';
        if (fPrep) fPrep(x); v = x; } });
    }, [moi, prep || '', membre]);
    // Captures d'écran : en-tête non collant, sinon il se répète au milieu des captures d'une carte.
    await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); }));
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-06T07:00:00Z'));   // dimanche 06/12/2026, 10 h à Madagascar
    p.on('pageerror', e => erreurs.push('page : ' + (process.env.ESSAI ? String(e.stack).replace(/\n/g, ' ⏎ ') : e.message))); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const sansCloture = async (p, sel) => { const t = (await p.textContent(sel)) || ''; if (/cl[ôo]tur/i.test(t)) throw new Error('le mot « clôture » apparaît : ' + t.slice(0, 200)); };
  const cellule = k => '#mes-dispos [data-k="' + k + '"]';
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  try {
    await etape('Litiges : urgence, échéance réglable, convocations et fiches sans débordement', async () => {
      const { c, p } = await fenetre({}, 0, `
        x.parametres.find(r => r.cle === 'attente_h').valeur = 12;
        x.matchs = ['18:30', '20:15', '18:00', null, '21:00'].map((heure, i) => ({
          id: i + 1, carte: 'Ascension', fin: heure && '2026-12-05T' + heure + ':00Z'
        }));
        x.dossiers = x.matchs.map(m => ({ id: m.id, match_id: m.id, ouvert_le: '2026-12-05T22:00:00Z',
          statut: m.id === 1 ? 'archive' : 'ouvert', est_litige: m.id === 3 }));
        x.convocations = [{ dossier_id: 3, confirme_le: '2026-12-06T06:00:00Z' }, { dossier_id: 3 }];
      `, false);
      await p.clock.install({ time: new Date('2026-12-06T07:00:00Z') });
      await p.clock.pauseAt(new Date('2026-12-06T07:00:05Z'));
      await p.goto(URL0 + '#admin-litiges');
      const fiches = p.locator('#li-liste article');
      await fiches.first().waitFor();
      const ordre = await fiches.locator('button').evaluateAll(bs => bs.map(b => b.dataset.id).join());
      if (ordre !== '3,2,5,4,1') throw new Error('Ordre des dossiers : ' + ordre);
      const textes = await fiches.allTextContents();
      if (!textes[0].includes('Délai dépassé') || !textes[0].includes('1/2') || !textes[1].includes('Reste 1 h 15 min')
        || !textes[3].includes('Échéance inconnue') || await fiches.last().locator('.li-delai').count()) throw new Error(textes.join(' / '));
      for (const width of [320, 380, 1280]) {
        await p.setViewportSize({ width, height: 900 });
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth ||
          [...document.querySelectorAll('#li-liste article')].some(el => el.scrollWidth > el.clientWidth))) throw new Error('Débordement à ' + width);
        if (width !== 380) await p.locator('#li-liste').screenshot({ path: path.join(CAPTURES, 'litiges-' + width + '.png') });
      }
      await p.clock.fastForward(75 * 60000);
      if (!await fiches.nth(1).locator('.li-delai').evaluate(el => el.textContent.includes('Délai dépassé'))) throw new Error('Échéance non actualisée');
      await c.close();
    });
    await etape('Matchs : numéro exact, filtres cumulés, date locale et réinitialisation', async () => {
      const { c, p } = await fenetre({}, 0, `x.matchs = [
        { id: 12, saison_id: 1, statut: 'valide', type: 'libre', carte: 'Faille', fin: '2026-12-02T22:00:00Z' },
        { id: 112, saison_id: 1, statut: 'brouillon', type: 'katana', carte: 'Ascension', fin: '2026-12-02T16:00:00Z' },
        { id: 13, saison_id: 1, statut: 'attente', type: 'libre', carte: 'Faille', fin: null }
      ];`, false);
      await p.goto(URL0 + '#admin-matchs');
      await p.waitForSelector('#ma-num', { timeout: 5000 });
      const verifier = async ids => {
        const vus = await p.locator('.ma-grille article:visible .t b').allTextContents();
        if (vus.join() !== ids) throw new Error('Matchs affichés ' + vus.join() + ' au lieu de ' + ids);
      };
      for (const width of [320, 380, 1280]) {
        await p.setViewportSize({ width, height: 900 });
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Débordement à ' + width);
        if (width !== 380) await p.locator('#ma-liste').screenshot({ path: path.join(CAPTURES, 'filtres-' + width + '.png') });
      }
      for (const numero of ['12', 'M-12']) {
        await p.fill('#ma-num', numero);
        await verifier('M-12');
      }
      await p.fill('#ma-num', '');
      for (const [id, valeur] of [['jour', '03/12/2026'], ['statut', 'Validé'], ['type', 'Administration'], ['carte', 'Ascension']]) {
        await p.selectOption('#ma-' + id, valeur);
        await verifier(['jour', 'statut'].includes(id) ? 'M-12' : 'M-112');
        await p.selectOption('#ma-' + id, '');
      }
      await p.selectOption('#ma-carte', 'Faille');
      await verifier('M-13,M-12');
      await p.selectOption('#ma-statut', 'Brouillon');
      await verifier('');
      await p.click('.ma-bilan button');
      await verifier('M-13,M-12,M-112');
      await c.close();
    });
    // ---------- Priorités 5 à 8 (22/12/2026) : accès direct, classements, journal, comparaison avec la capture ----------
    const lignes = `n => Array.from({ length: n }, (_, i) => ({ id: 5000 + i, match_id: 41, faction: i % 2 ? 'GTI' : 'HAAVK', pseudo: 'Joueur' + (i + 1),
      compte_id: null, membre_id: null, resolution: 'non_inscrit', score: 1000 + i, elim: 10 + i, morts: 5, assist: 3, med: 0, ing: 0, obj: 100, tac: 20 }))`;
    const MATCH41 = `x.matchs = [{ id: 41, saison_id: 1, statut: 'brouillon', type: 'katana', demarrage: true, carte: 'Faille', debut_annonce: '2026-12-05T13:00:00Z', fin: '2026-12-05T13:40:00Z' }];
      x.match_lignes = (${lignes})(4); x.captures = [1, 2].map(i => ({ id: 60 + i, match_id: 41, chemin: '41/' + i + '.jpg', statut: 'recue', envoyee_le: '2026-12-05T14:0' + i + ':00Z', partie: null }));`;
    await etape('Tableau de bord : urgences en tête, semaine sur téléphone, accès direct au dossier et au match', async () => {
      const { c, p } = await fenetre(TELEPHONE, 0, MATCH41 + `
        x.dossiers = [{ id: 7, match_id: 41, statut: 'ouvert', ouvert_le: '2026-12-05T14:00:00Z' }];
        x.jours_match.push({ id: 899, jour: '2026-12-06', debut: '2026-12-06T12:00:00Z', carte: 'Ascension', statut: 'prevu', motif: null });`, false);
      await p.goto(URL0 + '#admin'); await p.waitForSelector('.adm-actions .adm-af:has-text("Code de la salle à saisir")');
      const af = await p.$$eval('.adm-actions .adm-af-t', a => a.map(x => x.textContent));
      if (!/^Code de la salle à saisir.*15 h/.test(af[0]) || !/^Litiges en cours.*M-41 · reste 30 h/.test(af[1]) || !/Sauvegarde/.test(af[af.length - 1])) throw new Error(af.join(' | '));
      if (!(await p.isVisible('#adm-semaine .adm-sem'))) throw new Error('semaine cachée sur téléphone');
      if ((await p.getAttribute('#adm-semaine .adm-sem', 'href')) !== '#admin-calendrier' || !(await p.isVisible('#adm-semaine .urgent'))) throw new Error('lien ou urgence de la semaine');
      for (const width of [320, 380]) { await p.setViewportSize({ width, height: 800 }); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('débordement à ' + width); }
      await cap(p, '12-urgences-telephone');
      await p.click('.adm-af:has-text("Litiges en cours")'); await p.waitForSelector('#modal:not([hidden])');
      if (!/M-41/.test(await p.textContent('#modal-b'))) throw new Error('dossier');
      await p.keyboard.press('Escape');
      await p.click('.adm-af:has-text("Matchs à saisir")'); await p.waitForSelector('#modal:not([hidden]) #ed-table');
      if (!/Match M-41/.test(await p.textContent('#modal-t'))) throw new Error('match');
      await c.close();
    });
    await etape('Comparaison : ligne par ligne, capture conservée, zoom, valeur corrigée, fin', async () => {
      for (const [nom, opts] of [['telephone', TELEPHONE], ['ordinateur', ORDINATEUR]]) {
        const { c, p } = await fenetre(opts, 0, MATCH41, false);
        await p.goto(URL0 + '#admin-matchs'); await p.click('[data-act="m-ouvrir"]');
        await p.click('#ed-cmp-btn'); await p.waitForFunction(() => document.querySelector('#ed-cmp-img').src.startsWith('data:'));
        const vis = () => p.$$eval('#ed-table tr[data-i]', a => a.filter(x => x.offsetParent !== null).map(x => x.dataset.i).join());
        if (await vis() !== '0' || await p.isVisible('.ed-filtre')) throw new Error(nom + ' lignes : ' + await vis());
        if (await p.locator('[data-act="ed-cmp-cap"]').count() !== 2) throw new Error('choix de la capture');
        await p.evaluate(() => { const k = document.createElement('canvas'); k.width = 1600; k.height = 720; const g = k.getContext('2d'); g.fillStyle = '#123'; g.fillRect(0, 0, 1600, 720); g.fillStyle = '#fff'; g.font = '30px sans-serif';
          for (let i = 0; i < 16; i++) g.fillText((i + 1) + '   Joueur' + (i + 1) + '   ' + (1000 + i) + '   ' + (10 + i) + '   5   3', 40, 60 + i * 42); document.querySelector('#ed-cmp-img').src = k.toDataURL(); });
        await p.waitForFunction(() => document.querySelector('#ed-cmp-img').naturalWidth === 1600);
        await p.click('[data-act="ed-cmp-plus"]');
        await p.evaluate(() => { document.querySelector('#ed-cmp-vue').scrollTo(120, 90); });
        const pos = () => p.$eval('#ed-cmp-vue', e => [e.scrollLeft, e.scrollTop].join());
        const avant = await pos();
        const place = await p.evaluate(() => [document.querySelector('#ed-cmp-vue').getBoundingClientRect().top, document.querySelector('#ed-cmp-ok').getBoundingClientRect().bottom, innerHeight]);
        if (place[0] < 0 || place[1] > place[2]) throw new Error(nom + ' : capture et chiffres pas ensemble à l’écran : ' + place);
        await p.click('#ed-cmp-ok');
        if (await vis() !== '1' || await pos() !== avant || avant === '0,0') throw new Error(nom + ' position ' + avant + ' → ' + await pos());
        const large = await p.$eval('#modal-b', e => e.scrollWidth > e.clientWidth && [...e.querySelectorAll('*')].filter(x => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 1 && !x.closest('#ed-cmp-vue')).map(x => x.id || x.className || x.tagName).slice(0, 6).join()); if (large !== false) throw new Error(nom + ' débordement : ' + large);
        await p.screenshot({ path: path.join(CAPTURES, '13-comparaison-' + nom + '.png') });
        await p.click('[data-act="ed-cmp-prec"]'); await p.fill('#ed-table tr.cmp-on [data-f="elim"]', '99');
        if (!/0 conforme sur 4/.test(await p.textContent('#ed-cmp-t'))) throw new Error('ligne corrigée encore conforme');
        await p.keyboard.press('Escape');   // quitte la comparaison, pas le match
        if (!(await p.isVisible('#ed-filtre')) || await p.inputValue('#ed-table tr[data-i="0"] [data-f="elim"]') !== '99') throw new Error('Échap a fermé le match');
        await p.click('#ed-cmp-btn');
        for (let i = 0; i < 4; i++) await p.click('#ed-cmp-ok');
        if (await vis() !== '0,1,2,3' || !(await p.isVisible('.ed-filtre')) || !/4 sur 4/.test(await p.textContent('#ed-cmp-btn'))) throw new Error('fin : ' + await vis());
        if (await p.inputValue('#ed-table tr[data-i="0"] [data-f="elim"]') !== '99') throw new Error('valeur perdue');
        await c.close();
      }
    });
    await etape('Classements : anomalies en tête, match ouvert en un appui, aperçu recalculé à la fermeture', async () => {
      const { c, p } = await fenetre(TELEPHONE, 0, MATCH41 + `x.matchs[0].statut = 'valide'; x.matchs.push({ id: 42, saison_id: 1, statut: 'brouillon', type: 'katana', carte: 'Faille', fin: '2026-12-04T13:40:00Z' });`, false);
      await p.goto(URL0 + '#admin-classements'); await p.waitForTimeout(500);
      await p.fill('#cl-date', '2026-12-06'); await p.dispatchEvent('#cl-date', 'change'); await p.click('[data-act="cl-calculer"]'); await p.waitForSelector('.cl-ctl');
      const t = await p.textContent('.cl-ctl');
      if (!/^Publication bloquée : \d+ points? à corriger/.test(t) || !/M-41 est validé mais/.test(t) || !/À vérifier/.test(t)) throw new Error(t.slice(0, 400));
      if (await p.isVisible('.cl-ctl details li') || !(await p.isDisabled('[data-act="cl-publier"]'))) throw new Error('contrôles réussis dépliés ou publication possible');
      for (const width of [320, 380]) { await p.setViewportSize({ width, height: 800 }); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('débordement à ' + width); }
      await cap(p, '14-classements-anomalies');
      await p.click('.cl-ouvrir button:has-text("Ouvrir M-41")'); await p.waitForSelector('#modal:not([hidden]) #ed-table');
      await p.evaluate(() => { window.FAUSSE_BASE.matchs[0].statut = 'annule'; });
      await p.keyboard.press('Escape'); await p.waitForFunction(() => { const z = document.querySelector('.cl-ctl'); return z && !/M-41/.test(z.textContent); });
      await c.close();
    });
    await etape('Journal : recherche dans tout l’historique, périodes, dates au choix, suite de la liste', async () => {
      const { c, p } = await fenetre(TELEPHONE, 0, `for (let i = 0; i < 250; i++) x.journal.push({ id: 1000 + i, date: new Date(Date.UTC(2026, 10, 1) + i * 3600000).toISOString(), type: 'Réglage', objet: null, decision: 'Ancienne action ' + i, motif: null, auteur: null });`, false);
      await p.goto(URL0 + '#admin-journal'); await p.waitForSelector('.adm-jl');
      const total = () => p.textContent('.adm-j-total'), nb = () => p.locator('.adm-jl').count();
      if (await nb() !== 100 || !/^254 actions · 100 affichées/.test(await total())) throw new Error(await total());
      await p.click('[data-act="jrn-plus"]'); if (await nb() !== 200) throw new Error('suite : ' + await nb());
      await p.fill('#j-rech', 'action 249'); if (!/^1 action sur 254/.test(await total())) throw new Error('recherche : ' + await total());
      await p.fill('#j-rech', ''); await p.selectOption('#j-per', '6'); if (!/^3 actions/.test(await total())) throw new Error('7 jours : ' + await total());
      await p.selectOption('#j-per', 'dates'); await p.fill('#j-du', '2026-11-29'); await p.fill('#j-au', '2026-11-29'); await p.dispatchEvent('#j-au', 'change');
      if (!/^1 action/.test(await total())) throw new Error('dates : ' + await total());
      for (const width of [320, 380]) { await p.setViewportSize({ width, height: 800 }); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('débordement à ' + width); }
      await cap(p, '15-journal-periode');
      await p.click('#j-raz'); if (!/^254/.test(await total()) || await p.isVisible('#j-dates')) throw new Error('réinitialisation');
      await c.close();
    });
    // ---------- Téléphone : tableau de bord, rubrique, onglet ----------
    let { c, p } = await fenetre(TELEPHONE, 0, '', false);
    await p.goto(URL0 + '#admin'); await p.waitForTimeout(1200);
    await etape('Téléphone : tableau de bord (Bonjour Katana, à faire, rubriques, rappels)', async () => {
      const t = (await p.textContent('#adm-page')).replace(/\s+/g, ' ');
      if (!/Bonjour, l’administration/.test(await p.textContent('#adm-tete'))) throw new Error('titre');
      const af = await p.$$eval('#adm-page .adm-af', a => a.map(x => x.querySelector('b').textContent + ' ' + (x.querySelector('.adm-n') || {}).textContent));
      for (const x of ['Inscriptions à vérifier 2', 'Dons à vérifier 1', 'Nouveaux matchs libres 1', 'Messages non lus 1']) if (af.indexOf(x) < 0) throw new Error(x + ' absent : ' + af.join(' | '));
      if (af.indexOf('Inscriptions à vérifier 2') !== 0 || af[af.length - 1].slice(-2) !== ' 0') throw new Error('ordre : ' + af.join(' | '));
      for (const x of ['RUBRIQUES', 'Rappels', 'Sauvegarde de la semaine']) if (t.indexOf(x) < 0) throw new Error(x + ' absent');
      if (await p.isVisible('.adm-cote')) throw new Error('menu de gauche visible sur téléphone');
      const r = await p.$$eval('.adm-rub b', a => a.map(x => x.textContent)); if (r.join() !== 'Joueurs,Clans,Matchs,Résultats,Communication,Système') throw new Error(r.join());
    });
    await cap(p, '01-tableau-de-bord-telephone');
    await p.click('.adm-rub[href="#admin-r-joueurs"]'); await p.waitForTimeout(500);
    await etape('Téléphone : rubrique Joueurs (5 onglets, compteur, autres rubriques)', async () => {
      const l = await p.$$eval('#adm-page .adm-liste .adm-af b', a => a.map(x => x.textContent));
      if (l.join() !== 'Inscriptions,Demandes,Membres,Disponibilités,Accès des joueurs') throw new Error(l.join());
      if (!/Administration › Joueurs/.test(await p.textContent('.adm-fil'))) throw new Error('fil');
      if (!/LES AUTRES RUBRIQUES/.test(await p.textContent('#adm-page'))) throw new Error('autres rubriques');
    });
    await cap(p, '02-rubrique-joueurs-telephone');
    await p.click('#adm-page .adm-af[href="#admin-membres"]'); await p.waitForTimeout(800);
    await etape('Téléphone : onglet Membres avec retour vers la rubrique', async () => {
      if ((await p.getAttribute('.adm-retour', 'href')) !== '#admin-r-joueurs') throw new Error('retour');
      if (!/Administration › Joueurs › Membres/.test((await p.textContent('.adm-fil')).replace(/\s+/g, ' '))) throw new Error('fil');
      if (await p.$eval('#adm-onglet', e => e.hidden) || !(await p.$eval('#adm-page', e => e.hidden))) throw new Error('contenu');
    });
    await cap(p, '03-onglet-membres-telephone');
    await p.click('.adm-retour'); await p.waitForTimeout(400); await p.click('.adm-retour'); await p.waitForTimeout(600);
    await etape('Téléphone : deux retours ramènent au tableau de bord', async () => { if (!/Bonjour, l’administration/.test(await p.textContent('#adm-tete'))) throw new Error(await p.textContent('#adm-tete')); });
    await etape('Téléphone : rubrique Clans (4 onglets), réglages sortis de Paramètres', async () => {
      await p.click('.adm-rub[href="#admin-r-clans"]'); await p.waitForTimeout(400);
      const l = await p.$$eval('#adm-page .adm-liste .adm-af b', a => a.map(x => x.textContent));
      if (l.join() !== 'Liste des clans,Créations de clans,Défis à trancher,Réglages des clans') throw new Error(l.join());
      await cap(p, '02b-rubrique-clans-telephone');
      await p.click('#adm-page .adm-af[href="#admin-clans-reglages"]'); await p.waitForTimeout(600);
      if (!(await p.locator('[data-act="param-enregistrer"][data-k="clan_creation_min"]').count())) throw new Error('réglage absent');
      if (await p.locator('[data-act="param-enregistrer"][data-k="attente_h"]').count()) throw new Error('réglage étranger aux clans');
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('débordement');
      await p.fill('#p-clan_creation_min', '9'); await p.click('[data-act="param-enregistrer"][data-k="clan_creation_min"]'); await p.waitForTimeout(400);
      if (Number(await p.evaluate(() => window.FAUSSE_BASE.parametres.find(x => x.cle === 'clan_creation_min').valeur)) !== 9) throw new Error('non enregistré');
      await cap(p, '02c-reglages-clans-telephone');
      await p.goto(URL0 + '#admin-parametres'); await p.waitForTimeout(600);
      if (await p.locator('[data-act="param-enregistrer"][data-k^="clan"]').count()) throw new Error('réglages des clans encore dans Paramètres');
    });
    await p.goto(URL0 + '#admin-r-systeme'); await p.waitForTimeout(500);
    await cap(p, '04-rubrique-systeme-telephone');
    await p.goto(URL0 + '#admin-journal'); await p.waitForTimeout(900);
    await etape('Téléphone : Journal (plus récent d’abord, auteur, filtre par type)', async () => {
      const l = await p.$$eval('.adm-jl', a => a.map(x => x.textContent));
      if (l.length !== 4 || !/Match validé/.test(l[0]) || !/L’administration/.test(l[0]) || !/Site \(automatique\)/.test(l[2])) throw new Error(l.join(' | '));
      await p.selectOption('#j-type', 'Inscription'); await p.waitForTimeout(200);
      const n = await p.$$eval('.adm-jl', a => a.length); if (n !== 1) throw new Error(n + ' lignes après filtre');
      await p.selectOption('#j-type', '');
    });
    await cap(p, '05-journal-telephone');
    await p.goto(URL0 + '#admin-cartes'); await p.waitForTimeout(900);
    await etape('Téléphone : Cartes disponibles (tableau ouvert d’office, une case par carte)', async () => {
      if (!(await p.$eval('#cartes-dispo', d => d.open))) throw new Error('fermé');
      const n = await p.$$eval('#cartes-dispo input[data-carte]', a => a.length); if (n < 12) throw new Error(n + ' cartes');   // la fausse base ne lit pas la mise à jour de la migration 0030 (12 au lieu de 14)
    });
    await cap(p, '06-cartes-disponibles-telephone');
    await p.goto(URL0 + '#admin-sauvegarde'); await p.waitForTimeout(900);
    await etape('Téléphone : Sauvegarde, stockage des images (place utilisée, orphelins)', async () => {
      const t = await p.textContent('#st-etat');
      if (!/Place utilisée : 7,4 Mo sur 1 Go/.test(t) || !/Captures de match : 9 fichier/.test(t) || !/Logos des clans : 2 fichiers/.test(t) || !/Cartes du briefing : 2 fichiers/.test(t) || !/orphelins.*: 1 /.test(t)) throw new Error(t);
      if (!(await p.$('[data-act="st-orphelins"]'))) throw new Error('bouton absent');
    });
    await etape('Téléphone : sauvegarde complète, nombre de lignes noté pour chaque table', async () => {
      const [f] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="sv2-json"]')]);
      const s = JSON.parse(require('fs').readFileSync(await f.path(), 'utf8')), t = Object.keys(s.tables);
      if (s.version !== 3 || t.length < 90 || !s.tables.membres.length || t.some(x => s.lignes[x] !== s.tables[x].length)) throw new Error('contenu');
      await p.waitForFunction(() => /Sauvegarde téléchargée/.test(document.querySelector('#sv-etat').textContent));
    });
    await etape('Téléphone : copie des images en un fichier .zip, jamais une copie incomplète', async () => {
      if (!/jamais/.test(await p.textContent('#si-derniere')) || !/À faire/.test(await p.textContent('#si-derniere'))) throw new Error('date');
      await p.evaluate(() => { window.FAUX_IMAGE_KO = true; });
      await p.click('[data-act="sv2-images"]'); await p.waitForFunction(() => /Échec : 2 images/.test(document.querySelector('#si-etat').textContent));
      await p.evaluate(() => { window.FAUX_IMAGE_KO = false; });
      const [f] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="sv2-images"]')]);
      const o = require('fs').readFileSync(await f.path());
      if (!/^DFMM_Community_images_.*\.zip$/.test(f.suggestedFilename()) || o.readUInt32LE(0) !== 0x04034b50 || !o.includes('captures/x/é1.jpg')) throw new Error('fichier');
      await p.waitForFunction(() => /2 images téléchargées/.test(document.querySelector('#si-etat').textContent));
    });
    await cap(p, '07-stockage-telephone');
    await c.close();

    // ---------- Téléphone : alertes contre les robots (migration 0039) ----------
    ({ c, p } = await fenetre(TELEPHONE, 0, "x.alertes = [{ type: 'inscriptions_limite', nombre: 3, cree_le: '2026-12-06T05:00:00Z', dernier_le: '2026-12-06T06:10:00Z', vue_le: null },"
      + " { type: 'volsever_quota', nombre: 1, cree_le: '2026-12-06T06:30:00Z', dernier_le: '2026-12-06T06:30:00Z', vue_le: null },"
      + " { type: 'cagnotte_limite', nombre: 1, cree_le: '2026-11-30T06:30:00Z', dernier_le: '2026-11-30T06:30:00Z', vue_le: '2026-11-30T08:00:00Z' }];", false));
    await p.goto(URL0 + '#admin'); await p.waitForTimeout(1200);
    await etape('Téléphone : alertes en haut du tableau de bord (non vues seulement)', async () => {
      const t = ((await p.textContent('#adm-alertes')) || '').replace(/\s+/g, ' ');
      if (!/Limite d’inscriptions de l’heure atteinte \(3 fois\)/.test(t) || !/Vérifications d’UID du jour épuisées/.test(t)) throw new Error(t);
      if (/dons/.test(t)) throw new Error('alerte déjà vue affichée : ' + t);
      const ordre = await p.$$eval('#adm-page h2', a => a.map(x => x.textContent));
      if (ordre[0] !== 'ALERTES' || ordre[1] !== 'À FAIRE MAINTENANT') throw new Error(ordre.join(' | '));
    });
    await cap(p, '08-alertes-telephone');
    await etape('Téléphone : « J’ai vu » marque les alertes et retire l’encadré', async () => {
      await p.click('[data-act="alertes-vues"]'); await p.waitForTimeout(400);
      if (!(await p.evaluate(() => (window.APPELS || []).some(a => a[0] === 'marquer_alertes_vues')))) throw new Error('fonction non appelée');
      if (await p.$('#adm-alertes')) throw new Error('encadré toujours là');
      await p.goto(URL0 + '#admin-acces'); await p.goto(URL0 + '#admin'); await p.waitForTimeout(800);
      if (await p.$('#adm-alertes')) throw new Error('encadré revenu');
    });
    await c.close();

    // ---------- Demandes des membres (faux membres) : cartes en sections, décision séparée ----------
    const DEM_PREP = "x.demandes = [{ id: 501, membre_id: 2, type: 'pseudo', statut: 'en_attente', details: { compte_id: 12, uid: '992', pseudo_declare: 'Nouveau2', pseudo_volsever: null, raison: 'Changement en jeu' }, cree_le: '2026-12-04T08:00:00Z' },"
      + " { id: 502, membre_id: 3, type: 'compte2', statut: 'precisions', motif_decision: 'Capture floue', details: { pseudo: 'Second3', uid: '99300', activer: false, motif: 'Nouveau téléphone' }, cree_le: '2026-12-03T08:00:00Z' },"
      + " { id: 503, membre_id: 4, type: 'effacement', statut: 'en_attente', details: {}, cree_le: '2026-12-05T08:00:00Z' },"
      + " { id: 506, membre_id: 7, type: 'effacement', statut: 'acceptee', motif_decision: 'Données personnelles effacées', details: { a_finir: { user_id: 'x', captures: [] } }, cree_le: '2026-12-01T08:00:00Z', decide_le: '2026-12-03T08:00:00Z' },"
      + " { id: 504, membre_id: 5, type: 'retrait', statut: 'refusee', motif_decision: 'Essai', details: {}, cree_le: '2026-12-01T08:00:00Z', decide_le: '2026-12-02T08:00:00Z' },"
      + " { id: 505, membre_id: 6, type: 'alias', statut: 'en_attente', details: { alias: 'Tilmokar', ancien: 'x' }, cree_le: '2026-12-06T08:00:00Z' }];"
      + " x.alias_anciens = [{ id: 1, membre_id: 6, alias: 'Vieil Alias', fin: '2026-12-01T08:00:00Z' }];";
    for (const [nom, opts] of [['téléphone', TELEPHONE], ['ordinateur', ORDINATEUR]]) {
      ({ c, p } = await fenetre(opts, 0, DEM_PREP, false));
      await p.goto(URL0 + '#admin-demandes'); await p.waitForTimeout(1200);
      await etape('Demandes (' + nom + ') : compteur, cartes en sections, décision séparée', async () => {
        if (!/4 demandes en cours, dont 1 en attente de précisions/.test(await p.textContent('.dem-compte'))) throw new Error(await p.textContent('.dem-compte'));
        const t = await p.$$eval('.dem-dossier h2', a => a.map(x => x.textContent));
        if (t.length !== 5 || t[0] !== 'Effacement à terminer' || t.indexOf('Changement d’alias') < 0 || t.indexOf('Changement de pseudo') < 0 || t.indexOf('Effacement des données') < 0) throw new Error(t.join(' | '));
        if (await p.$$eval('.dem-dossier .ins-decision [role="radiogroup"]', a => a.length) !== 4) throw new Error('groupes de décision');
        const al = await p.$$eval('.dem-dossier', a => a.map(x => x.textContent).find(x => /Changement d’alias/.test(x)));
        if (!/Nouvel alias demandéTilmokar/.test(al) || !/Vieil Alias \(jusqu’au/.test(al) || /Même nom que son pseudo/.test(al)) throw new Error('alias ' + al);
        if (!(await p.$('#dp-501')) || !(await p.$('#ef-503')) || !(await p.$('[data-act="dem-effacer"][data-id="503"]'))) throw new Error('champs conservés');
        const larg = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (larg > 0) throw new Error('débordement ' + larg + ' px');
        const h = await p.$eval('[data-act="dem-decider"][data-id="501"]', e => e.getBoundingClientRect().height); if (h < 44) throw new Error('bouton ' + h + ' px');
        if (!/Refusée/.test(await p.textContent('.dem-faites'))) throw new Error('historique');
      });
      await etape('Demandes (' + nom + ') : effacement à terminer, annoncé puis relancé', async () => {
        const b = '.dem-reste [data-act="dem-effacer"][data-id="506"]';
        await p.evaluate(() => { window.FAUX_INVOKE = () => ({ data: { ok: true, termine: false, fichiers_supprimes: 0, compte_supprime: false }, error: null }); });
        await p.click(b); await p.waitForFunction(() => /Effacement à terminer : l’accès n’est pas encore fermé/.test(document.querySelector('#toast').textContent));
        if (!(await p.$eval('#toast', e => e.classList.contains('err')))) throw new Error('échec non annoncé');
        await p.waitForSelector(b);
        await p.evaluate(() => { window.FAUX_INVOKE = () => { window.FAUSSE_BASE.demandes.find(d => d.id === 506).details = {}; return { data: { ok: true, termine: true, fichiers_supprimes: 2, compte_supprime: true }, error: null }; }; });
        await p.click(b); await p.waitForFunction(() => /Captures supprimées : 2. Accès fermé/.test(document.querySelector('#toast').textContent) && !document.querySelector('.dem-reste'));
      });
      await etape('Demandes (' + nom + ') : motif exigé pour refuser, puis décision envoyée', async () => {
        await p.check('input[name="dd-501"][value="refuser"]'); await p.click('[data-act="dem-decider"][data-id="501"]'); await p.waitForTimeout(200);
        if (!/motif est obligatoire/.test(await p.textContent('#de-501'))) throw new Error(await p.textContent('#de-501'));
        await p.fill('#dm-501', 'Essai'); await p.click('[data-act="dem-decider"][data-id="501"]'); await p.waitForTimeout(500);
        if (!(await p.evaluate(() => (window.APPELS || []).some(a => a[0] === 'decider_demande')))) throw new Error('fonction non appelée');
      });
      await p.goto(URL0 + '#admin-demandes'); await p.waitForTimeout(900);
      await cap(p, '10-demandes-' + nom);
      await c.close();
    }

    await etape('Téléphones : exigences, réglages, recherche d’une puce et ajout d’un code', async () => {
      const { c, p } = await fenetre(TELEPHONE, 0, '', false);
      await p.goto(URL0 + '#admin-telephones');
      await p.waitForSelector('#tel-ex .card-l', { timeout: 5000 });
      const ex = (await p.textContent('#tel-ex')).replace(/\s+/g, ' ');
      if (!/Mémoire vive \(RAM physique\) · Minimum : 3 Go/.test(ex) || !/Snapdragon 450 \(note 15\)/.test(ex) || !/Image officielle du lancement/.test(ex)) throw new Error(ex);
      if (!/Jouable/i.test(await p.textContent('#tel-rg')) || !/À confirmer/.test(await p.textContent('#tel-rg'))) throw new Error('réglages');
      await p.fill('#tel-rech', 'helio g 85');
      await p.waitForSelector('#tel-pu .card-l');
      if (!/Note 29 \/ 100/.test(await p.textContent('#tel-pu'))) throw new Error(await p.textContent('#tel-pu'));
      await p.click('#tel-pu [data-act="tel-pu-modifier"]');
      await p.fill('#tp-codes', 'MT6769V/CZ, MT6769Z, mt6768');
      await p.fill('#tp-note', '31');
      await p.click('#modal-f button:has-text("Enregistrer")');
      if (!/source qui la justifie/.test(await p.textContent('#a-err'))) throw new Error('note changée sans source acceptée');
      await p.fill('#tp-note', '29');
      await p.click('#modal-f button:has-text("Enregistrer")');
      await p.waitForSelector('#modal', { state: 'hidden' });
      await p.fill('#tel-rech', 'mt6768');
      await p.waitForFunction(() => /Helio G85/.test(document.querySelector('#tel-pu').textContent));
      const jr = await p.evaluate(() => window.FAUSSE_BASE.journal.find(j => j.type === 'Téléphones'));
      if (!jr || jr.objet !== 'Helio G85') throw new Error('journal : ' + JSON.stringify(jr));
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('débordement');
      await cap(p, '11-telephones');
      await c.close();
    });

    // ---------- Ordinateur : menu de gauche, tableau de bord avec « Cette semaine » ----------
    ({ c, p } = await fenetre(ORDINATEUR, 0, '', false));
    await p.goto(URL0 + '#admin'); await p.waitForTimeout(1500);
    await etape('Ordinateur : menu de gauche (6 rubriques, compteurs), « Cette semaine »', async () => {
      if (!(await p.isVisible('.adm-cote'))) throw new Error('menu caché');
      const g = await p.$$eval('.adm-grp-t', a => a.map(x => x.textContent)); if (g.join() !== 'JOUEURS,CLANS,MATCHS,RÉSULTATS,COMMUNICATION,SYSTÈME') throw new Error(g.join());
      if (!/Inscriptions2/.test((await p.textContent('#adm-tabs')).replace(/\s+/g, ''))) throw new Error('compteur');
      if (await p.isVisible('.adm-rubs')) throw new Error('rubriques en double');
      const s = (await p.textContent('#adm-semaine')).replace(/\s+/g, ' ');
      if (!/Match libre/.test(s) || !/Match de l’administration/.test(s) || !/Accident de train/.test(s) || /Craqué/.test(s)) throw new Error(s);
    });
    await cap(p, '07-tableau-de-bord-ordinateur');
    await p.click('#adm-tabs a[href="#admin-creneaux"]'); await p.waitForTimeout(1000);
    await etape('Ordinateur : onglet Créneaux en surbrillance dans le menu', async () => {
      if ((await p.textContent('#adm-tabs a.on')).indexOf('Créneaux') !== 0) throw new Error(await p.textContent('#adm-tabs a.on'));
      if (await p.isVisible('.adm-retour')) throw new Error('bouton retour visible sur ordinateur');
    });
    await cap(p, '08-onglet-creneaux-ordinateur');
    await p.goto(URL0 + '#admin-membres'); await p.waitForTimeout(900);
    await etape('Membres : alias en petit sous le pseudo', async () => { if (!/Alias : Surnom 2/.test(await p.innerText('#mb2-liste'))) throw new Error('alias absent'); });
    await cap(p, '09-onglet-membres-ordinateur');
    await c.close();
    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.join(' | ')); });
  } catch (e) { echecs++; console.log('ARRÊT : ' + e.message); }
  console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
  await b.close(); srv.close(); process.exit(echecs ? 1 : 0);
});

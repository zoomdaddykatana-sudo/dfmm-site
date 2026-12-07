// Essai de bout en bout de l'onglet Administration > Résultats > Statistiques (demande de Katana du 07/12/2026) : tous les joueurs
// des matchs validés (inscrits et non inscrits), bouton « Calculer », tri par colonne, moyenne ou total, filtre avancé « meilleurs X % ».
// Fausse base en mémoire (tests/e2e/faux-supabase.js) : aucune donnée réelle.
// Lancer : node tests/e2e/statistiques.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-stats-')), WWW = path.join(ICI, 'www');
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
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [] };
for (let i = 1; i <= 8; i++) {
  base.membres.push({ id: i, matricule: i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
  base.comptes_jeu.push({ id: 10 + i, membre_id: i, uid: '99' + i, pseudo: (i === 1 ? 'PKL¬Un' : 'Joueur' + i), statut: 'actif' });
}
base.membres.find(m => m.id === 6).hors_concours = true;
base.saisons.push({ id: 2, nom: 'Saison vide', debut: '2026-06-01', fin: '2026-07-01', active: false, statut: 'terminee' });
// Lignes : [compte (0 = non inscrit), pseudo, score, élim., morts, assist., médic., ingén., obj., tact.]
const lg = (mid, rows) => rows.forEach(([cpt, pseudo, ...v], i) => base.match_lignes.push(Object.assign({ id: mid * 100 + i, match_id: mid, rang: i + 1, faction: i % 2 ? 'GTI' : 'HAAVK', pseudo,
  compte_id: cpt || null, membre_id: cpt ? cpt - 10 : null, resolution: cpt ? 'auto' : 'non_inscrit' }, ...['score', 'elim', 'morts', 'assist', 'med', 'ing', 'obj', 'tac'].map((k, j) => ({ [k]: v[j] })))));
base.matchs.push({ id: 1, saison_id: 1, type: 'katana', carte: 'Craqué', fin: '2026-11-18T13:40:00Z', statut: 'valide', valide_le: '2026-11-18T15:00:00Z', seuil_membres_pct: 0 },
  { id: 2, saison_id: 1, type: 'katana', carte: 'Craqué', fin: '2026-11-25T13:40:00Z', statut: 'valide', valide_le: '2026-11-25T15:00:00Z', seuil_membres_pct: 0 },
  { id: 3, saison_id: 1, type: 'katana', carte: 'Faille', fin: '2026-11-28T13:40:00Z', statut: 'attente' });
lg(1, [[11, 'PKL¬Un', 3000, 20, 5, 3, 900, 100, 200, 50], [12, 'Joueur2', 2000, 5, 3, 4, 1500, 800, 100, 40], [0, 'Rasta', 2500, 25, 12, 2, 100, 50, 300, 60],
  [0, 'Zebu', 1000, 2, 1, 1, 50, 1200, 50, 10], [16, 'Joueur6', 1500, 10, 6, 5, 300, 300, 150, 20]]);
lg(2, [[11, 'PKL¬Un', 3200, 22, 6, 4, 1000, 120, 220, 55], [12, 'Joueur2', 2100, 6, 2, 3, 1400, 900, 90, 35], [0, 'Rasta', 2400, 15, 10, 2, 50, 40, 280, 70], [0, 'Zebu2', 900, 1, 0, 0, 0, 1500, 40, 5]]);
lg(3, [[0, 'Rasta', 9999, 999, 0, 0, 0, 0, 0, 0], [12, 'Joueur2', 1, 1, 1, 1, 1, 1, 1, 1]]);   // match en attente : ignoré
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8768, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  async function fenetre(opts) {
    const c = await b.newContext(Object.assign({ acceptDownloads: true }, opts));
    await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); }));
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-06T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const joueurs = p => p.$$eval('#st-liste tbody tr .st-j', a => a.map(x => x.childNodes[0].textContent.trim()));
  const egal = (a, b, quoi) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(quoi + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b)); };
  const tri = async (p, lib) => { await p.click('#st-liste th button[aria-label="Trier par ' + lib + '"]'); await p.waitForTimeout(100); };
  const coche = async (p, k) => { await p.check('[data-st-ex="' + k + '"]'); await p.waitForTimeout(100); };
  try {
    let { c, p } = await fenetre(TELEPHONE);
    await p.goto(URL0 + '#admin-r-resultats'); await p.waitForTimeout(1200);
    await etape('Téléphone : la rubrique Résultats propose l’onglet Statistiques', async () => {
      const t = (await p.textContent('#adm-page')).replace(/\s+/g, ' ');
      if (t.indexOf('Statistiques') < 0) throw new Error('onglet absent : ' + t.slice(0, 300));
    });
    await p.goto(URL0 + '#admin-statistiques'); await p.waitForTimeout(1500);
    await etape('À l’ouverture : rien n’est calculé, un bouton « Calculer », aucun téléchargement', async () => {
      if ((await p.$$('#st-liste tbody tr')).length) throw new Error('tableau déjà affiché');
      if ((await p.textContent('#st-liste')).indexOf('touchez « Calculer »') < 0) throw new Error('invitation absente');
      if (await p.$('[data-act="st-csv"]')) throw new Error('bouton CSV encore là');
      if ((await p.textContent('#adm-page')).indexOf('CSV') >= 0) throw new Error('mot CSV affiché');
      await p.click('[data-act="st-calculer"]'); await p.waitForTimeout(600);
    });
    await etape('Tous les joueurs des matchs validés : inscrits par matricule, non-inscrits par pseudo exact (match en attente ignoré)', async () => {
      const t = (await p.textContent('#st-liste')).replace(/\s+/g, ' ');
      if (t.indexOf('pour la saison Aurora · 2 match(s) validé(s) · 6 joueur(s) au total (3 inscrit(s), 3 non inscrit(s)) · 6 affiché(s)') < 0) throw new Error(t.slice(0, 300));
      egal(await joueurs(p), ['PKL¬Un', 'Rasta', 'Joueur2', 'Joueur6', 'Zebu', 'Zebu2'], 'tri par score moyen');
      if (t.indexOf('9999') >= 0 || t.indexOf('999') >= 0 && /Rasta[^]*999/.test(t)) throw new Error('match en attente compté');
      if ((await p.$$('#st-liste .badge')).length !== 1) throw new Error('badge HC');
      await cap(p, 'stats-1-telephone');
    });
    await etape('Tri par colonne : Élim. décroissant puis croissant ; Morts commence par le moins de morts', async () => {
      await tri(p, 'Élim.'); egal((await joueurs(p)).slice(0, 2), ['PKL¬Un', 'Rasta'], 'élim. décroissant');
      await tri(p, 'Élim.'); egal((await joueurs(p))[0], 'Zebu2', 'élim. croissant');
      await tri(p, 'Morts'); egal((await joueurs(p)).slice(0, 2), ['Zebu2', 'Zebu'], 'morts croissant');
      const v = await p.$eval('#st-liste tbody tr:first-child td:nth-child(5)', x => x.textContent); if (v !== '1') throw new Error('élim. moyenne de Zebu2 : ' + v);
    });
    await etape('Filtre avancé : excelle à la fois en Médical et en Éliminations (meilleurs 25 %)', async () => {
      await coche(p, 'med'); await coche(p, 'elim');
      egal(await joueurs(p), ['PKL¬Un'], 'médical + élim.');
      const t = await p.textContent('#st-liste'); if (t.indexOf('dans les meilleurs 25 % en Élim. + Médic.') < 0 && t.indexOf('dans les meilleurs 25 % en Médic. + Élim.') < 0) throw new Error(t.slice(0, 250));
      await cap(p, 'stats-2-filtre-medic-elim');
    });
    await etape('Filtre avancé : Ingénieur et moins de morts ; X modifiable', async () => {
      await p.click('[data-act="st-effacer"]'); await coche(p, 'ing'); await coche(p, 'morts');
      egal((await joueurs(p)).sort(), ['Zebu', 'Zebu2'], 'ingénieur + moins de morts');
      if ((await p.textContent('#st-liste')).indexOf('en Moins de morts + Ingén.') < 0) throw new Error('résumé du filtre');
      await p.fill('#st-pct', '10'); await p.waitForTimeout(100);
      egal(await joueurs(p), ['Zebu2'], 'X = 10 %');
      await p.click('[data-act="st-effacer"]'); await coche(p, 'med'); await coche(p, 'morts'); await p.fill('#st-pct', '10'); await p.waitForTimeout(100);
      egal((await joueurs(p)).length, 0, 'médical + moins de morts, X = 10 %');
      if ((await p.textContent('#st-liste')).indexOf('Aucun joueur n’est dans les meilleurs 10 %') < 0) throw new Error('message vide');
      await p.click('[data-act="st-effacer"]');
    });
    await etape('Joueurs non inscrits seulement, au moins 2 matchs, puis recherche', async () => {
      await p.selectOption('#st-qui', 'non'); egal((await joueurs(p)).sort(), ['Rasta', 'Zebu', 'Zebu2'], 'non inscrits');
      await p.fill('#st-min', '2'); await p.waitForTimeout(100); egal(await joueurs(p), ['Rasta'], 'au moins 2 matchs');
      await p.click('[data-act="st-effacer"]'); await p.fill('#st-rech', 'zeb'); await p.waitForTimeout(100); egal((await joueurs(p)).length, 2, 'recherche');
      await p.fill('#st-rech', ''); await p.waitForTimeout(100);
    });
    await etape('Moyenne par match puis total', async () => {
      await tri(p, 'Score');   // nouvelle colonne : du plus grand au plus petit
      const lire = () => p.$eval('#st-liste tbody tr:first-child td:nth-child(4)', x => x.textContent.replace(/\s/g, ''));
      if (await lire() !== '3100') throw new Error('score moyen de PKL¬Un : ' + await lire());
      await p.selectOption('#st-mode', 'total'); await p.waitForTimeout(100);
      if (await lire() !== '6200') throw new Error('score total : ' + await lire());
    });
    await c.close();
    ({ c, p } = await fenetre(ORDINATEUR));
    await p.goto(URL0 + '#admin-statistiques'); await p.waitForTimeout(1500);
    await p.click('[data-act="st-calculer"]'); await p.waitForTimeout(600);
    await etape('Ordinateur : onglet dans le menu de gauche, tableau en entier', async () => {
      if ((await p.$$('#st-liste tbody tr')).length !== 6) throw new Error('lignes');
      await coche(p, 'ing'); await coche(p, 'morts');
      await cap(p, 'stats-3-ordinateur');
    });
    await etape('Saison sans match validé : message clair après « Calculer »', async () => {
      await p.selectOption('#st-s', '2'); await p.waitForTimeout(100);
      await p.click('[data-act="st-calculer"]'); await p.waitForTimeout(600);
      const t = (await p.textContent('#st-liste')).replace(/\s+/g, ' ');
      if (t.indexOf('Rien à afficher : aucun match validé trouvé pour la saison Saison vide') < 0) throw new Error(t.slice(0, 200));
      await p.selectOption('#st-s', 'toutes'); await p.waitForTimeout(100);
      if ((await p.textContent('#st-liste')).indexOf('Saison changée') < 0) throw new Error('tableau gardé après changement de saison');
      await p.click('[data-act="st-calculer"]'); await p.waitForTimeout(600);
      await p.click('[data-act="st-effacer"]'); await p.waitForTimeout(100);
      if ((await p.$$('#st-liste tbody tr')).length !== 6) throw new Error('toutes les saisons');
    });
    await c.close();
    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.join(' | ')); });
  } finally {
    await b.close(); srv.close();
    console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
    process.exitCode = echecs ? 1 : 0;
  }
});

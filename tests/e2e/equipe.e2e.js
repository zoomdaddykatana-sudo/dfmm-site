// Essai de bout en bout de l'onglet Équipe nationale (migration 0034, décisions de Katana du 12/12/2026) :
// visiteur, membre (conditions pour rejoindre), commandant (demandes, proposition avec squads), Katana (ajout par UID,
// fiche avec UID et disponibilités, saisie d'un match, composition finale, commandants, refus, mise à jour des pseudos).
// Fausse base en mémoire (tests/e2e/faux-supabase.js + tests/e2e/equipe-faux.js) : faux joueurs, faux UID, aucune donnée réelle.
// Lancer : node tests/e2e/equipe.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-equipe-')), WWW = path.join(ICI, 'www');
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
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [],
  disponibilites: [{ membre_id: 2, cases: [{ jour: 'dim', creneau: '20-22', niveau: 'ideal' }, { jour: 'sam', creneau: '18-20', niveau: 'possible' }], maj_le: '2026-12-10T10:00:00Z' }],
  equipe_joueurs: [], equipe_matchs: [], equipe_compositions: [], equipe_propositions: [], equipe_commandants: [{ membre_id: 3, nomme_le: '2026-12-12T08:00:00Z' }], equipe_demandes: [] };
for (let i = 1; i <= 5; i++) {
  base.membres.push({ id: i, matricule: 99340 + i, nom_gamer: 'Faux ' + i, statut: 'actif', hors_concours: false, date_approbation: '2026-11-18T00:00:00+03:00' });
  base.comptes_jeu.push({ id: 10 + i, membre_id: i, uid: '99340' + i, pseudo: 'Joueur' + i, statut: 'actif' });
}
// Faux joueurs de l'équipe : B et Delta inscrits (UID de comptes du site), les autres non ; Omega est un ancien joueur.
const J = [['Zulu', ['Driver'], '9934901'], ['alpha', ['Medic', 'Polyvalent'], '9934902'], ['Bravo', ['Assaut Kill'], '993402'], ['Charlie', ['Medic'], '9934903'],
  ['Delta', ['Infiltration', 'Commandant'], '993403'], ['Echo', ['Destructeur'], '9934904'], ['Fox', ['Assaut Kill'], '9934905'], ['Golf', ['Medic'], '9934906'], ['Omega', ['Driver'], '9934907']];
J.forEach(([pseudo, categories, uid], i) => base.equipe_joueurs.push({ id: i + 1, uid, pseudo, categories, ancien: pseudo === 'Omega', entree_le: '2026-12-12', pseudo_lu_le: '2026-12-12T08:00:00Z' }));
base.equipe_matchs.push({ id: 1, type: 'match', adversaire: 'Adversaire A', format: 'Best of 3', debut: '2026-12-20T19:00:00Z', statut: 'prevu', composition_le: null, notes: 'Ordre des manches non fixé',
  manches: [{ n: 1, carte: 'Lignes de tranchées', cote: 'defense' }, { n: 2, carte: 'Cyclone', cote: 'attaque' }, { n: 3, carte: null, cote: null }] });
base.equipe_matchs.push({ id: 2, type: 'scrim', adversaire: 'Adversaire C', format: 'Best of 3', debut: '2026-12-06T19:00:00Z', statut: 'prevu', composition_le: null, notes: null,
  manches: [{ n: 1, carte: 'Cyclone', cote: 'attaque' }, { n: 2, carte: 'Lignes de tranchées', cote: 'defense' }] });
base.equipe_demandes.push({ id: 1, membre_id: 4, cree_le: '2026-12-12T09:00:00Z', statut: 'en_attente', matchs_valides: 6, meilleure_stat: 'med', meilleur_rang: 2, nb_joueurs: 20 });
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
fs.copyFileSync(path.join(__dirname, 'equipe-faux.js'), path.join(WWW, 'equipe-faux.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="js\/vendor\/supabase-[^>]*><\/script>/, '<script src="base.js"></script><script src="faux-supabase.js"></script><script src="equipe-faux.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html);

const PORT = 8769, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  // role : 'visiteur', 'membre', 'cmd' ou 'admin' ; moi : identifiant du faux membre ; chiffres : progression imitée.
  async function fenetre(opts, role, moi, chiffres) {
    const c = await b.newContext(opts);
    await c.addInitScript(([role, moi, chiffres, etat]) => {
      if (role === 'visiteur') localStorage.setItem('faux-visiteur', '1');
      if (role === 'membre' || role === 'cmd') localStorage.setItem('faux-membre', '1');
      if (role === 'cmd') localStorage.setItem('faux-cmd', '1');
      window.FAUX_MOI = moi; if (chiffres) window.FAUX_CHIFFRES = chiffres; window.ETAT_EQUIPE = etat;
      document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); });
    }, [role, moi || 1, chiffres || null, ETAT]);
    const p = await c.newPage(); if (process.env.TRACE) { console.log("fenetre " + role); p.on("console", m => console.log("  [" + m.type() + "] " + m.text().slice(0, 200))); }
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p.on('pageerror', e => erreurs.push(role + ' page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push(role + ' console : ' + m.text()); });
    return { c, p };
  }
  // La fausse base vit dans la page : on garde les tables de l'équipe d'une fenêtre à l'autre.
  let ETAT = null;
  const fermer = async (c, p) => { if (process.env.TRACE) console.log("fermer…"); ETAT = await p.evaluate(() => { const D = window.FAUSSE_BASE, o = {}; Object.keys(D).filter(k => k.indexOf('equipe_') === 0 || k === 'volsever_appels').forEach(k => { o[k] = D[k]; }); return o; }); if (process.env.TRACE) console.log('  demandes gardées : ' + JSON.stringify(ETAT.equipe_demandes)); await c.close(); };
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const zone = async p => (await p.textContent('#eq-zone')).replace(/\s+/g, ' ');
  const aller = async (p, h) => { await p.goto(URL0 + h); await p.waitForTimeout(900); };
  const hash = async (p, h) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(400); };
  const contient = (t, mots) => { for (const m of mots) if (t.indexOf(m) < 0) throw new Error('« ' + m + ' » absent : ' + t.slice(0, 300)); };
  const absent = (t, mots) => { for (const m of mots) if (t.indexOf(m) >= 0) throw new Error('« ' + m + ' » affiché à tort'); };
  const noms = p => p.$$eval('#eq-liste .eq-li b', a => a.map(x => x.textContent));
  const egal = (a, b, quoi) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(quoi + ' : ' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b)); };
  const bouton = (p, txt) => p.click('#modal-f button:has-text("' + txt + '")');
  const PAS_ENCORE = { matchs: 2, min_matchs: 5, top_pct: 25, ok_matchs: false, ok_stat: true, meilleure: { stat: 'med', nom: 'Contribution médicale', rang: 2, n: 20, top: true } };
  const OK = { matchs: 6, min_matchs: 5, top_pct: 25, ok_matchs: true, ok_stat: true, meilleure: { stat: 'med', nom: 'Contribution médicale', rang: 2, n: 20, top: true } };
  try {
    // ---------- Visiteur (sans compte), téléphone ----------
    let { c, p } = await fenetre(TELEPHONE, 'visiteur');
    await aller(p, '#equipe');
    await etape('Visiteur : l’onglet Équipe nat. est dans le menu, avec le prochain match et ses cartes', async () => {
      if (!(await p.$('nav a[href="#equipe"]'))) throw new Error('lien de menu absent');
      const t = await zone(p);
      contient(t, ['Équipe nationale DFMM', '8 joueurs', 'Prochain match', 'Adversaire A', 'Best of 3', 'Dimanche 20 décembre 2026 · 22 h 00', 'Lignes de tranchées', 'DFMM en défense', 'Cyclone', 'DFMM en attaque', 'Pas encore choisie', 'Comment rejoindre']);
      absent(t, ['Gestion de l’équipe', 'Espace commandants', 'Demandes pour rejoindre', '9934901']);
      await cap(p, 'equipe-1-accueil-telephone');
    });
    await etape('Visiteur : détail du match (3 manches, 3e carte pas encore décidée)', async () => {
      await hash(p, '#equipe-match-1'); const t = await zone(p);
      contient(t, ['DFMM contre Adversaire A', 'Manche 1', 'Carte : Lignes de tranchées · DFMM en défense', 'Manche 3', 'Carte : pas encore décidée', 'Ordre des manches non fixé', 'Composition finale']);
      absent(t, ['Joueurs à sélectionner', 'Modifier le match', 'Choisir la composition finale']);
    });
    await etape('Visiteur : liste alphabétique (sans l’ancien joueur), recherche et rubriques', async () => {
      await hash(p, '#equipe-joueurs');
      egal(await noms(p), ['alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Fox', 'Golf', 'Zulu'], 'ordre alphabétique');
      await p.fill('#eq-q', 'ha'); await p.waitForTimeout(150); egal(await noms(p), ['alpha', 'Charlie'], 'recherche « ha »');
      if ((await p.textContent('#eq-nb')).indexOf('2 joueurs') < 0) throw new Error('compteur après recherche');
      await p.fill('#eq-q', ''); await p.waitForTimeout(150);
      await p.click('.eq-chips [data-f="Medic"]'); egal(await noms(p), ['alpha', 'Charlie', 'Golf'], 'rubrique Medic');
      await p.click('.eq-chips [data-f="anciens"]'); egal(await noms(p), ['Omega'], 'anciens joueurs');
      if ((await zone(p)).indexOf('ancien joueur') < 0) throw new Error('mention « ancien joueur »');
      for (const k of ['Medic', 'Driver', 'Destructeur', 'Assaut Kill', 'Commandant', 'Infiltration', 'Polyvalent']) if (!(await p.$('.eq-chips [data-f="' + k + '"]'))) throw new Error('catégorie ' + k);
      await p.click('.eq-chips [data-f="tout"]');
      await cap(p, 'equipe-2-joueurs-telephone');
    });
    await etape('Visiteur : rubrique depuis l’accueil, puis fiches (non inscrit, inscrit, ancien joueur), jamais d’UID', async () => {
      await hash(p, '#equipe'); await p.click('.eq-rub [data-f="Driver"]'); await p.waitForTimeout(400);
      egal(await noms(p), ['Zulu'], 'rubrique Driver depuis l’accueil');
      await hash(p, '#equipe-joueur-1'); let t = await zone(p);
      contient(t, ['Zulu', 'Pas inscrit sur le site', 'Driver']); absent(t, ['9934901', 'UID :']);
      await hash(p, '#equipe-joueur-3'); t = await zone(p);
      contient(t, ['Bravo', 'Inscrit sur le site']); absent(t, ['993402', 'Pas inscrit sur le site']);
      if (await p.$('.dispo-grille')) throw new Error('grille visible par un visiteur');
      await hash(p, '#equipe-joueur-9'); t = await zone(p); contient(t, ['Omega', 'Ancien joueur de l’équipe nationale']);
    });
    await etape('Visiteur : écran « Rejoindre » avec les 2 conditions (réglages) et Messenger avec l’UID', async () => {
      await hash(p, '#equipe-rejoindre'); const t = await zone(p);
      contient(t, ['Au moins 5 matchs validés', 'meilleurs 25 %', 'Connecte-toi', 'Messenger avec ton UID', 'Écrire à la page DFMM']);
      if (await p.$('[data-act="eq-demander"]')) throw new Error('bouton de demande pour un visiteur');
      await cap(p, 'equipe-3-rejoindre-visiteur');
    });
    await etape('Visiteur : les écrans réservés refusent l’accès', async () => {
      for (const [h, msg] of [['#equipe-demandes', 'Réservé aux commandants'], ['#equipe-ajout', 'Réservé à l’administration'], ['#equipe-composition-1', 'Réservé à l’administration'], ['#equipe-selection-1', 'Réservé aux commandants']]) {
        await hash(p, h); if ((await zone(p)).indexOf(msg) < 0) throw new Error(h);
      }
    });
    await fermer(c, p);

    // ---------- Membre : bouton bloqué, puis demande ----------
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 5, PAS_ENCORE));
    await aller(p, '#equipe-rejoindre');
    await etape('Membre (2 matchs sur 5) : progression affichée, bouton « Je veux rejoindre » bloqué', async () => {
      const t = await zone(p); contient(t, ['Ta progression', '2 sur 5', 'Contribution médicale', '2e sur 20', 'Le bouton s’ouvre quand les 2 conditions sont remplies']);
      const btn = await p.$('button:has-text("Je veux rejoindre")'); if (!btn || !(await btn.isDisabled())) throw new Error('bouton non bloqué');
      await cap(p, 'equipe-4-rejoindre-bloque');
    });
    await fermer(c, p);
    ({ c, p } = await fenetre(TELEPHONE, 'membre', 5, OK));
    await aller(p, '#equipe-rejoindre');
    await etape('Membre (6 matchs, 2e sur 20) : demande envoyée', async () => {
      await p.click('[data-act="eq-demander"]'); await p.waitForTimeout(700);
      contient(await zone(p), ['Demande envoyée', 'Tu seras prévenu de la réponse']);
      if (await p.$('[data-act="eq-demander"]')) throw new Error('bouton encore là');
    });
    await fermer(c, p);

    // ---------- Commandant ----------
    ({ c, p } = await fenetre(TELEPHONE, 'cmd', 3, OK));
    await aller(p, '#equipe');
    await etape('Commandant : espace commandants et demandes avec les chiffres ; « Proposer à Katana »', async () => {
      let t = await zone(p); contient(t, ['Espace commandants', 'Demandes pour rejoindre · 2']); absent(t, ['Gestion de l’équipe']);
      await hash(p, '#equipe-demandes'); t = await zone(p);
      contient(t, ['Faux 4 · DFMM-99344', '6 matchs validés', 'Contribution médicale, 2e sur 20', 'En attente', 'Faux 5']); absent(t, ['Accepter (UID)', '99340']);
      await p.click('[data-act="eq-proposer-dem"][data-id="1"]'); await p.waitForTimeout(600);
      if (process.env.TRACE) console.log('  toast : ' + await p.textContent('#toast'));
      contient(await zone(p), ['Proposée à l’administration']);
      await cap(p, 'equipe-5-demandes-commandant');
    });
    await etape('Commandant : sélection avec squads (4 au plus, squad pleine bloquée), remplaçant, proposition envoyée', async () => {
      await hash(p, '#equipe-selection-1');
      for (const id of [2, 3, 4, 5, 6, 7]) await p.click('[data-act="eq-sel-cocher"][data-id="' + id + '"]');
      for (const id of [2, 3, 4, 5]) await p.click('[data-act="eq-sel-squad"][data-id="' + id + '"][data-sq="Ar"]');
      if (!(await p.$eval('[data-act="eq-sel-squad"][data-id="6"][data-sq="Ar"]', x => x.disabled))) throw new Error('squad Ar pleine non bloquée');
      await p.click('[data-act="eq-sel-squad"][data-id="6"][data-sq="Bvi"]');
      await p.click('[data-act="eq-sel-squad"][data-id="7"][data-sq="Remp."]');
      const t = await zone(p); contient(t, ['6 joueurs choisis', 'Ar · rouge 4/4', 'Bvi · violet 1/4', 'Remp. 1']);
      await p.fill('#eq-com', 'Essai de proposition');
      await cap(p, 'equipe-6-selection-commandant');
      await p.click('[data-act="eq-sel-envoyer"]'); await p.waitForTimeout(700);
      const u = await zone(p); contient(u, ['Propositions', 'Faux 2 (toi)', 'Squad Ar · rouge', 'alpha, Bravo, Charlie, Delta', 'Remplaçants', 'Fox', 'Essai de proposition']);
      if (await p.$('[data-act="eq-partir-prop"]')) throw new Error('bouton « Choisir » visible par un commandant');
    });
    await fermer(c, p);

    // ---------- Katana (administrateur), ordinateur ----------
    ({ c, p } = await fenetre(ORDINATEUR, 'admin', 1, OK));
    await aller(p, '#equipe');
    await etape('Katana : gestion de l’équipe (UID, pseudos, match, commandants) et compteur volsever', async () => {
      contient(await zone(p), ['Gestion de l’équipe', 'Ajouter un joueur (UID)', 'Mettre à jour les pseudos', 'Ajouter un match ou un scrim', 'Commandants · 1', '45 demandes par jour']);
      await cap(p, 'equipe-7-accueil-katana');
    });
    await etape('Katana : fiche d’un inscrit avec UID et grille des disponibilités', async () => {
      await hash(p, '#equipe-joueur-3'); await p.waitForTimeout(400); const t = await zone(p);
      contient(t, ['UID : 993402', 'Visible par toi seul']);
      if ((await p.$$('.dispo-grille .dp-c.i')).length !== 1 || (await p.$$('.dispo-grille .dp-c.p')).length !== 1) throw new Error('grille mal remplie');
      await cap(p, 'equipe-8-fiche-katana');
    });
    await etape('Katana : refuser la demande d’un membre (motif)', async () => {
      // une 2e demande, de Faux 5, a été créée plus haut : on la refuse
      await hash(p, '#equipe-demandes');
      const ids = await p.$$eval('[data-act="eq-refuser-dem"]', a => a.map(x => x.dataset.id)); if (ids.length !== 2) throw new Error('demandes ouvertes : ' + ids.length);
      await p.click('[data-act="eq-refuser-dem"][data-id="' + ids[1] + '"]'); await p.fill('#eq-motif', 'Pas cette fois'); await bouton(p, 'Refuser'); await p.waitForTimeout(600);
      contient(await zone(p), ['Refusée', 'Pas cette fois']);
    });
    await etape('Katana : accepter une demande = ajout par l’UID du compte (pseudo lu chez volsever)', async () => {
      await p.click('a[href="#equipe-ajout-d1"]'); await p.waitForTimeout(600);
      if (await p.inputValue('#eq-uid') !== '993404') throw new Error('UID de la demande non prérempli : ' + await p.inputValue('#eq-uid'));
      await p.click('[data-act="eq-lire-uid"]'); await p.waitForTimeout(500);
      contient(await zone(p), ['Pseudo trouvé', 'NouveauJoueur']);
      await p.click('[data-act="eq-ajout-cat"][data-c="Medic"]'); await p.click('[data-act="eq-ajouter"]'); await p.waitForTimeout(700);
      const t = await zone(p); contient(t, ['NouveauJoueur', 'Medic', 'UID : 993404']);
      await hash(p, '#equipe-demandes'); contient(await zone(p), ['Acceptée']);
    });
    await etape('Katana : ajout direct par UID ; UID invalide puis inconnu refusés', async () => {
      await hash(p, '#equipe-ajout'); await p.fill('#eq-uid', '12a'); await p.click('[data-act="eq-lire-uid"]'); await p.waitForTimeout(300);
      contient(await zone(p), ['UID invalide']);
      await p.fill('#eq-uid', '11111'); await p.click('[data-act="eq-lire-uid"]'); await p.waitForTimeout(400);
      contient(await zone(p), ['UID inconnu chez volsever']);
      if (await p.$('[data-act="eq-ajouter"]')) throw new Error('ajout possible sans pseudo');
    });
    await etape('Katana : ajout d’un membre inscrit cherché par son pseudo ou son matricule (sans volsever)', async () => {
      await hash(p, '#equipe-ajout'); const avant = await p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'fonction:equipe-pseudos').length);
      await p.fill('#eq-mb-q', 'J'); await p.waitForTimeout(400);
      let t = await zone(p); contient(t, ['Joueur1', 'Joueur5', 'DFMM-99341', 'déjà dans l’équipe']);
      if (!(await p.$eval('[data-act="eq-mb-choisir"][data-id="2"]', b => b.disabled))) throw new Error('Joueur2 (déjà dans l’équipe) choisissable');
      await p.fill('#eq-mb-q', '99345'); await p.waitForTimeout(300);
      t = await p.textContent('#eq-mb-res'); contient(t, ['Joueur5']); absent(t, ['Joueur1']);
      await p.fill('#eq-mb-q', 'eur5'); await p.waitForTimeout(300); await cap(p, 'equipe-8b-recherche-pseudo');
      await p.click('[data-act="eq-mb-choisir"][data-id="5"]'); await p.waitForTimeout(300);
      contient(await zone(p), ['Membre choisi', 'Joueur5', 'UID : 993405']);
      await p.click('[data-act="eq-ajout-cat"][data-c="Driver"]'); await p.click('[data-act="eq-ajouter"]'); await p.waitForTimeout(700);
      contient(await zone(p), ['Joueur5', 'Driver', 'UID : 993405', 'inscrit sur le site']);
      const apres = await p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'fonction:equipe-pseudos').length);
      if (apres !== avant) throw new Error('volsever appelé pour un membre inscrit');
    });
    await etape('Katana : modifier une fiche (ancien joueur)', async () => {
      await hash(p, '#equipe-joueur-8'); await p.click('[data-act="eq-modifier-joueur"]'); await p.check('#eq-anc'); await bouton(p, 'Enregistrer'); await p.waitForTimeout(700);
      contient(await zone(p), ['Ancien joueur de l’équipe nationale']);
    });
    await etape('Katana : ajouter un match avec ses manches (heure de Madagascar)', async () => {
      await hash(p, '#equipe-saisie-match');
      await p.selectOption('#eq-type', 'scrim'); await p.fill('#eq-adv', 'Adversaire B'); await p.fill('#eq-fmt', 'Best of 1');
      await p.fill('#eq-date', '2026-12-27'); await p.fill('#eq-heure', '21:00');
      await p.click('[data-act="eq-manche-moins"]'); await p.click('[data-act="eq-manche-moins"]');
      await p.selectOption('#eq-mc-0', 'Faille'); await p.selectOption('#eq-mo-0', 'attaque');
      await cap(p, 'equipe-9-saisie-match');
      await p.click('[data-act="eq-enregistrer-match"]'); await p.waitForTimeout(700);
      const t = await zone(p); contient(t, ['Scrim', 'DFMM contre Adversaire B', 'Dimanche 27 décembre 2026 · 21 h 00', 'Carte : Faille · DFMM en attaque']);
      await hash(p, '#equipe'); contient(await zone(p), ['Matchs à venir', 'Adversaire B']);
    });
    await etape('Katana : composition finale à partir de la proposition du commandant, publiée et visible', async () => {
      await hash(p, '#equipe-propositions-1'); await p.click('[data-act="eq-partir-prop"]'); await p.waitForTimeout(500);
      let t = await zone(p); contient(t, ['Composition finale', '6 joueurs choisis', 'Ar · rouge 4/4']);
      await p.click('[data-act="eq-sel-cocher"][data-id="8"]').catch(() => {});   // Golf est maintenant ancien : absent de la liste
      await p.click('[data-act="eq-sel-envoyer"]'); await p.waitForTimeout(300); await bouton(p, 'Publier'); await p.waitForTimeout(800);
      t = await zone(p); contient(t, ['Publiée', 'Squad Ar · rouge', 'Squad Bvi · violet', 'Remplaçants', 'modifiable jusqu’au début du match', 'Modifier la composition finale']);
      await cap(p, 'equipe-10-composition-publiee');
    });
    await etape('Katana : nommer puis retirer un commandant', async () => {
      await hash(p, '#equipe-commandants'); await p.fill('#eq-mb-q', 'faux'); await p.waitForTimeout(400);
      if (!(await p.$eval('[data-act="eq-mb-choisir"][data-id="3"]', b => b.disabled))) throw new Error('commandant déjà nommé choisissable');
      await p.fill('#eq-mb-q', 'joueur2'); await p.waitForTimeout(300); await p.click('[data-act="eq-mb-choisir"][data-id="2"]'); await p.waitForTimeout(300);
      contient(await zone(p), ['Joueur2', 'DFMM-99342']); await cap(p, 'equipe-11-nommer-commandant');
      await p.click('[data-act="eq-nommer-cmd"]'); await p.waitForTimeout(600);
      contient(await zone(p), ['Faux 2', 'Faux 3']);
      await p.click('[data-act="eq-retirer-cmd"][data-id="2"]'); await bouton(p, 'Retirer'); await p.waitForTimeout(600);
      absent(await zone(p), ['Faux 2']);
    });
    await etape('Katana : « Mettre à jour les pseudos » appelle la fonction equipe-pseudos', async () => {
      await hash(p, '#equipe'); await p.click('[data-act="eq-maj-pseudos"]'); await p.waitForTimeout(600);
      const t = await p.textContent('#toast'); if (t.indexOf('3 pseudo(s) relu(s), 1 changé(s)') < 0) throw new Error('message : ' + t);
      const ap = await p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'fonction:equipe-pseudos').length); if (ap < 3) throw new Error('appels : ' + ap);
    });
    await etape('Katana : supprimer une fiche demande un motif', async () => {
      await hash(p, '#equipe-joueur-6'); await p.click('[data-act="eq-supprimer-joueur"]'); await p.fill('#eq-sup-m', 'Demande du joueur'); await bouton(p, 'Supprimer'); await p.waitForTimeout(700);
      await hash(p, '#equipe-joueurs'); absent((await noms(p)).join(','), ['Echo']);
    });
    await etape('Katana : résultats d’une rencontre jouée, lignes de Madagascar lues puis corrigées, fiche créée hors équipe', async () => {
      await hash(p, '#equipe-match-2'); await p.click('a[href="#equipe-resultats-2"]'); await p.waitForTimeout(500);
      contient(await zone(p), ['Résultats · DFMM contre Adversaire C', 'Enregistrer une manche', 'Copier la consigne']);
      await p.selectOption('#eq-res-fac', 'GTI');
      await p.fill('#eq-res-coller', JSON.stringify({ carte: 'Cyclone', fin: '2026-12-06T22:25', effectif: { GTI: 2, HAAVK: 1 }, lignes: [
        { faction: 'GTI', pseudo: 'Zulu', score: 25942, elim: 54, morts: 16, assist: 20, med: 4, ing: 0, obj: 27, tac: 17 },
        { faction: 'GTI', pseudo: 'Remplaçant¬X', score: 8570, elim: 5, morts: 13, assist: 10, med: 0, ing: 0, obj: 17, tac: null },
        { faction: 'HAAVK', pseudo: 'Adverse', score: 1, elim: 1, morts: 1, assist: 1, med: 1, ing: 1, obj: 1, tac: 1 }] }));
      await p.click('[data-act="eq-res-lire"]'); await p.waitForTimeout(400);
      contient(await zone(p), ['2 ligne(s) de Madagascar']);
      if ((await p.$$('.eq-tab-saisie tbody tr')).length !== 2) throw new Error('lignes adverses gardées');
      await p.fill('.eq-res-c[data-i="1"][data-k="morts"]', '12');
      await cap(p, 'equipe-12-resultats-saisie');
      await p.click('[data-act="eq-res-enregistrer"]'); await p.waitForTimeout(800);
      const t = await zone(p); contient(t, ['Manche 1 · Cyclone', 'Victoire', 'Remplaçant¬X', 'Pas encore publiée']); absent(t, ['Adverse']);
      const r = await p.evaluate(() => window.FAUSSE_BASE.equipe_participations.find(x => x.pseudo === 'Remplaçant¬X'));
      if (r.morts !== 12 || r.tac !== null) throw new Error('valeurs : ' + JSON.stringify(r));
      await cap(p, 'equipe-13-resultats-enregistres');
    });
    await etape('Katana : fiches des joueurs, « Fait partie de l’équipe » coché pour le nouveau joueur', async () => {
      await hash(p, '#equipe-fiches'); let t = await zone(p); contient(t, ['Fiches des joueurs', 'Remplaçant¬X', 'Sans compte', '1 manche jouée']);
      const id = await p.evaluate(() => window.FAUSSE_BASE.equipe_joueurs.find(x => x.pseudo === 'Remplaçant¬X').id);
      if (await p.getAttribute('[data-act="eq-effectif"][data-id="' + id + '"]', 'aria-pressed') !== 'false') throw new Error('déjà dans l’équipe');
      await cap(p, 'equipe-14-fiches');
      await p.click('[data-act="eq-effectif"][data-id="' + id + '"]'); await p.waitForTimeout(700);
      if (await p.getAttribute('[data-act="eq-effectif"][data-id="' + id + '"]', 'aria-pressed') !== 'true') throw new Error('case non cochée');
    });
    await etape('Katana : 2e manche avec un invité, aperçu de la page publique avant publication (session 2)', async () => {
      await hash(p, '#equipe-resultats-2'); await p.selectOption('#eq-res-n', '2'); await p.waitForTimeout(300);
      await p.selectOption('#eq-res-carte', 'Lignes de tranchées'); await p.selectOption('#eq-res-fac', 'HAAVK');
      await p.fill('#eq-res-coller', JSON.stringify({ carte: 'Lignes de tranchées', lignes: [
        { faction: 'HAAVK', pseudo: 'Zulu', score: 20100, elim: 30, morts: 10, assist: 8, med: 2, ing: 1, obj: 20, tac: 9 },
        { faction: 'HAAVK', pseudo: 'Invité¬Y', score: 31000, elim: 60, morts: 5, assist: 12, med: 0, ing: 0, obj: 30, tac: 11 },
        { faction: 'HAAVK', pseudo: 'alpha', score: 9000, elim: 9, morts: 14, assist: 3, med: 7, ing: 0, obj: 12, tac: 2 }] }));
      await p.click('[data-act="eq-res-lire"]'); await p.waitForTimeout(300);
      await p.click('[data-act="eq-res-enregistrer"]'); await p.waitForTimeout(800);
      await hash(p, '#equipe-match-2'); const t = await zone(p);
      contient(t, ['Aperçu · pas encore publié', 'Madagascar contre Adversaire C', 'Victoire', 'Manche 1 · Cyclone', 'Manche 2 · Lignes de tranchées', 'Effectif', 'Sélection prévue', 'Ont joué · 4 joueurs', 'Invité · Manche 2', 'Manches 1 et 2', 'Publier les résultats']);
      absent(t, ['2-0', 'MVP', 'GTI', 'HAAVK']);
      // Ordre alphabétique des lignes, jamais par score (l'invité a le plus gros score et reste à sa place).
      const ordre = await p.$$eval('.eq-manche-r:nth-of-type(2) .eq-nom, .eq-manche-r .eq-nom', a => a.map(x => x.textContent));
      egal(ordre.slice(-3), ['alpha', 'Invité¬Y', 'Zulu'], 'ordre des lignes de la manche 2');
      await cap(p, 'equipe-15-rencontre-apercu');
    });
    await etape('Katana : manche 2 décochée (« Publier cette manche ») puis recochée (migration 0081)', async () => {
      contient(await zone(p), ['2 manches gagnées sur 2', 'Publier cette manche']);
      await p.click('[data-act="eq-manche-pub"][data-n="2"]'); await p.waitForTimeout(700);
      let t = await zone(p); contient(t, ['Non publiée', '1 manche non publiée', 'Ont joué · 2 joueurs']); absent(t, ['Invité · Manche 2']);
      if (await p.getAttribute('[data-act="eq-manche-pub"][data-n="2"]', 'aria-pressed') !== 'false') throw new Error('case encore cochée');
      await cap(p, 'equipe-15b-manche-non-publiee');
      await p.click('[data-act="eq-manche-pub"][data-n="2"]'); await p.waitForTimeout(700);
      t = await zone(p); contient(t, ['Ont joué · 4 joueurs', 'Invité · Manche 2']); absent(t, ['Non publiée']);
    });
    await etape('Katana : « Publier les résultats » dessine les affiches puis publie', async () => {
      await p.click('[data-act="eq-publier"][data-oui="1"]'); await bouton(p, 'Publier'); await p.waitForTimeout(1500);
      const f = await p.evaluate(() => (window.FAUX_FICHIERS || []).filter(x => x.dossier === 'affiches' && x.action === 'envoye').map(x => x.nom));
      if (f.length !== 2 || !f.every(n => /^equipe-m2-[12]-[0-9a-z]+-[0-9a-z]+\.jpg$/.test(n))) throw new Error('affiches : ' + JSON.stringify(f));
      const t = await zone(p); contient(t, ['Retirer du public', 'Refaire les affiches']); absent(t, ['Aperçu · pas encore publié']);
      if ((await p.$$('.eq-affiche-img')).length !== 2) throw new Error('affiches non affichées');
    });
    await fermer(c, p);

    // ---------- Visiteur : rencontre publiée ----------
    ({ c, p } = await fenetre(TELEPHONE, 'visiteur'));
    await aller(p, '#equipe');
    await etape('Visiteur : rubrique « Rencontres jouées » sur l’onglet Équipe', async () => {
      const t = await zone(p); contient(t, ['Rencontres jouées', 'DFMM contre Adversaire C', 'Victoire', 'Cyclone · Lignes de tranchées']);
      await cap(p, 'equipe-16-rencontres-jouees');
    });
    await etape('Visiteur : page de la rencontre, ligne d’un joueur en le touchant', async () => {
      await hash(p, '#equipe-match-2'); const t = await zone(p);
      contient(t, ['Victoire', 'Manche 2 · Lignes de tranchées', 'Ont joué · 4 joueurs', 'Invité¬Y']);
      absent(t, ['Aperçu', 'Publier les résultats', 'Retirer du public', '2-0', 'GTI', 'HAAVK']);
      await cap(p, 'equipe-17-rencontre-publique');
      await p.click('.eq-nom[data-p="Zulu"][data-n="1"]'); await p.waitForTimeout(300);
      const m = (await p.textContent('#modal')).replace(/\s+/g, ' ');
      contient(m, ['Zulu', 'Éliminations', '54', 'Contribution médicale', 'Tactique', 'Voir sa fiche']);
      await cap(p, 'equipe-18-ligne-joueur');
      await p.click('#modal-b [data-act="fermer-modal-lien"]'); await p.waitForTimeout(400);
      contient(await zone(p), ['Rencontres jouées', 'DFMM contre Adversaire C', 'Cyclone, Lignes de tranchées']);
    });
    await etape('Visiteur : fiche d’un invité (pseudo et rencontres, rien d’autre)', async () => {
      const id = await p.evaluate(() => window.FAUSSE_BASE.equipe_joueurs.find(x => x.pseudo === 'Invité¬Y').id);
      await hash(p, '#equipe-joueur-' + id); const t = await zone(p);
      contient(t, ['Invité¬Y', 'sans en faire partie', 'Rencontres jouées', 'DFMM contre Adversaire C']);
      absent(t, ['Catégories', 'Disponibilités']);
    });
    await etape('Visiteur : carte « Dernière victoire » sur l’accueil, vers la rencontre', async () => {
      await hash(p, '#accueil'); await p.waitForTimeout(500);
      if (await p.getAttribute('#home-victoire', 'hidden') !== null) throw new Error('carte cachée');
      const t = (await p.textContent('#home-victoire')).replace(/\s+/g, ' ');
      contient(t, ['Dernière victoire', 'Madagascar contre Adversaire C', 'Cyclone · Lignes de tranchées']); absent(t, ['2-0']);
      await cap(p, 'equipe-19-accueil-victoire');
      await p.click('.hm-victoire'); await p.waitForTimeout(500); contient(await zone(p), ['Manche 1 · Cyclone']);
    });
    await fermer(c, p);

    // ---------- Visiteur après publication ----------
    ({ c, p } = await fenetre(TELEPHONE, 'visiteur'));
    await aller(p, '#equipe');
    await etape('Visiteur : la composition publiée est visible ; place du joueur sur sa fiche', async () => {
      contient(await zone(p), ['Publiée']);
      await hash(p, '#equipe-match-1'); contient(await zone(p), ['Squad Ar · rouge', 'alpha, Bravo, Charlie, Delta', 'Remplaçants', 'Fox']);
      await hash(p, '#equipe-joueur-2'); contient(await zone(p), ['Retenu · Squad Ar (rouge)']);
      await hash(p, '#equipe-joueur-7'); contient(await zone(p), ['Remplaçant']);
      await cap(p, 'equipe-11-match-visiteur');
      await hash(p, '#equipe-joueurs'); contient((await noms(p)).join(','), ['Remplaçant¬X']);
    });
    await fermer(c, p);
    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.join(' | ')); });
  } finally {
    await b.close(); srv.close();
    console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
    process.exitCode = echecs ? 1 : 0;
  }
});

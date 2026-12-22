// Tests automatiques des règles de calcul (lot 1). Lancer : node --test tests/
// Les valeurs des paramètres sont lues dans la migration Supabase : mêmes chiffres que la base.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../js/regles.js');

// ---------- Paramètres : lus dans les migrations Supabase ----------
// Toutes les migrations, dans l'ordre : paramètres ajoutés, puis retirés (« delete from public.parametres where cle = … »).
const dossierMig = path.join(__dirname, '..', 'supabase', 'migrations');
const PARAM = {};
for (const f of fs.readdirSync(dossierMig).filter(x => x.endsWith('.sql')).sort()) {
  const sql = fs.readFileSync(path.join(dossierMig, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)'/gm)) PARAM[m[1]] = JSON.parse(m[2]);
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAM[m[1]];
}
const R = L.regles(PARAM);

// ---------- Données fictives ----------
const SAISON = { id: 1, nom: 'Saison test', debut: '2026-11-18', fin: '2027-01-31' };
function membre(mat, extra) { return Object.assign({ matricule: mat, statut: 'Actif', periodes: [{ debut: '2026-11-18T00:00', fin: '' }], suspensions: [] }, extra || {}); }
function compte(id, mat) { return { id, matricule: mat, pseudo: 'P' + mat, statut: 'Actif', periodes: [{ debut: '2026-11-18T00:00', fin: '' }], pseudos: [] }; }
function ctxAvec(nbMembres, extraMembres) {
  const membres = {}, comptes = {};
  for (let i = 1; i <= nbMembres; i++) { const mat = 'DFMM-' + i; membres[mat] = membre(mat, (extraMembres || {})[mat]); comptes['C' + i] = compte('C' + i, mat); }
  return { membres, comptes, creneaux: {}, matchsList: [] };
}
const stats = (v) => ({ score: 1000 * v, elim: v, morts: 5, assist: 1, med: 0, ing: 0, obj: v, tac: 1 });
// Un match de `total` joueurs, moitié HAAVK, moitié GTI ; les `nbMembres` premiers sont des membres reconnus.
function match(total, nbMembres, extra) {
  const lignes = [];
  for (let i = 1; i <= total; i++) {
    const l = Object.assign({ faction: i % 2 ? 'HAAVK' : 'GTI', pseudo: 'J' + i }, stats(i));
    if (i <= nbMembres) Object.assign(l, { mat: 'DFMM-' + i, cpt: 'C' + i, res: 'auto' }); else l.res = 'non inscrit';
    lignes.push(l);
  }
  const m = Object.assign({ id: 'M1', saison_id: 1, type: 'Katana', statut: 'Validé', fin: '2026-11-21T16:30', envoi: '2026-11-21T16:35', captures: ['x'], lignes }, extra || {});
  // Début annoncé (obligatoire pour un match de Katana depuis le 22/11/2026) : 30 min avant la fin, sauf indication.
  if (!('debut_annonce' in (extra || {})) && L.validDT(m.fin)) m.debut_annonce = L.addMinutes(m.fin, -30);
  return m;
}

// ---------- Paramètres ----------
test('les 22 paramètres de calcul sont lus dans la base, aucune valeur en dur', () => {
  assert.equal(R.participants_min, 16); assert.equal(R.seuil_membres_pct, 50); assert.equal(R.delai_capture_min, 10);
  assert.equal(R.coupure_heure, '16:00'); assert.equal(R.coupure_jour, 6); assert.equal(R.plage_fin_h, 1);
  assert.throws(() => L.regles({ participants_min: 16 }), /Paramètre\(s\) manquant\(s\)/);
});

// ---------- Section 4 : validité d'un match ----------
test('seuil de 50 % de membres confirmés, arrondi vers le bas', () => {
  assert.equal(L.membresRequis(16, R), 8);
  assert.equal(L.membresRequis(17, R), 8);
  assert.equal(L.membresRequis(15, R), 7);
  assert.equal(L.membresRequis(21, R), 10);
});
test('un match validé garde le seuil de membres confirmés du jour de sa validation (décision du 29/11/2026)', () => {
  // Validé à 0 % avec 2 membres sur 16 : relever le réglage à 50 % ne le bloque pas.
  const v0 = match(16, 2, { seuil_pct: 0 });
  assert.equal(L.seuilMembres(v0, R), 0);
  assert.deepEqual(L.controlesMatch(v0, ctxAvec(16), SAISON, R).bloquants, []);
  const crit = L.controlesMatch(v0, ctxAvec(16), SAISON, R).criteres.find(c => /membres confirmés/.test(c.nom));
  assert.equal(crit.etat, 'ok'); assert.match(crit.nom, /Au moins 0 %/); assert.match(crit.detail, /seuil du jour de la validation/);
  // Validé à 30 % : 4 membres sur 16 suffisent ; 3 bloquent toujours (seuil gardé, pas 0).
  assert.deepEqual(L.controlesMatch(match(16, 4, { seuil_pct: 30 }), ctxAvec(16), SAISON, R).bloquants, []);
  assert.match(L.controlesMatch(match(16, 3, { seuil_pct: 30 }), ctxAvec(16), SAISON, R).bloquants.join(), /au moins 4 \(30 %/);
  // Brouillon ou match ancien sans seuil noté : réglage du moment.
  assert.match(L.controlesMatch(match(16, 2, { statut: 'Brouillon', seuil_pct: 0 }), ctxAvec(16), SAISON, R).bloquants.join(), /au moins 8 \(50 %/);
  assert.equal(L.seuilMembres(match(16, 2, { seuil_pct: null }), R), 50);
  assert.equal(L.seuilMembres(match(16, 2), R), 50);
  // Réglage baissé à 0 % : un brouillon passe avec 0 membre confirmé.
  const R0 = L.regles(Object.assign({}, PARAM, { seuil_membres_pct: 0 }));
  assert.deepEqual(L.controlesMatch(match(16, 0, { statut: 'Brouillon' }), ctxAvec(16), SAISON, R0).bloquants, []);
  assert.equal(L.membresRequis(16, R, 30), 4);
});
test('16 joueurs dont 8 membres confirmés : valide ; 7 membres : bloqué', () => {
  assert.deepEqual(L.controlesMatch(match(16, 8), ctxAvec(16), SAISON, R).bloquants, []);
  const c = L.controlesMatch(match(16, 7), ctxAvec(16), SAISON, R);
  assert.equal(c.membres, 7); assert.match(c.bloquants.join(), /au moins 8/);
});
test('un membre suspendu ou hors période ne compte pas comme membre confirmé', () => {
  const ctx = ctxAvec(16, { 'DFMM-1': { suspensions: [{ debut: '2026-11-20T00:00', fin: '2026-11-25T00:00' }] } });
  const c = L.controlesMatch(match(16, 8), ctx, SAISON, R);
  assert.equal(c.membres, 7); assert.match(c.bloquants.join(), /au moins 8/);
});
test('une ligne à identifier ne bloque pas le match et ne compte pas comme membre', () => {
  const m = match(16, 9); Object.assign(m.lignes[8], { mat: '', cpt: '', res: 'à identifier' });
  const c = L.controlesMatch(m, ctxAvec(16), SAISON, R);
  assert.equal(c.membres, 8); assert.deepEqual(c.bloquants, []);
  assert.match(c.alertes.join(), /à identifier/);
});
test('15 participants ou écart de 2 entre factions : bloqué ; pas de maximum de participants', () => {
  assert.match(L.controlesMatch(match(15, 15), ctxAvec(16), SAISON, R).bloquants.join(), /au moins 16/);
  const m = match(18, 18); m.lignes[1].faction = 'HAAVK';
  assert.match(L.controlesMatch(m, ctxAvec(18), SAISON, R).bloquants.join(), /Écart/);
  assert.deepEqual(L.controlesMatch(match(40, 20), ctxAvec(40), SAISON, R).bloquants, []);
});
test('capture envoyée 10 min après la fin : acceptée ; 11 min : rejetée (matchs de Katana compris)', () => {
  assert.deepEqual(L.controlesMatch(match(16, 8, { envoi: '2026-11-21T16:40' }), ctxAvec(16), SAISON, R).bloquants, []);
  assert.match(L.controlesMatch(match(16, 8, { envoi: '2026-11-21T16:41' }), ctxAvec(16), SAISON, R).bloquants.join(), /11 min/);
});
test('saisie de démarrage : pas de délai de 10 min, mais les autres règles restent', () => {
  assert.deepEqual(L.controlesMatch(match(16, 8, { demarrage: true, envoi: '' }), ctxAvec(16), SAISON, R).bloquants, []);
  assert.match(L.controlesMatch(match(16, 7, { demarrage: true, envoi: '' }), ctxAvec(16), SAISON, R).bloquants.join(), /au moins 8/);
});
test('match libre : fin dans l’heure qui suit l’heure annoncée, sinon en attente', () => {
  const ctx = ctxAvec(16); ctx.creneaux.L1 = { id: 'L1', date: '2026-11-21', debut: '15:00', statut: 'Enregistré' };
  const ok = L.controlesMatch(match(16, 8, { type: 'Libre', creneau_id: 'L1', fin: '2026-11-21T16:00', envoi: '2026-11-21T16:05' }), ctx, SAISON, R);
  assert.deepEqual(ok.bloquants, []); assert.deepEqual(ok.attente, []);
  const tard = L.controlesMatch(match(16, 8, { type: 'Libre', creneau_id: 'L1', fin: '2026-11-21T16:01', envoi: '2026-11-21T16:05' }), ctx, SAISON, R);
  assert.deepEqual(tard.bloquants, []); assert.match(tard.attente.join(), /en attente/);
});
test('exceptions (décision du 02/12/2026) : un critère non rempli couvert par une exception ne bloque plus', () => {
  // Cas réel : l'historique du jeu montre l'heure de début ; capture envoyée 35 min après cette heure.
  const tard = match(16, 8, { statut: 'Brouillon', envoi: '2026-11-21T17:05' });
  const c0 = L.controlesMatch(tard, ctxAvec(16), SAISON, R);
  assert.match(c0.bloquants.join(), /35 min/);
  assert.equal(c0.criteres.find(x => x.cle === 'delai').etat, 'non');
  const exc = { delai: { motif: 'Le jeu affiche l’heure de début, pas la fin', le: '2026-12-02T17:00' } };
  const c1 = L.controlesMatch(Object.assign({}, tard, { exceptions: exc }), ctxAvec(16), SAISON, R);
  assert.deepEqual(c1.bloquants, []);
  const d = c1.criteres.find(x => x.cle === 'delai');
  assert.equal(d.etat, 'exception'); assert.equal(d.exception.motif, exc.delai.motif);
  // Participants, fin hors plage (attente) : chacun levé par sa propre exception, pas par une autre.
  // Écart entre les factions : jamais d'exception (« sans exception », confirmé par Katana le 02/12/2026).
  const m = match(15, 15, { statut: 'Brouillon' }); m.lignes[1].faction = 'HAAVK';
  assert.equal(L.controlesMatch(Object.assign({}, m, { exceptions: { participants: { motif: 'y' } } }), ctxAvec(16), SAISON, R).bloquants.length, 1);
  const cE = L.controlesMatch(Object.assign({}, m, { exceptions: { ecart: { motif: 'x' }, participants: { motif: 'y' } } }), ctxAvec(16), SAISON, R);
  assert.equal(cE.bloquants.length, 1); assert.match(cE.bloquants[0], /Écart/);
  assert.equal(cE.criteres.find(x => x.cle === 'ecart').etat, 'non'); assert.equal(cE.criteres.find(x => x.cle === 'participants').etat, 'exception');
  assert.deepEqual(L.SANS_EXCEPTION, ['fin', 'ecart']);
  const hors = match(16, 8, { statut: 'Brouillon', fin: '2026-11-21T16:30', debut_annonce: '2026-11-21T15:00' });
  assert.match(L.controlesMatch(hors, ctxAvec(16), SAISON, R).attente.join(), /en attente/);
  assert.deepEqual(L.controlesMatch(Object.assign({}, hors, { exceptions: { plage: { motif: 'x' } } }), ctxAvec(16), SAISON, R).attente, []);
  // Une exception sur un critère rempli ne change rien ; l'heure de fin manquante reste toujours bloquante.
  assert.equal(L.controlesMatch(match(16, 8, { exceptions: { stats: { motif: 'x' } } }), ctxAvec(16), SAISON, R).criteres.find(x => x.cle === 'stats').etat, 'ok');
  const sansFin = L.controlesMatch(match(16, 8, { fin: '', exceptions: { fin: { motif: 'x' } } }), ctxAvec(16), SAISON, R);
  assert.match(sansFin.bloquants.join(), /fin du match manquantes/);
  assert.equal(sansFin.criteres.find(x => x.cle === 'fin').etat, 'non');
  // Chaque critère a un nom fixe (clé) pour son exception.
  L.controlesMatch(tard, ctxAvec(16), SAISON, R).criteres.forEach(x => assert.match(x.cle, /^[a-z_]+$/));
});
test('deux comptes d’une même personne dans un match : match valide, statistiques de cette personne non comptées', () => {
  const ctx = ctxAvec(16); ctx.comptes.C99 = compte('C99', 'DFMM-1');
  const m = match(16, 10, { statut: 'Brouillon' });
  Object.assign(m.lignes[8], { mat: 'DFMM-1', cpt: 'C99', res: 'manuel' }); // ligne 9 : deuxième compte de DFMM-1
  const c = L.controlesMatch(m, ctx, SAISON, R);
  assert.deepEqual(c.bloquants, []);
  assert.equal(c.membres, 8); // 10 lignes de membres, les 2 lignes de DFMM-1 ne comptent pas
  assert.equal(c.criteres.find(x => x.cle === 'passage').etat, 'alerte');
  assert.match(c.alertes.join(), /Le match reste valide/);
  assert.equal(L.ligneCompte(m.lignes[0], m, ctx).ok, false);
  assert.equal(L.ligneCompte(m.lignes[8], m, ctx).ok, false);
  assert.equal(L.ligneCompte(m.lignes[1], m, ctx).ok, true);
  // Exception « passage » (par exemple deux personnes différentes) : les deux lignes comptent de nouveau.
  const m2 = Object.assign({}, m, { exceptions: { passage: { motif: 'deux personnes différentes' } } });
  assert.equal(L.ligneCompte(m.lignes[0], m2, ctx).ok, true);
  assert.equal(L.controlesMatch(m2, ctx, SAISON, R).criteres.find(x => x.cle === 'passage').etat, 'exception');
});
test('plus de gel des 7 derniers jours : un match du dernier jour de la saison est accepté', () => {
  const c = L.controlesMatch(match(16, 8, { fin: '2027-01-31T16:30', envoi: '2027-01-31T16:35' }), ctxAvec(16), SAISON, R);
  assert.deepEqual(c.bloquants, []);
  assert.match(L.controlesMatch(match(16, 8, { fin: '2027-02-01T16:30', envoi: '2027-02-01T16:35' }), ctxAvec(16), SAISON, R).bloquants.join(), /après la fin/);
});
test('l’ancienne alerte « un match par session » n’existe plus', () => {
  const ctx = ctxAvec(16); ctx.matchsList = [match(16, 8, { id: 'M0' })];
  const c = L.controlesMatch(match(16, 8), ctx, SAISON, R);
  assert.ok(!c.alertes.join().includes('session'));
});

// ---------- Fin de saison (décision du 21/11/2026) ----------
test('classement final : tous les matchs jusqu’à la fin officielle, puis 48 h de vérification et le dimanche qui suit', () => {
  // Fin un dimanche (31/01/2027) : vérification jusqu’au mercredi 03/02 à 0 h, publication le dimanche 07/02.
  assert.equal(L.coupureFinale(SAISON), '2027-02-01T00:00');
  assert.equal(L.finVerificationFinale(SAISON, R), '2027-02-03T00:00');
  assert.equal(L.publicationFinale(SAISON, R), '2027-02-07');
});
test('classement final : fin un samedi → vérification jusqu’au lundi → publication le dimanche d’après', () => {
  const s = Object.assign({}, SAISON, { fin: '2027-01-30' });
  assert.equal(L.finVerificationFinale(s, R), '2027-02-02T00:00');
  assert.equal(L.publicationFinale(s, R), '2027-02-07');
});
test('classement final : vérification finie un dimanche à 0 h → publication ce dimanche-là ; durée réglable', () => {
  const jeudi = Object.assign({}, SAISON, { fin: '2027-01-28' });
  assert.equal(L.publicationFinale(jeudi, R), '2027-01-31');
  assert.equal(L.publicationFinale(jeudi, Object.assign({}, R, { verification_finale_h: 72 })), '2027-02-07');
  assert.equal(L.publicationFinale({ id: 9, nom: 'Sans fin' }, R), null);
});

// ---------- Section 7 : coupure ----------
test('coupure : samedi précédant la publication, à 16 h (valeurs réglables)', () => {
  assert.equal(L.dow('2026-12-06'), 0);
  assert.equal(L.coupurePour('2026-12-06', R), '2026-12-05T16:00');
  assert.equal(L.coupurePour('2026-12-06', Object.assign({}, R, { coupure_heure: '15:30' })), '2026-12-05T15:30');
});
test('coupure selon l’heure d’envoi : 15:59 compte, 16:00 passe au suivant ; le match de Katana est exempté', () => {
  const opts = { coupure: '2026-11-21T16:00' };
  assert.equal(L.matchDansClassement(match(16, 8, { type: 'Libre', fin: '2026-11-21T15:50', envoi: '2026-11-21T15:59' }), SAISON, opts), true);
  assert.equal(L.matchDansClassement(match(16, 8, { type: 'Libre', fin: '2026-11-21T15:55', envoi: '2026-11-21T16:00' }), SAISON, opts), false);
  assert.equal(L.matchDansClassement(match(16, 8, { type: 'Katana', fin: '2026-11-21T16:30', envoi: '2026-11-21T16:35' }), SAISON, opts), true);
});
test('retard de capture accepté : le match reste au classement, coupure selon l’heure réelle de la capture', () => {
  const opts = { coupure: '2026-12-12T16:00' };
  assert.equal(L.matchDansClassement(match(16, 8, { type: 'Libre', fin: '2026-12-04T21:07', envoi: '', envoi_cap: '2026-12-04T22:27', delai_exception: true }), SAISON, opts), true);
  assert.equal(L.matchDansClassement(match(16, 8, { type: 'Libre', fin: '2026-12-12T15:30', envoi: '', envoi_cap: '2026-12-12T16:20', delai_exception: true }), SAISON, opts), false);
  assert.equal(L.matchDansClassement(match(16, 8, { type: 'Libre', envoi: '', envoi_cap: '' }), SAISON, opts), false);
});
test('match en attente tranché après la coupure, ou ligne identifiée après : classement suivant', () => {
  const opts = { coupure: '2026-11-21T16:00' };
  assert.equal(L.matchDansClassement(match(16, 8, { type: 'Libre', envoi: '2026-11-21T15:00', attente_decide_le: '2026-11-21T17:00' }), SAISON, opts), false);
  assert.equal(L.matchDansClassement(match(16, 8, { type: 'Libre', envoi: '2026-11-21T15:00', attente_decide_le: '2026-11-21T15:30' }), SAISON, opts), true);
  const m = match(16, 8); Object.assign(m.lignes[0], { res: 'manuel', identifie_le: '2026-11-21T18:00' });
  assert.equal(L.ligneDansClassement(m.lignes[0], m, ctxAvec(16), opts), false);
  assert.equal(L.ligneDansClassement(m.lignes[0], m, ctxAvec(16), { coupure: '2026-12-05T16:00' }), true);
});

// ---------- Section 7 : classements ----------
function agg(joueurs) { return { joueurs: joueurs.map(j => Object.assign({ score: 0, elim: 0, morts: 0, assist: 0, med: 0, ing: 0, obj: 0, tac: 0 }, j)), nbMatchs: 10 }; }
const MEMBRES = ['A', 'B', 'C', 'D', 'E'].reduce((o, k) => (o[k] = membre(k), o), {});
test('égalité parfaite après les 3 critères : co-lauréats', () => {
  const cl = L.classer(agg([{ mat: 'A', n: 4, elim: 20, score: 900 }, { mat: 'B', n: 4, elim: 20, score: 900 }, { mat: 'C', n: 4, elim: 10, score: 900 }]), MEMBRES);
  const c = cl.cats.find(x => x.key === 'most_elim');
  assert.equal(c.statut, 'Co-lauréats'); assert.deepEqual(c.laureats.map(j => j.mat).sort(), ['A', 'B']);
});
test('départage : statistique, puis matchs joués, puis score total', () => {
  const cl = L.classer(agg([{ mat: 'A', n: 6, elim: 42, score: 900 }, { mat: 'B', n: 8, elim: 42, score: 100 }]), MEMBRES);
  assert.deepEqual(cl.cats.find(x => x.key === 'most_elim').laureats.map(j => j.mat), ['B']);
});
test('suspendus à la date de la coupure, retirés et exclus : hors médiane, hors Q1, non candidats', () => {
  const m = Object.assign({}, MEMBRES, {
    A: membre('A', { suspensions: [{ debut: '2026-11-20T00:00', fin: '2026-12-01T00:00' }] }),
    B: membre('B', { statut: 'Retiré' }), C: membre('C', { statut: 'Exclu' })
  });
  const j = [{ mat: 'A', n: 9, elim: 99, score: 9000 }, { mat: 'B', n: 9, elim: 99 }, { mat: 'C', n: 9, elim: 99 }, { mat: 'D', n: 2, elim: 5, score: 500 }, { mat: 'E', n: 4, elim: 6, score: 400 }];
  const pendant = L.classer(agg(j), m, '2026-11-21T16:00');
  assert.deepEqual(pendant.pop.map(x => x.mat).sort(), ['D', 'E']); assert.equal(pendant.seuil, 3);
  const apres = L.classer(agg(j), m, '2026-12-05T16:00');
  assert.deepEqual(apres.pop.map(x => x.mat).sort(), ['A', 'D', 'E']);
});
test('BEST : seuil = médiane des matchs arrondie au supérieur ; Q1 = QUARTILE.INC', () => {
  assert.equal(L.quantile([1, 2, 3, 4], 0.25), 1.75);
  const cl = L.classer(agg([3, 4, 4, 5, 8].map((n, i) => ({ mat: 'ABCDE'[i], n, elim: n, score: 100 * n }))), MEMBRES);
  assert.equal(cl.seuil, 4);
});
test('candidature : total strictement positif, sauf BEST Survivor (0 mort est le meilleur résultat)', () => {
  const cl = L.classer(agg([{ mat: 'A', n: 4, morts: 0, score: 800, med: 0 }, { mat: 'B', n: 4, morts: 8, score: 800, med: 0 }]), MEMBRES);
  assert.equal(cl.cats.find(x => x.key === 'most_med').statut, 'Aucun candidat');
  assert.deepEqual(cl.cats.find(x => x.key === 'best_surv').laureats.map(j => j.mat), ['A']);
});

// ---------- Section 8 : lots ----------
test('ordre de priorité des lots : Objective avant Tactician', () => {
  assert.deepEqual(L.CATS.map(c => c.label), ['MOST Eliminator', 'MOST Medic', 'MOST Engineer', 'MOST Objective', 'MOST Tactician', 'BEST Survivor', 'BEST Eliminator', 'BEST Medic', 'BEST Engineer', 'BEST Objective', 'BEST Tactician']);
});
test('co-lauréats : titre partagé, lot non attribué ; un lot n’est jamais attribué deux fois', () => {
  const cl = L.classer(agg([{ mat: 'A', n: 4, elim: 20, obj: 5, score: 900 }, { mat: 'B', n: 4, elim: 20, obj: 3, score: 900 }]), MEMBRES);
  const r = L.attribuerLots(cl, { most_elim: true, most_obj: true });
  const elim = r.find(x => x.key === 'most_elim'), obj = r.find(x => x.key === 'most_obj');
  assert.equal(elim.statut, 'Non attribué'); assert.equal(elim.beneficiaire, null);
  assert.equal(obj.beneficiaire, 'A');
  const lotis = r.filter(x => x.beneficiaire).map(x => x.beneficiaire);
  assert.equal(new Set(lotis).size, lotis.length);
});
test('redistribution : le lauréat déjà loti garde le titre, le lot passe au suivant sans lot', () => {
  const cl = L.classer(agg([{ mat: 'A', n: 4, elim: 30, med: 9, score: 900 }, { mat: 'B', n: 4, elim: 10, med: 5, score: 900 }]), MEMBRES);
  const r = L.attribuerLots(cl, { most_elim: true, most_med: true });
  assert.equal(r.find(x => x.key === 'most_elim').beneficiaire, 'A');
  const med = r.find(x => x.key === 'most_med');
  assert.deepEqual(med.laureats, ['A']); assert.equal(med.beneficiaire, 'B'); assert.equal(med.statut, 'Attribué (redistribution)');
});

test('lots depuis un classement publié : même attribution que depuis le calcul en direct', () => {
  const cl = L.classer(agg([{ mat: 'A', n: 4, elim: 30, med: 9, score: 900 }, { mat: 'B', n: 4, elim: 10, med: 5, score: 900 }, { mat: 'C', n: 4, elim: 10, med: 5, score: 900 }]), MEMBRES);
  // Contenu tel que le site le publie (noms et valeurs en plus, objets joueurs en moins).
  const contenu = { seuil: cl.seuil, q1: cl.q1, categories: cl.cats.map(c => ({ key: c.key, label: c.label, kind: c.kind, statut: c.statut,
    laureats: c.laureats.map(j => ({ mat: j.mat, nom: 'Nom ' + j.mat })), lignes: c.lignes.map(l => ({ rang: l.rang, egal: l.egal, mat: l.j.mat, nom: 'Nom ' + l.j.mat, n: l.j.n, val: l.val })) })) };
  const dispo = { most_elim: true, most_med: true, best_surv: true };
  const direct = L.attribuerLots(cl, dispo), publie = L.attribuerLots(L.classementDepuisPublication(contenu), dispo);
  assert.deepEqual(publie.map(r => [r.key, r.beneficiaire, r.statut]), direct.map(r => [r.key, r.beneficiaire, r.statut]));
  // B et C à égalité parfaite pour la redistribution du lot MOST Medic : lot non attribué (décision du 21/11/2026).
  assert.equal(publie.find(r => r.key === 'most_med').statut, 'Non attribué');
});

// ---------- Membre hors concours (décision de Katana du 25/11/2026) ----------
const MHC = Object.assign({}, MEMBRES, { H: membre('H', { hc: true }) });
const rangs = c => c.lignes.map(l => [l.j.mat, l.hc ? 'HC' : l.egal ? l.rang + '=' : l.rang]);
test('hors concours qui serait premier : figure « HC », le titre passe au premier joueur classé', () => {
  const cl = L.classer(agg([{ mat: 'H', n: 4, elim: 50, score: 900 }, { mat: 'A', n: 4, elim: 30, score: 900 }, { mat: 'B', n: 4, elim: 20, score: 900 }]), MHC);
  const c = cl.cats.find(x => x.key === 'most_elim');
  assert.deepEqual(rangs(c), [['H', 'HC'], ['A', 1], ['B', 2]]);
  assert.deepEqual(c.laureats.map(j => j.mat), ['A']); assert.equal(c.statut, 'Attribué');
  assert.deepEqual(cl.pop.map(j => j.mat).sort(), ['A', 'B']); assert.deepEqual(cl.hc.map(j => j.mat), ['H']);
});
test('hors concours : exclu de la médiane (seuil BEST) et du Q1, mais soumis aux mêmes conditions', () => {
  // Sans H : matchs 2, 4, 6 → médiane 4 ; scores moyens 100, 200, 300 → Q1 = 100 + 0,5 × 100 = 150.
  // Avec H (20 matchs, score moyen 1000) on aurait eu : médiane 5 et Q1 175.
  const j = [{ mat: 'A', n: 2, elim: 2, score: 200 }, { mat: 'B', n: 4, elim: 4, score: 800 }, { mat: 'C', n: 6, elim: 6, score: 1800 }, { mat: 'H', n: 20, elim: 40, score: 20000 }];
  const cl = L.classer(agg(j), MHC);
  assert.equal(cl.seuil, 4); assert.equal(cl.q1, 150);
  // BEST Eliminator : H (2 par match) sans rang ; C et B à 1 par match, C devant (plus de matchs joués).
  assert.deepEqual(rangs(cl.cats.find(x => x.key === 'best_elim')), [['H', 'HC'], ['C', 1], ['B', 2]]);
  // H sous le seuil (calculé sans lui) : absent des listes BEST, présent dans les MOST.
  const bas = L.classer(agg([j[0], j[1], j[2], { mat: 'H', n: 1, elim: 40, score: 1000 }]), MHC);
  assert.equal(bas.seuil, 4);
  assert.ok(!bas.cats.find(x => x.key === 'best_elim').lignes.some(l => l.j.mat === 'H'));
  assert.ok(bas.cats.find(x => x.key === 'most_elim').lignes.some(l => l.j.mat === 'H' && l.hc));
  // Score moyen sous le Q1 (calculé sans lui) : absent de BEST Survivor.
  const q = L.classer(agg([j[0], j[1], j[2], { mat: 'H', n: 6, elim: 6, score: 600 }]), MHC);
  assert.equal(q.q1, 150);
  assert.ok(!q.cats.find(x => x.key === 'best_surv').lignes.some(l => l.j.mat === 'H'));
});
test('hors concours à égalité parfaite avec un joueur : pas de co-lauréat', () => {
  const cl = L.classer(agg([{ mat: 'H', n: 4, elim: 30, score: 900 }, { mat: 'A', n: 4, elim: 30, score: 900 }, { mat: 'B', n: 4, elim: 10, score: 900 }]), MHC);
  const c = cl.cats.find(x => x.key === 'most_elim');
  assert.equal(c.statut, 'Attribué'); assert.deepEqual(c.laureats.map(j => j.mat), ['A']);
  assert.deepEqual(rangs(c), [['A', 1], ['H', 'HC'], ['B', 2]]);
});
test('hors concours : les autres sont numérotés et départagés comme s’il n’existait pas', () => {
  const cl = L.classer(agg([{ mat: 'H', n: 4, elim: 40, score: 900 }, { mat: 'A', n: 4, elim: 30, score: 900 }, { mat: 'B', n: 4, elim: 20, score: 900 },
    { mat: 'C', n: 4, elim: 20, score: 900 }, { mat: 'D', n: 4, elim: 5, score: 900 }]), MHC);
  assert.deepEqual(rangs(cl.cats.find(x => x.key === 'most_elim')), [['H', 'HC'], ['A', 1], ['B', '2='], ['C', '2='], ['D', 4]]);
});
test('hors concours : aucun lot, ni comme lauréat ni par redistribution', () => {
  const cl = L.classer(agg([{ mat: 'H', n: 4, elim: 90, med: 90, score: 900 }, { mat: 'A', n: 4, elim: 30, med: 9, score: 900 }, { mat: 'B', n: 4, elim: 10, med: 5, score: 900 }]), MHC);
  const r = L.attribuerLots(cl, { most_elim: true, most_med: true });
  assert.equal(r.find(x => x.key === 'most_elim').beneficiaire, 'A');
  const med = r.find(x => x.key === 'most_med');
  assert.deepEqual(med.laureats, ['A']); assert.equal(med.beneficiaire, 'B'); assert.equal(med.statut, 'Attribué (redistribution)');
  assert.ok(!r.some(x => x.beneficiaire === 'H' || x.laureats.includes('H')));
});
test('publication : indicateur « hc » relu ; ancienne publication sans « hc » = personne hors concours', () => {
  const cl = L.classer(agg([{ mat: 'H', n: 4, elim: 90, med: 90, score: 900 }, { mat: 'A', n: 4, elim: 30, med: 9, score: 900 }, { mat: 'B', n: 4, elim: 10, med: 5, score: 900 }]), MHC);
  const pub = avecHc => ({ seuil: cl.seuil, q1: cl.q1, categories: cl.cats.map(c => ({ key: c.key, label: c.label, kind: c.kind, statut: c.statut,
    laureats: c.laureats.map(j => ({ mat: j.mat })), lignes: c.lignes.map(l => Object.assign({ rang: l.rang, egal: l.egal, mat: l.j.mat, n: l.j.n, val: l.val }, avecHc && l.hc ? { hc: true } : {})) })) });
  const dispo = { most_elim: true, most_med: true };
  const relu = L.classementDepuisPublication(pub(true));
  assert.deepEqual(rangs(relu.cats.find(x => x.key === 'most_elim')), [['H', 'HC'], ['A', 1], ['B', 2]]);
  assert.deepEqual(L.attribuerLots(relu, dispo).map(r => [r.key, r.beneficiaire, r.statut]), L.attribuerLots(cl, dispo).map(r => [r.key, r.beneficiaire, r.statut]));
  // Ancienne publication (avant le 25/11/2026) : aucune ligne « hc », rangs et lauréats inchangés.
  const ancien = L.classementDepuisPublication({ seuil: 4, q1: 100, categories: [{ key: 'most_elim', statut: 'Attribué', laureats: [{ mat: 'A' }],
    lignes: [{ rang: 1, egal: false, mat: 'A', val: 30, n: 4 }, { rang: 2, egal: false, mat: 'B', val: 10, n: 4 }] }] });
  assert.deepEqual(rangs(ancien.cats[0]), [['A', 1], ['B', 2]]); assert.ok(ancien.cats[0].lignes.every(l => l.hc === false));
  assert.deepEqual(ancien.cats[0].laureats.map(j => j.mat), ['A']);
});

// ---------- Alertes ----------
test('alertes de performance : seuils réglables, jamais bloquantes', () => {
  const ctx = ctxAvec(16);
  ctx.matchsList = [1, 2, 3].map(k => match(16, 8, { id: 'H' + k, fin: '2026-11-2' + k + 'T10:00' }));
  const m = match(16, 8, { id: 'N', fin: '2026-11-25T10:00', envoi: '2026-11-25T10:05' });
  m.lignes[0].elim = 40; // le joueur 1 fait habituellement 1 élimination
  assert.match(L.alertesPerformance(m, ctx, R).join(), /Alerte performance/);
  assert.equal(L.alertesPerformance(m, ctx, Object.assign({}, R, { alerte_facteur: 100 })).length, 0);
  assert.deepEqual(L.controlesMatch(m, ctx, SAISON, R).bloquants, []);
});
test('heure de Madagascar : un envoi enregistré par le serveur à 13:05 UTC est 16:05 à Madagascar', () => {
  assert.equal(L.versLocal('2026-11-21T13:05:00Z'), '2026-11-21T16:05');
});
test('« maintenant » à l’heure de Madagascar, quel que soit le fuseau de l’appareil (audit n° 9)', () => {
  // Samedi 21/11/2026 à 13:05 UTC = 16:05 à Madagascar : la coupure de 16 h est passée, même sur un appareil réglé ailleurs.
  assert.equal(L.nowStr(new Date('2026-11-21T13:05:00Z')), '2026-11-21T16:05');
  // Passage de minuit : 22:30 UTC = 01:30 le lendemain à Madagascar.
  assert.equal(L.nowStr(new Date('2026-11-21T22:30:00Z')), '2026-11-22T01:30');
  assert.match(L.nowStr(), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
});

// ---------- Lot 3B : concordance des captures d'un match libre ----------
test('Concordance : captures identiques, puis écarts de carte, de statistique et de joueur', () => {
  const lec = (carte, vainqueur, lignes) => ({ carte, vainqueur, lignes });
  const l1 = [{ faction: 'HAAVK', pseudo: 'PKL¬Un', ...stats(10) }, { faction: 'GTI', pseudo: 'Joueur2', ...stats(5) }];
  const ok = L.comparerLectures([{ nom: 'DFMM-1', lecture: lec('Faille', 'HAAVK', l1) }, { nom: 'DFMM-2', lecture: lec('faille', 'HAAVK', l1.map(x => ({ ...x }))) }]);
  assert.equal(ok.concordant, true); assert.deepEqual(ok.ecarts, []);
  const l2 = [{ ...l1[0], elim: 11 }, { faction: 'GTI', pseudo: 'Autre', ...stats(5) }];
  const ko = L.comparerLectures([{ nom: 'DFMM-1', lecture: lec('Faille', 'HAAVK', l1) }, { nom: 'DFMM-2', lecture: lec('Barrage', 'GTI', l2) }]);
  assert.equal(ko.concordant, false);
  assert.ok(ko.ecarts.some(e => /Carte différente/.test(e)));
  assert.ok(ko.ecarts.some(e => /Vainqueur différent/.test(e)));
  assert.ok(ko.ecarts.some(e => /PKL¬Un : Élim\. 10 \/ 11/.test(e)));
  assert.ok(ko.ecarts.some(e => /Joueur2 \(GTI\) absent de la capture de DFMM-2/.test(e)));
  assert.ok(ko.ecarts.some(e => /Autre \(GTI\) absent de la capture de DFMM-1/.test(e)));
  const flou = L.comparerLectures([{ nom: 'DFMM-1', lecture: { ...lec('Faille', 'HAAVK', l1), lisible: false } }]);
  assert.equal(flou.alertes.length, 1);
});

test('Match libre : retard accepté par Katana (échec technique) = pas de blocage du délai', () => {
  const ctx = ctxAvec(16);
  const m = match(16, 16, { envoi: '2026-11-21T17:30' });
  assert.ok(L.controlesMatch(m, ctx, SAISON, R).bloquants.some(b => /min après la fin/.test(b)));
  assert.ok(!L.controlesMatch({ ...m, delai_exception: true }, ctx, SAISON, R).bloquants.some(b => /min après la fin/.test(b)));
});

// ---------- Liste complète des critères et motif proposé (PR du contrôle, 22/11/2026) ----------
test('critères du match : tous remplis pour un match valide', () => {
  const c = L.controlesMatch(match(16, 8), ctxAvec(16), SAISON, R);
  assert.ok(c.criteres.length >= 11);
  assert.deepEqual(c.criteres.filter(x => x.etat === 'non' || x.etat === 'attente'), []);
  assert.equal(L.motifDepuisControles(c), '');
});
test('critères du match : 10 contre 8 → écart non rempli, motif proposé avec la phrase de la règle', () => {
  const m = match(18, 18);
  let n = 0; m.lignes.forEach(l => { if (l.faction === 'GTI' && n < 1) { l.faction = 'HAAVK'; n++; } });
  const c = L.controlesMatch(m, ctxAvec(18), SAISON, R);
  assert.equal(c.h, 10); assert.equal(c.g, 8);
  const e = c.criteres.find(x => /Écart/.test(x.nom));
  assert.equal(e.etat, 'non'); assert.match(e.detail, /HAAVK 10, GTI 8, écart 2/);
  assert.equal(c.criteres.filter(x => x.etat === 'non').length, 1);
  assert.match(L.motifDepuisControles(c), /^Critère\(s\) non rempli\(s\) : Écart d’effectif de 2 \(HAAVK 10, GTI 8\) : maximum 1\.$/);
});
test('critères du match : délai non exigé en saisie de démarrage ; critères des matchs libres présents', () => {
  const d = L.controlesMatch(match(16, 8, { demarrage: true, envoi: '' }), ctxAvec(16), SAISON, R);
  assert.equal(d.criteres.find(x => /min après la fin/.test(x.nom)).etat, 'sans_objet');
  assert.ok(!d.criteres.some(x => /créneau/i.test(x.nom)));
  const ctx = ctxAvec(16); ctx.creneaux = { L1: { id: 'L1', date: '2026-11-21', debut: '15:00', statut: 'Annoncé' } };
  const lib = L.controlesMatch(match(16, 8, { type: 'Libre', creneau_id: 'L1', fin: '2026-11-21T16:00', envoi: '2026-11-21T16:05' }), ctx, SAISON, R);
  assert.equal(lib.criteres.find(x => /plage du créneau/.test(x.nom)).etat, 'ok');
  const tard = L.controlesMatch(match(16, 8, { type: 'Libre', creneau_id: 'L1', fin: '2026-11-21T16:01', envoi: '2026-11-21T16:05' }), ctx, SAISON, R);
  assert.equal(tard.criteres.find(x => /plage du créneau/.test(x.nom)).etat, 'attente');
  assert.match(L.motifDepuisControles(tard), /plage du créneau/);
});

// ---------- Lecture d'une capture : effectif annoncé et lignes oubliées (M-3, 22/11/2026) ----------
test('lecture : 10 GTI annoncés mais 9 lignes lues → ligne oubliée signalée', () => {
  const lignes = [];
  for (let i = 0; i < 9; i++) lignes.push({ faction: 'GTI', pseudo: 'G' + i });
  for (let i = 0; i < 8; i++) lignes.push({ faction: 'HAAVK', pseudo: 'H' + i });
  const v = L.verifierLecture({ effectif: { HAAVK: 8, GTI: 10 }, lignes: [{ parti: true }] }, lignes);
  assert.equal(v.problemes.length, 1); assert.match(v.problemes[0], /10 joueur\(s\) GTI, mais 9 ligne\(s\) GTI/);
  assert.equal(v.partis, 1);
  lignes.push({ faction: 'GTI', pseudo: '· · · · · · ˎ' });
  assert.deepEqual(L.verifierLecture({ effectif: { HAAVK: 8, GTI: 10 } }, lignes).problemes, []);
});
test('lecture : pseudo illisible gardé et signalé ; ancienne réponse sans effectif acceptée', () => {
  const lignes = [{ faction: 'GTI', pseudo: '' }, { faction: 'HAAVK', pseudo: 'A' }];
  assert.match(L.verifierLecture({}, lignes).problemes.join(), /Pseudo à recopier.*ligne\(s\) 1/);
  assert.deepEqual(L.verifierLecture({ lignes: [] }, [{ faction: 'GTI', pseudo: 'A' }]).problemes, []);
  assert.equal(L.normPseudo('· · · · · · ˎ') !== '', true);
});

// ---------- Retard pour tous les matchs (décisions de Katana du 22/11/2026, choix 1 B et 2 oui) ----------
test('match de Katana : fin au plus 1 h après le début annoncé, sinon match en attente', () => {
  const ok = L.controlesMatch(match(16, 8, { debut_annonce: '2026-11-25T16:05', fin: '2026-11-25T17:05', envoi: '2026-11-25T17:10' }), ctxAvec(16), SAISON, R);
  assert.deepEqual(ok.attente, []); assert.equal(ok.criteres.find(x => /après le début annoncé/.test(x.nom)).etat, 'ok');
  const tard = L.controlesMatch(match(16, 8, { debut_annonce: '2026-11-25T16:05', fin: '2026-11-25T17:06', envoi: '2026-11-25T17:10' }), ctxAvec(16), SAISON, R);
  assert.equal(tard.bloquants.length, 0); assert.equal(tard.attente.length, 1); assert.match(tard.attente[0], /hors de la plage du début annoncé.*match en attente/);
  assert.equal(tard.criteres.find(x => /après le début annoncé/.test(x.nom)).etat, 'attente');
  assert.match(L.motifDepuisControles(tard), /hors de la plage du début annoncé/);
  const avant = L.controlesMatch(match(16, 8, { debut_annonce: '2026-11-25T16:05', fin: '2026-11-25T16:00', envoi: '2026-11-25T16:05' }), ctxAvec(16), SAISON, R);
  assert.equal(avant.attente.length, 1);
});
test('match de Katana sans début annoncé (anciens matchs) : critère non rempli, validation bloquée', () => {
  const c = L.controlesMatch(match(16, 8, { debut_annonce: '' }), ctxAvec(16), SAISON, R);
  assert.match(c.bloquants.join(), /Début annoncé du match manquant/);
  assert.equal(c.criteres.find(x => x.nom === 'Début annoncé du match').etat, 'non');
  assert.equal(c.criteres.find(x => /après le début annoncé/.test(x.nom)).etat, 'sans_objet');
  const d = L.controlesMatch(match(16, 8, { demarrage: true, envoi: '', debut_annonce: '' }), ctxAvec(16), SAISON, R);
  assert.match(d.bloquants.join(), /Début annoncé/);
});
test('match libre : pas de critère de début annoncé (la plage vient du créneau)', () => {
  const ctx = ctxAvec(16); ctx.creneaux = { L1: { id: 'L1', date: '2026-11-21', debut: '15:00', statut: 'Annoncé' } };
  const lib = L.controlesMatch(match(16, 8, { type: 'Libre', creneau_id: 'L1', fin: '2026-11-21T16:00', envoi: '2026-11-21T16:05', debut_annonce: '' }), ctx, SAISON, R);
  assert.ok(!lib.criteres.some(x => /début annoncé/.test(x.nom))); assert.deepEqual(lib.bloquants, []);
});

// ---------- Cagnotte (note de conception du 29/11/2026, sections 2, 7 et 9) ----------
test('cagnotte : total, lots débloqués, reste et « il manque » (0, 500, 34 999, 35 000, 40 000, 385 000, 400 000 Ar)', () => {
  const v = R.cagnotte_valeur_lot;
  assert.equal(v, 35000);
  const c0 = L.cagnotte(0, v);
  assert.deepEqual([c0.lots, c0.reste], [0, 0]); assert.equal(c0.items[0].manque, 35000); assert.equal(c0.items[10].manque, 385000);
  assert.deepEqual([L.cagnotte(500, v).lots, L.cagnotte(500, v).reste], [0, 500]);
  const c1 = L.cagnotte(34999, v); assert.deepEqual([c1.lots, c1.reste, c1.items[0].manque], [0, 34999, 1]);
  const c2 = L.cagnotte(35000, v); assert.deepEqual([c2.lots, c2.reste], [1, 0]); assert.equal(c2.items[0].debloque, true); assert.equal(c2.items[1].manque, 35000);
  const c3 = L.cagnotte(40000, v);
  assert.deepEqual([c3.lots, c3.reste], [1, 5000]);
  assert.equal(c3.items[0].label, 'MOST Eliminator'); assert.equal(c3.items[0].manque, 0);
  assert.equal(c3.items[1].label, 'MOST Medic'); assert.equal(c3.items[1].manque, 30000);
  assert.equal(c3.items[2].label, 'MOST Engineer'); assert.equal(c3.items[2].manque, 65000);
  const c4 = L.cagnotte(385000, v); assert.deepEqual([c4.lots, c4.reste], [11, 0]); assert.ok(c4.items.every(x => x.debloque));
  const c5 = L.cagnotte(400000, v); assert.deepEqual([c5.lots, c5.reste], [11, 15000]);
  assert.deepEqual(c5.items.map(x => x.requis).slice(0, 3), [35000, 70000, 105000]);
  assert.deepEqual(c5.items.map(x => x.label), L.CATS.map(x => x.label));
  assert.throws(() => L.cagnotte(1000, 0));
});
test('cagnotte : montant minimum 500 Ar, entier ; 499 refusé', () => {
  const min = R.cagnotte_minimum; assert.equal(min, 500);
  assert.equal(L.montantDonValide(499, min), false); assert.equal(L.montantDonValide(500, min), true);
  assert.equal(L.montantDonValide('1000', min), true); assert.equal(L.montantDonValide('500.5', min), false);
  assert.equal(L.montantDonValide('', min), false); assert.equal(L.montantDonValide(-600, min), false);
});
test('cagnotte : seuls les dons confirmés comptent ; montant confirmé (SMS) ; hors lots à part', () => {
  const t = L.totauxCagnotte([
    { statut: 'confirmee', montant_declare: 1000, montant_confirme: 800 },
    { statut: 'declaree', montant_declare: 5000, montant_confirme: null },
    { statut: 'refusee', montant_declare: 5000, montant_confirme: null },
    { statut: 'remboursee', montant_declare: 2000, montant_confirme: 2000 },
    { statut: 'confirmee', montant_declare: 600, montant_confirme: 600, hors_lots: true }
  ]);
  assert.deepEqual(t, { lots: 800, horsLots: 600, nb: 2 });
});
test('cagnotte : référence MVola, chiffres seulement', () => {
  assert.equal(L.normReference(' 12 345 678 '), '12345678');
  assert.equal(L.referenceValide('1234567890'), true);
  assert.equal(L.referenceValide('12a45678'), false);
  assert.equal(L.referenceValide(''), false);
});
test('cagnotte : clôture et publication finale pour les 7 jours de fin (tableau de la section 7)', () => {
  const cas = [ // fin, clôture, publication
    ['2027-01-18', '2027-01-22T23:59', '2027-01-24'],  // lundi : vendredi +4, dimanche +6
    ['2027-01-19', '2027-01-22T23:59', '2027-01-24'],  // mardi : +3, +5
    ['2027-01-20', '2027-01-22T23:59', '2027-01-24'],  // mercredi : +2, +4
    ['2027-01-21', '2027-01-22T23:59', '2027-01-24'],  // jeudi (Aurora) : +1, +3
    ['2027-01-22', '2027-01-22T23:59', '2027-01-24'],  // vendredi : même jour, +2
    ['2027-01-23', '2027-01-29T23:59', '2027-01-31'],  // samedi : vendredi suivant, +8
    ['2027-01-24', '2027-01-29T23:59', '2027-01-31']   // dimanche : vendredi suivant, +7
  ];
  for (const [fin, clot, pub] of cas) {
    const s = { id: 1, nom: 'S', debut: '2026-11-10', fin };
    assert.equal(L.clotureCagnotte(s), clot, 'clôture, fin ' + fin);
    assert.equal(L.publicationFinale(s, R), pub, 'publication, fin ' + fin);
    assert.equal(L.dow(L.clotureCagnotte(s).slice(0, 10)), 5);
    assert.equal(L.addDays(L.clotureCagnotte(s).slice(0, 10), 2), pub, 'vendredi qui précède le dimanche de publication');
  }
  // Fin un vendredi : publication possible le dimanche à partir de 18 h (décision du 29/11/2026)
  assert.equal(L.finVerificationFinale({ fin: '2027-01-22' }, R), '2027-01-24T18:00');
  // Sans le réglage (avant la migration 0028) : ancien comportement
  const ancien = Object.assign({}, R); delete ancien.publication_finale_vendredi_heure;
  assert.equal(L.publicationFinale({ fin: '2027-01-22' }, ancien), '2027-01-31');
  assert.equal(L.clotureCagnotte({ nom: 'Sans fin' }), null);
});
test('cagnotte : délai de grâce jusqu\'au samedi 12 h pour un paiement fait avant la clôture', () => {
  const s = { id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21' };
  assert.equal(L.finGraceCagnotte(s, R), '2027-01-23T12:00');
  assert.equal(L.etatCagnotte(s, '2027-01-22T23:59', R), 'ouverte');
  assert.equal(L.etatCagnotte(s, '2027-01-23T00:10', R), 'grace');      // déclaré à 0 h 10…
  assert.equal(L.paiementAvantCloture('2027-01-22T23:55', s), true);    // … pour un paiement de 23 h 55 : compté
  assert.equal(L.paiementAvantCloture('2027-01-23T00:05', s), false);   // payé après la clôture : hors lots
  assert.equal(L.etatCagnotte(s, '2027-01-23T11:59', R), 'grace');
  assert.equal(L.etatCagnotte(s, '2027-01-23T12:00', R), 'fermee');     // après samedi 12 h : hors lots
});

// ---------- Tableau des statistiques des joueurs (07/12/2026) ----------
const ligneSt = (o) => Object.assign({ pseudo: '', mat: '', score: 0, elim: 0, morts: 0, assist: 0, med: 0, ing: 0, obj: 0, tac: 0 }, o);
const CX_ST = { membres: { 'DFMM-6': { hc: true, nom_gamer: 'Katana' }, 'DFMM-30': { hc: false, nom_gamer: 'Toto' } } };
const MATCHS_ST = [
  { statut: 'Validé', fin: '2026-11-18T16:40', lignes: [
    ligneSt({ mat: 'DFMM-30', pseudo: 'Toto', elim: 10, morts: 4, med: 100 }),
    ligneSt({ pseudo: 'Inconnu', elim: 20, morts: 10, med: 0 }),
    ligneSt({ mat: 'DFMM-6', pseudo: 'K1', elim: 5, morts: 2, med: 50 }) ] },
  { statut: 'Validé', fin: '2026-11-25T16:40', lignes: [
    ligneSt({ mat: 'DFMM-30', pseudo: 'Toto2', elim: 20, morts: 6, med: '' }),
    ligneSt({ pseudo: 'Inconnu ', elim: 10, morts: 8 }),
    ligneSt({ pseudo: 'Nouveau', elim: 1, morts: 1 }),
    ligneSt({ mat: 'DFMM-6', pseudo: 'K1', elim: 99, exclue_sanction: true }) ] },
  // Deux comptes d'un même membre dans un match : ses lignes ne comptent pas.
  { statut: 'Validé', fin: '2026-11-28T16:40', lignes: [ ligneSt({ mat: 'DFMM-30', pseudo: 'Toto', elim: 50 }), ligneSt({ mat: 'DFMM-30', pseudo: 'Toto2', elim: 50 }) ] },
  // Match non validé : ignoré.
  { statut: 'En attente', fin: '2026-11-29T16:40', lignes: [ ligneSt({ pseudo: 'Inconnu', elim: 500 }) ] }
];

test('statistiques des joueurs : inscrits par matricule, non-inscrits par pseudo exact, lignes écartées', () => {
  const j = L.statsJoueurs(MATCHS_ST, CX_ST), par = {};
  j.forEach(x => { par[x.cle] = x; });
  assert.deepEqual(Object.keys(par).sort(), ['M:DFMM-30', 'M:DFMM-6', 'P:Inconnu', 'P:Nouveau']);
  const t = par['M:DFMM-30'];
  assert.equal(t.matchs, 2); assert.equal(t.total.elim, 30); assert.equal(t.pseudo, 'Toto2'); assert.deepEqual(t.pseudos, ['Toto', 'Toto2']);
  assert.equal(t.n.med, 1); assert.equal(L.valeurStat(t, 'med', 'moyenne'), 100); assert.equal(L.valeurStat(t, 'elim', 'moyenne'), 15);
  assert.equal(par['P:Inconnu'].matchs, 2); assert.equal(par['P:Inconnu'].total.elim, 30);
  assert.equal(par['M:DFMM-6'].matchs, 1); assert.equal(par['M:DFMM-6'].hc, true); assert.equal(par['M:DFMM-6'].total.elim, 5);
  assert.equal(L.valeurStat(par['P:Nouveau'], 'med', 'total'), 0);
});

test('statistiques des joueurs : top X %, moins de morts = meilleur, égalités au même rang', () => {
  const j = L.statsJoueurs(MATCHS_ST, CX_ST);
  // Moyennes d'éliminations : DFMM-30 15, Inconnu 15, DFMM-6 5, Nouveau 1 ; top 25 % de 4 = 1 place, égalité = 2 joueurs.
  let top = L.topStats(j, 25, 'moyenne');
  assert.deepEqual(top.elim, { 'M:DFMM-30': 1, 'P:Inconnu': 1 });
  // Morts (moyenne) : Nouveau 1, DFMM-6 2, DFMM-30 5, Inconnu 9 : le meilleur meurt le moins.
  assert.deepEqual(top.morts, { 'P:Nouveau': 1 });
  top = L.topStats(j, 50, 'total');
  assert.deepEqual(top.morts, { 'P:Nouveau': 1, 'M:DFMM-6': 2 });
  assert.deepEqual(L.topStats(j, 0, 'total').elim, {});
  assert.equal(Object.keys(L.topStats(j, 100, 'total').elim).length, 4);
});

test('statistiques des joueurs : un non-inscrit inscrit plus tard retrouve ses anciens matchs (12/12/2026)', () => {
  const cx = { membres: { 'DFMM-40': { hc: false, nom_gamer: 'Nouv' }, 'DFMM-41': {}, 'DFMM-42': {} },
    comptes: { '1': { matricule: 'DFMM-40', pseudo: 'Joueur亗', pseudos: [{ pseudo: 'Joueur亗' }, { pseudo: 'Ancien' }] },
      '2': { matricule: 'DFMM-41', pseudo: 'Double', pseudos: [] }, '3': { matricule: 'DFMM-42', pseudo: 'Autre', pseudos: [{ pseudo: 'Double' }] } } };
  const matchs = [
    { statut: 'Validé', fin: '2026-11-25T16:40', lignes: [ ligneSt({ pseudo: 'Joueur亗', elim: 10 }), ligneSt({ pseudo: 'Double', elim: 3 }), ligneSt({ pseudo: 'joueur亗', elim: 1 }) ] },
    { statut: 'Validé', fin: '2026-12-02T16:40', lignes: [ ligneSt({ pseudo: 'Ancien', elim: 20 }) ] },
    { statut: 'Validé', fin: '2026-12-09T16:40', lignes: [ ligneSt({ mat: 'DFMM-40', pseudo: 'Joueur亗', elim: 30 }) ] },
    // La ligne inscrite et une ligne non inscrite au même pseudo dans un même match : un seul membre deux fois, rien ne compte.
    { statut: 'Validé', fin: '2026-12-12T16:40', lignes: [ ligneSt({ mat: 'DFMM-40', pseudo: 'Joueur亗', elim: 50 }), ligneSt({ pseudo: 'Ancien', elim: 50 }) ] }
  ];
  const par = {}; L.statsJoueurs(matchs, cx).forEach(x => { par[x.cle] = x; });
  const j = par['M:DFMM-40'];
  assert.equal(j.inscrit, true); assert.equal(j.matchs, 3); assert.equal(j.avant, 2); assert.equal(j.total.elim, 60);
  assert.ok(par['P:Double'], 'pseudo de deux membres différents : reste non inscrit');
  assert.ok(par['P:joueur亗'], 'pseudo exact seulement (majuscules comprises)');
  assert.equal(par['P:Joueur亗'], undefined); assert.equal(par['P:Ancien'], undefined);
});

test('statistiques des joueurs : pseudo actuel du compte actif, même changé depuis le dernier match (règle du 22/12/2026)', () => {
  const cx = { membres: { 'DFMM-30': { nom_gamer: 'Toto' } }, comptes: {
    '1': { matricule: 'DFMM-30', statut: 'actif', pseudo: 'Toto3', pseudos: [{ pseudo: 'Toto2' }] },
    '2': { matricule: 'DFMM-30', statut: 'en_pause', pseudo: 'TotoBis', pseudos: [] } } };
  const t = L.statsJoueurs(MATCHS_ST, cx).find(x => x.cle === 'M:DFMM-30');
  assert.equal(t.pseudo, 'Toto3'); assert.deepEqual(t.pseudos, ['Toto', 'Toto2']);
  assert.equal(t.matchs, 2); assert.equal(t.total.elim, 30);
});

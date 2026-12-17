// Tests de la recherche rapide (demande de Katana du 09/12/2026). Lancer : node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RECH = require('../js/recherche.js');

const E = [
  { titre: 'Calendrier', chemin: 'Administration › Matchs', mots: 'annuler match date reporter carte code salle mercredi samedi', poids: 3 },
  { titre: 'Créneaux', chemin: 'Administration › Matchs', mots: 'match libre annuler', poids: 3 },
  { titre: 'Annuler un match de Katana', chemin: 'Administration › Matchs › Calendrier', mots: 'annuler date', poids: 1 },
  { titre: 'Cagnotte', chemin: 'Administration › Résultats', mots: 'don dons mvola', poids: 3 },
  { titre: 'Classements', chemin: 'Administration › Résultats', mots: 'publier provisoire final', poids: 3 },
  { titre: 'Événements', chemin: 'Site', mots: 'prochains matchs calendrier' },
  { titre: 'Accès des joueurs', chemin: 'Administration › Joueurs', mots: 'mot de passe oublie mdp lien', poids: 3 },
  { titre: 'Paramètres', chemin: 'Administration › Système', mots: 'reglages', poids: 3 },
  { titre: 'Seuil des membres (%)', chemin: 'Paramètres › Matchs', mots: 'seuil membres pct', poids: -2 },
  { titre: 'Règlement', chemin: 'Site', mots: 'regles chapitres' }
];
const premier = q => (RECH.chercher(q, E)[0] || {}).titre;
const titres = q => RECH.chercher(q, E).map(e => e.titre);

test('normaliser : accents, majuscules, ponctuation', () => {
  assert.equal(RECH.normaliser('  Événements — À VENIR ! '), 'evenements a venir');
  assert.equal(RECH.normaliser(null), '');
});

test('distance : fautes de frappe et lettres inversées', () => {
  assert.equal(RECH.distance('calendrier', 'calendrier'), 0);
  assert.equal(RECH.distance('calandrier', 'calendrier'), 1);
  assert.equal(RECH.distance('calnedrier', 'calendrier'), 1);   // deux lettres inversées = une faute
  assert.equal(RECH.distance('', 'abc'), 3);
});

test('quelques lettres suffisent (exemple de Katana : « CAL »)', () => {
  assert.equal(premier('CAL'), 'Calendrier');
  assert.equal(premier('cal'), 'Calendrier');
  assert.equal(premier('cag'), 'Cagnotte');
  assert.equal(premier('param'), 'Paramètres');
});

test('orthographe approximative', () => {
  for (const q of ['calandrier', 'calendier', 'kalendrier', 'calnedrier', 'callendrier']) assert.equal(premier(q), 'Calendrier', q);
  assert.equal(premier('cagnote'), 'Cagnotte');
  assert.equal(premier('parametre'), 'Paramètres');
  assert.equal(premier('reglement'), 'Règlement');
  assert.equal(premier('evenement'), 'Événements');
});

test('plusieurs mots, avec ou sans fautes', () => {
  assert.ok(['Calendrier', 'Annuler un match de Katana'].includes(premier('anuler match')));
  assert.ok(titres('annuler match').includes('Créneaux'));
  assert.equal(premier('mot de pass'), 'Accès des joueurs');
  assert.equal(premier('mdp'), 'Accès des joueurs');
  assert.equal(premier('je veux annuler le match'), titres('annuler match')[0]);   // petits mots ignorés
});

test('pas de résultat farfelu', () => {
  assert.deepEqual(titres(''), []);
  assert.deepEqual(titres('   '), []);
  assert.deepEqual(titres('zzzz'), []);
  assert.ok(!titres('publier').includes('Accès des joueurs'));   // « publier » ne ressemble pas à « oublié »
  assert.ok(!titres('ca').includes('Paramètres'));
});

test('nombre de résultats limité', () => {
  assert.ok(RECH.chercher('a', E, 3).length <= 3);
});

test('Une lettre dans le nom ou le pseudo, sans faire correspondre le préfixe DFMM', () => {
  const joueur = q => RECH.filtreJoueur(q)('DFMM-123', 'Étoile Bleue', 'Faux_Éclair', '試合');
  for (const q of ['', 'é', 'BLEU', 'x-ecl', '試', '123', '23', 'dfmm 123', 'DFMM-123']) assert.ok(joueur(q), q);
  for (const q of ['D', 'M', 'DFMM-12', 'zzz']) assert.ok(!joueur(q), q);
  assert.equal(RECH.filtreJoueur('DFMM-12')(99, '12'), false);
  assert.equal(RECH.filtreJoueur('12')(99, '12'), true);
  assert.equal(RECH.matricule('joueur42'), '');
});

test('Texte et auteur dans un ordre libre, sans accents', () => {
  assert.ok(RECH.filtreTexte('deja  test')('Test · message déjà reçu'));
  assert.ok(!RECH.filtreTexte('test demain')('Test · message déjà reçu'));
});

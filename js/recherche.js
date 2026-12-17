/* LEAGUE UV — DFMM : recherche rapide (demande de Katana du 09/12/2026).
   Sans affichage (testable à part) : on écrit quelques lettres (« cal », « calandrier »,
   « anuler match »…) et on reçoit les pages du site qui correspondent le mieux.
   Tolère les accents, les majuscules, les lettres doublées ou oubliées et les fautes
   de frappe courantes. La liste des pages est construite dans index.html. */
var RECH = (function () {
  'use strict';

  // Conserver les alphabets des pseudos et ignorer les séparateurs décoratifs.
  function cle(texte) {
    const t = String(texte ?? '').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').trim();
    return t.replace(/[^\p{L}\p{N}]/gu, '') || t;
  }

  function matricule(texte) {
    return String(texte ?? '').trim().match(/^(?:dfmm\s*-?\s*)?([1-9]\d*)$/i)?.[1] || '';
  }

  // Un matricule explicite ne doit jamais désigner un pseudo numérique.
  function filtreJoueur(texte) {
    const q = cle(texte), numero = matricule(texte);
    const explicite = numero && /^dfmm/i.test(texte.trim());
    return (mat, ...noms) => {
      if (!q) return true;
      const n = matricule(mat);
      if (explicite) return n === numero;
      return !!(numero && n.includes(numero)) || noms.some(nom => cle(nom).includes(q));
    };
  }

  function filtreTexte(texte) {
    const mots = String(texte).trim().split(/\s+/).map(cle);
    return valeur => {
      const t = cle(valeur);
      return mots.every(m => t.includes(m));
    };
  }

  // Petits mots ignorés quand la recherche en contient d'autres.
  var VIDES = ['le', 'la', 'les', 'l', 'un', 'une', 'de', 'du', 'des', 'd', 'a', 'au', 'aux', 'et', 'ou', 'pour', 'mon', 'ma', 'mes', 'en', 'sur', 'par', 'je', 'j', 'veux', 'comment', 'ou', 'est', 'mettre'];

  function normaliser(t) {
    return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function mots(t) { var n = normaliser(t); return n ? n.split(' ') : []; }

  // Forme « à l'oreille » d'un mot : rapproche les orthographes qui se prononcent pareil.
  function sonore(w) {
    return String(w)
      .replace(/ph/g, 'f').replace(/qu/g, 'k').replace(/c([eiy])/g, 's$1').replace(/[cq]/g, 'k').replace(/ck/g, 'k')
      .replace(/z/g, 's').replace(/y/g, 'i').replace(/h/g, '').replace(/(ai|ei)/g, 'e').replace(/eau/g, 'o').replace(/au/g, 'o')
      .replace(/(an|en|am|em)(?=[^aeiou]|$)/g, 'an').replace(/([a-z])\1+/g, '$1');
  }

  // Distance d'édition (insertion, suppression, remplacement, deux lettres inversées).
  function distance(a, b) {
    var m = a.length, n = b.length, i, j;
    if (!m) return n; if (!n) return m;
    var d = [];
    for (i = 0; i <= m; i++) { d.push([i]); }
    for (j = 1; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) {
      for (j = 1; j <= n; j++) {
        var c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[m][n];
  }
  // Fautes permises selon la longueur de ce qui est écrit.
  function tolerance(n) { return n >= 8 ? 2 : n >= 4 ? 1 : 0; }

  // Proximité d'un mot écrit (q) et d'un mot de la page (w) : de 0 (rien à voir) à 100 (identique).
  function scoreMot(q, w) {
    if (!q || !w) return 0;
    if (q === w) return 100;
    if (w.indexOf(q) === 0) return 92 - Math.min(12, w.length - q.length);
    var sq = sonore(q), sw = sonore(w);
    if (sq === sw) return 88;
    if (sq.length >= 2 && sw.indexOf(sq) === 0) return 80;
    if (q.length >= 3 && w.indexOf(q) > 0) return 66;
    var t = tolerance(q.length);
    // Une faute est permise, mais pas sur la première lettre (sauf même son : « kalendrier »).
    if (t && (q[0] === w[0] || sq[0] === sw[0])) {
      // Début du mot avec une faute (« calan » pour « calendrier », « anul » pour « annuler »).
      var best = 99, k;
      for (k = Math.max(1, q.length - 1); k <= q.length + 1; k++) best = Math.min(best, distance(q, w.slice(0, k)), distance(sq, sw.slice(0, k)));
      if (best <= t) {
        var entier = Math.min(distance(q, w), distance(sq, sw)) <= t;
        return (entier ? 78 : 70) - 8 * best;
      }
    }
    return 0;
  }

  // Une entrée : { titre, chemin, mots } (mots = synonymes, séparés par des espaces).
  function preparer(e) {
    if (!e._p) e._p = { t: mots(e.titre), c: mots(e.chemin), m: mots(e.mots), tn: normaliser(e.titre) };
    return e._p;
  }
  function scoreEntree(q, toks, e) {
    var p = preparer(e), total = 0, i;
    for (i = 0; i < toks.length; i++) {
      var tok = toks[i], best = 0, j;
      for (j = 0; j < p.t.length; j++) best = Math.max(best, scoreMot(tok, p.t[j]));
      for (j = 0; j < p.m.length; j++) best = Math.max(best, scoreMot(tok, p.m[j]) * 0.9);
      for (j = 0; j < p.c.length; j++) best = Math.max(best, scoreMot(tok, p.c[j]) * 0.6);
      if (!best) return 0;   // chaque mot écrit doit trouver sa place
      total += best;
    }
    var s = total / toks.length;
    if (p.tn.indexOf(q) === 0) s += 15; else if (p.tn.indexOf(q) > 0) s += 6;
    return s + (e.poids || 0);
  }

  // Résultats triés, les meilleurs d'abord.
  function chercher(texte, entrees, max) {
    var q = normaliser(texte);
    if (!q) return [];
    var toks = q.split(' '), utiles = toks.filter(function (x) { return VIDES.indexOf(x) < 0; });
    if (utiles.length) toks = utiles;
    var res = [];
    (entrees || []).forEach(function (e, i) {
      var s = scoreEntree(q, toks, e);
      if (s >= 45) res.push({ e: e, s: s, i: i });
    });
    res.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    return res.slice(0, max || 8).map(function (x) { return x.e; });
  }

  return { cle, matricule, filtreJoueur, filtreTexte, normaliser: normaliser, sonore: sonore, distance: distance, scoreMot: scoreMot, chercher: chercher };
})();
if (typeof module !== 'undefined') module.exports = RECH;

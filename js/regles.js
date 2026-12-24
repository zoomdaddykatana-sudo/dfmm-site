/* LEAGUE UV — DFMM : règles de calcul, sans affichage (testables à part).
   Référence : cahier « LEAGUE UV — Règles et sanctions » (21/11/2026).
   Aucune valeur réglable n'est écrite ici : elles viennent toutes de la table
   « parametres » de Supabase (section 10 du cahier), passées par regles(). */
var L = (function () {
  'use strict';

  // Ordre des 8 colonnes sur la capture : score, éliminations, morts, assistances, médicale, ingénieur, objectif, tactique
  var STATS = [
    { k: 'score', label: 'Score du match', court: 'Score' },
    { k: 'elim', label: 'Éliminations', court: 'Élim.' },
    { k: 'morts', label: 'Morts', court: 'Morts' },
    { k: 'assist', label: 'Assistances', court: 'Assist.' },
    { k: 'med', label: 'Contribution médicale', court: 'Médic.' },
    { k: 'ing', label: 'Contribution ingénieur', court: 'Ingén.' },
    { k: 'obj', label: 'Contribution aux objectifs', court: 'Obj.' },
    { k: 'tac', label: 'Contribution tactique', court: 'Tact.' }
  ];

  // Ordre obligatoire de priorité des lots (cahier, section 8)
  var CATS = [
    { key: 'most_elim', kind: 'MOST', fam: 'elim', label: 'MOST Eliminator', prio: 1 },
    { key: 'most_med', kind: 'MOST', fam: 'med', label: 'MOST Medic', prio: 2 },
    { key: 'most_ing', kind: 'MOST', fam: 'ing', label: 'MOST Engineer', prio: 3 },
    { key: 'most_obj', kind: 'MOST', fam: 'obj', label: 'MOST Objective', prio: 4 },
    { key: 'most_tac', kind: 'MOST', fam: 'tac', label: 'MOST Tactician', prio: 5 },
    { key: 'best_surv', kind: 'SURV', fam: 'morts', label: 'BEST Survivor', prio: 6 },
    { key: 'best_elim', kind: 'BEST', fam: 'elim', label: 'BEST Eliminator', prio: 7 },
    { key: 'best_med', kind: 'BEST', fam: 'med', label: 'BEST Medic', prio: 8 },
    { key: 'best_ing', kind: 'BEST', fam: 'ing', label: 'BEST Engineer', prio: 9 },
    { key: 'best_obj', kind: 'BEST', fam: 'obj', label: 'BEST Objective', prio: 10 },
    { key: 'best_tac', kind: 'BEST', fam: 'tac', label: 'BEST Tactician', prio: 11 }
  ];

  var PROVINCES = [
    { p: 'Antananarivo', v: 'Antananarivo' }, { p: 'Antsiranana', v: 'Antsiranana' },
    { p: 'Fianarantsoa', v: 'Fianarantsoa' }, { p: 'Mahajanga', v: 'Mahajanga' },
    { p: 'Toamasina', v: 'Toamasina' }, { p: 'Toliara', v: 'Toliara' }
  ];

  var CARTES = ['Craqué', 'Ascension', 'Lignes de tranchées', 'Accident de train', 'Faille'];

  // ---------- Paramètres (section 10) : tous obligatoires, aucune valeur par défaut ----------
  var PARAMS_REQUIS = [
    'participants_min', 'ecart_factions_max', 'seuil_membres_pct', 'delai_capture_min', 'delai_declaration_h',
    'plage_fin_h', 'coupure_jour', 'coupure_heure', 'publication_jour', 'periodicite_jours',
    'verification_finale_h', 'reclamation_h', 'comptes_max', 'comptes_actifs_max',
    'delai_changement_compte_jours', 'convocation_h', 'attente_h', 'recours_h', 'suspension_max_jours',
    'alerte_facteur', 'alerte_ecart_elim', 'alerte_ecart_score'
  ];
  var PARAMS_OPTIONNELS = ['publication_finale_vendredi_heure', 'cagnotte_valeur_lot', 'cagnotte_minimum', 'cagnotte_grace_heure', 'cagnotte_delai_verification_h'];
  function regles(params) {
    var R = {}, manquants = [];
    PARAMS_REQUIS.forEach(function (k) {
      var v = params ? params[k] : undefined;
      if (v === undefined || v === null || v === '') manquants.push(k); else R[k] = v;
    });
    if (manquants.length) throw new Error('Paramètre(s) manquant(s) : ' + manquants.join(', ') + '.');
    // Réglages ajoutés plus tard (migration 0028) : copiés s'ils existent ; sans eux, l'ancien comportement reste.
    PARAMS_OPTIONNELS.forEach(function (k) { var v = params[k]; if (v !== undefined && v !== null && v !== '') R[k] = v; });
    return R;
  }

  // ---------- Dates (heure de Madagascar, chaînes AAAA-MM-JJTHH:MM) ----------
  function pad(n) { return String(n).padStart(2, '0'); }
  // « Maintenant » toujours à l'heure de Madagascar, quel que soit le fuseau de l'appareil (audit de décembre 2026, n° 9).
  function nowStr(d) {
    return versLocal((d || new Date()).toISOString());
  }
  // Instant du serveur (ex. 2026-11-21T13:05:00Z) → heure de Madagascar « AAAA-MM-JJTHH:MM ».
  function versLocal(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Indian/Antananarivo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
  }
  function validDT(s) { return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(s || '')); }
  function validD(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function normDT(s) { s = String(s || '').trim().replace(' ', 'T'); return s.length >= 16 ? s.slice(0, 16) : s; }
  function toMs(s) {
    var p = String(s).split('T'), d = p[0].split('-').map(Number), t = (p[1] || '00:00').split(':').map(Number);
    return Date.UTC(d[0], d[1] - 1, d[2], t[0] || 0, t[1] || 0);
  }
  function fromMs(ms) {
    var x = new Date(ms);
    return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()) + 'T' + pad(x.getUTCHours()) + ':' + pad(x.getUTCMinutes());
  }
  function addDays(ds, n) { return fromMs(toMs(String(ds).slice(0, 10)) + n * 86400000).slice(0, 10); }
  function addMinutes(dts, n) { return fromMs(toMs(dts) + n * 60000); }
  function diffMinutes(a, b) { return Math.round((toMs(b) - toMs(a)) / 60000); }
  function dow(ds) { return new Date(toMs(String(ds).slice(0, 10))).getUTCDay(); }

  // ---------- Périodes ----------
  function inPeriods(per, t) {
    return (per || []).some(function (p) { return p && p.debut && p.debut <= t && (!p.fin || t < p.fin); });
  }
  function suspendedAt(m, t) {
    return (m && m.suspensions || []).some(function (s) { return s && s.debut && !s.annulee && s.debut <= t && (!s.fin || t < s.fin); });
  }
  function statutAffiche(m, now) {
    if (!m) return '';
    if (m.statut === 'Actif' && suspendedAt(m, now)) return 'Suspendu';
    return m.statut || '';
  }

  // ---------- UID ----------
  // UID collé depuis le jeu ou une messagerie : on enlève les caractères invisibles, les espaces
  // et le mot « UID », et on change les chiffres « larges » en chiffres normaux (NFKC).
  // Une vraie faute (lettre, tiret…) reste : le contrôle 5 à 25 chiffres la refuse.
  // Même nettoyage que la fonction serveur « inscription » (tests/inscription.test.js).
  var UID_RE = /^\d{5,25}$/;
  function normUid(u) {
    var s = String(u == null ? '' : u).normalize('NFKC');
    s = s.replace(/[\s\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '');
    return s.replace(/^uid:?/i, '');
  }
  function uidValide(u) { return UID_RE.test(normUid(u)); }

  // ---------- Pseudos ----------
  function normPseudo(s) {
    var x = String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
    var y = x.replace(/[^a-z0-9]/g, '');
    return y || x.replace(/\s+/g, '');
  }
  function lev(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length, i, j, prev = [], cur;
    if (!m) return n; if (!n) return m;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  function pseudosA(c, t) {
    var h = c.pseudos && c.pseudos.length ? c.pseudos : [{ pseudo: c.pseudo, debut: '', fin: '' }];
    return h.filter(function (p) { return (!p.debut || p.debut <= t) && (!p.fin || t < p.fin); }).map(function (p) { return p.pseudo; });
  }
  function tousPseudos(c) {
    var h = (c.pseudos || []).map(function (p) { return p.pseudo; });
    if (c.pseudo) h.push(c.pseudo);
    return h.filter(function (v, i) { return v && h.indexOf(v) === i; });
  }
  function proche(a, b) {
    if (a.length < 3 || b.length < 3) return false;
    var tol = Math.max(1, Math.floor(Math.min(a.length, b.length) / 5));
    if (lev(a, b) <= tol) return true;
    var court = a.length <= b.length ? a : b, long = court === a ? b : a;
    return court.length >= 4 && long.indexOf(court) >= 0;
  }
  // Rattache une ligne de capture à un compte, selon la date du match. Ne décide jamais seul en cas de doute.
  function resoudre(ligne, comptes, t) {
    if (ligne.res === 'manuel' && ligne.mat) return { mat: ligne.mat, cpt: ligne.cpt || '', res: 'manuel' };
    if (ligne.res === 'non inscrit confirmé') return { mat: '', cpt: '', res: 'non inscrit confirmé' };
    var np = normPseudo(ligne.pseudo);
    if (!np) return { mat: '', cpt: '', res: 'à identifier', note: 'pseudo vide' };
    var exact = comptes.filter(function (c) { return pseudosA(c, t).some(function (p) { return normPseudo(p) === np; }); });
    if (exact.length === 1) return { mat: exact[0].matricule, cpt: exact[0].id, res: 'auto' };
    if (exact.length > 1) return { mat: '', cpt: '', res: 'à identifier', sugg: exact.map(function (c) { return c.id; }), note: 'plusieurs comptes portent ce pseudo' };
    var autre = comptes.filter(function (c) { return tousPseudos(c).some(function (p) { return normPseudo(p) === np; }); });
    if (autre.length) return { mat: '', cpt: '', res: 'à identifier', sugg: autre.map(function (c) { return c.id; }), note: 'pseudo connu à une autre date' };
    var pr = comptes.filter(function (c) { return tousPseudos(c).some(function (p) { return proche(normPseudo(p), np); }); });
    if (pr.length) return { mat: '', cpt: '', res: 'à identifier', sugg: pr.map(function (c) { return c.id; }), note: 'pseudo proche d’un membre' };
    return { mat: '', cpt: '', res: 'non inscrit' };
  }

  // ---------- Une ligne rapporte-t-elle des points ? (= membre confirmé dans ce match) ----------
  function ligneCompte(l, match, ctx) {
    if (!l.mat) return { ok: false, raison: l.res === 'à identifier' ? 'à identifier' : 'joueur non inscrit' };
    var m = ctx.membres[l.mat];
    if (!m) return { ok: false, raison: 'matricule inconnu' };
    // Même joueur présent plusieurs fois (deux comptes à lui) : le match reste valide, ses statistiques ne comptent pas
    // dans ce match (règlement, chapitre 11 ; rappel de Katana du 02/12/2026). Exception « passage » : elles comptent.
    if (!(match.exceptions && match.exceptions.passage) && (match.lignes || []).filter(function (x) { return x.mat === l.mat; }).length > 1)
      return { ok: false, raison: 'même joueur présent plusieurs fois dans ce match (plusieurs comptes) : ses statistiques ne comptent pas' };
    var t = match.fin;
    if (!validDT(t)) return { ok: false, raison: 'heure de fin manquante' };
    if (!inPeriods(m.periodes, t)) return { ok: false, raison: 'membre hors période active à cette date' };
    if (suspendedAt(m, t)) return { ok: false, raison: 'membre suspendu à cette date' };
    var c = l.cpt ? ctx.comptes[l.cpt] : null;
    if (!c) return { ok: false, raison: 'compte non choisi' };
    if (c.matricule !== l.mat) return { ok: false, raison: 'compte d’un autre membre' };
    if (!inPeriods(c.periodes, t)) return { ok: false, raison: 'compte non actif à cette date' };
    if ((l.exclue_sanction)) return { ok: false, raison: 'statistiques retirées par décision' };
    return { ok: true };
  }

  // Seuil de membres confirmés : pourcentage du total des participants, arrondi vers le bas.
  // Seuil de membres confirmés d'un match : un match validé garde le seuil en vigueur le jour de sa validation
  // (décision de Katana du 29/11/2026 : relever le réglage ne touche pas les matchs déjà validés) ;
  // sinon, le réglage du moment.
  function seuilMembres(match, R) {
    var s = match && match.statut === 'Validé' ? match.seuil_pct : null;
    return s === null || s === undefined || s === '' || isNaN(Number(s)) ? R.seuil_membres_pct : Number(s);
  }
  function membresRequis(total, R, pct) { return Math.floor(total * (pct === undefined ? R.seuil_membres_pct : pct) / 100 + 1e-9); }

  // Plage de l'heure de fin d'un match libre : de l'heure annoncée à « plage_fin_h » heures après.
  function bornesCreneau(cr, R) {
    var deb = cr.date + 'T' + (cr.debut || '00:00');
    return { deb: deb, fin: addMinutes(deb, R.plage_fin_h * 60) };
  }

  // Plage de l'heure de fin d'un match de Katana : du début annoncé à « plage_fin_h » heures après (null sans début).
  function bornesKatana(match, R) {
    if (!validDT(match.debut_annonce)) return null;
    return { deb: match.debut_annonce, fin: addMinutes(match.debut_annonce, R.plage_fin_h * 60) };
  }

  function valeurManquante(v) { return v === '' || v === null || v === undefined || isNaN(Number(v)); }

  // ---------- Contrôles d'un match ----------
  // bloquants : le match ne peut pas être validé ; attente : le match passe « en attente » (Katana tranche) ;
  // alertes : information pour Katana, jamais de sanction automatique.
  // criteres : liste complète des critères, chacun { cle, nom, etat: 'ok' | 'non' | 'attente' | 'alerte' | 'exception' | 'sans_objet',
  // detail, exception }. Exceptions (décision de Katana du 02/12/2026) : match.exceptions = { cle: { motif, le } }, posées par
  // l'administrateur avec un motif obligatoire ; un critère non rempli mais couvert par une exception ne bloque plus.
  // Toutes les lignes peuvent recevoir une exception, sauf SANS_EXCEPTION : l'heure de fin (indispensable à tous les calculs)
  // et l'écart entre les factions (« jamais plus d'un joueur d'écart, sans exception », confirmé par Katana le 02/12/2026).
  var SANS_EXCEPTION = ['fin', 'ecart'];
  function controlesMatch(match, ctx, saison, R) {
    var EXC = match.exceptions || {};
    var Bk = [], Ak = [], W = [], C = [];
    var bloq = function (cle, msg) { Bk.push([cle, msg]); }, att = function (cle, msg) { Ak.push([cle, msg]); };
    var crit = function (cle, nom, etat, detail) {
      var e = SANS_EXCEPTION.indexOf(cle) >= 0 ? null : (EXC[cle] || null);
      C.push({ cle: cle, nom: nom, etat: e && (etat === 'non' || etat === 'attente' || etat === 'alerte') ? 'exception' : etat, detail: detail || '', exception: e });
    };
    var lignes = match.lignes || [];
    var total = lignes.length;
    var h = lignes.filter(function (l) { return l.faction === 'HAAVK'; }).length;
    var g = lignes.filter(function (l) { return l.faction === 'GTI'; }).length;
    var sansF = total - h - g;
    if (!validDT(match.fin)) bloq('fin', 'Date et heure de fin du match manquantes.');
    if (total < R.participants_min) bloq('participants', total + ' participant(s) : il en faut au moins ' + R.participants_min + '.');
    if (sansF) bloq('faction', sansF + ' ligne(s) sans faction.');
    var ecart = Math.abs(h - g);
    if (ecart > R.ecart_factions_max) bloq('ecart', 'Écart d’effectif de ' + ecart + ' (HAAVK ' + h + ', GTI ' + g + ') : maximum ' + R.ecart_factions_max + '.');
    var manq = [], neg = [];
    lignes.forEach(function (l, i) {
      STATS.forEach(function (s) {
        var v = l[s.k];
        if (valeurManquante(v)) manq.push(i + 1); else if (Number(v) < 0) neg.push(i + 1);
      });
    });
    var uniq = function (a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); };
    if (manq.length) bloq('stats', 'Valeur manquante, ligne(s) ' + uniq(manq).join(', ') + ' (mettre 0 si la valeur est nulle).');
    if (neg.length) bloq('negatif', 'Valeur négative, ligne(s) ' + uniq(neg).join(', ') + '.');
    var vus = {}, dupP = [];
    lignes.forEach(function (l) { var k = normPseudo(l.pseudo); if (k) { if (vus[k]) dupP.push(l.pseudo); vus[k] = 1; } });
    if (dupP.length) bloq('pseudo_double', 'Pseudo en double : ' + uniq(dupP).join(', ') + '.');
    var vusM = {}, dupM = [];
    lignes.forEach(function (l) { if (l.mat) { if (vusM[l.mat]) dupM.push(l.mat); vusM[l.mat] = 1; } });
    // Deux comptes d'une même personne : le match reste valide, seules ses statistiques ne comptent pas (ligneCompte).
    if (dupM.length && !EXC.passage) W.push('Même joueur présent plusieurs fois (plusieurs comptes) : ' + uniq(dupM).join(', ') + '. Le match reste valide ; ses statistiques ne comptent pas dans ce match (sanction à décider à part).');
    // Membres confirmés : seules les lignes qui rapportent des points ; une ligne à identifier ne compte pas avant vérification.
    var membres = lignes.filter(function (l) { return ligneCompte(l, match, ctx).ok; }).length;
    var pct = seuilMembres(match, R), requis = membresRequis(total, R, pct);
    var deVal = pct !== R.seuil_membres_pct ? ', seuil du jour de la validation' : '';
    if (total && membres < requis) bloq('membres', membres + ' membre(s) confirmé(s) sur ' + total + ' participants : il en faut au moins ' + requis + ' (' + pct + ' %, arrondi vers le bas' + deVal + ').');
    var aid = lignes.filter(function (l) { return l.res === 'à identifier'; }).length;
    if (aid) W.push(aid + ' ligne(s) à identifier : le match peut être validé sans elles ; une fois identifiées, elles compteront pour les classements suivants.');
    if (saison && validDT(match.fin)) {
      if (validD(saison.debut) && match.fin.slice(0, 10) < saison.debut) bloq('saison', 'Match terminé avant le début de la saison (' + saison.debut + ').');
      if (validD(saison.fin) && match.fin.slice(0, 10) > saison.fin) bloq('saison', 'Match terminé après la fin de la saison (' + saison.fin + ').');
    }
    if (!saison) bloq('saison', 'Aucune saison choisie.');
    // Délai d'envoi : pour tous les matchs (Katana compris), sauf la saisie de démarrage.
    if (!match.demarrage && !match.delai_exception) {
      if (!validDT(match.envoi)) bloq('delai', 'Heure d’envoi de la capture manquante.');
      else if (validDT(match.fin)) {
        var d = diffMinutes(match.fin, match.envoi);
        if (d > R.delai_capture_min) bloq('delai', 'Capture envoyée ' + d + ' min après la fin du match (maximum ' + R.delai_capture_min + ' min) : rejetée.');
        if (d < 0) W.push('Heure d’envoi antérieure à l’heure de fin lue sur la capture : à vérifier.');
      }
    }
    var autres = (ctx.matchsList || []).filter(function (m) { return m.id !== match.id; });
    if (match.type === 'Libre') {
      var cr = match.creneau_id ? ctx.creneaux[match.creneau_id] : null;
      if (!cr) bloq('creneau', 'Match libre sans créneau déclaré.');
      else {
        if (cr.statut === 'Annulé') bloq('creneau', 'Créneau ' + cr.id + ' annulé.');
        if (validDT(match.fin)) {
          var bo = bornesCreneau(cr, R);
          if (match.fin < bo.deb || match.fin > bo.fin) att('plage', 'Heure de fin hors de la plage du créneau (' + bo.deb.replace('T', ' ') + ' → ' + bo.fin.replace('T', ' ') + ') : match en attente.');
        }
        var deja = autres.filter(function (m) { return m.creneau_id === cr.id && m.statut === 'Validé'; });
        if (deja.length) bloq('creneau_unique', 'Un match est déjà validé pour ce créneau (' + deja[0].id + ') : un seul match par créneau.');
      }
    } else {
      // Retard (décision de Katana du 22/11/2026, pour tous les matchs) : la fin doit tomber entre le début annoncé
      // et « plage_fin_h » heures après ; sinon match en attente, comme un match libre (choix 1 B). Début annoncé obligatoire.
      var bK = bornesKatana(match, R);
      if (!bK) bloq('debut_annonce', 'Début annoncé du match manquant (heure de début prévue, par exemple 20:30).');
      else if (validDT(match.fin) && (match.fin < bK.deb || match.fin > bK.fin)) att('plage', 'Heure de fin hors de la plage du début annoncé (' + bK.deb.replace('T', ' ') + ' → ' + bK.fin.replace('T', ' ') + ') : match en attente.');
    }
    lignes.forEach(function (l, i) {
      if (l.mat) { var st = ligneCompte(l, match, ctx); if (!st.ok) W.push('Ligne ' + (i + 1) + ' (' + l.pseudo + ') : non comptée, ' + st.raison + '.'); }
    });
    alertesPerformance(match, ctx, R).forEach(function (a) { W.push(a); });
    if (!(match.captures && match.captures.length)) W.push('Aucune capture archivée pour ce match (preuve à conserver).');
    // Liste complète des critères (mêmes contrôles que ci-dessus, présentés un par un).
    var dansSaison = saison && validDT(match.fin) && !(validD(saison.debut) && match.fin.slice(0, 10) < saison.debut) && !(validD(saison.fin) && match.fin.slice(0, 10) > saison.fin);
    crit('saison', 'Saison choisie et match terminé pendant la saison', !saison || !validDT(match.fin) ? (saison ? 'sans_objet' : 'non') : (dansSaison ? 'ok' : 'non'),
      !saison ? 'aucune saison' : !validDT(match.fin) ? 'heure de fin manquante' : (saison.debut || '?') + ' → ' + (saison.fin || 'en cours'));
    crit('fin', 'Date et heure de fin du match', validDT(match.fin) ? 'ok' : 'non', validDT(match.fin) ? match.fin.replace('T', ' ') : 'manquantes');
    crit('participants', 'Au moins ' + R.participants_min + ' participants', total >= R.participants_min ? 'ok' : 'non', total + ' participant(s)');
    crit('faction', 'Chaque ligne a une faction', sansF ? 'non' : 'ok', sansF ? sansF + ' ligne(s) sans faction' : '');
    crit('ecart', 'Écart entre les factions de ' + R.ecart_factions_max + ' joueur au plus', ecart > R.ecart_factions_max ? 'non' : 'ok', 'HAAVK ' + h + ', GTI ' + g + ', écart ' + ecart);
    crit('stats', 'Statistiques complètes (8 valeurs par ligne)', manq.length ? 'non' : 'ok', manq.length ? 'ligne(s) ' + uniq(manq).join(', ') : '');
    crit('negatif', 'Aucune valeur négative', neg.length ? 'non' : 'ok', neg.length ? 'ligne(s) ' + uniq(neg).join(', ') : '');
    crit('pseudo_double', 'Aucun pseudo en double', dupP.length ? 'non' : 'ok', uniq(dupP).join(', '));
    crit('passage', 'Un seul passage par joueur (sinon ses statistiques ne comptent pas, le match reste valide)', dupM.length ? 'alerte' : 'ok', dupM.length ? uniq(dupM).join(', ') + ' : statistiques non comptées' : '');
    crit('membres', 'Au moins ' + pct + ' % de membres confirmés', total && membres < requis ? 'non' : 'ok', membres + ' sur ' + total + ', minimum ' + requis + deVal);
    if (match.demarrage) crit('delai', 'Capture envoyée au plus ' + R.delai_capture_min + ' min après la fin', 'sans_objet', 'saisie de démarrage');
    else if (match.delai_exception) crit('delai', 'Capture envoyée au plus ' + R.delai_capture_min + ' min après la fin', 'ok', 'retard accepté');
    else if (!validDT(match.envoi)) crit('delai', 'Capture envoyée au plus ' + R.delai_capture_min + ' min après la fin', 'non', 'heure d’envoi manquante');
    else if (!validDT(match.fin)) crit('delai', 'Capture envoyée au plus ' + R.delai_capture_min + ' min après la fin', 'sans_objet', 'heure de fin manquante');
    else { var dd = diffMinutes(match.fin, match.envoi); crit('delai', 'Capture envoyée au plus ' + R.delai_capture_min + ' min après la fin', dd > R.delai_capture_min ? 'non' : 'ok', dd + ' min'); }
    if (match.type === 'Libre') {
      var crL = match.creneau_id ? ctx.creneaux[match.creneau_id] : null;
      crit('creneau', 'Créneau déclaré et non annulé', crL && crL.statut !== 'Annulé' ? 'ok' : 'non', crL ? 'créneau ' + crL.id : 'aucun créneau');
      if (crL && validDT(match.fin)) { var bL = bornesCreneau(crL, R); crit('plage', 'Fin dans la plage du créneau', match.fin < bL.deb || match.fin > bL.fin ? 'attente' : 'ok', bL.deb.replace('T', ' ') + ' → ' + bL.fin.replace('T', ' ')); }
      else crit('plage', 'Fin dans la plage du créneau', 'sans_objet', crL ? 'heure de fin manquante' : 'aucun créneau');
      var dejaL = crL ? autres.filter(function (m) { return m.creneau_id === crL.id && m.statut === 'Validé'; }) : [];
      crit('creneau_unique', 'Un seul match validé par créneau', dejaL.length ? 'non' : 'ok', dejaL.length ? 'déjà validé : ' + dejaL[0].id : '');
    } else {
      var bK2 = bornesKatana(match, R), nomK = 'Fin au plus ' + R.plage_fin_h + ' h après le début annoncé';
      crit('debut_annonce', 'Début annoncé du match', bK2 ? 'ok' : 'non', bK2 ? bK2.deb.replace('T', ' ') : 'manquant');
      if (bK2 && validDT(match.fin)) crit('plage', nomK, match.fin < bK2.deb || match.fin > bK2.fin ? 'attente' : 'ok', bK2.deb.replace('T', ' ') + ' → ' + bK2.fin.replace('T', ' '));
      else crit('plage', nomK, 'sans_objet', bK2 ? 'heure de fin manquante' : 'début annoncé manquant');
    }
    // Exceptions : un critère couvert ne bloque plus (heure de fin et écart des factions : jamais d'exception).
    var libre = function (x) { return SANS_EXCEPTION.indexOf(x[0]) >= 0 || !EXC[x[0]]; }, msg = function (x) { return x[1]; };
    var B = Bk.filter(libre).map(msg), A = Ak.filter(libre).map(msg);
    return { bloquants: B, attente: A, alertes: W, criteres: C, total: total, h: h, g: g, membres: membres, requis: requis };
  }

  // Lecture d'une capture par claude.ai : compare l'effectif annoncé ({HAAVK, GTI}, numéros des tableaux) aux lignes
  // de l'éditeur, et signale les lignes sans pseudo. Ne change aucune règle : aide à repérer une ligne oubliée.
  function verifierLecture(r, lignes) {
    var P = [], eff = r && r.effectif, nb = { HAAVK: 0, GTI: 0 }, sansP = [], partis = 0;
    (lignes || []).forEach(function (l, i) { if (nb[l.faction] !== undefined) nb[l.faction]++; if (!String(l.pseudo || '').trim()) sansP.push(i + 1); });
    ((r && r.lignes) || []).forEach(function (x) { if (x && x.parti === true) partis++; });
    if (eff && typeof eff === 'object') {
      ['HAAVK', 'GTI'].forEach(function (f) {
        var e = Number(eff[f]);
        if (eff[f] !== null && eff[f] !== undefined && isFinite(e) && e !== nb[f]) P.push('La capture compte ' + e + ' joueur(s) ' + f + ', mais ' + nb[f] + ' ligne(s) ' + f + ' ont été lues : ' + (e > nb[f] ? 'ajoutez la ou les lignes oubliées' : 'retirez la ou les lignes en trop') + ' (« Ajouter une ligne »), en recopiant la capture.');
      });
    }
    if (sansP.length) P.push('Pseudo à recopier depuis la capture, ligne(s) ' + sansP.join(', ') + '.');
    return { problemes: P, effectif: eff || null, lu: nb, partis: partis };
  }

  // Motif proposé à partir des contrôles : les critères non remplis (bloquants puis attente), une phrase par ligne.
  function motifDepuisControles(c) {
    var l = (c.bloquants || []).concat(c.attente || []);
    return l.length ? 'Critère(s) non rempli(s) : ' + l.join(' ') : '';
  }

  // ---------- Concordance des captures d'un match libre (section 4) ----------
  // lectures : [{nom, lecture: {carte, vainqueur, lisible, lignes:[{faction, pseudo, score…tac}]}}], une par envoyeur.
  // Mêmes pseudos, mêmes statistiques par joueur, même carte, même vainqueur ; sinon le match passe en attente.
  function comparerLectures(lectures) {
    var ecarts = [], alertes = [];
    var ls = (lectures || []).filter(function (x) { return x && x.lecture; });
    ls.forEach(function (x) { if (x.lecture.lisible === false) alertes.push('Capture de ' + x.nom + ' jugée floue ou partiellement illisible par claude.ai : elle ne peut pas être acceptée.'); });
    if (ls.length < 2) return { concordant: ecarts.length === 0, ecarts: ecarts, alertes: alertes, n: ls.length };
    var ref = ls[0], cle = function (l) { return (l.faction || '') + '|' + normPseudo(l.pseudo); };
    var idx = function (lec) { var o = {}; (lec.lignes || []).forEach(function (l) { o[cle(l)] = l; }); return o; };
    var a = idx(ref.lecture);
    ls.slice(1).forEach(function (x) {
      var b = idx(x.lecture), qui = ref.nom + ' et ' + x.nom;
      if (normPseudo(ref.lecture.carte || '') !== normPseudo(x.lecture.carte || '')) ecarts.push('Carte différente (' + qui + ') : ' + (ref.lecture.carte || '—') + ' / ' + (x.lecture.carte || '—') + '.');
      var va = ref.lecture.vainqueur || '', vb = x.lecture.vainqueur || '';
      if (va && vb && va !== vb) ecarts.push('Vainqueur différent (' + qui + ') : ' + va + ' / ' + vb + '.');
      else if (!va || !vb) alertes.push('Vainqueur non lu sur une capture (' + qui + ') : à vérifier à l’œil.');
      Object.keys(a).forEach(function (k) {
        var la = a[k], lb = b[k];
        if (!lb) { ecarts.push('Joueur ' + la.pseudo + ' (' + la.faction + ') absent de la capture de ' + x.nom + '.'); return; }
        var d = STATS.filter(function (s) { return String(la[s.k]) !== String(lb[s.k]); }).map(function (s) { return s.court + ' ' + la[s.k] + ' / ' + lb[s.k]; });
        if (d.length) ecarts.push('Joueur ' + la.pseudo + ' : ' + d.join(', ') + ' (' + qui + ').');
      });
      Object.keys(b).forEach(function (k) { if (!a[k]) ecarts.push('Joueur ' + b[k].pseudo + ' (' + b[k].faction + ') absent de la capture de ' + ref.nom + '.'); });
    });
    return { concordant: ecarts.length === 0, ecarts: ecarts, alertes: alertes, n: ls.length };
  }

  // Alerte d'anomalie de performance : jamais une preuve ni une sanction automatique. Seuils réglables.
  function alertesPerformance(match, ctx, R) {
    var out = [];
    if (!validDT(match.fin)) return out;
    var ecartMin = { elim: R.alerte_ecart_elim, score: R.alerte_ecart_score };
    (match.lignes || []).forEach(function (l) {
      if (!l.mat) return;
      var hist = [];
      (ctx.matchsList || []).forEach(function (m) {
        if (m.id === match.id || m.statut !== 'Validé' || !validDT(m.fin) || m.fin >= match.fin) return;
        (m.lignes || []).forEach(function (x) { if (x.mat === l.mat) hist.push(x); });
      });
      if (hist.length < 3) return;
      ['elim', 'score'].forEach(function (k) {
        var moy = hist.reduce(function (s, x) { return s + (Number(x[k]) || 0); }, 0) / hist.length;
        var v = Number(l[k]) || 0;
        if (moy > 0 && v > R.alerte_facteur * moy && v - moy >= ecartMin[k]) {
          out.push('Alerte performance à examiner : ' + l.pseudo + ', ' + (k === 'elim' ? 'éliminations' : 'score') + ' ' + v + ' contre ' + moy.toFixed(1) + ' en moyenne (une anomalie n’est pas une preuve de fraude).');
        }
      });
    });
    return out;
  }

  // ---------- Ce qui entre dans un classement ----------
  // opts.coupure : samedi 16 h (provisoire) ou lendemain de la fin de saison (final).
  // opts.limiteDecisions : instant après lequel une décision ou une identification compte pour le classement suivant
  //   (la coupure pour un provisoire ; la publication pour le classement final).
  function matchDansClassement(m, saison, opts) {
    if (m.statut !== 'Validé' || !saison || m.saison_id !== saison.id || !validDT(m.fin)) return false;
    if (validD(saison.debut) && m.fin.slice(0, 10) < saison.debut) return false;
    if (validD(saison.fin) && m.fin.slice(0, 10) > saison.fin) return false;
    var lim = opts.limiteDecisions || opts.coupure;
    if (m.attente_decide_le && lim && !(m.attente_decide_le < lim)) return false; // tranché après la coupure → suivant
    if (m.type === 'Katana' || m.demarrage) return true;                             // exempté de la coupure de 16 h
    // Retard de capture accepté par Katana : m.envoi est vide, on prend l'heure de la première capture valable.
    var envoi = validDT(m.envoi) ? m.envoi : (validDT(m.envoi_cap) ? m.envoi_cap : null);
    return !opts.coupure || (envoi !== null && envoi < opts.coupure);
  }
  function ligneDansClassement(l, m, ctx, opts) {
    if (!ligneCompte(l, m, ctx).ok) return false;
    var lim = opts.limiteDecisions || opts.coupure;
    if (l.res === 'manuel' && l.identifie_le && lim && !(l.identifie_le < lim)) return false; // identifiée après → suivant
    return true;
  }

  function agreger(ctx, saison, opts) {
    opts = opts || {};
    var J = {}, nb = 0;
    (ctx.matchsList || []).forEach(function (m) {
      if (!matchDansClassement(m, saison, opts)) return;
      nb++;
      (m.lignes || []).forEach(function (l) {
        if (!ligneDansClassement(l, m, ctx, opts)) return;
        var j = J[l.mat];
        if (!j) { j = J[l.mat] = { mat: l.mat, n: 0 }; STATS.forEach(function (s) { j[s.k] = 0; }); }
        j.n++;
        STATS.forEach(function (s) { j[s.k] += Number(l[s.k]) || 0; });
      });
    });
    return { joueurs: Object.keys(J).map(function (k) { return J[k]; }), nbMatchs: nb };
  }

  function quantile(sorted, p) {
    if (!sorted.length) return 0;
    var h = (sorted.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
    return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
  }
  function sgn(x) { return Math.abs(x) < 1e-9 ? 0 : x; }
  function comparateur(kind, fam) {
    if (kind === 'MOST') return function (a, b) { return sgn(b[fam] - a[fam]) || (b.n - a.n) || sgn(b.score - a.score); };
    if (kind === 'BEST') return function (a, b) { return sgn(b[fam] * a.n - a[fam] * b.n) || (b.n - a.n) || sgn(b.score - a.score); };
    return function (a, b) { return sgn(a.morts * b.n - b.morts * a.n) || (b.n - a.n) || sgn(b.score - a.score); };
  }
  function valeur(c, j) { return c.kind === 'MOST' ? j[c.fam] : j[c.fam] / j.n; }

  // Classement des 11 titres. Retirés, exclus et suspendus (à la date « aInstant ») : hors médiane, hors Q1, non candidats.
  // Membre hors concours (membres[mat].hc, décision de Katana du 25/11/2026) : hors médiane et hors Q1 ; il figure
  // dans une liste s'il remplit les conditions (seuil, Q1, total > 0 calculés sans lui), sans rang (« HC ») ;
  // les autres sont numérotés et départagés comme s'il n'existait pas ; il n'est jamais lauréat.
  function classer(agg, membres, aInstant) {
    var tous = agg.joueurs.filter(function (j) {
      var m = membres[j.mat];
      if (!m || m.statut === 'Retiré' || m.statut === 'Exclu' || j.n < 1) return false;
      return !(aInstant && suspendedAt(m, aInstant));
    });
    var estHC = function (j) { return !!(membres[j.mat] && membres[j.mat].hc); };
    var pop = tous.filter(function (j) { return !estHC(j); });
    var hc = tous.filter(estHC);
    var ns = pop.map(function (j) { return j.n; }).sort(function (a, b) { return a - b; });
    var seuil = ns.length ? Math.ceil(quantile(ns, 0.5) - 1e-9) : 0;
    var moyS = pop.map(function (j) { return j.score / j.n; }).sort(function (a, b) { return a - b; });
    var q1 = moyS.length ? quantile(moyS, 0.25) : 0;
    var cats = CATS.map(function (c) {
      var cand;
      if (c.kind === 'MOST') cand = tous.filter(function (j) { return j[c.fam] > 0; });
      else if (c.kind === 'BEST') cand = tous.filter(function (j) { return j.n >= seuil && j[c.fam] > 0; });
      else cand = tous.filter(function (j) { return j.n >= seuil && j.score / j.n >= q1 - 1e-9; });
      var cmp = comparateur(c.kind, c.fam);
      var tri = cand.slice().sort(function (a, b) { return cmp(a, b) || (a.mat < b.mat ? -1 : a.mat > b.mat ? 1 : 0); });
      var rang = 0, k = 0, prec = null;
      var lignes = tri.map(function (j) {
        if (estHC(j)) return { j: j, rang: null, val: valeur(c, j), egal: false, hc: true };
        k++;
        if (!prec || cmp(prec, j) !== 0) rang = k;
        prec = j;
        return { j: j, rang: rang, val: valeur(c, j), egal: false, hc: false };
      });
      var classes = lignes.filter(function (l) { return !l.hc; });
      classes.forEach(function (r, i) {
        if ((i > 0 && classes[i - 1].rang === r.rang) || (i < classes.length - 1 && classes[i + 1].rang === r.rang)) r.egal = true;
      });
      // Égalité parfaite en tête après les 3 critères : co-lauréats (jamais un membre hors concours).
      var laureats = classes.filter(function (l) { return l.rang === 1; }).map(function (l) { return l.j; });
      var statut = !laureats.length ? 'Aucun candidat' : laureats.length > 1 ? 'Co-lauréats' : 'Attribué';
      return { key: c.key, kind: c.kind, fam: c.fam, label: c.label, prio: c.prio, lignes: lignes, laureats: laureats, statut: statut };
    });
    return { pop: pop, hc: hc, seuil: seuil, q1: q1, cats: cats };
  }

  // Classement figé d'une publication (contenu enregistré) → même forme que classer(), pour attribuerLots.
  // Publication sans « hc » (avant le 25/11/2026) : personne n'est hors concours.
  function classementDepuisPublication(contenu) {
    var cats = ((contenu && contenu.categories) || []).map(function (c) {
      var def = CATS.filter(function (x) { return x.key === c.key; })[0] || {};
      var horsC = (c.lignes || []).filter(function (l) { return l.hc; }).map(function (l) { return l.mat; });
      return { key: c.key, kind: c.kind || def.kind, fam: def.fam, label: c.label || def.label, prio: def.prio, statut: c.statut,
        laureats: (c.laureats || []).filter(function (x) { return horsC.indexOf(x.mat) < 0; }).map(function (x) { return { mat: x.mat }; }),
        lignes: (c.lignes || []).map(function (l) { return { j: { mat: l.mat }, rang: l.hc ? null : l.rang, val: l.val, egal: !l.hc && !!l.egal, hc: !!l.hc }; }) };
    });
    return { cats: cats, seuil: contenu && contenu.seuil, q1: contenu && contenu.q1 };
  }

  // ---------- Lots : un seul par joueur, priorité des 11 catégories, redistribution ----------
  function attribuerLots(cl, lotsDispo) {
    var loti = {}, res = [];
    cl.cats.slice().sort(function (a, b) { return a.prio - b.prio; }).forEach(function (c) {
      var r = { key: c.key, label: c.label, prio: c.prio, lot: !!(lotsDispo && lotsDispo[c.key]), laureats: c.laureats.map(function (j) { return j.mat; }), statutTitre: c.statut, dejaLoti: null, beneficiaire: null, statut: '', explication: '' };
      if (!r.lot) { r.statut = 'Lot non débloqué'; res.push(r); return; }
      if (!c.laureats.length) { r.statut = 'Non attribué'; r.explication = 'Aucun joueur éligible.'; res.push(r); return; }
      if (c.laureats.length > 1) { r.statut = 'Non attribué'; r.explication = 'Co-lauréats : le titre est partagé, sans lot.'; res.push(r); return; }
      var laureat = c.laureats[0].mat;
      r.dejaLoti = !!loti[laureat];
      if (!r.dejaLoti) { r.beneficiaire = laureat; loti[laureat] = 1; r.statut = 'Attribué'; r.explication = 'Lot remis au lauréat sportif.'; res.push(r); return; }
      var groupes = [];
      c.lignes.forEach(function (l) {
        if (l.hc) return; // hors concours : jamais bénéficiaire d'un lot
        var gr = groupes[groupes.length - 1];
        if (gr && gr.rang === l.rang) gr.items.push(l.j); else groupes.push({ rang: l.rang, items: [l.j] });
      });
      for (var i = 0; i < groupes.length; i++) {
        var libres = groupes[i].items.filter(function (j) { return !loti[j.mat]; });
        if (!libres.length) continue;
        if (libres.length === 1) {
          r.beneficiaire = libres[0].mat; loti[libres[0].mat] = 1; r.statut = 'Attribué (redistribution)';
          r.explication = 'Le lauréat a déjà un lot : le lot passe au joueur suivant éligible sans lot (rang ' + groupes[i].rang + '). Le titre reste au lauréat.';
        } else { r.statut = 'Non attribué'; r.explication = 'Égalité parfaite entre plusieurs bénéficiaires possibles : aucun bénéficiaire unique.'; }
        break;
      }
      if (!r.statut) { r.statut = 'Non attribué'; r.explication = 'Tous les joueurs éligibles de cette catégorie ont déjà reçu un lot.'; }
      res.push(r);
    });
    return res;
  }

  // ---------- Calendrier ----------
  // Coupure d'un provisoire : le dernier « coupure_jour » avant la date de publication, à « coupure_heure ».
  function coupurePour(datePublication, R) {
    for (var k = 1; k <= 7; k++) {
      var d = addDays(datePublication, -k);
      if (dow(d) === R.coupure_jour) return d + 'T' + R.coupure_heure;
    }
    return null;
  }
  // Coupure du classement final : tous les matchs de la saison comptent, jusqu'à la fin officielle
  // de la saison de Delta Force (dernier jour inclus) ; aucun gel avant la fin.
  function coupureFinale(saison) { return validD(saison && saison.fin) ? addDays(saison.fin, 1) + 'T00:00' : null; }
  // Vérification de fin de saison : « verification_finale_h » heures après la fin officielle.
  // Saison finie un vendredi (décision de Katana du 29/11/2026, note de conception de la cagnotte, section 7) :
  // publication le dimanche 2 jours après, à partir de « publication_finale_vendredi_heure » (18:00).
  function finVendredi(saison, R) { return !!(R && R.publication_finale_vendredi_heure && validD(saison && saison.fin) && dow(saison.fin) === 5); }
  function finVerificationFinale(saison, R) {
    var c = coupureFinale(saison);
    if (c && finVendredi(saison, R)) return addDays(saison.fin, 2) + 'T' + R.publication_finale_vendredi_heure;
    return c ? addMinutes(c, R.verification_finale_h * 60) : null;
  }
  // Publication du classement final : le premier « publication_jour » (dimanche) qui suit la fin de la vérification.
  function publicationFinale(saison, R) {
    if (finVendredi(saison, R)) return addDays(saison.fin, 2);
    var v = finVerificationFinale(saison, R);
    if (!v) return null;
    var d = v.slice(0, 10);
    if (v > d + 'T00:00') d = addDays(d, 1);
    for (var k = 0; k < 7; k++) { if (dow(d) === R.publication_jour) return d; d = addDays(d, 1); }
    return null;
  }
  function publicationsPrevues(saison, today, nb, R) {
    if (!saison || !validD(saison.premier_provisoire)) return [];
    var out = [], d = saison.premier_provisoire, guard = 0;
    while (d < today && guard++ < 500) d = addDays(d, R.periodicite_jours);
    while (out.length < nb && guard++ < 600) { if (validD(saison.fin) && d > saison.fin) break; out.push(d); d = addDays(d, R.periodicite_jours); }
    return out;
  }

  // ---------- Cagnotte (note de conception du 29/11/2026) ----------
  // 1 lot = « valeurLot » Ar (réglage cagnotte_valeur_lot) ; lots débloqués un par un dans l'ordre des 11 distinctions.
  function cagnotte(total, valeurLot) {
    var v = Number(valeurLot);
    if (!(v > 0)) throw new Error('Valeur d’un lot invalide.');
    total = Math.max(0, Math.floor(Number(total) || 0));
    var n = Math.min(CATS.length, Math.floor(total / v));
    return { total: total, valeurLot: v, lots: n, reste: total - v * n,
      items: CATS.map(function (c, i) { var requis = (i + 1) * v;
        return { key: c.key, label: c.label, prio: c.prio, requis: requis, debloque: i < n, manque: i < n ? 0 : requis - total }; }) };
  }
  // Total : montants confirmés (SMS) des dons confirmés, hors dons « hors lots » (payés après la clôture).
  function totauxCagnotte(contribs) {
    var t = { lots: 0, horsLots: 0, nb: 0 };
    (contribs || []).forEach(function (c) {
      if (!c || c.statut !== 'confirmee') return;
      var m = Number(c.montant_confirme) || 0; t.nb++;
      if (c.hors_lots) t.horsLots += m; else t.lots += m;
    });
    return t;
  }
  function montantDonValide(m, min) {
    var s = String(m === undefined || m === null ? '' : m).trim();
    return /^\d+$/.test(s) && Number(s) >= Number(min);
  }
  // Référence MVola : chiffres seulement (espaces et caractères invisibles retirés, chiffres « larges » ramenés).
  function normReference(r) { return String(r || '').normalize('NFKC').replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, ''); }
  function referenceValide(r) { return /^\d{5,30}$/.test(normReference(r)); }
  // Clôture : le vendredi à 23 h 59 (heure de Madagascar) qui précède le dimanche de publication du classement final,
  // c'est-à-dire le premier vendredi à partir de la date de fin (le jour même si la saison finit un vendredi).
  function clotureCagnotte(saison) {
    if (!validD(saison && saison.fin)) return null;
    var d = saison.fin;
    while (dow(d) !== 5) d = addDays(d, 1);
    return d + 'T23:59';
  }
  // Délai de grâce : déclaration encore acceptée jusqu'au samedi « cagnotte_grace_heure » pour un paiement fait avant la clôture.
  function finGraceCagnotte(saison, R) {
    var c = clotureCagnotte(saison);
    return c && R && R.cagnotte_grace_heure ? addDays(c.slice(0, 10), 1) + 'T' + R.cagnotte_grace_heure : null;
  }
  function paiementAvantCloture(paiement, saison) {
    var c = clotureCagnotte(saison);
    return !!(c && validDT(paiement) && paiement <= c);
  }
  // État à l'instant « t » (heure de Madagascar) : « ouverte », « grace » (après la clôture, avant samedi 12 h) ou « fermee ».
  function etatCagnotte(saison, t, R) {
    var c = clotureCagnotte(saison);
    if (!c) return 'ouverte';
    if (t <= c) return 'ouverte';
    var g = finGraceCagnotte(saison, R);
    return g && t < g ? 'grace' : 'fermee';
  }

  // ---------- Messages Participer → Administration ----------
  function b64urlEncode(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function encodeMsg(o) { return 'DFMM1.' + b64urlEncode(JSON.stringify(o)) + '.FIN'; }
  function decodeMsg(text) {
    text = String(text || '');
    var i = text.indexOf('DFMM1.');
    if (i < 0) throw new Error('Aucun code « DFMM1. » trouvé dans le texte collé.');
    var j = text.indexOf('.FIN', i + 6);
    var raw = text.slice(i + 6, j < 0 ? undefined : j).replace(/[^A-Za-z0-9_-]/g, '');
    var o = JSON.parse(b64urlDecode(raw));
    if (!o || typeof o !== 'object' || !o.t) throw new Error('Code illisible.');
    return o;
  }

  // ---------- Lecture des lignes collées (OCR, tableur ou saisie) ----------
  function nombre(s) {
    s = String(s).trim();
    if (/^-?\d{1,3}([,\s.]\d{3})+$/.test(s) && !/^-?\d+[.,]\d{1,2}$/.test(s)) s = s.replace(/[,\s.]/g, '');
    s = s.replace(',', '.');
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  }
  function parseLignes(text, factionDefaut) {
    var out = [], err = [], fac = factionDefaut || '';
    String(text || '').split(/\r?\n/).forEach(function (raw, idx) {
      var line = raw.trim();
      if (!line) return;
      var up = line.toUpperCase().replace(/[^A-Z]/g, '');
      if ((up === 'HAAVK' || up === 'GTI') && line.replace(/[^0-9]/g, '') === '') { fac = up; return; }
      var faction = fac, pseudo, nums, parts = null;
      if (line.indexOf('\t') >= 0) parts = line.split('\t');
      else if (line.indexOf(';') >= 0) parts = line.split(';');
      if (parts) {
        parts = parts.map(function (p) { return p.trim(); });
        while (parts.length && parts[parts.length - 1] === '') parts.pop();
        if (/^(HAAVK|GTI)$/i.test(parts[0])) faction = parts.shift().toUpperCase();
        pseudo = parts.shift(); nums = parts;
      } else {
        var toks = line.split(/\s+/);
        if (/^(HAAVK|GTI)$/i.test(toks[0])) faction = toks.shift().toUpperCase();
        nums = [];
        while (toks.length && nums.length < 8 && !isNaN(nombre(toks[toks.length - 1]))) nums.unshift(toks.pop());
        pseudo = toks.join(' ');
      }
      if (!pseudo || !nums || nums.length !== 8 || nums.some(function (n) { return isNaN(nombre(n)); })) {
        err.push('Ligne ' + (idx + 1) + ' ignorée : « ' + line.slice(0, 60) + ' » (attendu : pseudo puis 8 nombres).');
        return;
      }
      var l = { faction: faction, pseudo: pseudo };
      STATS.forEach(function (s, i) { l[s.k] = nombre(nums[i]); });
      out.push(l);
    });
    return { lignes: out, erreurs: err };
  }

  // ---------- Agenda du téléphone (rappels sans Internet, demande de Katana du 25/11/2026) ----------
  // Minutes entre l'heure du rappel du matin (« HH:MM », heure de Madagascar) et le début du match ; 0 si le matin est après.
  function minutesMatin(debutIso, heureMatin) {
    var loc = versLocal(debutIso), m = /^(\d{2}):(\d{2})$/.exec(String(heureMatin || ''));
    if (!loc || !m) return 0;
    return Math.max(0, Number(loc.slice(11, 13)) * 60 + Number(loc.slice(14, 16)) - (Number(m[1]) * 60 + Number(m[2])));
  }
  function icsDate(iso) { return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function icsTexte(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  // Lignes de 75 octets au plus (norme de l'agenda), suite précédée d'un espace.
  function icsPlier(ligne) {
    var out = [], cur = '', n = 0;
    Array.from(ligne).forEach(function (ch) {
      var b = unescape(encodeURIComponent(ch)).length;
      if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; }
      cur += ch; n += b;
    });
    out.push(cur);
    return out.join('\r\n ');
  }
  function heureTxt(iso) { var l = versLocal(iso); return l ? Number(l.slice(11, 13)) + ' h ' + l.slice(14, 16) : ''; }
  // Description d'une date du calendrier (jamais de code de salle).
  function agendaTexte(j, o) {
    return 'Match LEAGUE UV de l’administration · carte ' + (j.carte || '—') + ' · début à ' + heureTxt(j.debut)
      + ' · salle ouverte à ' + heureTxt(new Date(new Date(j.debut).getTime() - (Number(o.ouvertureMin) || 0) * 60000).toISOString())
      + '. Le code de la salle est sur le site (Prochains événements) : ' + (o.url || '') + '#evenements'
      + ' — Date prévue : en cas de report ou d’annulation, le site et les notifications font foi.';
  }
  // Fichier .ics des prochaines dates prévues (o : maintenant, avantMin, heureMatin, ouvertureMin, plageMin, url).
  function agendaIcs(jours, o) {
    o = o || {};
    var maint = new Date(o.maintenant || Date.now()).getTime(), lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DFMM//LEAGUE UV//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:LEAGUE UV'];
    (jours || []).filter(function (j) { return j.statut === 'prevu' && new Date(j.debut).getTime() > maint; }).forEach(function (j) {
      var avant = Number(o.avantMin) || 0, matin = minutesMatin(j.debut, o.heureMatin);
      lignes.push('BEGIN:VEVENT', 'UID:jour-' + j.id + '@dfmm-league-uv', 'DTSTAMP:' + icsDate(new Date(maint).toISOString()),
        'DTSTART:' + icsDate(j.debut), 'DTEND:' + icsDate(new Date(new Date(j.debut).getTime() + (Number(o.plageMin) || 60) * 60000).toISOString()),
        'SUMMARY:' + icsTexte('LEAGUE UV — match (carte ' + (j.carte || '—') + ')'), 'DESCRIPTION:' + icsTexte(agendaTexte(j, o)));
      if (o.url) lignes.push('URL:' + o.url + '#evenements');
      if (matin > avant) lignes.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsTexte('LEAGUE UV — match aujourd’hui à ' + heureTxt(j.debut) + ' (carte ' + (j.carte || '—') + ')'), 'TRIGGER:-PT' + matin + 'M', 'END:VALARM');
      if (avant > 0) lignes.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsTexte('LEAGUE UV — match à ' + heureTxt(j.debut) + ' (carte ' + (j.carte || '—') + ')'), 'TRIGGER:-PT' + avant + 'M', 'END:VALARM');
      lignes.push('END:VEVENT');
    });
    lignes.push('END:VCALENDAR');
    return lignes.map(icsPlier).join('\r\n') + '\r\n';
  }
  // Lien « Ajouter à Google Agenda » pour une date (rappel par défaut de l'agenda).
  function lienGoogleAgenda(j, o) {
    o = o || {};
    var fin = new Date(new Date(j.debut).getTime() + (Number(o.plageMin) || 60) * 60000).toISOString();
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('LEAGUE UV — match (carte ' + (j.carte || '—') + ')')
      + '&dates=' + icsDate(j.debut) + '/' + icsDate(fin) + '&details=' + encodeURIComponent(agendaTexte(j, o));
  }

  // ---------- Tableau des statistiques des joueurs (demande de Katana du 07/12/2026) ----------
  // Tous les joueurs des matchs validés, inscrits ou non. Inscrit : regroupé par matricule (tous ses pseudos et comptes).
  // Non inscrit ou à identifier : regroupé par pseudo exact (un pseudo changé = un autre joueur), sauf si ce pseudo
  // exact est (ou a été) celui d'un seul membre inscrit depuis : la ligne compte alors pour ce membre.
  // Lignes laissées de côté : statistiques retirées par décision, et un même membre présent plusieurs fois dans
  // un match (deux comptes, chapitre 11) sauf exception « passage ». Rien ici ne sert aux classements officiels.
  // Ligne « non inscrit » dont le pseudo exact est (ou a été) celui d'un seul membre : rattachée à ce membre ici
  // seulement (joueur inscrit après ce match, demande de Katana du 12/12/2026). La ligne du match n'est pas modifiée.
  function matParPseudo(ctx) {
    var res = {};
    Object.keys((ctx && ctx.comptes) || {}).forEach(function (id) {
      var c = ctx.comptes[id];
      if (!c || !c.matricule) return;
      [c.pseudo].concat((c.pseudos || []).map(function (p) { return p.pseudo; })).forEach(function (p) {
        p = String(p == null ? '' : p).trim();
        if (!p) return;
        if (res[p] === undefined) res[p] = c.matricule; else if (res[p] !== c.matricule) res[p] = null;
      });
    });
    return res;
  }
  function statsJoueurs(matchs, ctx) {
    var parCle = {}, liste = [], parPseudo = matParPseudo(ctx);
    (matchs || []).forEach(function (m) {
      if (m.statut !== 'Validé') return;
      var lignes = (m.lignes || []).map(function (l) {
        var pseudo = String(l.pseudo == null ? '' : l.pseudo).trim();
        var mat = l.mat || (pseudo && parPseudo[pseudo]) || '';
        return { l: l, pseudo: pseudo, mat: mat, avant: !l.mat && !!mat };
      });
      lignes.forEach(function (x) {
        var l = x.l, pseudo = x.pseudo, mat = x.mat;
        if (l.exclue_sanction) return;
        if (mat && !(m.exceptions && m.exceptions.passage) && lignes.filter(function (y) { return y.mat === mat; }).length > 1) return;
        if (!mat && !pseudo) return;
        var cle = mat ? 'M:' + mat : 'P:' + pseudo;
        var j = parCle[cle];
        if (!j) {
          var mb = mat && ctx && ctx.membres ? ctx.membres[mat] : null;
          j = parCle[cle] = { cle: cle, mat: mat, inscrit: !!mat, hc: !!(mb && mb.hc), nom_gamer: (mb && mb.nom_gamer) || '', alias: (mb && mb.alias) || '',
            pseudo: pseudo, pseudos: [], dernier: '', matchs: 0, avant: 0, total: {}, n: {} };
          STATS.forEach(function (s) { j.total[s.k] = 0; j.n[s.k] = 0; });
          liste.push(j);
        }
        j.matchs++;
        if (x.avant) j.avant++;
        if (pseudo && j.pseudos.indexOf(pseudo) < 0) j.pseudos.push(pseudo);
        var t = String(m.fin || '');
        if (pseudo && t >= j.dernier) { j.dernier = t; j.pseudo = pseudo; }
        STATS.forEach(function (s) {
          var v = l[s.k];
          if (v === '' || v === null || v === undefined || isNaN(Number(v))) return;
          j.total[s.k] += Number(v); j.n[s.k]++;
        });
      });
    });
    // Inscrit : pseudo actuel de son compte actif, même s'il a changé depuis son dernier match (règle du 22/12/2026).
    Object.keys((ctx && ctx.comptes) || {}).forEach(function (id) {
      var c = ctx.comptes[id], j = c && c.matricule ? parCle['M:' + c.matricule] : null;
      if (j && c.statut === 'actif' && c.pseudo) j.pseudo = c.pseudo;
    });
    return liste;
  }
  // Valeur d'un joueur pour une statistique : moyenne par match (mode « moyenne ») ou total ; null si jamais lue.
  function valeurStat(j, k, mode) {
    if (!j || !j.n || !j.n[k]) return null;
    return mode === 'total' ? j.total[k] : j.total[k] / j.n[k];
  }
  // Meilleurs X % de chaque statistique parmi les joueurs donnés. « Morts » : le meilleur est celui qui meurt le moins.
  // Rang = 1 + nombre de joueurs strictement meilleurs (égalité = même rang) ; dans le top si rang <= max(1, arrondi
  // au-dessus de N × X / 100), N = joueurs qui ont une valeur pour cette statistique. Renvoie { k: { cle: rang } }.
  function topStats(joueurs, pct, mode) {
    var p = Math.max(0, Math.min(100, Number(pct) || 0)), res = {};
    STATS.forEach(function (s) {
      var avec = (joueurs || []).filter(function (j) { return valeurStat(j, s.k, mode) !== null; });
      var vals = avec.map(function (j) { return valeurStat(j, s.k, mode); });
      var seuil = p > 0 ? Math.max(1, Math.ceil(avec.length * p / 100 - 1e-9)) : 0, o = {};
      avec.forEach(function (j, i) {
        var v = vals[i], rang = 1;
        vals.forEach(function (w) { if (s.k === 'morts' ? w < v - 1e-9 : w > v + 1e-9) rang++; });
        if (rang <= seuil) o[j.cle] = rang;
      });
      res[s.k] = o;
    });
    return res;
  }

  // ---------- Outil « Mon téléphone » : note et conseils (application Android, session 11, 20/12/2026) ----------
  // Méthode DFMM-SCORE-1.0-provisoire de la base DFMM HARDWARE DATABASE V1 (16_DFMM_SCORING.js, 15_DFMM_SCORING.md),
  // adaptée aux tables Supabase de la session 10 (tel_puces, tel_exigences retenues, tel_reglages).
  // Notes = estimations à partir des caractéristiques publiques, jamais des mesures. Rien n'est envoyé ni gardé.
  var TEL_CATS = ['Incompatible', 'Très limité', 'Jouable', 'Confortable', 'Excellent', 'Données insuffisantes'];
  var TEL_RANG = { 'Très limité': 1, 'Jouable': 2, 'Confortable': 3, 'Excellent': 4 };
  var TEL_API = { 21: '5.0', 22: '5.1', 23: '6.0', 24: '7.0', 25: '7.1', 26: '8.0', 27: '8.1', 28: '9', 29: '10', 30: '11', 31: '12', 32: '12L', 33: '13', 34: '14', 35: '15', 36: '16', 37: '17' };
  var TEL_ANDROID = { '5': 21, '5.0': 21, '5.1': 22, '6': 23, '6.0': 23, '7': 24, '7.0': 24, '7.1': 25, '8': 26, '8.0': 26, '8.1': 27, '9': 28, '10': 29, '11': 30, '12': 31, '13': 33, '14': 34, '15': 35, '16': 36 };
  var TEL_GENERIQUES = { QCOM: 1, MT: 1, MTK: 1, UNKNOWN: 1, QUALCOMM: 1, RANCHU: 1, GOLDFISH: 1, MEDIATEK: 1, EXYNOS: 1 };
  var TEL_BASE = /^(MT\d{4}|SM\d{4}|SDM\d{3}|MSM\d{4}|QM\d{3}|S5E\d{4}|UMS\d{3,4}|EXYNOS\d{3,4}|KIRIN\d{3,4}|GS\d{3}|T\d{3,4}|SC\d{4}|SP\d{4})/;
  // Méthode : classes de RAM, ajustement de la note du téléphone, marge du seuil « Confortable », seuil « Excellent » (choix DFMM).
  var TEL_METHODE = { version: 'DFMM-SCORE-1.0-provisoire', ram: [1, 1.5, 2, 3, 4, 6, 8, 10, 12, 16, 18, 24, 32],
    ajust: [[0, -15], [2, -10], [3, -5], [4, -3], [6, -1], [8, 0], [12, 1]], marge: 8, excellent: 75 };
  function telNum(x) { return typeof x === 'number' && isFinite(x); }
  function telCode(c) { return String(c == null ? '' : c).toUpperCase().replace(/\s+/g, ''); }
  function telBaseCode(c) { var n = telCode(c), m = TEL_BASE.exec(n); return m ? m[1] : n; }
  // Nom de puce graphique comparable : « Mali-G710 MC10 » = « Mali-G710 MP10 », « Adreno (TM) 650 » = « Adreno 650 ».
  function telGpuCle(s) { return String(s || '').toUpperCase().replace(/\(TM\)/g, '').replace(/^POWERVR ?ROGUE/, 'POWERVR').replace(/[^A-Z0-9]/g, '').replace(/M[PC](\d+)$/, 'MP$1'); }
  // Puce graphique lue sans nombre de cœurs (HUAWEI : « Mali-G76 » pour « Mali-G76 MP10 », 21/12/2026) : même famille acceptée.
  function telGpuEgal(cleBase, lue) { return cleBase === lue || (!/MP\d+$/.test(lue) && cleBase.replace(/MP\d+$/, '') === lue); }
  function telSans(a) { var o = [], s = {}; a.forEach(function (x) { if (!s[x]) { s[x] = 1; o.push(x); } }); return o; }
  function telCommun(a, b) { return a.filter(function (x) { return b.indexOf(x) >= 0; }); }
  function telClusters(s) {
    return String(s || '').split('+').map(function (p) { var m = /^(\d+)x([A-Z0-9]+)@([0-9.]+)$/.exec(p.trim()); return m ? { n: +m[1], ghz: +m[3] } : null; }).filter(Boolean);
  }
  // Prépare la base à partir des lignes des tables (ou de leur copie locale).
  function telBase(puces, exigences, reglages) {
    var p = {}, k = {}, kb = {}, ex = {};
    (puces || []).forEach(function (r) {
      var cl = telClusters(r.coeurs);
      p[r.id] = { id: r.id, nom: r.nom, note: telNum(r.note_soc) ? r.note_soc : null, gpu: r.gpu || '', gpuCle: telGpuCle(r.gpu), arm64: r.arm64 !== false,
        conf: r.confiance_note || 'D', ghz: cl.length ? Math.max.apply(null, cl.map(function (c) { return c.ghz; })) : null,
        coeurs: cl.reduce(function (s, c) { return s + c.n; }, 0) || null, nature: r.nature_note || 'estimation' };
      (r.codes || []).forEach(function (c) {
        var n = telCode(c), b = telBaseCode(n);
        (k[n] = k[n] || []).push(r.id); if ((kb[b] = kb[b] || []).indexOf(r.id) < 0) kb[b].push(r.id);
      });
    });
    (exigences || []).forEach(function (e) { if (!e.statut || e.statut === 'retenu') ex[e.type + ':' + e.niveau] = e; });
    return { puces: p, k: k, kb: kb, ex: ex, reglages: reglages || [] };
  }
  function telExigence(base, cle) { var e = base.ex[cle]; return e && e.valeur != null && e.valeur !== '' ? e.valeur : null; }
  function telClasseRam(octets) {
    if (!telNum(octets) || octets <= 0) return null;
    var g = octets / 1073741824, c = TEL_METHODE.ram;
    for (var i = 0; i < c.length; i++) if (c[i] >= g - 0.05) return c[i];
    return c[c.length - 1];
  }
  function telAjustRam(ram) { var a = null; TEL_METHODE.ajust.forEach(function (e) { if (ram >= e[0]) a = e[1]; }); return a; }
  function telNoteTel(noteSoc, ram) { return telNum(noteSoc) && telNum(ram) ? Math.max(0, Math.min(100, noteSoc + telAjustRam(ram))) : null; }
  // Seuils tirés des références officielles retenues : Jouable = puce minimum + RAM minimum ; Confortable = puce
  // recommandée + RAM recommandée − marge ; Excellent = choix DFMM (aucune référence officielle).
  function telSeuils(base) {
    var pMin = base.puces[telExigence(base, 'soc_reference:minimum')], pRec = base.puces[telExigence(base, 'soc_reference:recommended')];
    var rMin = telClasseRam(+telExigence(base, 'ram_physical:minimum') * 1073741824), rRec = telClasseRam(+telExigence(base, 'ram_physical:recommended') * 1073741824);
    var j = pMin && rMin ? telNoteTel(pMin.note, rMin) : null, c = pRec && rRec ? telNoteTel(pRec.note, rRec) : null;
    return { jouable: j == null ? 10 : j, confortable: c == null ? 52 : c - TEL_METHODE.marge, excellent: TEL_METHODE.excellent,
      socMin: pMin ? pMin.note : null, socMinNom: pMin ? pMin.nom : '', socRecNom: pRec ? pRec.nom : '' };
  }
  function telChercheCode(code, base) {
    var n = telCode(code); if (!n || TEL_GENERIQUES[n]) return [];
    var b = telBaseCode(n);
    if (base.k[n]) return n === b && base.kb[b] && base.kb[b].length > base.k[n].length ? base.kb[b].slice() : base.k[n].slice();
    var s = n.split('/')[0]; if (base.k[s]) return base.k[s].slice();
    return base.kb[b] ? base.kb[b].slice() : [];
  }
  // Identification progressive : nom exact (Android 12+), codes matériels, puce graphique, fréquence et cœurs, puce graphique seule.
  // Un code partagé n'est jamais attribué au hasard : variantes possibles, la moins puissante compte.
  function telIdentifier(d, base) {
    var cands = null, methode = null, force = 'U', remarques = [];
    function prendre(l, m, f) { if (l.length) { cands = l; methode = m; force = f; } }
    if (d.socModele && d.socModele !== 'unknown') prendre(telChercheCode(d.socModele, base), 'nom de la puce', 'A');
    [[d.hardware, 'code matériel', 'B'], [d.plateforme, 'plateforme', 'B'], [d.chipname, 'nom de puce', 'B'], [d.carte, 'carte', 'C'], [d.cpuinfo, 'Hardware', 'C']].forEach(function (e) {
      if (!e[0]) return;
      var l = telChercheCode(e[0], base); if (!l.length) return;
      if (!cands) prendre(l, e[1], e[2]);
      else { var i = telCommun(cands, l); if (i.length) cands = i; }
    });
    var gpu = telGpuCle(d.gpu || d.gpuWeb);
    if (cands && gpu) {
      var f = cands.filter(function (i) { return telGpuEgal(base.puces[i].gpuCle, gpu); });
      if (f.length) cands = f; else remarques.push('La puce graphique lue (' + (d.gpu || d.gpuWeb) + ') ne correspond à aucun processeur possible : vérification conseillée.');
    }
    var fr = (d.frequences || []).filter(function (x) { return telNum(x) && x > 0; });
    if (cands && cands.length > 1 && fr.length) {
      var obs = Math.max.apply(null, fr) / 1e6;
      var ff = cands.filter(function (i) { return base.puces[i].ghz != null && Math.abs(base.puces[i].ghz - obs) <= 0.05; });
      if (ff.length) cands = ff;
    }
    if (cands && cands.length > 1 && telNum(d.coeurs)) {
      var fc = cands.filter(function (i) { return base.puces[i].coeurs === d.coeurs; });
      if (fc.length) cands = fc;
    }
    if (!cands && gpu) {
      var g = Object.keys(base.puces).filter(function (i) { return telGpuEgal(base.puces[i].gpuCle, gpu); });
      if (g.length) { prendre(g, 'puce graphique seule (approximatif)', 'D'); remarques.push('Processeur reconnu seulement par sa puce graphique : résultat approximatif.'); }
    }
    if (!cands || !cands.length) return { statut: 'non_identifie', nom: 'Processeur non reconnu', candidats: [], methode: null, confiance: 'U', remarques: remarques };
    cands = telSans(cands);
    var memes = telSans(cands.map(function (i) { return base.puces[i].note + '|' + base.puces[i].gpuCle; })).length === 1;
    var resolu = cands.length === 1 || memes;
    var conf = [force].concat(cands.map(function (i) { return base.puces[i].conf; })).sort().pop();
    if (!resolu) conf = [conf, 'D'].sort().pop();
    var noms = cands.map(function (i) { return base.puces[i].nom; });
    return { statut: resolu ? 'identifie' : 'ambigu', nom: telSans(noms).join(' ou '), candidats: cands, methode: methode, confiance: conf, remarques: remarques };
  }
  // Évaluation complète à partir des valeurs lues par le module natif (TelephonePlugin.java).
  function telEvaluer(d, base) {
    d = d || {};
    var raisons = [];
    function aj(type, code, msg) { raisons.push({ type: type, code: code, texte: msg }); }
    var S = telSeuils(base);
    var minSdk = +telExigence(base, 'min_sdk_apk:technique') || null, abi = telExigence(base, 'abi:technique');
    var stoMin = +telExigence(base, 'storage_free:minimum') || null, ramMin = +telExigence(base, 'ram_physical:minimum') || null, ramRec = +telExigence(base, 'ram_physical:recommended') || null;
    var andMinV = telExigence(base, 'android_version:minimum'), andRecV = telExigence(base, 'android_version:recommended');
    var andMin = TEL_ANDROID[andMinV] || null, andRec = TEL_ANDROID[andRecV] || null;
    var sdk = telNum(d.sdk) ? d.sdk : null, andTxt = sdk ? 'Android ' + (TEL_API[sdk] || d.android || 'API ' + sdk) : '';
    if (d.abis && d.abis.length) {
      if (abi && d.abis.indexOf(abi) < 0) aj('bloquant', 'ABI', 'Le système du téléphone fonctionne en 32 bits (' + d.abis.join(', ') + '). Delta Force Mobile n’existe qu’en 64 bits : il ne peut pas être installé.');
    } else aj('info', 'ABI_INCONNUE', 'Architecture du système non lue : compatibilité 64 bits non vérifiée.');
    if (sdk !== null) {
      if (minSdk && sdk < minSdk) aj('bloquant', 'ANDROID', andTxt + ' est trop ancien : la version actuelle du jeu demande au moins Android ' + (TEL_API[minSdk] || minSdk) + '.');
      else if (andMin && sdk < andMin) aj('limite', 'ANDROID_MIN', andTxt + ' : en dessous du minimum officiel (Android ' + andMinV + ').');
    } else aj('info', 'ANDROID_INCONNU', 'Version d’Android non lue.');
    var ram = telClasseRam(d.ramTotale);
    if (ram === null) aj('info', 'RAM_INCONNUE', 'Mémoire vive non lue.');
    else if (ramMin && ram < ramMin) aj('limite', 'RAM_MIN', 'Mémoire vive de ' + String(ram).replace('.', ',') + ' Go : en dessous du minimum officiel de ' + ramMin + ' Go. La « RAM virtuelle » ne compte pas.');
    var stockage = false;
    if (telNum(d.stockageLibre)) {
      if (d.jeuInstalle) aj('info', 'JEU_INSTALLE', 'Delta Force Mobile est déjà installé : la place qu’il occupe n’est pas demandée en plus. Il reste ' + (d.stockageLibre / 1e9).toFixed(1).replace('.', ',') + ' Go libres pour ses mises à jour.');
      else if (stoMin && d.stockageLibre / 1e9 < stoMin) {
        stockage = true;
        aj('corrigeable', 'STOCKAGE', 'Il reste ' + (d.stockageLibre / 1e9).toFixed(1).replace('.', ',') + ' Go libres. Le jeu demande au moins ' + stoMin + ' Go libres (sans doute plus aujourd’hui) : libérez de la place, puis touchez « Relire ».');
      }
    } else aj('info', 'STOCKAGE_INCONNU', 'Espace libre non lu.');
    var id = telIdentifier(d, base);
    var notes = id.candidats.map(function (i) { return base.puces[i].note; }).filter(telNum);
    var plageSoc = notes.length ? [Math.min.apply(null, notes), Math.max.apply(null, notes)] : null;
    var plage = plageSoc && ram !== null ? [telNoteTel(plageSoc[0], ram), telNoteTel(plageSoc[1], ram)] : null;
    if (plageSoc && S.socMin != null && plageSoc[1] < S.socMin) aj('limite', 'SOC_MIN', 'Processeur moins puissant que la référence minimale officielle (' + S.socMinNom + ' ou équivalent).');
    if (id.candidats.length && id.candidats.every(function (i) { return !base.puces[i].arm64; }) && !raisons.some(function (r) { return r.code === 'ABI'; }))
      aj('bloquant', 'SOC_32BITS', 'Ce processeur ne sait pas faire tourner les applications 64 bits demandées par le jeu.');
    var cat;
    if (raisons.some(function (r) { return r.type === 'bloquant'; }) || stockage) cat = 'Incompatible';
    else if (raisons.some(function (r) { return r.type === 'limite'; })) cat = 'Très limité';
    else if (!plage) cat = 'Données insuffisantes';
    else {
      var n = plage[0];
      cat = n < S.jouable ? 'Très limité' : n < S.confortable ? 'Jouable' : n < S.excellent ? 'Confortable' : 'Excellent';
      if (sdk !== null && andRec && sdk < andRec && TEL_RANG[cat] > TEL_RANG['Jouable']) { cat = 'Jouable'; aj('info', 'ANDROID_REC', 'Android ' + andRecV + ' ou plus est recommandé officiellement : résultat limité à « Jouable ».'); }
      if (ramRec && ram < ramRec && TEL_RANG[cat] > TEL_RANG['Confortable']) { cat = 'Confortable'; aj('info', 'RAM_REC', ramRec + ' Go de mémoire vive sont recommandés officiellement : résultat limité à « Confortable ».'); }
    }
    if (id.statut === 'ambigu') aj('info', 'AMBIGU', 'Plusieurs processeurs possibles : le résultat est calculé avec le moins puissant.');
    id.remarques.forEach(function (t) { aj('info', 'IDENT', t); });
    var ordre = { fluidite: 1, equilibre: 2, qualite: 3, economie: 4 };
    var reglages = base.reglages.filter(function (r) { return r.categorie === cat; }).sort(function (a, b) { return (ordre[a.profil] || 9) - (ordre[b.profil] || 9); });
    return { categorie: cat, plage: plage, plageSoc: plageSoc, ram: ram, identification: id, raisons: raisons, reglages: reglages, seuils: S, methode: TEL_METHODE.version };
  }

  return {
    STATS: STATS, CATS: CATS, PROVINCES: PROVINCES, CARTES: CARTES, PARAMS_REQUIS: PARAMS_REQUIS,
    regles: regles, nowStr: nowStr, versLocal: versLocal, validDT: validDT, validD: validD, normDT: normDT,
    addDays: addDays, addMinutes: addMinutes, diffMinutes: diffMinutes, dow: dow,
    inPeriods: inPeriods, suspendedAt: suspendedAt, statutAffiche: statutAffiche,
    normUid: normUid, uidValide: uidValide,
    SANS_EXCEPTION: SANS_EXCEPTION, normPseudo: normPseudo, lev: lev, resoudre: resoudre, ligneCompte: ligneCompte, membresRequis: membresRequis, seuilMembres: seuilMembres,
    bornesCreneau: bornesCreneau, controlesMatch: controlesMatch, motifDepuisControles: motifDepuisControles, verifierLecture: verifierLecture, comparerLectures: comparerLectures, alertesPerformance: alertesPerformance,
    matchDansClassement: matchDansClassement, ligneDansClassement: ligneDansClassement,
    agreger: agreger, quantile: quantile, classer: classer, valeur: valeur, attribuerLots: attribuerLots, classementDepuisPublication: classementDepuisPublication,
    coupurePour: coupurePour, coupureFinale: coupureFinale, finVerificationFinale: finVerificationFinale, publicationFinale: publicationFinale,
    publicationsPrevues: publicationsPrevues,
    cagnotte: cagnotte, totauxCagnotte: totauxCagnotte, montantDonValide: montantDonValide, normReference: normReference, referenceValide: referenceValide,
    clotureCagnotte: clotureCagnotte, finGraceCagnotte: finGraceCagnotte, paiementAvantCloture: paiementAvantCloture, etatCagnotte: etatCagnotte,
    encodeMsg: encodeMsg, decodeMsg: decodeMsg, parseLignes: parseLignes, nombre: nombre,
    minutesMatin: minutesMatin, agendaIcs: agendaIcs, lienGoogleAgenda: lienGoogleAgenda,
    statsJoueurs: statsJoueurs, valeurStat: valeurStat, topStats: topStats,
    TEL_CATS: TEL_CATS, telBase: telBase, telEvaluer: telEvaluer, telIdentifier: telIdentifier, telClasseRam: telClasseRam, telNoteTel: telNoteTel, telSeuils: telSeuils
  };
})();
// Fichier .zip sans compression (les images sont déjà compressées) : [{ nom, octets }] → morceaux pour un Blob.
let CRC_TABLE = null;
L.crc32 = o => {
  if (!CRC_TABLE) CRC_TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  let c = 0xFFFFFFFF; for (let i = 0; i < o.length; i++) c = CRC_TABLE[(c ^ o[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
};
L.zip = fichiers => {
  const morceaux = [], index = []; let pos = 0;
  const entete = l => { const b = new Uint8Array(l.reduce((n, x) => n + x[0], 0)), d = new DataView(b.buffer); let p = 0; l.forEach(([t, val]) => { if (t === 2) d.setUint16(p, val, true); else d.setUint32(p, val, true); p += t; }); return b; };
  const ajoute = (l, b) => { l.push(b); return b.length; };
  fichiers.forEach(f => {
    const nom = new TextEncoder().encode(f.nom), n = f.octets.length, debut = pos;
    const commun = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 33], [4, L.crc32(f.octets)], [4, n], [4, n], [2, nom.length], [2, 0]];
    pos += ajoute(morceaux, entete([[4, 0x04034b50], ...commun])) + ajoute(morceaux, nom) + ajoute(morceaux, f.octets);
    index.push(entete([[4, 0x02014b50], [2, 20], ...commun, [2, 0], [2, 0], [2, 0], [4, 0], [4, debut]]), nom);
  });
  const taille = index.reduce((n, b) => n + b.length, 0);
  return morceaux.concat(index, [entete([[4, 0x06054b50], [2, 0], [2, 0], [2, fichiers.length], [2, fichiers.length], [4, taille], [4, pos], [2, 0]])]);
};
if (typeof module !== 'undefined') module.exports = L;

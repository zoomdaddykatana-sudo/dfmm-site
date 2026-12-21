// Imitation en mémoire des fonctions de l'équipe nationale (migration 0034), pour tests/e2e/equipe.e2e.js.
// Rôle imité (stockage du navigateur) : « faux-visiteur » (personne), « faux-membre » (membre, window.FAUX_MOI),
// « faux-cmd » avec « faux-membre » (commandant), rien (Katana, administrateur). Aucune donnée réelle.
(function () {
  const DB = window.FAUSSE_BASE;
  if (window.ETAT_EQUIPE) Object.assign(DB, window.ETAT_EQUIPE);   // état gardé par le test d'une fenêtre à l'autre
  const iso = () => new Date().toISOString();
  let seq = 5000;
  const T = k => (DB[k] = DB[k] || []);
  const role = () => localStorage.getItem('faux-visiteur') ? 'visiteur' : localStorage.getItem('faux-membre') ? (localStorage.getItem('faux-cmd') ? 'cmd' : 'membre') : 'admin';
  const moiId = () => window.FAUX_MOI || 1;
  const membreDuUid = uid => { const c = DB.comptes_jeu.find(x => x.uid === uid); const m = c && DB.membres.find(x => x.id === c.membre_id && x.statut === 'actif'); return m ? m.id : null; };
  const exiger = (ok, msg) => { if (!ok) throw new Error(msg); };
  const chiffres = () => window.FAUX_CHIFFRES || { matchs: 2, min_matchs: 5, top_pct: 25, ok_matchs: false, ok_stat: false, meilleure: { stat: 'med', nom: 'Contribution médicale', rang: 4, n: 10, top: false } };
  const controle = l => {
    exiger(Array.isArray(l) && l.length, 'Choisis au moins un joueur.');
    const n = {}; l.forEach(x => { if (x.squad) n[x.squad] = (n[x.squad] || 0) + 1; });
    exiger(Object.values(n).every(v => v <= 4), 'Une squad a plus de 4 joueurs.');
    return l.map(x => ({ joueur_id: x.joueur_id, role: x.role, squad: x.role === 'remplacant' ? null : x.squad || null }));
  };
  // Migration 0070 : rencontre telle que la renvoie equipe_rencontre_json (faction pour Katana seulement).
  const resultatDe = id => { const r = T('equipe_resultats').filter(x => x.match_id === id), v = r.filter(x => x.resultat === 'victoire').length, d = r.filter(x => x.resultat === 'defaite').length;
    return !r.some(x => x.resultat !== 'non_jouee') ? null : v > d ? 'victoire' : v < d ? 'defaite' : 'nul'; };
  // Migration 0081 : manches gardées hors du public (publiee faux) et total des manches.
  const pub = r => r.publiee !== false;
  const bilanDe = id => { const r = T('equipe_resultats').filter(x => x.match_id === id), n = k => r.filter(x => x.resultat === k).length;
    return { jouees: r.filter(x => x.resultat !== 'non_jouee').length, victoires: n('victoire'), defaites: n('defaite'), nuls: n('nul'), cachees: r.filter(x => x.resultat !== 'non_jouee' && !pub(x)).length }; };
  const manchePub = (id, n) => pub(T('equipe_resultats').find(r => r.match_id === id && r.n === n) || {});
  const rencontre = (id, adm) => ({ resultat: resultatDe(id), bilan: bilanDe(id),
    manches: T('equipe_resultats').filter(r => r.match_id === id && (adm || pub(r))).sort((a, b) => a.n - b.n).map(r => { const o = { n: r.n, carte: r.carte, joue_le: r.joue_le, resultat: r.resultat, affiche: r.affiche || null }; if (adm) { o.faction = r.faction; o.publiee = pub(r); } return o; }),
    lignes: T('equipe_participations').filter(x => x.match_id === id && (adm || manchePub(id, x.manche))).map(x => ({ manche: x.manche, joueur_id: x.joueur_id, pseudo: x.pseudo, score: x.score, elim: x.elim, morts: x.morts, assist: x.assist, med: x.med, ing: x.ing, obj: x.obj, tac: x.tac, parti: !!x.parti })) });
  window.FAUX_RPC = {
    equipe_publique: () => ({
      maintenant: iso(),
      moi: { connecte: role() !== 'visiteur', admin: role() === 'admin', commandant: role() === 'admin' || role() === 'cmd', joueur_id: null },
      joueurs: T('equipe_joueurs').filter(j => j.effectif !== false).map(j => ({ id: j.id, pseudo: j.pseudo, categories: j.categories, ancien: !!j.ancien, entree_le: j.entree_le, inscrit: !!membreDuUid(j.uid) }))
        .sort((a, b) => a.pseudo.toLowerCase().localeCompare(b.pseudo.toLowerCase())),
      matchs: T('equipe_matchs').slice().sort((a, b) => a.debut.localeCompare(b.debut)).map(m => Object.assign({}, m, {
        composition: T('equipe_compositions').filter(c => c.match_id === m.id).map(c => { const j = T('equipe_joueurs').find(x => x.id === c.joueur_id); return { joueur_id: c.joueur_id, pseudo: j ? j.pseudo : c.pseudo, role: c.role, squad: c.squad }; }),
        rencontre: m.resultats_publies_le ? rencontre(m.id, false) : null })),
      invites: T('equipe_joueurs').filter(j => j.effectif === false && T('equipe_participations').some(p => p.joueur_id === j.id && (T('equipe_matchs').find(m => m.id === p.match_id) || {}).resultats_publies_le && manchePub(p.match_id, p.manche)))
        .map(j => ({ id: j.id, pseudo: j.pseudo, inscrit: !!membreDuUid(j.uid) }))
    }),
    equipe_mes_chiffres: () => {
      const d = T('equipe_demandes').filter(x => x.membre_id === moiId()).pop();
      return { etat: 'membre', chiffres: chiffres(), demande: d ? { statut: d.statut, cree_le: d.cree_le, decidee_le: d.decidee_le || null, motif: d.motif || null } : null };
    },
    equipe_demander: () => {
      const c = chiffres(); exiger(c.ok_matchs && c.ok_stat, 'Les 2 conditions ne sont pas encore remplies.');
      const id = ++seq; T('equipe_demandes').push({ id, membre_id: moiId(), cree_le: iso(), statut: 'en_attente', matchs_valides: c.matchs, meilleure_stat: c.meilleure.stat, meilleur_rang: c.meilleure.rang, nb_joueurs: c.meilleure.n }); return id;
    },
    equipe_espace_commandants: () => {
      exiger(role() === 'admin' || role() === 'cmd', 'Réservé aux commandants.');
      return {
        demandes: T('equipe_demandes').map(d => { const m = DB.membres.find(x => x.id === d.membre_id); return { id: d.id, nom_gamer: m.nom_gamer, matricule: m.matricule, cree_le: d.cree_le, statut: d.statut, proposee_par: d.proposee_par || null, decidee_le: d.decidee_le || null, motif: d.motif || null,
          chiffres_demande: { matchs: d.matchs_valides, stat: d.meilleure_stat, nom: 'Contribution médicale', rang: d.meilleur_rang, n: d.nb_joueurs }, chiffres: d.statut === 'en_attente' || d.statut === 'proposee' ? chiffres() : null }; }),
        propositions: T('equipe_propositions').map(p => Object.assign({}, p, { moi: p.auteur === role() }))
      };
    },
    equipe_proposer_demande: p => { const d = T('equipe_demandes').find(x => x.id === p.p_demande); exiger(d && d.statut === 'en_attente', 'Demande introuvable ou déjà traitée.'); d.statut = 'proposee'; d.proposee_par = 'Faux 2'; return null; },
    equipe_enregistrer_proposition: p => {
      exiger(role() === 'admin' || role() === 'cmd', 'Réservé aux commandants.');
      const l = controle(p.p_joueurs), P = T('equipe_propositions'), x = P.find(y => y.match_id === p.p_match && y.auteur === role());
      if (x) Object.assign(x, { joueurs: l, commentaire: p.p_commentaire || null, cree_le: iso() });
      else P.push({ id: ++seq, match_id: p.p_match, auteur: role(), auteur_nom: role() === 'admin' ? 'Katana' : 'Faux 2', joueurs: l, commentaire: p.p_commentaire || null, cree_le: iso() });
      return null;
    },
    equipe_admin: () => {
      exiger(role() === 'admin', 'Réservé à l’administrateur.');
      return { joueurs: T('equipe_joueurs').map(j => ({ id: j.id, uid: j.uid || null, pseudo: j.pseudo, pseudo_lu_le: j.pseudo_lu_le || null, membre_id: j.uid ? membreDuUid(j.uid) : null,
          effectif: j.effectif !== false, ancien: !!j.ancien, nb_manches: T('equipe_participations').filter(x => x.joueur_id === j.id).length })),
        rencontres: [...new Set(T('equipe_resultats').map(r => r.match_id))].map(id => Object.assign({ match_id: id, publies_le: (T('equipe_matchs').find(m => m.id === id) || {}).resultats_publies_le || null }, rencontre(id, true))),
        commandants: T('equipe_commandants').map(c => { const m = DB.membres.find(x => x.id === c.membre_id); return { membre_id: m.id, matricule: m.matricule, nom_gamer: m.nom_gamer, statut: m.statut, nomme_le: c.nomme_le }; }),
        volsever: { max_jour: 45, jour: T('volsever_appels').length } };
    },
    // Migration 0069 : manches jouées et case « Fait partie de l'équipe ».
    equipe_enregistrer_manche: o => {
      exiger(role() === 'admin', 'Réservé à l’administrateur.');
      const p = o.p, m = o.p_match, n = o.p_manche;
      exiger(p.resultat === 'non_jouee' || (p.lignes || []).length, 'Colle d’abord les lignes de Madagascar.');
      const anc = T('equipe_resultats').find(r => r.match_id === m && r.n === n);
      DB.equipe_resultats = T('equipe_resultats').filter(r => !(r.match_id === m && r.n === n)).concat([{ match_id: m, n, carte: p.carte, joue_le: p.joue_le || null, faction: p.faction, resultat: p.resultat, publiee: anc ? pub(anc) : true, affiche: anc ? anc.affiche : null }]);
      DB.equipe_participations = T('equipe_participations').filter(r => !(r.match_id === m && r.manche === n));
      let crees = 0;
      (p.lignes || []).forEach(l => {
        let j = T('equipe_joueurs').find(x => x.pseudo === l.pseudo);
        if (!j) { j = { id: ++seq, uid: null, pseudo: l.pseudo, categories: [], ancien: false, effectif: false, entree_le: iso().slice(0, 10) }; T('equipe_joueurs').push(j); crees++; }
        T('equipe_participations').push(Object.assign({ match_id: m, manche: n, joueur_id: j.id }, l));
      });
      return { lignes: (p.lignes || []).length, fiches_creees: crees, reliees_compte: 0 };
    },
    equipe_supprimer_manche: o => { DB.equipe_resultats = T('equipe_resultats').filter(r => !(r.match_id === o.p_match && r.n === o.p_manche)); DB.equipe_participations = T('equipe_participations').filter(r => !(r.match_id === o.p_match && r.manche === o.p_manche)); return null; },
    equipe_publier_resultats: o => {
      exiger(role() === 'admin', 'Réservé à l’administrateur.'); exiger(!o.p_publier || T('equipe_resultats').some(r => r.match_id === o.p_match), 'Enregistre d’abord au moins une manche.');
      exiger(!o.p_publier || T('equipe_resultats').some(r => r.match_id === o.p_match && pub(r)), 'Coche au moins une manche à publier.');
      const m = T('equipe_matchs').find(x => x.id === o.p_match); m.resultats_publies_le = o.p_publier ? (m.resultats_publies_le || iso()) : null; return null;
    },
    equipe_publier_manche: o => {
      exiger(role() === 'admin', 'Réservé à l’administrateur.');
      const r = T('equipe_resultats').find(x => x.match_id === o.p_match && x.n === o.p_manche); exiger(r, 'Manche introuvable.'); r.publiee = o.p_publiee !== false; return null;
    },
    equipe_affiche_manche: o => {
      exiger(role() === 'admin', 'Réservé à l’administrateur.'); exiger(/^[0-9a-z-]{1,80}\.jpg$/.test(o.p_nom), 'Nom d’affiche invalide.');
      const r = T('equipe_resultats').find(x => x.match_id === o.p_match && x.n === o.p_manche); exiger(r, 'Manche introuvable.');
      const anc = r.affiche || null; r.affiche = o.p_nom; return anc !== o.p_nom ? anc : null;
    },
    equipe_derniere_victoire: () => {
      const l = T('equipe_matchs').filter(m => m.resultats_publies_le && m.statut !== 'annule' && resultatDe(m.id) === 'victoire'
        && new Date(m.resultats_publies_le).getTime() + 14 * 864e5 > Date.now()).sort((a, b) => b.debut.localeCompare(a.debut));
      const m = l[0]; if (!m) return null;
      return { id: m.id, type: m.type, adversaire: m.adversaire, debut: m.debut, publies_le: m.resultats_publies_le,
        manches: T('equipe_resultats').filter(r => r.match_id === m.id && r.resultat !== 'non_jouee' && pub(r)).sort((a, b) => a.n - b.n).map(r => ({ n: r.n, carte: r.carte, resultat: r.resultat, affiche: r.affiche || null })) };
    },
    equipe_joueur_effectif: o => { exiger(role() === 'admin', 'Réservé à l’administrateur.'); T('equipe_joueurs').find(x => x.id === o.p_id).effectif = !!o.p_effectif; return null; },
    equipe_uid_demande: p => { const d = T('equipe_demandes').find(x => x.id === p.p_demande); const c = d && DB.comptes_jeu.find(x => x.membre_id === d.membre_id); return c ? c.uid : null; },
    equipe_ajouter_joueur: p => {
      exiger(/^\d{5,25}$/.test(p.p_uid), 'UID invalide.'); exiger(!T('equipe_joueurs').some(j => j.uid === p.p_uid && !j.ancien), 'Ce joueur est déjà dans l’équipe.');
      const id = ++seq; T('equipe_joueurs').push({ id, uid: p.p_uid, pseudo: p.p_pseudo, categories: p.p_categories || [], ancien: false, entree_le: iso().slice(0, 10), pseudo_lu_le: iso() });
      if (p.p_demande) { const d = T('equipe_demandes').find(x => x.id === p.p_demande); d.statut = 'acceptee'; d.decidee_le = iso(); }
      return id;
    },
    equipe_modifier_joueur: p => { const j = T('equipe_joueurs').find(x => x.id === p.p_id); j.categories = p.p_categories; j.ancien = p.p_ancien; return null; },
    equipe_supprimer_joueur: p => { exiger(p.p_motif, 'Le motif est obligatoire.'); DB.equipe_joueurs = T('equipe_joueurs').filter(x => x.id !== p.p_id); return null; },
    equipe_refuser_demande: p => { const d = T('equipe_demandes').find(x => x.id === p.p_demande); d.statut = 'refusee'; d.motif = p.p_motif; d.decidee_le = iso(); return null; },
    equipe_nommer_commandant: p => { const m = DB.membres.find(x => x.matricule === p.p_matricule); exiger(m, 'Membre introuvable.'); T('equipe_commandants').push({ membre_id: m.id, nomme_le: iso() }); return null; },
    equipe_retirer_commandant: p => { DB.equipe_commandants = T('equipe_commandants').filter(x => x.membre_id !== p.p_membre); return null; },
    equipe_enregistrer_match: p => {
      p = p.p; exiger(p.adversaire && p.format && p.debut, 'Champs obligatoires.');
      const M = T('equipe_matchs'), v = { type: p.type, adversaire: p.adversaire, format: p.format, debut: new Date(p.debut).toISOString(), notes: p.notes, statut: p.statut || 'prevu',
        manches: (p.manches || []).map((x, i) => Object.assign({ n: i + 1 }, x)) };
      if (p.id) { Object.assign(M.find(x => x.id === p.id), v); return p.id; }
      const id = ++seq; M.push(Object.assign({ id, composition_le: null }, v)); return id;
    },
    equipe_publier_composition: p => {
      exiger(role() === 'admin', 'Réservé à l’administrateur.');
      const m = T('equipe_matchs').find(x => x.id === p.p_match); exiger(new Date(m.debut) > new Date(), 'Le match a commencé.');
      const l = controle(p.p_joueurs);
      DB.equipe_compositions = T('equipe_compositions').filter(c => c.match_id !== m.id).concat(l.map(x => ({ match_id: m.id, joueur_id: x.joueur_id, pseudo: T('equipe_joueurs').find(j => j.id === x.joueur_id).pseudo, role: x.role, squad: x.squad })));
      m.composition_le = iso(); return null;
    }
  };
  window.FAUX_INVOKE = async (nom, o) => {
    if (nom !== 'equipe-pseudos') return { data: null, error: null };
    const b = (o && o.body) || {};
    T('volsever_appels').push({ id: ++seq });
    if (b.lire_uid) return { data: b.lire_uid === '11111' ? { resultat: 'introuvable', pseudo: null } : { resultat: 'trouve', pseudo: 'NouveauJoueur' }, error: null };
    if (b.mettre_a_jour) return { data: { relus: 3, changes: 1, erreurs: 0, quota: false, restants: 0 }, error: null };
    return { data: { erreur: 'Demande inconnue.' }, error: null };
  };
})();

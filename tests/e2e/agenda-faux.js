// Imitation en mémoire des fonctions de l'agenda (migrations 0035 et 0042 : rencontres), pour tests/e2e/agenda.e2e.js.
// Rôle imité (stockage du navigateur) : « faux-visiteur » (personne), « faux-membre » (membre actif, window.FAUX_MOI),
// rien (Katana, administrateur). Chargé après equipe-faux.js : ajoute ses fonctions à window.FAUX_RPC. Aucune donnée réelle.
(function () {
  const DB = window.FAUSSE_BASE;
  if (window.ETAT_AGENDA) Object.assign(DB, window.ETAT_AGENDA);   // état gardé par le test d'une fenêtre à l'autre
  let seq = 7000;
  const T = k => (DB[k] = DB[k] || []);
  const role = () => localStorage.getItem('faux-visiteur') ? 'visiteur' : localStorage.getItem('faux-membre') ? 'membre' : 'admin';
  const moi = () => role() === 'membre' ? (window.FAUX_MOI || 1) : null;
  const exiger = (ok, msg) => { if (!ok) throw new Error(msg); };
  const evt = id => T('agenda_evenements').find(e => e.id === Number(id));
  const ouvert = e => !e.retire_le && e.inscriptions !== false && Date.now() < new Date(e.inscription_fin || e.debut).getTime();
  const membre = () => { exiger(role() === 'membre', 'Cette démarche est réservée aux membres actifs.'); return moi(); };
  const evtOuvert = id => {
    const e = evt(id); exiger(e, 'Événement introuvable.'); exiger(!e.retire_le, 'Cet événement est annulé.');
    exiger(e.inscriptions !== false, 'Cet événement n’a pas d’inscription.'); exiger(ouvert(e), 'Les inscriptions sont fermées.');
    exiger(!(e.type === 'tournoi' && T('agenda_rencontres').some(r => r.evenement_id === e.id)), 'Le tableau du tournoi est déjà fait : demandez à Katana.');
    return e;
  };
  const depart = (eid, m) => {
    const i = T('agenda_inscrits').find(x => x.evenement_id === eid && x.membre_id === m); if (!i || !i.equipe_id) return;
    const q = i.equipe_id; i.equipe_id = null;
    const reste = T('agenda_inscrits').filter(x => x.equipe_id === q);
    if (!reste.length) DB.agenda_equipes = T('agenda_equipes').filter(x => x.id !== q);
    else { const eq = T('agenda_equipes').find(x => x.id === q); if (eq.chef_id === m) eq.chef_id = reste[0].membre_id; }
  };
  const nb1 = eid => T('agenda_rencontres').filter(r => r.evenement_id === eid && r.tour === 1).length;
  const resultat = (rid, v, score) => {
    const r = T('agenda_rencontres').find(x => x.id === rid); exiger(r, 'Rencontre introuvable.');
    const ancien = r.vainqueur; r.vainqueur = v; r.score = score || null;
    let tours = 1; while (Math.pow(2, tours - 1) < nb1(r.evenement_id)) tours++;
    if (r.tour >= tours) return null;
    const o = Math.floor((r.ordre + 1) / 2);
    let s = T('agenda_rencontres').find(x => x.evenement_id === r.evenement_id && x.tour === r.tour + 1 && x.ordre === o);
    if (!s) { s = { id: ++seq, evenement_id: r.evenement_id, tour: r.tour + 1, ordre: o, equipe_a: null, equipe_b: null, vainqueur: null, score: null }; DB.agenda_rencontres.push(s); }
    s[r.ordre % 2 === 1 ? 'equipe_a' : 'equipe_b'] = v;
    if (ancien !== v && s.vainqueur === ancien) s.vainqueur = null;
    return null;
  };
  const nomM = id => { const m = DB.membres.find(x => x.id === id); return m || { nom_gamer: '?', matricule: 0 }; };
  window.FAUX_RPC = Object.assign(window.FAUX_RPC || {}, {
    agenda_public: () => {
      const m = moi(), adm = role() === 'admin', t = Date.now();
      return { maintenant: new Date().toISOString(), admin: adm, peut_participer: role() === 'membre',
        evenements: T('agenda_evenements').filter(e => new Date(e.debut).getTime() > t - 7 * 86400000 && (!e.retire_le || adm))
          .sort((a, b) => a.debut.localeCompare(b.debut)).map(e => {
            const ins = T('agenda_inscrits').filter(i => i.evenement_id === e.id), mi = ins.find(i => i.membre_id === m);
            const voitAdresse = adm || !!mi;   // adresse exacte d'une rencontre : Katana et les inscrits seulement
            return Object.assign({}, e, { inscriptions: e.inscriptions !== false, ouvert: ouvert(e), nb_inscrits: ins.length, moi_inscrit: !!mi, mon_equipe: mi ? mi.equipe_id : null,
              lieu: e.lieu || null, participation: e.participation || null, adresse: voitAdresse ? e.adresse || null : null, adresse_cachee: !!e.adresse && !voitAdresse,
              equipes: T('agenda_equipes').filter(q => q.evenement_id === e.id).map(q => ({ id: q.id, nom: q.nom, chef_moi: q.chef_id === m,
                membres: ins.filter(i => i.equipe_id === q.id).map(i => ({ nom_gamer: nomM(i.membre_id).nom_gamer, matricule: nomM(i.membre_id).matricule, chef: i.membre_id === q.chef_id })) })),
              sans_equipe: ins.filter(i => !i.equipe_id).length,
              rencontres: T('agenda_rencontres').filter(r => r.evenement_id === e.id).sort((a, b) => a.tour - b.tour || a.ordre - b.ordre)
                .map(r => ({ id: r.id, tour: r.tour, ordre: r.ordre, a: r.equipe_a, b: r.equipe_b, vainqueur: r.vainqueur, score: r.score })),
              inscrits: adm ? ins.map(i => ({ membre_id: i.membre_id, nom_gamer: nomM(i.membre_id).nom_gamer, matricule: nomM(i.membre_id).matricule, equipe_id: i.equipe_id })) : null });
          }) };
    },
    agenda_participer: p => {
      const m = membre(), e = evtOuvert(p.p_evt);
      if (p.p_oui) { exiger(e.type !== 'tournoi', 'Tournoi : inscrivez une équipe ou rejoignez-en une.');
        const deja = T('agenda_inscrits').some(i => i.evenement_id === e.id && i.membre_id === m);
        exiger(deja || !e.places || T('agenda_inscrits').filter(i => i.evenement_id === e.id).length < e.places, 'C’est complet (' + e.places + ' places).');
        if (!T('agenda_inscrits').some(i => i.evenement_id === e.id && i.membre_id === m)) DB.agenda_inscrits.push({ evenement_id: e.id, membre_id: m, equipe_id: null }); }
      else { depart(e.id, m); DB.agenda_inscrits = T('agenda_inscrits').filter(i => !(i.evenement_id === e.id && i.membre_id === m)); }
      return null;
    },
    agenda_creer_equipe: p => {
      const m = membre(), e = evtOuvert(p.p_evt), nom = String(p.p_nom || '').trim();
      exiger(e.type !== 'soiree', 'Cet événement n’a pas de squads ni d’équipes.'); exiger(nom, 'Donnez un nom.');
      exiger(!T('agenda_equipes').some(q => q.evenement_id === e.id && q.nom.toLowerCase() === nom.toLowerCase()), 'Ce nom est déjà pris pour cet événement.');
      exiger(e.type !== 'tournoi' || T('agenda_equipes').filter(q => q.evenement_id === e.id).length < e.places, 'Le tournoi est complet (' + e.places + ' équipes).');
      depart(e.id, m);
      const q = { id: ++seq, evenement_id: e.id, nom, chef_id: m }; DB.agenda_equipes.push(q);
      const i = T('agenda_inscrits').find(x => x.evenement_id === e.id && x.membre_id === m);
      if (i) i.equipe_id = q.id; else DB.agenda_inscrits.push({ evenement_id: e.id, membre_id: m, equipe_id: q.id });
      return q.id;
    },
    agenda_rejoindre_equipe: p => {
      const m = membre(), q = T('agenda_equipes').find(x => x.id === Number(p.p_equipe)); exiger(q, 'Squad ou équipe introuvable.');
      const e = evtOuvert(q.evenement_id);
      exiger(T('agenda_inscrits').filter(i => i.equipe_id === q.id).length < e.taille_equipe, '« ' + q.nom + ' » est complet (' + e.taille_equipe + ' joueurs).');
      depart(e.id, m);
      const i = T('agenda_inscrits').find(x => x.evenement_id === e.id && x.membre_id === m);
      if (i) i.equipe_id = q.id; else DB.agenda_inscrits.push({ evenement_id: e.id, membre_id: m, equipe_id: q.id });
      return null;
    },
    agenda_quitter_equipe: p => {
      const m = membre(), e = evtOuvert(p.p_evt); depart(e.id, m);
      if (e.type === 'tournoi') DB.agenda_inscrits = T('agenda_inscrits').filter(i => !(i.evenement_id === e.id && i.membre_id === m));
      return null;
    },
    agenda_retirer_inscrit: p => {
      exiger(role() === 'admin', 'Réservé à Katana.');
      depart(Number(p.p_evt), Number(p.p_membre));
      DB.agenda_inscrits = T('agenda_inscrits').filter(i => !(i.evenement_id === Number(p.p_evt) && i.membre_id === Number(p.p_membre)));
      DB.notifications.push({ id: ++seq, membre_id: Number(p.p_membre), texte: 'Katana vous a retiré' + (p.p_motif ? ' : ' + p.p_motif : '') + '.', cree_le: new Date().toISOString() });
      return null;
    },
    // Tirage imité dans l'ordre d'inscription (le vrai est au hasard) : le résultat du test est ainsi toujours le même.
    agenda_tableau_generer: p => {
      exiger(role() === 'admin', 'Réservé à Katana.');
      const eid = Number(p.p_evt), eq = T('agenda_equipes').filter(q => q.evenement_id === eid).map(q => q.id);
      exiger(eq.length >= 2, 'Il faut au moins 2 équipes.');
      DB.agenda_rencontres = T('agenda_rencontres').filter(r => r.evenement_id !== eid);
      let k = 0; for (let i = 0; i < eq.length; i += 2) DB.agenda_rencontres.push({ id: ++seq, evenement_id: eid, tour: 1, ordre: ++k, equipe_a: eq[i], equipe_b: eq[i + 1] || null, vainqueur: null, score: null });
      DB.agenda_rencontres.filter(r => r.evenement_id === eid && r.tour === 1 && !r.equipe_b).forEach(r => resultat(r.id, r.equipe_a, null));
      return k;
    },
    agenda_resultat: p => { exiger(role() === 'admin', 'Réservé à Katana.'); return resultat(Number(p.p_rencontre), p.p_vainqueur == null ? null : Number(p.p_vainqueur), p.p_score); }
  });
})();

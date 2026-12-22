// Imitation en mémoire des fonctions des discussions (migration 0037), pour tests/e2e/discussions.e2e.js.
// Rôle imité (stockage du navigateur) : « faux-visiteur » (personne), « faux-membre » (membre actif, window.FAUX_MOI),
// rien (Katana, administrateur). window.FAUX_CMD : liste des faux membres commandants ; window.FAUX_SUSPENDU : faux membre suspendu.
// Chargé après agenda-faux.js : ajoute ses fonctions à window.FAUX_RPC. Aucune donnée réelle.
(function () {
  const DB = window.FAUSSE_BASE;
  if (window.ETAT_DISC) Object.assign(DB, window.ETAT_DISC);   // état gardé par le test d'une fenêtre à l'autre
  let seq = (DB.discussions_messages || []).reduce((a, x) => Math.max(a, x.id), 9000);
  const T = k => (DB[k] = DB[k] || []);
  const role = () => localStorage.getItem('faux-visiteur') ? 'visiteur' : localStorage.getItem('faux-membre') ? 'membre' : 'admin';
  const moi = () => role() === 'membre' ? (window.FAUX_MOI || 1) : 6;   // Katana = faux membre 6
  const exiger = (ok, msg) => { if (!ok) throw new Error(msg); };
  const adm = () => role() === 'admin';
  const cmd = () => adm() || (window.FAUX_CMD || []).includes(moi());
  const jm = iso => { const d = new Date(new Date(iso).getTime() + 3 * 3600e3); return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0'); };
  const nom = id => { const m = T('membres').find(x => x.id === id); return m ? m.nom_gamer : 'Membre'; };
  // Groupes : general, league (tous) ; equipe et commandants (commandants et Katana) ; m-1 (Katana, commandants) ; e-<id> (inscrits, Katana).
  const groupes = () => {
    exiger(role() !== 'visiteur', 'permission denied for function discussions_liste');
    const l = [{ cle: 'general', titre: 'Général DFMM', categorie: 'tous', sous_titre: 'Toute la communauté' },
      { cle: 'league', titre: 'LEAGUE UV', categorie: 'tous', sous_titre: 'Joueurs de la LEAGUE UV' }];
    if (cmd()) l.push({ cle: 'equipe', titre: 'Équipe nationale', categorie: 'reserve', sous_titre: 'Joueurs de l’équipe, commandants et Katana' },
      { cle: 'commandants', titre: 'Commandants', categorie: 'reserve', sous_titre: 'Stratégie · commandants et Katana' });
    T('equipe_matchs').forEach(e => { if (cmd()) l.push({ cle: 'm-' + e.id, titre: 'DFMM contre ' + e.adversaire + ' (' + jm(e.debut) + ')', categorie: 'temporaire', sous_titre: 'Retenus, remplaçants et commandants · fermé après le match', ferme_le: new Date(new Date(e.debut).getTime() + 6 * 3600e3).toISOString(), debut: e.debut }); });
    T('agenda_evenements').forEach(e => {
      if (adm() || T('agenda_inscrits').some(i => i.evenement_id === e.id && i.membre_id === moi()))
        l.push({ cle: 'e-' + e.id, titre: e.titre + ' (' + jm(e.debut) + ')', categorie: 'temporaire', sous_titre: 'Inscrits et Katana · fermé après l’événement', ferme_le: new Date(new Date(e.debut).getTime() + 6 * 3600e3).toISOString(), debut: e.debut });
    });
    return l.map(g => Object.assign({ ferme_le: null }, g, { ferme: !!g.ferme_le && Date.now() >= new Date(g.ferme_le).getTime() }));
  };
  const ouvertes = () => { const p = T('parametres').find(x => x.cle === 'discussions_ouvertes'); return !p || p.valeur !== false; };
  const ecrire = g => !g.ferme && (adm() || (role() === 'membre' && window.FAUX_SUSPENDU !== moi() && ouvertes()));
  const msgs = cle => T('discussions_messages').filter(x => x.cle === cle);
  const vue = x => ({ id: x.id, texte: x.texte, le: x.le, nom: nom(x.membre_id), photo_profil: 'luna', matricule: null, katana: x.membre_id === 6, moi: x.membre_id === moi(), supprimer: adm() || x.membre_id === moi(), reactions: reacs(x.id) });
  // Réactions (migration 0059) : une par membre et par message, ordre fixe des sept.
  const CODES = ['rire', 'salut', 'colere', 'feu', 'biere', 'coeur', 'merci'];
  function reacs(id) {
    const r = T('discussions_reactions').filter(y => y.message_id === id);
    return CODES.map(c => { const l = r.filter(y => y.code === c); return l.length ? { c, n: l.length, moi: l.some(y => y.membre_id === moi()) } : null; }).filter(Boolean);
  }
  const lus = () => (DB.discussions_lus = DB.discussions_lus || {});
  window.FAUX_RPC = Object.assign(window.FAUX_RPC || {}, {
    // Liste des joueurs (migration 0062) : membres actifs validés ; UID seulement si uid_public.
    liste_joueurs: () => {
      exiger(role() !== 'visiteur', 'Liste réservée aux membres inscrits.');
      return T('membres').filter(m => m.statut === 'actif' && m.matricule && !m.donnees_effacees).sort((a, b) => a.matricule - b.matricule)
        .map(m => ({ matricule: m.matricule, nom: m.nom_gamer, alias: m.alias, suspendu: window.FAUX_SUSPENDU === m.id,
          comptes: T('comptes_jeu').filter(c => c.membre_id === m.id && c.statut !== 'remplace').sort((a, b) => (b.statut === 'actif') - (a.statut === 'actif'))
            .map(c => ({ pseudo: c.pseudo, actif: c.statut === 'actif', uid: m.uid_public ? c.uid : null })) }));
    },
    regler_uid_public: ({ p_public }) => {
      exiger(role() !== 'visiteur', 'Réglage réservé aux membres inscrits.');
      T('membres').find(m => m.id === moi()).uid_public = !!p_public; return !!p_public;
    },
    discussions_liste: () => {
      const l = groupes();
      return { admin: adm(), ouvertes: ouvertes(), groupes: l.map(g => {
        const m = msgs(g.cle), d = m[m.length - 1], lu = lus()[moi() + ':' + g.cle] || 0;
        return Object.assign({}, g, { ecrire: ecrire(g), non_lus: m.filter(x => x.id > lu && x.membre_id !== moi()).length,
          dernier: d ? { nom: nom(d.membre_id), texte: d.texte.slice(0, 90), le: d.le } : null });
      }) };
    },
    // Migration 0093 : même réponse, sans marquer comme lu.
    discussions_copie: p => { const k = moi() + ':' + p.p_cle, avant = lus()[k], r = window.FAUX_RPC.discussions_lire(p); if (avant === undefined) delete lus()[k]; else lus()[k] = avant; return r; },
    discussions_lire: p => {
      const g = groupes().find(x => x.cle === p.p_cle); exiger(g, 'Discussion introuvable ou réservée.');
      let m = msgs(p.p_cle);
      if (p.p_apres != null) m = m.filter(x => x.id > p.p_apres);
      let plus = false;
      if (p.p_apres == null) { if (p.p_avant != null) m = m.filter(x => x.id < p.p_avant); plus = m.length > 50; m = m.slice(-50); }
      if (m.length) lus()[moi() + ':' + p.p_cle] = Math.max(lus()[moi() + ':' + p.p_cle] || 0, m[m.length - 1].id);
      const r = {}; let depuis = null;
      if (p.p_apres != null) {
        const avant = msgs(p.p_cle).filter(x => x.id <= p.p_apres).slice(-200);
        depuis = avant.length ? avant[0].id : null;
        avant.forEach(x => { const l = reacs(x.id); if (l.length) r[x.id] = l; });
      }
      return Object.assign({}, g, { ecrire: ecrire(g), admin: adm(), messages: m.map(vue), plus_anciens: plus, maintenant: new Date().toISOString(),
        reactions: p.p_apres != null ? r : null, reactions_depuis: depuis, retraits: (DB.discussions_retraits || {})[p.p_cle] || 0 });
    },
    discussions_ecrire: p => {
      const g = groupes().find(x => x.cle === p.p_cle); exiger(g, 'Discussion introuvable ou réservée.');
      exiger(!g.ferme, 'Ce groupe est fermé : il n’accepte plus de message.');
      exiger(ecrire(g), 'Vous ne pouvez pas écrire ici pour le moment (membre actif non suspendu seulement).');
      const t = String(p.p_texte || '').trim(); exiger(t, 'Message vide.');
      const x = { id: ++seq, cle: p.p_cle, membre_id: moi(), texte: t, le: new Date().toISOString() };
      T('discussions_messages').push(x); lus()[moi() + ':' + p.p_cle] = x.id;
      return x.id;
    },
    discussions_reagir: p => {
      const x = T('discussions_messages').find(m => m.id === Number(p.p_id)); exiger(x, 'Message introuvable (déjà supprimé ?).');
      const g = groupes().find(y => y.cle === x.cle); exiger(g, 'Discussion introuvable ou réservée.');
      exiger(ecrire(g), 'Vous ne pouvez pas réagir ici pour le moment (membre actif non suspendu, groupe ouvert).');
      exiger(p.p_code == null || CODES.includes(p.p_code), 'Réaction inconnue.');
      const avant = T('discussions_reactions').find(y => y.message_id === x.id && y.membre_id === moi());
      DB.discussions_reactions = T('discussions_reactions').filter(y => y !== avant);
      if (p.p_code != null && (!avant || avant.code !== p.p_code)) DB.discussions_reactions.push({ message_id: x.id, membre_id: moi(), code: p.p_code });
      return reacs(x.id);
    },
    discussions_supprimer: p => {
      const x = T('discussions_messages').find(m => m.id === Number(p.p_id)); exiger(x, 'Message introuvable (déjà supprimé ?).');
      exiger(adm() || x.membre_id === moi(), 'Seul l’auteur du message (ou Katana) peut le supprimer.');
      DB.discussions_messages = T('discussions_messages').filter(m => m !== x);
      DB.discussions_retraits = DB.discussions_retraits || {}; DB.discussions_retraits[x.cle] = (DB.discussions_retraits[x.cle] || 0) + 1;   // migration 0096
      if (x.membre_id !== moi()) T('journal').push({ type: 'Discussions', objet: x.cle, decision: 'Message supprimé par Katana', motif: p.p_motif || null });
      return null;
    }
  });
})();

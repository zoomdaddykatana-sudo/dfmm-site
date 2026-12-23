// Imitation en mémoire de la Salle de briefing (migration 0045), pour tests/e2e/briefing.e2e.js.
// Rôle imité (stockage du navigateur) : « faux-visiteur » (personne), « faux-membre » (membre actif, window.FAUX_MOI),
// rien (Katana, administrateur et hôte). Imite aussi le direct (Supabase Realtime : window.FAUX_DIRECT(ligne) envoie une
// ligne du flux comme si un autre participant l'avait ajoutée) et la voix (faux LivekitClient, window.FAUX_VOIX).
// Chargé après faux-supabase.js. Aucune donnée réelle.
(function () {
  const DB = window.FAUSSE_BASE;
  if (window.ETAT_BR) Object.assign(DB, window.ETAT_BR);   // état gardé par le test d'une fenêtre à l'autre
  const T = k => (DB[k] = DB[k] || []);
  // Une nouvelle fenêtre doit continuer la séquence, même après la suppression des anciennes vues.
  let seq = ['briefing_flux', 'briefing_cartes', 'briefing_calques', 'briefing_plans'].reduce(
    (max, table) => T(table).reduce((n, r) => Math.max(n, r.id), max), 500);
  const role = () => localStorage.getItem('faux-visiteur') ? 'visiteur' : localStorage.getItem('faux-membre') ? 'membre' : 'admin';
  const moi = () => role() === 'membre' ? (window.FAUX_MOI || 1) : 6;   // Katana = faux membre 6
  const exiger = (ok, msg) => { if (!ok) throw new Error(msg); };
  const adm = () => role() === 'admin';
  const iso = () => new Date().toISOString();
  const nom = id => { const m = T('membres').find(x => x.id === id); return m ? m.nom_gamer : 'Membre'; };
  const roleDans = id => {
    const s = T('briefing_seances').find(x => x.id === id); if (!s) return null;
    if (adm()) return 'hote';
    if (s.statut !== 'ouverte') return null;
    const i = T('briefing_invites').find(x => x.seance_id === id && x.membre_id === moi());
    return i ? i.role : null;
  };
  const canaux = [];
  const annoncer = (table, r) => canaux.forEach(c => c.ecoutes.forEach(e => { if (e.table === table && (!e.filtre || e.filtre === 'seance_id=eq.' + r.seance_id)) setTimeout(() => e.cb({ new: JSON.parse(JSON.stringify(r)) }), 30); }));
  const diffuser = r => annoncer('briefing_flux', r);
  // Parole (migration 0104) : demandes en cours, une par spectateur. FAUX_PAROLE(m, etat) imite un autre appareil (etat nul : ligne supprimée).
  const parole = (s, m) => T('briefing_parole').find(x => x.seance_id === s && x.membre_id === m);
  const peutParler = (s, m, r) => r === 'hote' || r === 'parle' || (r === 'ecoute' && (parole(s, m) || {}).etat === 'accordee');
  const mettreParole = (s, m, etat) => {
    const l = parole(s, m);
    if (!etat) DB.briefing_parole = T('briefing_parole').filter(x => x !== l); else if (l) l.etat = etat; else T('briefing_parole').push({ seance_id: s, membre_id: m, etat });
    if (!window.FAUX_PAROLE_MUETTE) annoncer('briefing_parole', { seance_id: s });
  };
  window.FAUX_PAROLE = (m, etat) => mettreParole(1, m, etat);
  const paroles = s => { const r = roleDans(s); if (!r) return null;
    if (r === 'hote') return { role: r, parle: true, demandes: T('briefing_parole').filter(x => x.seance_id === s).map(x => ({ membre_id: x.membre_id, nom: nom(x.membre_id), etat: x.etat })) };
    return { role: r, parle: peutParler(s, moi(), r), etat: (parole(s, moi()) || {}).etat || null }; };
  // Laissez-passer imité, d'après les droits de la base.
  window.FAUX_LAISSEZ_PASSER = s => { const r = roleDans(s), S = T('briefing_seances').find(x => x.id === s);
    if (!r || S.statut !== 'ouverte') return { data: null, error: { message: 'x', context: { status: 403, json: async () => ({ erreur: 'Séance fermée ou réservée aux invités.' }) } } };
    return { data: { url: 'wss://essai.livekit.cloud', jeton: (r === 'hote' ? 'hote' : window.FAUX_VISITEUR_BR ? 'v9' : 'm' + moi()) + '|x', role: r, parle: peutParler(s, moi(), r) }, error: null }; };
  // Dessins par carte et par phase (migration 0102). Une ligne sans carte prend celles affichées dans la séance.
  const ranger = f => {
    const s = T('briefing_seances').find(x => x.id === f.seance_id);
    if (s && f.carte_id === undefined && ['trait', 'efface', 'vide', 'vue'].includes(f.type)) { f.carte_id = s.carte_id; f.calque_id = s.calque_id || null; }
    if (f.type === 'efface' && !f.cible) f.cible = Number(f.donnees.id);
    return f;
  };
  T('briefing_flux').forEach(ranger);
  const effacement = (f, v) => v.type === 'vide' && v.seance_id === f.seance_id && v.carte_id === f.carte_id && (v.donnees.portee !== 'phase' || v.calque_id === f.calque_id);
  const dernierVide = f => T('briefing_flux').filter(v => effacement(f, v)).reduce((n, v) => Math.max(n, v.id), 0);
  const visibles = (seance_id, carte_id, calque_id) => T('briefing_flux').filter(f => f.type === 'trait' && f.seance_id === seance_id && f.carte_id === carte_id && f.calque_id === calque_id
    && !T('briefing_flux').some(e => e.type === 'efface' && e.cible === f.id) && dernierVide(f) < f.id);
  window.FAUX_DIRECT = r => { ranger(Object.assign(r, { seance_id: r.seance_id || 1 })); r.id = r.id || ++seq; r.seance_id = r.seance_id || 1; T('briefing_flux').push(r); diffuser(r); return r.id; };

  const copie = x => JSON.parse(JSON.stringify(x)), admPlan = () => exiger(adm(), 'Réservé à l\'administrateur.');
  const planDe = id => { const P = T('briefing_plans').find(x => x.id === id); exiger(P, 'Plan introuvable.'); return P; };
  const carteDe = p => T('briefing_cartes').find(c => c.id === p.carte_id), nomPhase = id => (T('briefing_calques').find(k => k.id === id) || { nom: null }).nom;
  const nouveauPlan = (nom, carte_id) => { exiger(!T('briefing_plans').some(p => p.nom.toLowerCase() === nom.toLowerCase()), 'Un plan porte déjà ce nom.');
    const P = { id: ++seq, nom, carte_id, version: 1, modifie_le: iso(), phases: [] }; T('briefing_plans').push(P); return P; };
  const ecrirePlan = (P, L) => { exiger(JSON.stringify(L).length < 256 * 1024, 'Espace insuffisant pour ce plan. Réduis ses dessins.');
    L.forEach(f => { P.phases = P.phases.filter(x => x.calque !== f.calque); if (f.traits.length) P.phases.push(copie(f)); }); };
  // Enregistrement d'une phase : ancienne fonction (0046) et version protégée (0105).
  const garderCalque = p => {
      exiger(adm(), 'Réservé à l\'administrateur.'); const d = p.p_donnees || {};
      exiger(String(p.p_nom || '').trim(), 'Donne un nom à la phase (30 caractères au plus).');
      exiger((d.z || []).every(z => ['verte', 'rouge', 'grise', 'objectif'].includes(z.t) && z.p.length >= 3 && z.p.every(q => typeof q[0] === 'number' && q[0] >= -0.1 && q[0] <= 1.1 && q[1] >= -0.1 && q[1] <= 1.1)), 'Calque refusé : zone mal formée.');
      exiger([undefined, null, '', 'tfh'].includes(d.src), 'Calque refusé : source inconnue.');
      exiger((d.m || []).every(m => /^#[0-9A-Fa-f]{6}$/.test(m.c) && typeof m.x === 'number' && (['lettre', 'tfh', 'objectif', 'attaque', 'defense', 'ennemi', 'danger', 'tireur', 'vehicule', 'soin', 'apparition'].includes(m.t))), 'Calque refusé : repère mal formé.');
      exiger(!T('briefing_calques').some(k => k.carte_id === p.p_carte && k.nom.toLowerCase() === p.p_nom.trim().toLowerCase() && k.id !== p.p_id), 'Une phase porte déjà ce nom sur cette carte.');
      const donnees = { src: d.src, v: d.v, z: (d.z || []).map(z => ({ t: z.t, n: z.n || '', p: z.p })), m: (d.m || []).map(m => ({ t: m.t, i: m.i, r: m.r, c: m.c.toUpperCase(), n: m.n || '', x: m.x, y: m.y })) };
      if (p.p_id == null) { const k = { id: ++seq, carte_id: p.p_carte, nom: p.p_nom.trim(), ordre: p.p_ordre, donnees, modifie_le: 'v' + ++seq }; T('briefing_calques').push(k); return k.id; }
      const k = T('briefing_calques').find(x => x.id === p.p_id && x.carte_id === p.p_carte); exiger(k, 'Phase introuvable.');
      Object.assign(k, { nom: p.p_nom.trim(), ordre: p.p_ordre, donnees, modifie_le: 'v' + ++seq }); return k.id;
    };
  // Séances prévues (migration 0106) : heure de Madagascar reçue sans fuseau, gardée en instant.
  const prevues = () => T('briefing_seances').filter(s => s.statut === 'prevue').sort((a, b) => a.prevu_le < b.prevu_le ? -1 : 1);
  const nomCarte = s => (T('briefing_cartes').find(c => c.id === s.carte_id) || {}).nom || null, combien = (s, r) => T('briefing_invites').filter(i => i.seance_id === s.id && i.role === r).length;
  const instant = t => { exiger(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t), 'Choisis une date et une heure.'); const d = new Date(t + ':00+03:00'); exiger(d > new Date(), 'Cette heure est déjà passée. Choisis une heure à venir.'); return d.toISOString(); };
  const prevue = id => { exiger(adm(), 'Réservé à l\'administrateur.'); const s = prevues().find(x => x.id === id); exiger(s, 'Cette séance n\'est plus prévue.'); return s; };
  window.FAUX_RPC = Object.assign(window.FAUX_RPC || {}, {
    briefing_programmer: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const s = { id: Math.max(0, ...T('briefing_seances').map(x => x.id)) + 1, titre: p.p_titre, carte_id: p.p_carte, statut: 'prevue', dessin_invites: true, prevu_le: instant(p.p_quand), ouvert_le: null, ferme_le: null }; T('briefing_seances').push(s); return s.id; },
    briefing_reprogrammer: p => { prevue(p.p_seance).prevu_le = instant(p.p_quand); return null; },
    briefing_ouvrir: p => { Object.assign(prevue(p.p_seance), { statut: 'ouverte', ouvert_le: iso(), prevu_le: null }); return null; },
    briefing_annuler: p => { const s = prevue(p.p_seance); DB.briefing_seances = T('briefing_seances').filter(x => x !== s); DB.briefing_invites = T('briefing_invites').filter(i => i.seance_id !== s.id); return null; },
    briefing_liste: () => {
      exiger(role() !== 'visiteur', 'permission denied for function briefing_liste');
      if (adm()) return { admin: true, ouvert: true,
        cartes: T('briefing_cartes').map(c => Object.assign({ utilisee: T('briefing_seances').some(s => s.carte_id === c.id) }, c)),
        prevues: prevues().map(s => ({ id: s.id, titre: s.titre, prevu_le: s.prevu_le, carte: nomCarte(s), parlent: combien(s, 'parle'), ecoutent: combien(s, 'ecoute') })),
        seances: T('briefing_seances').filter(s => s.statut !== 'prevue').map(s => ({ id: s.id, titre: s.titre, statut: s.statut, ouvert_le: s.ouvert_le, ferme_le: s.ferme_le,
          carte: (T('briefing_cartes').find(c => c.id === s.carte_id) || {}).nom || null,
          parlent: T('briefing_invites').filter(i => i.seance_id === s.id && i.role === 'parle').length,
          ecoutent: T('briefing_invites').filter(i => i.seance_id === s.id && i.role === 'ecoute').length })) };
      return { admin: false, prevues: window.FAUX_VISITEUR_BR ? undefined : prevues().map(s => ({ s, i: T('briefing_invites').find(x => x.seance_id === s.id && x.membre_id === moi()) })).filter(x => x.i).map(({ s, i }) => ({ id: s.id, titre: s.titre, role: i.role, prevu_le: s.prevu_le, carte: nomCarte(s) })), seances: T('briefing_seances').filter(s => roleDans(s.id)).map(s => ({ id: s.id, titre: s.titre, role: roleDans(s.id), ouvert_le: s.ouvert_le,
        carte: (T('briefing_cartes').find(c => c.id === s.carte_id) || {}).nom || null })) };
    },
    briefing_role: p => roleDans(p.p_seance),
    briefing_paroles: p => paroles(p.p_seance),
    briefing_main: p => { exiger(roleDans(p.p_seance), 'Séance fermée ou réservée aux invités.'); exiger(roleDans(p.p_seance) === 'ecoute' && !window.FAUX_VISITEUR_BR, 'Réservé aux membres invités.');
      mettreParole(p.p_seance, moi(), p.p_lever ? (parole(p.p_seance, moi()) || {}).etat || 'demande' : null); return paroles(p.p_seance); },
    briefing_parole_decider: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const l = parole(p.p_seance, p.p_membre);
      if (p.p_decision === 'accorder') { exiger(l, 'Cette demande a été retirée.'); mettreParole(p.p_seance, p.p_membre, 'accordee'); } else mettreParole(p.p_seance, p.p_membre, null);
      return paroles(p.p_seance); },
    briefing_coupure: () => { exiger(adm(), 'Réservé à l\'administrateur.'); return !!window.FAUX_COUPURE; },
    briefing_seance: p => {
      const r = roleDans(p.p_seance); exiger(r, 'Séance fermée ou réservée aux invités.');
      const s = T('briefing_seances').find(x => x.id === p.p_seance), F = T('briefing_flux').filter(f => f.seance_id === s.id);
      const ici = { seance_id: s.id, carte_id: s.carte_id, calque_id: s.calque_id || null }, vide = dernierVide(ici);
      const dep = F.filter(f => f.type === 'carte' || (f.type === 'calque' && f.acteur != null)).reduce((a, f) => Math.max(a, f.id), vide);
      const vues = F.filter(f => f.type === 'vue' && f.carte_id === s.carte_id);
      const c = T('briefing_cartes').find(x => x.id === s.carte_id);
      return window.FAUX_SEANCE_LUE = { id: s.id, titre: s.titre, statut: s.statut, role: r, moi: moi(), dessin_invites: s.dessin_invites !== false, parole: paroles(s.id), depuis: dep, vide, place: r === 'hote' ? window.FAUX_PLACE || 0 : null,
        carte: c ? { id: c.id, nom: c.nom, fichier: c.fichier, largeur: c.largeur, hauteur: c.hauteur, icones: (T('briefing_icones').find(i => i.carte_id === c.id) || {}).donnees || null } : null,
        cartes: r === 'hote' ? T('briefing_cartes').map(x => ({ id: x.id, nom: x.nom })) : null,
        invites: T('briefing_invites').filter(i => i.seance_id === s.id).map(i => ({ membre_id: i.membre_id, nom: nom(i.membre_id), role: i.role })),
        traits: visibles(s.id, ici.carte_id, ici.calque_id).map(f => ({ id: f.id, membre_id: f.membre_id, d: f.donnees })),
        dernier: F.reduce((max, f) => Math.max(max, f.id), 0),
        vue: vues.length ? vues[vues.length - 1].donnees : null,
        calques: T('briefing_calques').filter(k => k.carte_id === s.carte_id).sort((a, b) => a.ordre - b.ordre).map(k => ({ id: k.id, nom: k.nom })),
        calque: (k => k ? { id: k.id, nom: k.nom, donnees: k.donnees } : null)(T('briefing_calques').find(k => k.id === s.calque_id && k.carte_id === s.carte_id)) };
    },
    briefing_envoyer: p => {
      const r = roleDans(p.p_seance); exiger(r, 'Séance fermée ou réservée aux invités.');
      exiger(r !== 'ecoute', 'Les spectateurs regardent seulement : pas de dessin.');
      const s = T('briefing_seances').find(x => x.id === p.p_seance);
      if (['vide', 'vue', 'carte', 'dessin', 'calque'].includes(p.p_type)) exiger(r === 'hote', 'Réservé à l\'hôte de la séance.');
      const { op = {}, ...d } = p.p_donnees || {}, acteur = r === 'hote' ? 0 : moi(), flux = T('briefing_flux').filter(f => f.seance_id === s.id);
      const deja = op.cle && flux.find(f => f.cle === op.cle && f.acteur === acteur);
      if (deja) { exiger(deja.type === p.p_type && (op.de || p.p_type !== 'trait' || JSON.stringify(deja.donnees) === JSON.stringify(d)), 'Envoi refusé : clé déjà utilisée.'); return deja.id; }
      if (r === 'parle') exiger(s.dessin_invites !== false, 'L\'hôte a retiré le droit de dessiner pour le moment.');
      let ctx = 'carte' in op ? { carte_id: op.carte, calque_id: op.calque } : { carte_id: s.carte_id, calque_id: s.calque_id || null }, auteur = moi(), donnees = d, cible = null;
      if (p.p_type === 'trait' && op.de) {
        const t = flux.find(f => f.id === op.de && f.type === 'trait'); exiger(t, 'Dessin introuvable.');
        exiger(r === 'hote' || t.membre_id === moi(), 'Tu ne peux remettre que tes propres dessins.');
        exiger(dernierVide(t) < t.id, 'Cette phase a été effacée entre-temps, dessin abandonné.');
        ctx = { carte_id: t.carte_id, calque_id: t.calque_id }; cible = t.cible || t.id; auteur = t.membre_id; donnees = t.donnees;
        exiger(!visibles(s.id, t.carte_id, t.calque_id).some(f => f.id === cible || f.cible === cible), 'Ce dessin est déjà sur la carte.');
      } else if (p.p_type === 'trait') {
        exiger(ctx.carte_id, 'Choisis d\'abord une carte.');
        exiger(['stylo', 'route', 'cercle', 'icone', 'texte'].includes(d.o) && /^#[0-9A-Fa-f]{6}$/.test(d.c || '') && Array.isArray(d.p) && d.p.length, 'Dessin refusé : forme inconnue.');
        exiger(op.vu == null || dernierVide({ seance_id: s.id, ...ctx }) <= op.vu, 'Cette phase a été effacée entre-temps, dessin abandonné.');
      }
      if (p.p_type === 'efface') {
        const t = flux.find(f => f.id === Number(d.id) && f.type === 'trait'); exiger(t && visibles(s.id, t.carte_id, t.calque_id).includes(t), 'Dessin introuvable.');
        exiger(r === 'hote' || t.membre_id === moi(), 'Tu ne peux gommer que tes propres dessins.');
        ctx = { carte_id: t.carte_id, calque_id: t.calque_id }; cible = t.id;
      }
      if (p.p_type === 'vue') { if (ctx.carte_id !== s.carte_id) return null; DB.briefing_flux = T('briefing_flux').filter(f => !(f.seance_id === s.id && f.type === 'vue')); }
      if (p.p_type === 'carte') { s.carte_id = d.carte_id; s.calque_id = null; }
      if (p.p_type === 'calque') { exiger(d.calque_id == null || T('briefing_calques').some(k => k.id === d.calque_id && k.carte_id === s.carte_id), 'Phase introuvable pour cette carte.'); s.calque_id = d.calque_id == null ? null : d.calque_id; }
      if (p.p_type === 'dessin') s.dessin_invites = !!d.invites;
      const l = { id: ++seq, seance_id: s.id, membre_id: auteur, type: p.p_type, donnees, ...ctx, acteur, cle: op.cle || null, cible, cree_le: iso() };
      T('briefing_flux').push(l); if (!window.FAUX_SANS_ECHO) diffuser(l);
      return l.id;
    },
    briefing_carte_ajouter: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const c = { id: ++seq, nom: p.p_nom, fichier: p.p_fichier, largeur: p.p_largeur, hauteur: p.p_hauteur }; T('briefing_cartes').push(c); return c.id; },
    briefing_carte_supprimer: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const c = T('briefing_cartes').find(x => x.id === p.p_carte); exiger(c, 'Carte introuvable.');
      exiger(!T('briefing_seances').some(s => s.carte_id === c.id && s.statut === 'ouverte'), 'Carte affichée dans une séance ouverte : change de carte ou ferme la séance d\'abord.');
      DB.briefing_cartes = T('briefing_cartes').filter(x => x !== c); return c.fichier; },
    briefing_calques: p => { exiger(adm(), 'Réservé à l\'administrateur.'); return T('briefing_calques').filter(k => k.carte_id === p.p_carte).sort((a, b) => a.ordre - b.ordre).map(k => JSON.parse(JSON.stringify(k))); },
    briefing_calque_enregistrer: garderCalque,
    briefing_calque_garder: p => {
      exiger(adm(), 'Réservé à l\'administrateur.');
      if (p.p_id != null) { const k = T('briefing_calques').find(x => x.id === p.p_id); exiger(k, 'Phase introuvable, elle a été supprimée sur un autre appareil.');
        exiger((k.modifie_le ?? null) === (p.p_version ?? null), 'Une autre version de cette phase existe, enregistrée sur un autre appareil.'); }
      const id = garderCalque(p); return { id, modifie_le: T('briefing_calques').find(k => k.id === id).modifie_le };
    },
    briefing_calque_usages: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const k = T('briefing_calques').find(x => x.id === p.p_id); exiger(k, 'Phase introuvable.');
      return { ouvertes: T('briefing_seances').filter(s => s.statut === 'ouverte' && (s.calque_id === k.id || visibles(s.id, k.carte_id, k.id).length)).map(s => s.titre),
        fermees: T('briefing_seances').filter(s => s.statut === 'fermee' && s.calque_id === k.id).length,
        plans: T('briefing_plans').filter(x => x.phases.some(f => f.calque === k.id)).map(x => x.nom) }; },
    briefing_icones: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const i = T('briefing_icones').find(x => x.carte_id === p.p_carte);
      return i ? JSON.parse(JSON.stringify({ version: i.version, donnees: i.donnees })) : { version: 0, donnees: { a: [], r: [] } }; },
    briefing_icones_enregistrer: p => { exiger(adm(), 'Réservé à l\'administrateur.'); let i = T('briefing_icones').find(x => x.carte_id === p.p_carte);
      exiger((i ? i.version : 0) === p.p_version, 'Les icônes de cette carte ont changé sur un autre appareil. Rouvre la page avant d\'enregistrer.');
      exiger(p.p_donnees.a.every(x => /^[a-z0-9_]{1,40}$/.test(x.t) && x.x >= 0 && x.x <= 1 && x.y >= 0 && x.y <= 1 && x.r >= 0 && x.r <= 360 && x.p.length), 'Icône refusée, mal formée.');
      if (!i) T('briefing_icones').push(i = { carte_id: p.p_carte, version: 0 });
      i.version++; i.donnees = JSON.parse(JSON.stringify(p.p_donnees));
      T('briefing_seances').filter(s => s.carte_id === p.p_carte && s.statut === 'ouverte').forEach(s => window.FAUX_DIRECT({ seance_id: s.id, type: 'calque', donnees: { calque_id: s.calque_id } }));
      return i.version; },
    // ----- Plans privés (migration 0103) -----
    briefing_plans: () => { admPlan(); return { max: 20, max_ko: 256, plans: T('briefing_plans').map(p => ({ id: p.id, nom: p.nom, version: p.version, modifie_le: p.modifie_le, carte_id: p.carte_id, carte: carteDe(p).nom,
      octets: JSON.stringify(p.phases).length, phases: p.phases.map(f => ({ calque: f.calque, nom: nomPhase(f.calque), n: f.traits.length })) })).reverse() }; },
    briefing_plan: p => { admPlan(); const P = planDe(p.p_plan); return copie({ id: P.id, nom: P.nom, version: P.version, max_ko: 256, carte: { ...carteDe(P), icones: null }, calques: T('briefing_calques').filter(k => k.carte_id === P.carte_id).sort((a, b) => a.ordre - b.ordre), phases: P.phases }); },
    briefing_plan_creer: p => { admPlan(); const P = nouveauPlan(p.p_nom, p.p_carte); ecrirePlan(P, p.p_phases); return P.id; },
    briefing_plan_enregistrer: p => { admPlan(); const P = planDe(p.p_plan); exiger(P.version === p.p_version, 'Ce plan a changé sur un autre appareil.'); ecrirePlan(P, p.p_phases); P.nom = p.p_nom; return ++P.version; },
    briefing_plan_dupliquer: p => { admPlan(); const S = planDe(p.p_plan), P = nouveauPlan(p.p_nom, S.carte_id); P.phases = copie(S.phases); return P.id; },
    briefing_plan_supprimer: p => { admPlan(); planDe(p.p_plan); DB.briefing_plans = T('briefing_plans').filter(x => x.id !== p.p_plan); return null; },
    briefing_dessins: p => { admPlan(); const s = T('briefing_seances').find(x => x.id === p.p_seance);
      return T('briefing_cartes').map(c => ({ carte_id: c.id, carte: c.nom, affichee: c.id === s.carte_id, phases: [{ id: null, nom: null }].concat(T('briefing_calques').filter(k => k.carte_id === c.id)).map(k => {
        const L = visibles(s.id, c.id, k.id); return { calque: k.id, nom: k.nom, n: L.filter(f => f.membre_id === 6).length, autres: L.filter(f => f.membre_id !== 6).length }; }) }))
        .filter(c => c.affichee || c.phases.some(f => f.n)).sort((a, b) => b.affichee - a.affichee); },
    briefing_plan_garder: p => { admPlan(); const L = p.p_phases.map(calque => ({ calque, traits: visibles(p.p_seance, p.p_carte, calque).filter(f => f.membre_id === 6).map(f => f.donnees) }));
      if (p.p_plan == null) { exiger(L.some(f => f.traits.length), 'Aucun de tes dessins dans ces phases.'); const P = nouveauPlan(p.p_nom, p.p_carte); ecrirePlan(P, L); return P.id; }
      const P = planDe(p.p_plan); exiger(P.version === p.p_version, 'Ce plan a changé sur un autre appareil.');
      exiger(p.p_vider || !L.some(f => !f.traits.length && P.phases.some(x => x.calque === f.calque)), 'Confirme d\'abord les phases du plan qui seront vidées.');
      ecrirePlan(P, L); P.version++; return P.id; },
    briefing_plan_montrer: p => { admPlan(); const s = T('briefing_seances').find(x => x.id === p.p_seance), P = planDe(p.p_plan);
      exiger(s.statut === 'ouverte', 'Séance fermée.'); exiger(P.carte_id === s.carte_id, 'Affiche d\'abord la carte de ce plan.');
      const f = P.phases.find(x => x.calque === p.p_calque); exiger(f, 'Cette phase du plan est vide.');
      const avant = visibles(s.id, s.carte_id, p.p_calque).filter(x => x.membre_id === 6), pareil = JSON.stringify(avant.map(x => x.donnees)) === JSON.stringify(f.traits);
      exiger(pareil || !avant.length || avant.length === p.p_remplacer, 'Tes dessins de cette phase ont changé, confirme de nouveau.');
      const ligne = (type, donnees, cible) => { const l = { id: ++seq, seance_id: s.id, membre_id: 6, type, donnees: copie(donnees), carte_id: s.carte_id, calque_id: p.p_calque, acteur: 0, cible: cible || null }; T('briefing_flux').push(l); if (!window.FAUX_SANS_ECHO) diffuser(l); };
      if ((s.calque_id || null) !== p.p_calque) { s.calque_id = p.p_calque; ligne('calque', { calque_id: p.p_calque }); }
      if (pareil) return { montres: 0, deja: true };
      avant.forEach(x => ligne('efface', { id: x.id }, x.id)); f.traits.forEach(d => ligne('trait', d));
      ligne('plan', { total: visibles(s.id, s.carte_id, p.p_calque).length });
      return { montres: f.traits.length, remplaces: avant.length, deja: false }; },
    briefing_calque_supprimer: p => { exiger(adm(), 'Réservé à l\'administrateur.'); exiger(T('briefing_calques').some(k => k.id === p.p_id), 'Phase introuvable.');
      DB.briefing_calques = T('briefing_calques').filter(k => k.id !== p.p_id); T('briefing_seances').forEach(s => { if (s.calque_id === p.p_id) s.calque_id = null; }); return null; },
    briefing_creer: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const s = { id: T('briefing_seances').length + 1, titre: p.p_titre, carte_id: p.p_carte, statut: 'ouverte', dessin_invites: true, ouvert_le: iso(), ferme_le: null }; T('briefing_seances').push(s); return s.id; },
    briefing_membres: () => { exiger(adm(), 'Réservé à l\'administrateur.'); return T('membres').filter(m => m.statut === 'actif').map(m => ({ id: m.id, nom: m.nom_gamer, matricule: m.matricule })); },
    briefing_inviter: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const i = T('briefing_invites').find(x => x.seance_id === p.p_seance && x.membre_id === p.p_membre);
      exiger(i || T('briefing_invites').filter(x => x.seance_id === p.p_seance).length < (window.FAUX_INVITES_MAX || 20), 'Nombre maximal d\'invités atteint pour cette séance.');
      exiger(!(window.FAUX_REFUS_INVITE || []).includes(p.p_membre), 'Seuls les membres actifs peuvent être invités.');
      if (i) { if (i.role !== p.p_role) mettreParole(p.p_seance, p.p_membre, null); i.role = p.p_role; } else { T('briefing_invites').push({ seance_id: p.p_seance, membre_id: p.p_membre, role: p.p_role }); T('notifications').push({ id: ++seq, membre_id: p.p_membre, texte: 'Katana t’invite à la séance de briefing', cree_le: iso(), lu: false }); }
      return null; },
    briefing_retirer: p => { exiger(adm(), 'Réservé à l\'administrateur.'); DB.briefing_invites = T('briefing_invites').filter(x => !(x.seance_id === p.p_seance && x.membre_id === p.p_membre)); return null; },
    briefing_fermer: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const s = T('briefing_seances').find(x => x.id === p.p_seance); exiger(s && s.statut === 'ouverte', 'Séance introuvable ou déjà fermée.');
      s.statut = 'fermee'; s.ferme_le = iso(); DB.briefing_flux = T('briefing_flux').filter(f => f.seance_id !== s.id); DB.briefing_parole = T('briefing_parole').filter(x => x.seance_id !== s.id); return null; },
    briefing_rouvrir: p => { exiger(adm(), 'Réservé à l\'administrateur.'); const s = T('briefing_seances').find(x => x.id === p.p_seance); s.statut = 'ouverte'; s.ferme_le = null; return null; },
    briefing_supprimer: p => { exiger(adm(), 'Réservé à l\'administrateur.'); DB.briefing_seances = T('briefing_seances').filter(x => x.id !== p.p_seance); return null; }
  });

  // Carte d'essai dessinée à la volée (quadrillage vert et rouge) à la place de l'image du stockage.
  const cv = document.createElement('canvas'); cv.width = 800; cv.height = 600;
  const x = cv.getContext('2d'); x.fillStyle = '#2b3a2f'; x.fillRect(0, 0, 800, 600); x.strokeStyle = '#4f6b55'; x.lineWidth = 2;
  for (let i = 0; i <= 800; i += 50) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 600); x.stroke(); }
  for (let j = 0; j <= 600; j += 50) { x.beginPath(); x.moveTo(0, j); x.lineTo(800, j); x.stroke(); }
  x.fillStyle = '#c9b46b'; x.font = 'bold 40px sans-serif'; x.fillText('CARTE D’ESSAI', 250, 310);
  const CARTE = cv.toDataURL('image/png');
  const client = window.supabase.createClient();
  // Déclencher manuellement les contrôles de 45 secondes et simuler une réponse lente.
  const intervalle = window.setInterval;
  window.setInterval = (fn, ms, ...args) => {
    if (ms === 45000) window.FAUX_TOUR = fn;
    if (ms === 40000) window.FAUX_VEILLE = fn;   // droits de la voix, hors de la salle
    return intervalle(fn, ms, ...args);
  };
  const rpc = client.rpc.bind(client);
  client.rpc = async (nom, params) => {
    // FAUX_PERTE : « avant » (l'envoi n'arrive pas), « apres » (il arrive, sa réponse se perd) ; FAUX_ENVOI retient l'envoi.
    // FAUX_PERTE_RPC : même chose pour une autre fonction (plans).
    const envoi = nom === (window.FAUX_PERTE_RPC || 'briefing_envoyer');
    if (envoi && window.FAUX_ENVOI) await window.FAUX_ENVOI;
    if (envoi && window.FAUX_PERTE === 'avant') return { data: null, error: { message: 'TypeError: Failed to fetch' } };
    const r = await rpc(nom, params);
    if (envoi && window.FAUX_PERTE === 'apres') return { data: null, error: { message: 'TypeError: Failed to fetch' } };
    if (nom === 'briefing_seance' && window.FAUX_RETARD) await window.FAUX_RETARD;
    return r;
  };
  const from0 = client.storage.from;
  client.storage.from = d => { const o = from0(d); if (d === 'briefing-cartes') {
    const upload = o.upload;
    o.upload = (nom, f, options) => { window.FAUX_CACHE_CARTE = options.cacheControl; return upload(nom, f, options); };
    o.getPublicUrl = () => ({ data: { publicUrl: CARTE } });
  } return o; };
  client.channel = nomCanal => {
    const c = { nom: nomCanal, ecoutes: [] };
    return { on(type, opt, cb) { c.ecoutes.push({ table: opt && opt.table, filtre: opt && opt.filter, cb }); if (!canaux.includes(c)) canaux.push(c); return this; }, subscribe(f) { c.statut = f; setTimeout(() => f && f('SUBSCRIBED'), 20); c.objet = this; return this; }, _c: c };
  };
  client.removeChannel = ch => { const i = canaux.indexOf(ch && ch._c); if (i >= 0) canaux.splice(i, 1); return Promise.resolve('ok'); };
  window.FAUX_STATUT = st => canaux.forEach(c => c.statut(st));
  window.FAUX_NB_CANAUX = () => canaux.length;

  // Faux LiveKit : salon vocal imité (personne d'autre ; window.FAUX_VOIX garde les appels).
  const V = window.FAUX_VOIX = { appels: [], micro: false, connecte: false };
  class Room {
    constructor(options) {
      V.options = options; V.salon = this; V.events = this.h = {}; this.canPlaybackAudio = true; this.remoteParticipants = new Map();
      let piste;
      this.localParticipant = {
        identity: '', connectionQuality: 'good',
        get isMicrophoneEnabled() { return V.micro; },
        getTrackPublication: source => source === 'microphone' && piste ? { track: piste } : undefined,
        setMicrophoneEnabled: async (on, capture, profil) => {
          if (on && window.FAUX_MICRO_REFUS) throw Object.assign(new Error('Permission denied'), { name: window.FAUX_MICRO_REFUS });
          if (on && !piste) {
            V.octets = 250000;
            piste = {
              stop() { V.micro = false; },
              getRTCStatsReport: async () => [
                { id: 'a', type: 'outbound-rtp', kind: 'audio', bytesSent: V.octets, headerBytesSent: 12000, packetsSent: 1000 },
                { id: 'b', type: 'remote-inbound-rtp', bytesReceived: 999999 }
              ]
            };
            V.debit = profil.audioPreset.maxBitrate;
          }
          if (piste) piste.isMuted = !on;
          V.micro = on; V.appels.push('micro:' + on);
        },
        unpublishTrack: async t => {
          if (!t.isMuted) throw new Error('micro encore ouvert');
          piste = null;
        },
        republishAllTracks: async (profil, relancer) => {
          if (relancer !== false || !V.micro || V.refus) throw new Error('publication refusée');
          V.debit = profil.audioPreset.maxBitrate;
        }
      };
    }
    on(ev, f) { this.h[ev] = f; return this; }
    async connect(url, jeton) { V.appels.push('connect:' + url); V.connecte = true; this.localParticipant.identity = jeton.split('|')[0]; this.remoteParticipants.set('m2', { identity: 'm2' }); }
    exclure(raison) { V.connecte = false; V.micro = false; V.appels.push('exclu:' + raison); this.h.Disconnected(raison); }   // retiré par le serveur
    async startAudio() { V.appels.push('startAudio'); }
    disconnect() { V.connecte = false; V.micro = false; V.appels.push('disconnect'); if (this.h.Disconnected) this.h.Disconnected(); }
  }
  window.LivekitClient = { Room, DisconnectReason: { DUPLICATE_IDENTITY: 2, PARTICIPANT_REMOVED: 4, ROOM_DELETED: 5 }, Track: { Source: { Microphone: 'microphone' } }, RoomEvent: { TrackSubscribed: 'TrackSubscribed', TrackUnsubscribed: 'TrackUnsubscribed', ActiveSpeakersChanged: 'ActiveSpeakersChanged',
    ParticipantConnected: 'ParticipantConnected', ParticipantDisconnected: 'ParticipantDisconnected', AudioPlaybackStatusChanged: 'AudioPlaybackStatusChanged', Disconnected: 'Disconnected' } };
})();

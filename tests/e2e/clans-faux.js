// Fiches en mémoire, aucun échange avec Supabase.
(() => {
  const gestion = ['chef', 'vice_chef'].includes(window.FAUX_ROLE);
  const clan = { id: 71, nom: 'Clan test', chef: 'Chef fictif', etat: gestion ? (window.FAUX_ROLE === 'chef' ? 'chef' : 'membre') : null,
    gestion, modes: { guerre: 'non_pratique', extraction: 'non_pratique', detonation: 'non_pratique' }, liens: [], recrutement_ouvert: true };
  const role = window.FAUX_ROLE;
  const joueurs = ['chef','vice_chef','capitaine','affilie','recrue'].map((r,i) =>
    ({ id: i+1, nom: 'Test ' + (i+1), matricule: 99731+i, role: r, fondateur: r === 'affilie' }));
  const moi = joueurs.find(j => j.role === role)?.id || 10;
  if (moi !== 10 && role !== 'chef') clan.etat = 'membre';
  const demande = { id: 7, auteur: 1, demandeur: 'Test 1', cible: 2, sujet: 'bannissement', motif: 'Motif fictif' };
  const effectif = { joueurs, moi, relai: 'chef', pouvoir: role === 'chef', essai: 'Deux semaines',
    demandes: ['admin','vice_chef'].includes(role) ? [demande] : [] };
  window.FAUX_RPC = {
    effectif_clan: () => effectif,
    direction_clan: p => {
      window.DECISION_TEST = p;
      if (p.p_action === 'capitaine') joueurs.find(j => j.id === p.p_joueur).role = p.p_action;
    },
    mes_clans: () => [clan],
    gerer_clan: p => { if (p.p_action === 'demander') clan.etat = 'demande'; },
    fiche_clan: () => clan,
    tags_clans: () => [{ id: 72, tag: 'ABC' }],
    modifier_clan: p => {
      if (!gestion) throw new Error('Accès refusé');
      Object.assign(clan, p.p_fiche);
    }
  };
  const client = window.supabase.createClient(), stockage = client.storage.from;
  let logo;
  client.storage.from = dossier => {
    const s = stockage(dossier), envoyer = s.upload;
    if (dossier === 'clans') s.getPublicUrl = () => ({ data: { publicUrl: logo } });
    s.upload = async (nom, blob) => {
      const img = await createImageBitmap(blob);
      window.LOGO_TEST = [dossier, blob.type, img.width, img.height];
      logo = URL.createObjectURL(blob);
      img.close();
      return envoyer(nom, blob);
    };
    return s;
  };
})();

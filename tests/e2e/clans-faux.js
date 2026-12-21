// Fiches en mémoire, aucun échange avec Supabase.
(() => {
  const gestion = ['chef', 'vice_chef'].includes(window.FAUX_ROLE);
  const clan = { id: 71, nom: 'Clan test', chef: 'Chef fictif', etat: gestion ? (window.FAUX_ROLE === 'chef' ? 'chef' : 'membre') : null,
    gestion, modes: { guerre: 'non_pratique', extraction: 'non_pratique', detonation: 'non_pratique' }, liens: [], recrutement_ouvert: true };
  window.FAUX_RPC = {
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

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
  const inscrits = Array.from({ length:12 }, (_,i) => ({ id: i+2, nom:'Essai '+(i+2), matricule:99402+i }));
  const dossier = { id:74, nom:'Clan fictif', tag:'CF', logo:'74/essai.webp', chef:'Essai 2', demandeur:2,
    etat:'collecte', minimum:8, echeance:'2026-12-06T12:00:00Z', fiche:clan };
  const demandes = role === 'admin' ? [{ ...dossier, exception:true, joueurs:inscrits.slice(0,7).map(j => ({ ...j, reponse:'oui' })) },
    { ...dossier, id:75, etat:'examen', joueurs:inscrits.slice(0,8).map(j => ({ ...j, reponse:'oui' })) },
    { ...dossier, id:77, etat:'examen', joueurs:inscrits.slice(0,8).map(j => ({ ...j, reponse:'oui' })) }] : [];
  const dossiers = role === 'affilie' ? [{ ...dossier, demandeur:1, etat:'expire', joueurs:[] }] : role === 'membre' ? [{ ...dossier, fondateur:true }, { ...dossier, id:75, etat:'valide' }] : [];
  window.FAUX_RPC = {
    mes_dossiers_clan: p => ({ moi:1, libre:role==='membre', dossiers:p.p_admin ? demandes : dossiers }),
    chercher_creation_clan: p => inscrits.filter(j => j.nom.includes(p.p_texte) || String(j.matricule) === p.p_texte),
    creation_clan: p => {
      window.CREATION_TEST = p;
      if (p.p_action === 'preparer') return 76;
      if (p.p_action === 'deposer') {
        const joueurs = p.p_data.joueurs.map((j,i) => ({ ...inscrits.find(x => x.id===j.id), ...j,
          reponse:i===1 ? 'non' : i===2 ? 'attente' : 'oui' }));
        Object.assign(joueurs[0], { nom:'Test', matricule:99711 });
        dossiers.push({ ...dossier, ...p.p_data.fiche, id:76, demandeur:1, chef:'Test', joueurs });
      } else if (p.p_action === 'remplacer') {
        const j = p.p_data.joueurs[0];
        Object.assign(dossiers[0].joueurs.find(x => x.id===p.p_data.ancien), j, { reponse:'attente' });
      } else {
        const liste = ['oui','non'].includes(p.p_action) ? dossiers : demandes;
        liste.splice(liste.findIndex(d => d.id===p.p_id),1);
      }
      return p.p_id;
    },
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
  let logo = '/icons/icone-192.png';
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

// Fiches en mémoire, aucun échange avec Supabase.
(() => {
  const gestion = ['chef', 'vice_chef'].includes(window.FAUX_ROLE);
  const clan = { id: 71, nom: 'Clan test', chef: 'Chef fictif', etat: gestion ? (window.FAUX_ROLE === 'chef' ? 'chef' : 'membre') : null,
    gestion, modes: { guerre: 'non_pratique', extraction: 'non_pratique', detonation: 'non_pratique' }, liens: [], recrutement_ouvert: true };
  const role = window.FAUX_ROLE;
  clan.responsables = [{ nom:'Chef fictif', role:'chef' }, { nom:'Vice fictif', role:'vice_chef' }];   // migration 0090
  clan.couleur = 'acier';
  const extreme = window.FAUX_MIEN;   // étape 4 : clan du joueur avec les textes et logos les plus difficiles
  const joueurs = ['chef','vice_chef','capitaine','affilie','recrue'].map((r,i) =>
    ({ periode:100+i, id: i+1, nom: extreme?.joueur || 'Test ' + (i+1), matricule: 99731+i, role: r, fondateur: r === 'affilie' }));
  const moi = joueurs.find(j => j.role === role)?.id || 10;
  if (moi !== 10 && role !== 'chef') clan.etat = 'membre';
  if (clan.etat) Object.assign(clan,{ periode:99+moi, depart:role!=='chef', suspendu:role==='capitaine' });
  const demande = { id: 7, auteur: 1, demandeur: 'Test 1', cible: 2, sujet: 'bannissement', motif: 'Motif fictif' };
  const effectif = { joueurs, moi, relai: 'chef', pouvoir: role === 'chef', essai: 'Deux semaines',
    bans: gestion ? [{ id:90,nom:'Essai 12',echeance:'2026-12-08T11:00:00Z',levable:true },{ id:91,nom:'Essai 13',echeance:null,par_admin:true,levable:false }] : null,
    sorties: gestion ? [{ nom:'Essai 12',type:'bannissement',fin:'2026-11-08T11:00:00Z',motif:'Motif fictif' }] : null,
    demandes: ['admin','vice_chef'].includes(role) ? [demande] : [] };
  const inscrits = Array.from({ length:12 }, (_,i) => ({ id: i+2, nom:'Essai '+(i+2), matricule:99402+i }));
  const dossier = { id:74, nom:'Clan fictif', tag:'CF', logo:'74/essai.webp', chef:'Essai 2', demandeur:2,
    etat:'collecte', minimum:8, echeance:'2026-12-06T12:00:00Z', fiche:clan };
  const demandes = role === 'admin' ? [{ ...dossier, exception:true, joueurs:inscrits.slice(0,7).map(j => ({ ...j, reponse:'oui' })) },
    { ...dossier, id:75, etat:'examen', joueurs:inscrits.slice(0,8).map(j => ({ ...j, reponse:'oui' })) },
    { ...dossier, id:77, etat:'examen', joueurs:inscrits.slice(0,8).map(j => ({ ...j, reponse:'oui' })) },
    { ...dossier, id:79, etat:'examen', joueurs:inscrits.slice(0,8).map(j => ({ ...j, reponse:'oui' })) }] : [];
  const dossiers = role === 'affilie' ? [{ ...dossier, demandeur:1, etat:'expire', joueurs:[] }] : role === 'membre' ? [{ ...dossier, fondateur:true }, { ...dossier, id:75, etat:'valide' }, { ...dossier, id:78, etat:'examen', reponse:'oui' }] : [];
  const exemple = { clan:'Clan test', clan_id:71, type:'candidature', nom:'Essai 3', matricule:99403,
    statut:'attente', cree_le:'2026-11-21T13:00:00Z', expire_le:'2026-12-05T13:00:00Z' };
  const invitation = { ...exemple, type:'invitation', message:'Bienvenue dans notre équipe !' };
  const suivi = { refus:false, demandes:gestion ? [
    { ...exemple, id:11, parcours:[{ clan:'Équipe fictive', role:'capitaine', fin:'2026-10-01T10:00:00Z' }] },
    { ...exemple, id:12, nom:'Essai 4', matricule:99404 }
  ] : [{ ...invitation, id:13, clan:'Équipe fictive', clan_id:72 },
    { ...invitation, id:14, clan:'Groupe test', clan_id:73 },
    { ...exemple, id:15, clan:'Ancien groupe', statut:'inactive' }] };
  const preference = { libre:!clan.etat, cherche:false };
  // Espace privé (session G) : discussions selon le rôle et « Disponible pour jouer maintenant ».
  const direction = ['chef','vice_chef'].includes(role) || !!joueurs.find(j => j.role === role)?.fondateur;
  const groupes = [['dirigeants','Dirigeants'],['general','Général'],['competitions','Compétitions et rencontres']]
    .filter(([k]) => k !== 'dirigeants' || direction).map(([k,t]) => ({ cle:'c-71-'+k, titre:t, categorie:'clan', non_lus:k === 'general' ? 2 : 0,
      sous_titre:'A-B · Clan test · fictif', ferme:false, ecrire:true }));
  let dispo = null;
  const espace = () => ({ clan:71, nom:clan.nom, tag:clan.tag || 'A-B', role, minutes:30, agir:true, moi:dispo, groupes,
    dispos:[{ nom:'Test 4', matricule:99734, jusqu_a:'2026-11-22T09:20:00Z', moi:false }]
      .concat(dispo ? [{ nom:'Test', matricule:99711, jusqu_a:dispo, moi:true }] : []) });
  const defis = window.DEFIS = [];
  const appels = [{ id:5,revision:4,a:'Clan test',b:'Équipe test',mode:'Guerre',taille:4,carte:'Carte test',enjeu:'Honneur',date:'2026-11-21T18:30',resultat:1,declare_a:true }];
  if (moi !== 10) Object.assign(clan,{ role, logo:'71/logo.webp' });   // migration 0090
  clan.defis_ouverts = true;
  clan.gestion_defis = gestion;
  Object.assign(clan, extreme);
  const annuaire = () => window.FAUX_CLANS || [
    { id:71, nom:'Clan test', tag:'A-B', province:'Toliara', modes:{ guerre:'1' }, recrutement_ouvert:true, logo:'71/logo.webp' },
    { id:72, nom:'Équipe test', tag:'CD', province:'Toliara', modes:{ guerre:'1' }, recrutement_ouvert:false },
    { id:73, nom:'Autre équipe', tag:'EF', province:'Mahajanga', modes:{ extraction:'1' }, recrutement_ouvert:true }
  ];
  window.FAUX_RPC = {
    performances_clan: ({p_partage}) => {
      if (gestion && p_partage != null) window.PARTAGE = p_partage;
      const j = { nom:'Test 2', rang:1 };
      if (!direction && !window.PARTAGE) return null;
      return { saison:'Aurora', ...(direction && { meilleurs:[j.nom] }),
        ...(gestion ? { constate:'2026-12-21', partage:!!window.PARTAGE, tableau:[{ ...j,n:3,elim:12,score:650 }] } : window.PARTAGE && { classement:[j] }) };
    },
    nombre_clans_reconnus: () => 3,
    discussions_lire: ({p_cle}) => clan.etat && groupes.some(g => g.cle === p_cle)
      ? { ...groupes.find(g => g.cle === p_cle), messages:[] } : null,
    mes_defis: () => defis,
    defi_clan: ({p_action:a,p}) => {
      if (a === 'ouverture') clan.defis_ouverts = p.actif;
      if (a === 'historique') clan.amicaux_publics = p.actif;
      if (['relever','defier'].includes(a)) defis.push({ ...p,id:1,revision:1,a:'Clan test',b:'Équipe libre',signer:true,camp_a:false,accord_a:true });
      if (a === 'confirmer') Object.assign(defis[0],{ accord_b:true });
      if (a === 'declarer') Object.assign(defis[0],{ resultat:-p.resultat,declare_a:false });
      if (a === 'valider') defis[0].termine = true;
      if (a === 'annuler') Object.assign(defis[0],{ termine:true,fin:'annule',annule_a:false });
      if (a === 'contester') Object.assign(defis[0],{ resultat:null,declare_a:null,litige:true,appel_possible:true });
      if (a === 'appel') Object.assign(defis[0],{ appel:true,appel_possible:false });
    },
    defis_en_appel: () => role === 'admin' ? appels : null,
    trancher_defi: p => { window.TRANCHE_TEST = p; appels.length = 0; },
    espace_clan: () => { if (!clan.etat) throw new Error('Espace réservé aux affiliés du clan.'); return espace(); },
    clan_disponible: p => { dispo = p.p_actif ? '2026-11-22T09:30:00Z' : null; return espace(); },
    discussions_liste: () => ({ admin:false, ouvertes:true, groupes:[{ cle:'general', titre:'Général DFMM', categorie:'tous', sous_titre:'Toute la communauté' }]
      .concat(clan.etat ? groupes : [], gestion ? [{ cle:'interclans', titre:'Chefs et vice-chefs', categorie:'clan', sous_titre:'Tous les clans reconnus' }] : []) }),
    logos_clans: p => ({ 'DFMM-99711':p.p_profils ? { logo:'71/logo.webp', nom:clan.nom } : '71/logo.webp' }),
    // Migration 0089 : le visiteur reçoit quatre champs, dans le même ordre que l'annuaire des inscrits.
    clans_publics: () => annuaire().map(({ id,nom,logo,recrutement_ouvert }) => ({ id,nom,logo:logo || null,recrutement_ouvert })),
    annuaire_clans: () => annuaire(),
    annuaire_joueurs_clan: () => preference.cherche ? [{ nom:'Test', matricule:99711 }] : [],
    recherche_clan: p => {
      if (p.p_cherche !== undefined) preference.cherche = p.p_cherche;
      return preference;
    },
    recrutement_clan: () => suivi,
    repondre_clan: async p => {
      window.RECRUTEMENT_TEST = p;
      window.RECRUTEMENT_ENVOIS = (window.RECRUTEMENT_ENVOIS || 0) + 1;
      if (window.RECRUTEMENT_ATTENTE) await window.RECRUTEMENT_ATTENTE;
      if (window.RECRUTEMENT_REFUS) throw new Error(window.RECRUTEMENT_REFUS);
      if (p.p_action === 'preference') suivi.refus = p.p_accord;
      else if (p.p_action === 'postuler') suivi.demandes.unshift({ ...exemple,id:16 });
      else if (p.p_action === 'inviter') suivi.demandes.push({ ...invitation,id:17,message:p.p_message });
      else {
        suivi.demandes.find(d => d.id === p.p_id).statut = { accepter:'acceptee', refuser:'refusee', retirer:'retiree', annuler:'retiree' }[p.p_action];
        if (p.p_action === 'accepter' && !gestion) suivi.demandes.forEach(d => { if (d.statut === 'attente') d.statut = 'inactive'; });
      }
    },
    mes_dossiers_clan: p => ({ moi:1, libre:role==='membre', dossiers:p.p_admin ? demandes : dossiers }),
    inviter_recherche_clan: p => window.FAUX_RPC.chercher_creation_clan(p),
    chercher_creation_clan: p => inscrits.filter(j => j.nom.includes(p.p_texte) || String(j.matricule) === p.p_texte),
    clans_a_traiter: () => role === 'admin' ? { dossiers:demandes.length, directions:1, defis:appels.length, clans:'Clan test' } : null,
    creation_clan: p => {
      window.CREATION_TEST = p;
      if (p.p_action === 'preparer') return 76;
      if (p.p_action === 'deposer') {
        const joueurs = p.p_data.joueurs.map((j,i) => ({ ...inscrits.find(x => x.id===j.id), ...j,
          reponse:i===1 ? 'non' : i===2 ? 'attente' : 'oui' }));
        Object.assign(joueurs[0], { nom:'Test', matricule:99711 });
        dossiers.push({ ...dossier, ...p.p_data.fiche, id:76, demandeur:1, chef:'Test', joueurs, fiche:{ ...clan, retour:'retrait' } });
      } else if (p.p_action === 'remplacer') {
        const j = p.p_data.joueurs[0];
        Object.assign(dossiers[0].joueurs.find(x => x.id===p.p_data.ancien), j, { reponse:'attente' });
      } else {
        const liste = ['oui','non','retirer','annuler'].includes(p.p_action) ? dossiers : demandes;
        liste.splice(liste.findIndex(d => d.id===p.p_id),1);
        if (p.p_id === 79) return null;   // joueur confirmé devenu indisponible
      }
      return p.p_id;
    },
    effectif_clan: () => effectif,
    direction_clan: p => {
      window.DECISION_TEST = p;
      if (p.p_action === 'defense') Object.assign(demande,{ reponse:p.p_action, argument:p.p_texte });
      if (p.p_action === 'capitaine') joueurs.find(j => j.id === p.p_joueur).role = p.p_action;
    },
    mon_parcours: () => [
      { clan:'Clan test',depuis:'2026-11-18T12:00:00Z',roles:['affilie','capitaine'],fondateur:true,secondes:345600,cumul:777600 },
      { clan:'Clan test',depuis:'2026-10-01T12:00:00Z',fin:'2026-10-06T12:00:00Z',roles:['affilie'],secondes:432000,cumul:777600 },
      { clan:'Ancien clan',fin:'2026-09-01T12:00:00Z',roles:['recrue'] }
    ],
    sortie_clan: p => {
      window.SORTIE_TEST = p;
      if (p.p_action==='depart') Object.assign(clan,{ etat:null,periode:null,restriction:'Temps restant avant de postuler ailleurs · 10 min' });
      else if (p.p_action==='lever') effectif.bans=[];
      else joueurs.splice(joueurs.findIndex(j=>j.periode===p.p_id),1);
    },
    mes_clans: () => [clan],
    fiche_clan: ({ p_clan }) => {
      if (p_clan === 71 && (extreme || !window.FAUX_CLANS)) return { ...clan, affilie:!!clan.etat, effectif:5,
        amicaux:clan.etat || clan.amicaux_publics ? [{ date:'2026-11-20', adversaire:'Rival interne', resultat:1 }].concat(extreme?.matchs || []) : null, officiels:extreme?.officiels || [],
        blocage:clan.etat ? 'Tu as déjà un clan ou une création en cours.' : suivi.demandes.some(d => d.id === 16 && d.statut === 'attente') ? 'Candidature déjà envoyée.' : null };
      const c = annuaire().find(x => x.id === p_clan);
      return c ? { liens:[], officiels:[], effectif:1, ...c, defier:gestion, affilie:false, gestion:false,
        blocage:clan.etat ? 'Tu as déjà un clan ou une création en cours.' : null } : null;
    },
    tags_clans: () => [{ id: 72, tag: 'ABC' }],
    modifier_clan: p => {
      if (!gestion) throw new Error('Accès refusé');
      window.FICHE_TEST = p.p_fiche;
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

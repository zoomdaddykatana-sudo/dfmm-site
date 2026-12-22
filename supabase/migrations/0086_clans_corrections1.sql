-- Corrections de l'audit final des clans, session 1 (alertes et joueurs bloqués), 22/12/2026.
-- Points 1, 2, 3, 5, 7, 8 et 12 de docs/CLAN-CORRECTIONS.md. Rejouable sans effet de bord.
begin;
select pg_advisory_xact_lock(hashtext('clan_creation'));

-- « annule » : dossier retiré par son demandeur. « retour » : pourquoi un dossier est revenu en collecte.
alter table public.clan_dossiers drop constraint if exists clan_dossiers_etat_check;
alter table public.clan_dossiers add constraint clan_dossiers_etat_check
  check (etat in ('brouillon','collecte','examen','refuse','valide','expire','annule'));
alter table public.clan_dossiers add column if not exists retour text check (retour in ('retrait','indisponible'));

-- Alerte à l'administration, sauf à l'auteur indiqué. Aucun motif, défense ou commentaire dans le texte.
create or replace function public.clan_avertir_admin(p_texte text, p_auteur bigint default null) returns void
language sql set search_path='' as $$
  select public.notifier(m.id,p_texte) from public.admins a join public.membres m using(user_id)
    where m.id is distinct from p_auteur
$$;

-- Le clan vient de perdre son chef (départ ou effacement). Sans autre affilié, clan_periode l'a déjà archivé.
create or replace function public.clan_sans_chef(c bigint, p_auteur bigint default null) returns void
language plpgsql set search_path='' as $$
declare k public.clans%rowtype; dest bigint;
begin
  select * into k from public.clans where id=c;
  if exists(select from public.clan_joueurs where clan_id=c and role='chef') then return; end if;
  if k.statut='archive' then
    perform public.clan_avertir_admin(k.nom||' · Le dernier affilié est parti, le clan est archivé.',p_auteur);
    return;
  end if;
  perform public.clan_avertir_admin(k.nom||' · Le clan n’a plus de chef. Nomme un chef dans Mon compte → Clans.',p_auteur);
  for dest in select membre_id from public.clan_joueurs where clan_id=c and role='vice_chef'
      and membre_id not in (select m.id from public.admins a join public.membres m using(user_id)) loop
    perform public.notifier(dest,k.nom||' · Le clan n’a plus de chef. Les vice-chefs assurent l’intérim · Mon compte → Clans.');
  end loop;
end $$;

-- Un dossier attend une décision de Katana : 'examen', ou clan existant à 7 confirmations.
create or replace function public.clan_dossier_a_decider(d bigint) returns boolean
language sql stable set search_path='' as $$
  select exists(select from public.clan_dossiers x where x.id=d and (x.etat='examen'
    or (x.existant and x.etat='collecte' and x.echeance>now()
      and (select count(*) from public.clan_dossier_joueurs where dossier=x.id and reponse='oui')=7)))
$$;

-- Nombres du tableau de bord, réservés à Katana.
create or replace function public.clans_a_traiter() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'dossiers',(select count(*) from public.clan_dossiers d where public.clan_dossier_a_decider(d.id)),
    'directions',(select count(*) from public.clan_demandes_direction d join public.clans c on c.id=d.clan_id
      where d.decision is null and c.statut='reconnu'),
    'clans',(select string_agg(distinct c.nom,', ') from public.clan_demandes_direction d join public.clans c on c.id=d.clan_id
      where d.decision is null and c.statut='reconnu'))
  where public.est_admin()
$$;

-- Points 1, 2 et 8 : alerte de Katana, retrait, annulation, joueurs disponibles seulement à la validation.
create or replace function public.creation_clan_74(p_action text, p_id bigint DEFAULT NULL::bigint, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi bigint:=public.inscrit_clans(); d public.clan_dossiers%rowtype; f jsonb:=p_data->'fiche';
  v_min int; v_max int; jours int; total int; cible bigint; ancien bigint; destinataire bigint;
  liste jsonb:=p_data->'joueurs'; item jsonb; v_motif text:=trim(p_data->>'motif');
  avant boolean; requis int;
begin
  if moi is null then raise exception 'Compte indisponible.'; end if;
  -- Une seule transition à la fois, y compris entre deux dossiers ayant un joueur en commun.
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  update public.clan_dossiers set etat='expire' where etat='collecte' and echeance<=now();
  select (valeur::text)::int into v_min from public.parametres where cle='clan_creation_min';
  select (valeur::text)::int into v_max from public.parametres where cle='clan_creation_max_declares';
  select (valeur::text)::int into jours from public.parametres where cle='clan_creation_jours';
  if v_min is null or v_min<1 or v_max is null or v_max<v_min or jours is null or jours<1
    then raise exception 'Réglages de création invalides.'; end if;
  if p_action='preparer' then
    if not public.clan_libre(moi) then raise exception 'Tu es déjà engagé.'; end if;
    select * into d from public.clan_dossiers where demandeur=moi and etat='brouillon';
    if not found then insert into public.clan_dossiers(demandeur) values(moi) returning * into d; end if;
    return d.id;
  end if;
  select * into d from public.clan_dossiers where id=p_id for update;
  if not found or d.etat in ('expire','refuse','annule') then raise exception 'Dossier fermé ou introuvable.'; end if;
  avant:=public.clan_dossier_a_decider(d.id);
  if p_action='deposer' and d.demandeur=moi and d.etat='brouillon' then
    if not public.clan_libre(moi) then raise exception 'Tu es déjà engagé.'; end if;
    if coalesce(f->>'nom','') !~ '[^[:space:]]' or coalesce(f->>'tag','') !~ '^[^[:space:]]+$'
      or split_part(f->>'logo','/',1) is distinct from d.id::text
      or not coalesce(public.depot_logo_clan(f->>'logo'),false)
      then raise exception 'Vérifie le nom, le tag et le logo.'; end if;
    perform from storage.objects where bucket_id='clans' and name=f->>'logo' for update;
    if not found then raise exception 'Logo manquant.'; end if;
    if exists(select from public.clans where lower(nom)=lower(trim(f->>'nom'))
      or public.cle_tag_clan(tag)=public.cle_tag_clan(f->>'tag')) then raise exception 'Nom ou tag déjà pris.'; end if;
    if jsonb_typeof(f->'liens') is distinct from 'array' or exists(select from jsonb_array_elements_text(f->'liens') l
      where l is null or l !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]\\]*)?$'
        or l ~* '(messenger|[/.]m\.me(/|$)|facebook\.com/(messages|groups/[^/]+/chats)|[/.]msng\.link/)')
      then raise exception 'Vérifie les liens HTTPS, sans Messenger.'; end if;
    if jsonb_typeof(f->'modes') is distinct from 'object' or not (f->'modes') ?& array['guerre','extraction','detonation']
      or exists(select from jsonb_each_text(f->'modes') where key not in ('guerre','extraction','detonation')
        or value is null or value not in ('1','2','3','non_pratique'))
      or exists(select from jsonb_each_text(f->'modes') where value<>'non_pratique' group by value having count(*)>1)
      then raise exception 'Vérifie les priorités des modes.'; end if;
    if jsonb_typeof(liste) is distinct from 'array' or jsonb_array_length(liste)>v_max
      or jsonb_array_length(liste)<(case when p_data->>'existant'='true' then least(7,v_min) else v_min end)
      then raise exception 'Vérifie le nombre de joueurs.'; end if;
    update public.clan_dossiers set etat='collecte', minimum=v_min, echeance=now()+make_interval(days=>jours),
      existant=coalesce((p_data->>'existant')::boolean,false),nom=trim(f->>'nom'),tag=f->>'tag',logo=f->>'logo',
      fondation=nullif(trim(f->>'fondation'),''),devise=f->>'devise',description=f->>'description',
      province=f->>'province',reglement=f->>'reglement',liens=f->'liens',modes=f->'modes',
      recrutement_ouvert=coalesce((f->>'recrutement_ouvert')::boolean,true)
      where id=d.id returning * into d;
  elsif p_action='remplacer' and d.demandeur=moi and d.etat in ('collecte','examen') then
    ancien:=(p_data->>'ancien')::bigint;
    delete from public.clan_dossier_joueurs where dossier=d.id and joueur=ancien and reponse<>'oui';
    if not found or jsonb_typeof(liste) is distinct from 'array' or jsonb_array_length(liste) is distinct from 1 then raise exception 'Remplacement impossible.'; end if;
  elsif p_action in ('oui','non') and d.etat in ('collecte','examen','valide') then
    if p_action='oui' and not public.clan_libre(moi) then raise exception 'Quitte ton clan ou termine ta demande en cours avant de confirmer.'; end if;
    update public.clan_dossier_joueurs set reponse=p_action where dossier=d.id and joueur=moi and reponse='attente';
    if not found then raise exception 'Aucune confirmation attendue.'; end if;
    if d.etat='valide' and p_action='oui' then
      perform from public.clans where id=d.id and statut='reconnu' for update;
      if not found then raise exception 'Clan indisponible.'; end if;
      perform public.clan_integrer(d,moi);
    end if;
  elsif p_action='retirer' and d.etat='valide' then
    raise exception 'Ce clan est déjà reconnu. Actualise la page.';
  elsif p_action='retirer' and d.etat in ('collecte','examen') then
    if d.demandeur=moi then raise exception 'Annule plutôt ta demande de création.'; end if;
    -- « non » et pas « attente » : seul le demandeur peut remettre ce joueur ou le remplacer.
    update public.clan_dossier_joueurs set reponse='non' where dossier=d.id and joueur=moi and reponse='oui';
    if not found then raise exception 'Aucune confirmation à retirer.'; end if;
    perform public.notifier(d.demandeur,'Un joueur s’est retiré de la création · '||d.nom||' · Mon compte → Clans.');
  elsif p_action='annuler' and d.demandeur=moi and d.etat in ('collecte','examen') then
    update public.clan_dossiers set etat='annule' where id=d.id;
    for destinataire in select joueur from public.clan_dossier_joueurs where dossier=d.id and joueur<>moi and reponse<>'non' loop
      perform public.notifier(destinataire,'Création annulée · '||d.nom||' · Mon compte → Clans.');
    end loop;
    return d.id;
  elsif p_action in ('valider','exception','refuser') and public.est_admin() and
      (d.etat='examen' or (d.existant and d.etat='collecte')) then
    select count(*) into total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui';
    if d.etat='collecte' and total<>7 then raise exception 'Dossier incomplet.'; end if;
    if p_action='refuser' then
      if coalesce(v_motif,'') !~ '[^[:space:]]' or length(v_motif)>500 then raise exception 'Motif obligatoire, 500 caractères au maximum.'; end if;
      update public.clan_dossiers set etat='refuse',motif=v_motif where id=d.id;
    else
      if (p_action='exception')<>(d.etat='collecte') then raise exception 'Vérifie le nombre de confirmations.'; end if;
      if not exists(select from public.membres where id=d.demandeur and statut='actif' and matricule is not null
        and not donnees_effacees and not public.est_suspendu(id,now())) then raise exception 'Le futur chef est indisponible.'; end if;
      update public.clan_dossier_joueurs j set reponse='attente' where dossier=d.id and reponse='oui'
        and not exists(select from public.membres where id=j.joueur and statut='actif' and matricule is not null
          and not donnees_effacees and not public.est_suspendu(id,now()));
      select count(*) into total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui';
      requis:=case when p_action='exception' then 7 else d.minimum end;
      if total<requis then
        -- Pas d'erreur ici : elle annulerait aussi le retour en collecte. NULL dit à l'écran que rien n'est créé.
        update public.clan_dossiers set etat='collecte',echeance=now()+make_interval(days=>jours),retour='indisponible' where id=d.id;
        if d.demandeur<>moi then
          perform public.notifier(d.demandeur,'Dossier à compléter · '||d.nom||' · Mon compte → Clans.');
        end if;
        return null;
      end if;
      insert into public.clans(id,nom,tag,logo,fondation,devise,description,province,reglement,liens,modes,recrutement_ouvert)
        overriding system value values(d.id,d.nom,d.tag,d.logo,coalesce(d.fondation,to_char(now() at time zone 'Indian/Antananarivo','DD/MM/YYYY')),
          d.devise,d.description,d.province,d.reglement,d.liens,d.modes,d.recrutement_ouvert);
      perform public.clan_integrer(d);
      update public.clan_dossiers set etat='valide' where id=d.id;
    end if;
    for destinataire in select joueur from public.clan_dossier_joueurs where dossier=d.id
        and (joueur=d.demandeur or (fondateur and reponse='oui')) loop
      perform public.notifier(destinataire,d.nom||case when p_action='refuser' then ' · Reconnaissance refusée. Motif : '||v_motif
        else ' · Clan reconnu par DFMM.' end);
    end loop;
    return d.id;
  else raise exception 'Action non autorisée.'; end if;

  if p_action in ('deposer','remplacer') then
    for item in select * from jsonb_array_elements(liste) loop
      cible:=(item->>'id')::bigint;
      perform from public.membres where id=cible and matricule is not null and statut='actif' and not donnees_effacees for share;
      if not found or cible=ancien then raise exception 'Choisis un autre inscrit actif.'; end if;
      insert into public.clan_dossier_joueurs values(d.id,cible,coalesce((item->>'fondateur')::boolean,false),
        case when cible=moi then 'oui' else 'attente' end);
      if cible<>moi then perform public.notifier(cible,'Fondation à confirmer · '||d.nom||' · Mon compte → Clans.'); end if;
    end loop;
    if not exists(select from public.clan_dossier_joueurs where dossier=d.id and joueur=moi)
      then raise exception 'Le futur chef doit figurer dans la liste.'; end if;
  end if;
  select count(*) into total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui';
  if d.etat='collecte' and total>=d.minimum then
    update public.clan_dossiers set etat='examen',retour=null where id=d.id;
  elsif d.etat='examen' and total<d.minimum then
    update public.clan_dossiers set etat='collecte',echeance=now()+make_interval(days=>jours),retour='retrait' where id=d.id;
  end if;
  -- Une seule alerte : un clan existant déjà signalé à 7 ne l'est pas de nouveau à 8.
  if not avant and public.clan_dossier_a_decider(d.id) then
    perform public.clan_avertir_admin('Création de clan à examiner · '||d.nom||' · Mon compte → Clans.');
  end if;
  return d.id;
exception when unique_violation then raise exception 'Nom, tag ou joueur déjà engagé ou en double.';
end $function$;

-- Un joueur qui a confirmé retrouve le dossier pour pouvoir se retirer. Un dossier annulé disparaît.
create or replace function public.mes_dossiers_clan(p_admin boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi bigint:=public.inscrit_clans();
begin
  if moi is null or (p_admin and not coalesce(public.est_admin(),false)) then raise exception 'Accès refusé.'; end if;
  return jsonb_build_object('moi',moi,'libre',public.clan_libre(moi),'dossiers',coalesce((
    select jsonb_agg(jsonb_build_object('id',d.id,'nom',d.nom,'logo',d.logo,'tag',d.tag,
      'chef',m.nom_gamer,'demandeur',d.demandeur,'existant',d.existant,'minimum',d.minimum,
      'etat',case when d.etat='collecte' and d.echeance<=now() then 'expire' else d.etat end,
      'echeance',d.echeance,'reponse',j.reponse,'fondateur',j.fondateur,
      'exception',d.existant and d.etat='collecte' and n.total=7 and d.echeance>now(),
      'fiche',case when p_admin or d.demandeur=moi then to_jsonb(d) end,
      'joueurs',case when p_admin or d.demandeur=moi then (
        select jsonb_agg(jsonb_build_object('id',x.joueur,'nom',a.nom_gamer,'matricule',a.matricule,
          'fondateur',x.fondateur,'reponse',x.reponse) order by x.joueur=d.demandeur desc,a.nom_gamer)
        from public.clan_dossier_joueurs x join public.membres a on a.id=x.joueur where x.dossier=d.id
      ) end) order by d.id desc)
    from public.clan_dossiers d join public.membres m on m.id=d.demandeur
    left join public.clan_dossier_joueurs j on j.dossier=d.id and j.joueur=moi
    cross join lateral (select count(*) total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui') n
    where d.etat not in ('brouillon','annule') and case when p_admin then d.etat='examen' or
      (d.existant and d.etat='collecte' and d.echeance>now() and n.total=7)
      else d.demandeur=moi or (j.reponse='oui' and (d.etat='examen' or (d.etat='collecte' and d.echeance>now())))
        or (j.reponse='attente' and d.etat in ('collecte','examen','valide')
        and (d.etat<>'collecte' or d.echeance>now())
        and (d.etat<>'valide' or (exists(select from public.clans where id=d.id and statut='reconnu')
          and public.clan_restriction(d.id,moi,null) is null))) end
  ),'[]'));
end $function$;

-- Point 3 : départ du chef.
create or replace function public.clan_sortir(c bigint, periode_id bigint, action text, motif_saisi text, commentaire text, jours integer, ancien boolean, dossier_id bigint DEFAULT NULL::bigint)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  moi bigint; j public.clan_joueurs%rowtype; nom_clan text; instant timestamptz;
  motif text:=regexp_replace(motif_saisi,'^[[:space:]]+|[[:space:]]+$','','g');
  actif boolean:=exists(select from public.parametres where cle='clans_actifs' and valeur='true');
begin
  select id into moi from public.membres where user_id=auth.uid() and not donnees_effacees
    and not public.est_suspendu(id,now()) and (statut='actif' or (ancien and action='depart'));
  if moi is null or (not ancien and public.inscrit_clans() is null) or (ancien and actif) then raise exception 'Action indisponible.'; end if;
  select nom into nom_clan from public.clans where id=c and statut='reconnu' for update;
  if not found then raise exception 'Clan indisponible.'; end if;
  select x.* into j from public.clan_joueurs x join public.clan_parcours p on p.joueur=x.membre_id and p.clan_id=x.clan_id
    where p.id=periode_id and p.fin is null and x.clan_id=c for update of x;
  if not found then raise exception 'Affiliation terminée. Actualise la page.'; end if;
  if action is null or action not in ('depart','exclusion','bannissement')
    or coalesce(motif,'')='' or length(motif)>500 or length(commentaire)>500 then raise exception 'Motif ou commentaire invalide.'; end if;
  if commentaire is not null and (action<>'depart' or motif<>'Raison personnelle') then raise exception 'Commentaire non autorisé.'; end if;
  if action='depart' then
    if moi<>j.membre_id then raise exception 'Départ non autorisé.'; end if;
    if not ancien and motif not in ('Manque de disponibilité','Manque d’activité du clan','Mauvaise ambiance',
      'Problème avec la direction','Conflit avec un membre','Objectifs différents','Souhait de rejoindre un autre clan',
      'Création de son propre clan','Arrêt du jeu','Raison personnelle','Je préfère ne pas préciser')
      then raise exception 'Choisis un motif dans la liste.'; end if;
    if not ancien and j.role='chef' and not public.clan_successeur(c,moi) then raise exception 'Propose d’abord un successeur disponible.'; end if;
  elsif dossier_id is not null then
    if not coalesce(public.est_admin(),false) or j.role<>'vice_chef' then raise exception 'Décision indisponible.'; end if;
  elsif j.etat<>'membre' or j.membre_id=moi or not (case when ancien then exists(
      select from public.clan_joueurs where clan_id=c and membre_id=moi and role='chef') else public.pouvoir_clan(c) end)
    then raise exception 'Action non autorisée.';
  elsif j.role='vice_chef' and (action='bannissement' or exists(select from public.clan_demandes_direction
      where clan_id=c and cible=j.membre_id and sujet='bannissement' and decision is null))
    then raise exception 'Décision réservée à Katana.'; end if;
  if action='bannissement' then
    if jours is null or jours not in (0,1,3,7,14,30,90) then raise exception 'Choisis une durée valide.'; end if;
    instant:=clock_timestamp();
    insert into public.clan_bannissements(clan_id,joueur,periode,dossier,debut,echeance,responsable)
      values(c,j.membre_id,periode_id,dossier_id,instant,instant+make_interval(hours=>nullif(jours,0)*24),moi);
  end if;
  -- Seules les interdictions sans échéance gardent la ligne de compatibilité 0053.
  if action='bannissement' and jours=0 then
    update public.clan_joueurs set etat='banni' where clan_id=c and membre_id=j.membre_id;
  else
    delete from public.clan_joueurs where clan_id=c and membre_id=j.membre_id;
  end if;
  update public.clan_parcours set sortie=action where id=periode_id;
  insert into public.clan_motifs values(periode_id,moi,motif,commentaire);
  if j.role='chef' then perform public.clan_sans_chef(c,moi); end if;
  if action<>'depart' and dossier_id is null then
    perform public.notifier(j.membre_id,'Fin de ton affiliation · '||nom_clan||' · Mon compte → Clans.');
  end if;
end $function$;

-- Points 2 et 3 : effacement du chef, ou d'un joueur dont la création est encore en cours.
create or replace function public.clan_effacement()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c bigint; r record; dest bigint;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  select clan_id into c from public.clan_joueurs where membre_id=new.id and role='chef';
  delete from public.clan_joueurs where membre_id=new.id and role is not null;
  if c is not null then perform public.clan_sans_chef(c); end if;
  for r in update public.clan_dossiers set etat='annule' where demandeur=new.id and etat in ('collecte','examen') returning id,nom loop
    for dest in select joueur from public.clan_dossier_joueurs where dossier=r.id and joueur<>new.id and reponse<>'non' loop
      perform public.notifier(dest,'Création annulée · '||r.nom||' · Mon compte → Clans.');
    end loop;
  end loop;
  update public.clan_motifs set commentaire=null where auteur=new.id and commentaire is not null;
  return null;
end $function$;

-- Points 3 et 7 : succession proposée ou refusée, réponse d'un vice-chef.
create or replace function public.direction_clan(p_clan bigint, p_action text, p_joueur bigint DEFAULT NULL::bigint, p_texte text DEFAULT NULL::text, p_demande bigint DEFAULT NULL::bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi bigint; admin boolean:=coalesce(public.est_admin(),false);
  c public.clans%rowtype; d public.clan_demandes_direction%rowtype;
  cible public.clan_joueurs%rowtype; texte text:=nullif(btrim(p_texte),''); katana bigint;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi:=public.inscrit_clans();
  select * into c from public.clans where id=p_clan and statut='reconnu' for update;
  if not found or moi is null then raise exception 'Accès refusé.'; end if;
  if p_action in ('absence','retour') and admin then
    update public.clans set chef_absent=(p_action='absence') where id=c.id;
    return;
  end if;
  if p_action in ('essai','fin_essai') and public.pouvoir_clan(c.id) then
    if p_action='essai' and texte is null then raise exception 'Indique la durée de l’essai.'; end if;
    update public.clans set essai=case when p_action='essai' then texte end where id=c.id;
    if p_action='fin_essai' then
      update public.clan_joueurs set role='affilie' where clan_id=c.id and role='recrue';
    end if;
    return;
  end if;
  if p_demande is not null then
    select * into d from public.clan_demandes_direction where id=p_demande and clan_id=c.id and decision is null;
    if not found then raise exception 'Demande indisponible.'; end if;
    if d.sujet='bannissement' and d.cible=moi and d.reponse is null
      and p_action in ('depart','contester','defense') then
      if p_action='defense' and texte is null then raise exception 'Écris ta défense.'; end if;
      update public.clan_demandes_direction set reponse=p_action,argument=texte where id=d.id;
      perform public.clan_avertir_admin(c.nom||' · Le vice-chef a répondu à la demande de bannissement. Ta décision est attendue · Mon compte → Clans.',moi);
      return;
    end if;
    if not admin or p_action is null or p_action not in ('valider','refuser') then raise exception 'Réservé à Katana.'; end if;
    update public.clan_demandes_direction set decision=p_action where id=d.id;
    if p_action='valider' then
      if d.sujet='succession' then
        if not public.clan_eligible(c.id,d.cible) then raise exception 'Successeur indisponible.'; end if;
        perform public.gerer_clan('nommer',c.id,p_matricule=>(select matricule from public.membres where id=d.cible));
      else
        if texte is null or texte not in ('0','1','3','7','14','30','90') then raise exception 'Choisis une durée.'; end if;
        -- Les preuves restent dans le dossier de B, jamais dans le journal de la direction.
        perform public.clan_sortir(c.id,(select id from public.clan_parcours where clan_id=c.id and joueur=d.cible and fin is null),
          'bannissement','Décision de l’administration DFMM',null,texte::int,false,d.id);
      end if;
    end if;
    if d.sujet='succession' and p_action='refuser' and d.auteur<>moi then
      perform public.notifier(d.auteur,c.nom||' · Succession proposée refusée par l’administration · Mon compte → Clans.');
    end if;
    if d.sujet='bannissement' then
      perform public.notifier(d.cible,c.nom||case when p_action='valider' then ' · Bannissement confirmé.' else ' · Bannissement refusé.' end);
      perform public.notifier(d.auteur,c.nom||case when p_action='valider' then ' · Demande de bannissement acceptée.' else ' · Demande de bannissement refusée.' end);
    end if;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi:=public.inscrit_clans();
  select * into cible from public.clan_joueurs where clan_id=c.id and membre_id=p_joueur and role is not null;
  if not found then raise exception 'Affilié introuvable.'; end if;
  if p_action='fondateur' and admin then
    insert into public.clan_fondateurs values(c.id,p_joueur) on conflict do nothing;
    update public.clan_joueurs set fondateur=true where clan_id=c.id and membre_id=p_joueur;
    return;
  end if;
  if not public.pouvoir_clan(c.id) or cible.role='chef' then raise exception 'Action non autorisée.'; end if;
  if p_action in ('vice_chef','capitaine','affilie','recrue') and p_joueur<>moi then
    if exists(select from public.clan_demandes_direction lit where lit.clan_id=c.id and lit.cible=p_joueur
      and sujet='bannissement' and decision is null) then raise exception 'Attends la décision de Katana.'; end if;
    if p_action='vice_chef' and (select count(*) from public.clan_joueurs where clan_id=c.id and role='vice_chef')>=2
      then raise exception 'Deux vice-chefs au maximum.'; end if;
    if p_action='recrue' and c.essai is null then raise exception 'Active d’abord les recrues.'; end if;
    update public.clan_joueurs set role=p_action where clan_id=c.id and membre_id=p_joueur;
  elsif p_action='succession' or (p_action='bannissement' and cible.role='vice_chef' and p_joueur<>moi) then
    if p_action='bannissement' and (texte is null or texte !~ '[^[:space:]]') then raise exception 'Indique un motif.'; end if;
    if p_action='succession' then
      if not public.clan_eligible(c.id,p_joueur) then raise exception 'Successeur indisponible.'; end if;
      update public.clan_demandes_direction q set decision='caduc' where clan_id=c.id and sujet='succession'
        and decision is null and not public.clan_eligible(c.id,q.cible);
    end if;
    insert into public.clan_demandes_direction(clan_id,auteur,cible,sujet,motif)
      values(c.id,moi,p_joueur,p_action,texte);
    if p_action='succession' then
      perform public.clan_avertir_admin(c.nom||' · Succession proposée, à examiner · Mon compte → Clans.',moi);
    end if;
    if p_action='bannissement' then
      select m.id into katana from public.admins a join public.membres m using(user_id);
      perform public.notifier(katana,c.nom||' · Demande de bannissement à examiner dans Mon compte → Clans.');
      perform public.notifier(p_joueur,c.nom||' · Demande de bannissement à ton sujet. Réponds dans Mon compte → Clans.');
    end if;
  else raise exception 'Action non autorisée.'; end if;
exception when unique_violation then raise exception 'Une demande est déjà en cours.';
end $function$;

-- Point 5 : un défi ne se confirme plus après sa date.
create or replace function public.defi_clan(p_action text, p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi bigint; gestion bigint; chef boolean; cible bigint := (p->>'clan')::bigint;
  d public.clan_defis; cote_a boolean; signe boolean; dest bigint; ouvert boolean;
  nouveau boolean := p_action in ('defier','relever');
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi := public.inscrit_clans();
  if moi is null then raise exception 'Accès réservé aux inscrits actifs.'; end if;
  select j.clan_id,public.pouvoir_clan(j.clan_id) into gestion,chef from public.clan_joueurs j
    join public.clans c on c.id=j.clan_id where j.membre_id=moi and j.role in ('chef','vice_chef') and c.statut='reconnu';
  if p_action in ('ouverture','historique') then
    if gestion is null or gestion is distinct from cible then raise exception 'Gestion réservée au clan.'; end if;
    update public.clans set defis_ouverts=case when p_action='ouverture' then (p->>'actif')::boolean else defis_ouverts end,
      amicaux_publics=case when p_action='historique' then (p->>'actif')::boolean else amicaux_publics end where id=cible;
    return;
  end if;
  if nouveau then
    select defis_ouverts into ouvert from public.clans where id=cible and statut='reconnu';
    if not found then raise exception 'Clan indisponible.'; end if;
    if gestion=cible then raise exception 'Tu ne peux pas défier ton propre clan.'; end if;
    if exists(select from public.clan_defis x where (x.accord_a is null or x.accord_b is null)
      and case when p_action='relever' then x.joueur=moi and x.clan_a=cible
        else (x.clan_a,x.clan_b) in ((gestion,cible),(cible,gestion)) end) then
      raise exception 'Une proposition est déjà en cours avec ce clan. Modifie-la ou retire-la.';
    end if;
    cote_a := p_action='defier';
    if cote_a then
      if gestion is null or gestion=cible then raise exception 'Défi privé impossible.'; end if;
      d.clan_a:=gestion; d.clan_b:=cible;
    else
      if not ouvert then raise exception 'Ce clan ne reçoit plus de défis.'; end if;
      d.clan_a:=cible; d.joueur:=moi; d.equipe:=trim(p->>'equipe');
    end if;
  else
    select * into d from public.clan_defis where id=(p->>'id')::bigint for update;
    if not found or not coalesce(moi=d.joueur or gestion in (d.clan_a,d.clan_b),false)
      then raise exception 'Défi inaccessible.'; end if;
    if d.termine or d.revision is distinct from (p->>'revision')::int then raise exception 'Rouvre les défis pour voir la dernière réponse.'; end if;
    cote_a:=coalesce(gestion=d.clan_a,false) and d.joueur is distinct from moi;
    signe:=d.accord_a is not null and d.accord_b is not null;
    if p_action in ('refuser','modifier') and not signe then
      if p_action='refuser' then
        delete from public.clan_defis where id=d.id;
      end if;
    elsif not coalesce(chef or moi=d.joueur,false) then raise exception 'Confirmation réservée aux deux responsables.';
    elsif p_action='confirmer' and not signe then
      if d.rencontre<=now() then raise exception 'La date de ce match est passée. Propose une nouvelle date avec une contre-proposition.'; end if;
      if moi in (d.accord_a,d.accord_b) or (case when cote_a then d.accord_a else d.accord_b end) is not null
        then raise exception 'Accord déjà donné.'; end if;
      if cote_a then d.accord_a:=moi; else d.accord_b:=moi; end if;
    elsif p_action='declarer' and signe and d.rencontre>now() then
      raise exception 'Le résultat se déclare après le début du match.';
    elsif p_action='declarer' and signe and d.resultat is null and p->>'resultat' in ('1','0','-1') then
      d.resultat:=(p->>'resultat')::int * case when cote_a then 1 else -1 end;
      d.auteur:=moi; d.declare_a:=cote_a;
    elsif p_action in ('valider','contester') and d.declare_a<>cote_a and d.auteur<>moi then
      if p_action='valider' then d.termine:=true;
      else d.resultat:=null; d.declare_a:=null; d.auteur:=null; end if;
    else raise exception 'Action impossible à cette étape.'; end if;
  end if;
  if nouveau or p_action='modifier' then
    if coalesce(p->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$' then
      raise exception 'Indique la date et l’heure du match.';
    end if;
    d.mode:=p->>'mode'; d.taille:=(p->>'taille')::int; d.carte:=trim(p->>'carte');
    d.rencontre:=(p->>'date')::timestamp at time zone 'Indian/Antananarivo';
    if d.rencontre<=now() then raise exception 'Choisis une date à venir.'; end if;
    d.enjeu:=trim(p->>'enjeu'); d.message:=trim(p->>'message');
    d.accord_a:=null; d.accord_b:=null;
  end if;
  if nouveau then
    insert into public.clan_defis(clan_a,clan_b,joueur,equipe,mode,taille,carte,rencontre,enjeu,message)
      values(d.clan_a,d.clan_b,d.joueur,d.equipe,d.mode,d.taille,d.carte,d.rencontre,d.enjeu,d.message);
  elsif p_action<>'refuser' then
    update public.clan_defis set mode=d.mode,taille=d.taille,carte=d.carte,rencontre=d.rencontre,
      enjeu=d.enjeu,message=d.message,accord_a=d.accord_a,accord_b=d.accord_b,revision=d.revision+1,
      resultat=d.resultat,auteur=d.auteur,declare_a=d.declare_a,termine=d.termine where id=d.id;
  end if;
  for dest in
    select membre_id from public.clan_joueurs where role in ('chef','vice_chef')
      and clan_id in (d.clan_a,d.clan_b) and membre_id<>moi
    union select d.joueur where d.joueur<>moi
  loop
    perform public.notifier(dest,case when nouveau then 'Nouveau défi amical.' when p_action='refuser' then 'Défi amical retiré ou refusé.'
      else 'Réponse à un défi amical.' end || ' Mon compte → Clans → Défis et amicaux.');
  end loop;
end $function$;

-- Point 12 : jours et heures, puis minutes sous une heure. Arrondi au-dessus.
create or replace function public.clan_restriction(c bigint, j bigint, action text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare limite timestamptz; raison text; n bigint;
begin
  select echeance into limite from public.clan_bannissements
    where clan_id=c and joueur=j and leve_le is null and (echeance is null or echeance>statement_timestamp())
    order by echeance desc limit 1;
  if found then
    if limite is null then return 'Retour interdit jusqu’à la levée du bannissement.'; end if;
    raison:='Bannissement en cours';
  elsif action in ('candidature','invitation') then
    -- G3 concerne seulement les candidatures ailleurs. G7 autorise la réinvitation par le chef.
    select fin+make_interval(hours=>valeur::text::int),case sortie when 'depart' then 'Départ volontaire' else 'Exclusion' end
      into limite,raison from public.clan_parcours join public.parametres
        on cle=case sortie when 'depart' then 'clan_delai_depart_h' else 'clan_delai_exclusion_h' end
      where joueur=j and not exists(select from public.clan_parcours suivant
        where suivant.joueur=j and suivant.clan_id=clan_parcours.clan_id and suivant.id>clan_parcours.id)
        and ((clan_id<>c and sortie='depart' and action='candidature')
        or (clan_id=c and sortie='exclusion' and (action='candidature' or not public.pouvoir_clan(c))))
      order by 1 desc limit 1;
  end if;
  if limite>statement_timestamp() then
    n:=ceil(extract(epoch from limite-statement_timestamp())/60);
    if n<60 then return raison||' · Temps restant avant de postuler : '||n||' min.'; end if;
    n:=ceil(n/60.0);
    return raison||' · Temps restant avant de postuler : '||concat_ws(' ',
      case when n>=24 then n/24||' j' end,case when n%24>0 then n%24||' h' end)||'.';
  end if;
  return null;
end $function$;

revoke all on function public.clan_avertir_admin(text,bigint),public.clan_sans_chef(bigint,bigint),
  public.clan_dossier_a_decider(bigint),public.clans_a_traiter() from public,anon,authenticated;
grant execute on function public.clans_a_traiter() to authenticated;
commit;

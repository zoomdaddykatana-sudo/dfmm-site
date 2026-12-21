-- Session E. Même verrou de transaction que C et D, avant le clan et les joueurs.
begin;
select pg_advisory_xact_lock(hashtext('clan_creation'));
lock table public.clan_joueurs in share row exclusive mode;

-- Une fermeture pour archivage ne doit pas être présentée comme une affiliation ailleurs.
alter table public.clan_candidatures drop constraint clan_candidatures_statut_check;
alter table public.clan_candidatures add constraint clan_candidatures_statut_check
  check(statut in ('attente','acceptee','refusee','retiree','expiree','inactive','archivee'));

create table public.clan_parcours (
  id bigint generated always as identity primary key,
  clan_id bigint not null references public.clans,
  joueur bigint not null references public.membres,
  depuis timestamptz, fin timestamptz,
  roles text[] not null check (roles <@ array['chef','vice_chef','capitaine','affilie','recrue']),
  sortie text check (sortie in ('depart','exclusion','bannissement','ancien')),
  check ((fin is null) = (sortie is null))
);
create unique index clan_periode_unique on public.clan_parcours(joueur) where fin is null;
create index clan_periodes on public.clan_parcours(joueur,clan_id,fin);
create table public.clan_motifs (
  periode bigint primary key references public.clan_parcours,
  auteur bigint not null references public.membres,
  motif text not null check(length(motif) between 1 and 500),
  commentaire text check(length(commentaire)<=500)
);
create table public.clan_bannissements (
  id bigint generated always as identity primary key,
  clan_id bigint not null references public.clans, joueur bigint not null references public.membres,
  periode bigint unique references public.clan_parcours,
  dossier bigint unique references public.clan_demandes_direction,
  debut timestamptz, echeance timestamptz, responsable bigint references public.membres,
  leve_le timestamptz, leve_par bigint references public.membres,
  check ((leve_le is null) = (leve_par is null)),
  check (echeance is null or (debut is not null and
    extract(epoch from echeance-debut)/86400 in (1,3,7,14,30,90)))
);
create index clan_interdits on public.clan_bannissements(clan_id,joueur) where leve_le is null;
alter table public.clan_parcours enable row level security;
alter table public.clan_motifs enable row level security;
alter table public.clan_bannissements enable row level security;
revoke all on public.clan_parcours,public.clan_motifs,public.clan_bannissements from public,anon,authenticated;
revoke all on sequence public.clan_parcours_id_seq,public.clan_bannissements_id_seq from public,anon,authenticated;
grant all on public.clan_parcours,public.clan_motifs,public.clan_bannissements to service_role;
grant usage,select on sequence public.clan_parcours_id_seq,public.clan_bannissements_id_seq to service_role;
grant select on public.clan_parcours,public.clan_motifs,public.clan_bannissements to authenticated;
create policy sauvegarde on public.clan_parcours for select to authenticated using ((select public.est_admin()));
create policy sauvegarde on public.clan_motifs for select to authenticated using ((select public.est_admin()));
create policy sauvegarde on public.clan_bannissements for select to authenticated using ((select public.est_admin()));

-- 0075 reste la projection minimale destinée à recrutement_clan. Ne jamais additionner les deux sources.
insert into public.clan_parcours(clan_id,joueur,depuis,fin,roles,sortie)
  select distinct clan_id,joueur,depuis,fin,array[role],'ancien' from public.clan_anciens;
insert into public.clan_parcours(clan_id,joueur,depuis,roles)
  select clan_id,membre_id,depuis,array[role] from public.clan_joueurs where role is not null;
insert into public.clan_bannissements(clan_id,joueur)
  select clan_id,membre_id from public.clan_joueurs where etat='banni';

create function public.clan_restriction(c bigint,j bigint,action text) returns text
language plpgsql stable set search_path='' as $$
declare limite timestamptz; raison text;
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
    return raison||' · Temps restant avant de postuler : '||
      ceil(extract(epoch from limite-statement_timestamp())/60)::bigint||' min.';
  end if;
  return null;
end $$;

create function public.clan_filtre() returns trigger language plpgsql set search_path='' as $$
declare blocage text; action text; cible bigint;
begin
  if tg_table_name='clan_joueurs' then
    if new.role is null or (tg_op='UPDATE' and old.role is not null) then return new; end if;
    cible:=new.membre_id;
    if new.etat='membre' and exists(select from public.clan_parcours where joueur=cible and clan_id=new.clan_id and fin is not null)
      then new.role:='affilie'; end if;
    new.depuis:=clock_timestamp();
  else
    if new.statut not in ('attente','acceptee') then return new; end if;
    cible:=new.joueur;
    if public.inscrit_clans() is not null and (new.type='candidature' or new.statut='attente') then action:=new.type; end if;
  end if;
  if not exists(select from public.clans where id=new.clan_id and statut='reconnu') then raise exception 'Clan archivé.'; end if;
  blocage:=public.clan_restriction(new.clan_id,cible,action);
  if blocage is not null then
    if cible is distinct from public.inscrit_clans() then raise exception 'Joueur indisponible pour ce clan.'; end if;
    raise exception '%',blocage;
  end if;
  return new;
end $$;
-- Après clan_engagement, clan_etat_role et clan_retour.
create trigger clan_verifier before insert or update of etat on public.clan_joueurs
  for each row execute function public.clan_filtre();
create trigger clan_verifier before insert or update of statut on public.clan_candidatures
  for each row execute function public.clan_filtre();

-- G16 : garder exactement la même fin dans les deux projections.
create or replace function public.clan_affiliation() returns trigger
language plpgsql security definer set search_path='' as $$
declare r record;
begin
  if old.role is not null and new.role is null then
    update public.clan_parcours set fin=clock_timestamp(),sortie='ancien'
      where joueur=old.membre_id and clan_id=old.clan_id and fin is null returning * into strict r;
    insert into public.clan_anciens(joueur,clan_id,depuis,fin,role)
      values(old.membre_id,old.clan_id,r.depuis,r.fin,old.role);
  elsif new.role is not null and old.role is null then
    perform public.expirer_clans();
    for r in update public.clan_candidatures set statut='inactive',decide_le=clock_timestamp()
      where joueur=new.membre_id and statut='attente' returning alertes loop
      update public.notifications set texte=texte||' · Ce joueur appartient déjà à un autre clan' where id=any(r.alertes);
    end loop;
  end if;
  return null;
end $$;

create function public.clan_periode() returns trigger language plpgsql set search_path='' as $$
begin
  if new.role is not null and old.role is null then
    insert into public.clan_parcours(clan_id,joueur,depuis,roles) values(new.clan_id,new.membre_id,new.depuis,array[new.role]);
  elsif old.role is not null and new.role is null then
    if exists(select from public.parametres where cle='clans_actifs' and valeur='true')
      and not exists(select from public.clan_joueurs where clan_id=old.clan_id and role is not null) then
      update public.clans set statut='archive' where id=old.clan_id;
      update public.clan_candidatures set statut='archivee',decide_le=clock_timestamp()
        where clan_id=old.clan_id and statut='attente';
      update public.clan_demandes_direction set decision='caduc' where clan_id=old.clan_id and decision is null;
    end if;
  elsif new.role is distinct from old.role then
    update public.clan_parcours set roles=array_append(roles,new.role)
      where joueur=new.membre_id and clan_id=new.clan_id and fin is null;
  end if;
  return null;
end $$;
create trigger clan_periode after insert or update or delete on public.clan_joueurs
  for each row execute function public.clan_periode();

create function public.clan_eligible(c bigint,j bigint) returns boolean language sql stable set search_path='' as $$
  select exists(select from public.clan_joueurs x join public.membres m on m.id=x.membre_id
    where x.clan_id=c and m.id=j and x.etat='membre' and m.statut='actif' and m.matricule is not null
      and not m.donnees_effacees and not public.est_suspendu(j,now()))
$$;

create function public.clan_successeur(c bigint,j bigint) returns boolean language sql stable set search_path='' as $$
  select exists(select from public.clan_demandes_direction where clan_id=c and sujet='succession'
    and auteur=j and decision is null and public.clan_eligible(c,cible))
$$;

-- Une période précise protège la confirmation contre un départ suivi d'un retour.
create function public.clan_sortir(c bigint,periode_id bigint,action text,motif_saisi text,
  commentaire text,jours integer,ancien boolean,dossier_id bigint default null) returns void
language plpgsql set search_path='' as $$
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
  if action<>'depart' and dossier_id is null then
    perform public.notifier(j.membre_id,'Fin de ton affiliation · '||nom_clan||' · Mon compte → Clans.');
  end if;
end $$;

create function public.sortie_clan(p_clan bigint,p_id bigint,p_action text,p_motif text default null,
  p_commentaire text default null,p_jours integer default null) returns void
language plpgsql security definer set search_path='' as $$
declare moi bigint; cible bigint;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi:=public.inscrit_clans();
  if moi is null then raise exception 'Compte indisponible.'; end if;
  if p_action='lever' then
    if not public.gestion_clan(p_clan) then raise exception 'Gestion réservée au clan.'; end if;
    update public.clan_bannissements set leve_le=clock_timestamp(),leve_par=moi
      where id=p_id and clan_id=p_clan and leve_le is null and (echeance is null or echeance>clock_timestamp())
      returning joueur into cible;
    if not found then raise exception 'Bannissement terminé ou inconnu.'; end if;
    delete from public.clan_joueurs where clan_id=p_clan and membre_id=cible and etat='banni';
  else
    perform public.clan_sortir(p_clan,p_id,p_action,p_motif,p_commentaire,p_jours,false);
  end if;
end $$;

-- Ancien écran tant que le lancement est éteint. Pas de texte privé dans les alertes.
create or replace function public.gerer_clan(p_action text,p_clan bigint default null,p_joueur bigint default null,
  p_motif text default null,p_nom text default null,p_matricule integer default null) returns void
language plpgsql security definer set search_path='' as $$
declare moi bigint; periode bigint;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  if p_action in ('demander','annuler','accepter','refuser') then
    perform public.clan_traiter(case p_action when 'demander' then 'postuler' when 'annuler' then 'retirer' else p_action end,
      p_clan,null,p_joueur,null,false,true);
  elsif p_action in ('creer','nommer') then
    if p_action='nommer' and not exists(select from public.clans where id=p_clan and statut='reconnu')
      then raise exception 'Clan indisponible.'; end if;
    if exists(select from public.membres where matricule=p_matricule and public.est_suspendu(id,now()))
      then raise exception 'Joueur indisponible.'; end if;
    perform public.gerer_clan_73(p_action,p_clan,p_joueur,p_motif,p_nom,p_matricule);
  elsif p_action in ('quitter','bannir','debannir') and not exists(
    select from public.parametres where cle='clans_actifs' and valeur='true') then
    select id into moi from public.membres where user_id=auth.uid() and not donnees_effacees;
    if p_action='debannir' then
      if not exists(select from public.clan_joueurs x join public.membres m on m.id=x.membre_id
        where clan_id=p_clan and membre_id=moi and role='chef' and m.statut='actif' and not public.est_suspendu(moi,now()))
        then raise exception 'Seul le chef peut décider.'; end if;
      update public.clan_bannissements set leve_le=clock_timestamp(),leve_par=moi where clan_id=p_clan
        and joueur=p_joueur and leve_le is null and (echeance is null or echeance>clock_timestamp());
      if not found then raise exception 'Interdiction terminée.'; end if;
      delete from public.clan_joueurs where clan_id=p_clan and membre_id=p_joueur and etat='banni';
    else
      select id into periode from public.clan_parcours where clan_id=p_clan and fin is null
        and joueur=case when p_action='quitter' then moi else p_joueur end;
      perform public.clan_sortir(p_clan,periode,case when p_action='quitter' then 'depart' else 'bannissement' end,
        p_motif,null,0,true);
    end if;
  else raise exception 'Actualise la page pour cette action.'; end if;
end $$;

-- Les intervalles sont réunis avant addition, sans inclure les interruptions.
create function public.mon_parcours() returns jsonb language sql stable security definer set search_path='' as $$
  with periodes as (
    select p.*,c.nom,exists(select from public.clan_fondateurs f where f.clan_id=p.clan_id and f.membre_id=p.joueur) fondateur,
      case when p.depuis<=coalesce(p.fin,now()) then tstzrange(p.depuis,coalesce(p.fin,now()),'[)') end duree
    from public.clan_parcours p join public.clans c on c.id=p.clan_id where p.joueur=public.inscrit_clans()
  ), totaux as (
    select clan_id,case when bool_and(duree is not null) then range_agg(duree) end plages from periodes group by clan_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('clan',nom,'depuis',depuis,'fin',fin,'roles',roles,'fondateur',fondateur,
    'secondes',extract(epoch from upper(duree)-lower(duree)),
    'cumul',(select sum(extract(epoch from upper(r)-lower(r))) from unnest(plages) r))
    order by fin desc nulls first,id desc),'[]') from periodes join totaux using(clan_id)
$$;

create function public.clan_direction_privee(c bigint) returns boolean language sql stable set search_path='' as $$
  select exists(select from public.clan_joueurs where clan_id=c and membre_id=public.inscrit_clans()
    and role is not null and (fondateur or role in ('chef','vice_chef')))
$$;

-- Reprise de B : une décision D10 exige une durée explicite (0 = permanent).
create or replace function public.direction_clan(p_clan bigint,p_action text,p_joueur bigint default null,
  p_texte text default null,p_demande bigint default null) returns void
language plpgsql security definer set search_path='' as $$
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
    if p_action='bannissement' then
      select m.id into katana from public.admins a join public.membres m using(user_id);
      perform public.notifier(katana,c.nom||' · Demande de bannissement à examiner dans Mon compte → Clans.');
      perform public.notifier(p_joueur,c.nom||' · Demande de bannissement à ton sujet. Réponds dans Mon compte → Clans.');
    end if;
  else raise exception 'Action non autorisée.'; end if;
exception when unique_violation then raise exception 'Une demande est déjà en cours.';
end $$;

create or replace function public.effectif_clan(p_clan bigint) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('moi',m.id,'pouvoir',public.pouvoir_clan(c.id),'absence',c.chef_absent,
    'relai',public.clan_relai(c.id),'essai',c.essai,
    'joueurs',coalesce((select jsonb_agg(jsonb_build_object('id',j.membre_id,'nom',p.nom_gamer,
      'matricule',p.matricule,'role',j.role,'fondateur',j.fondateur,
      'periode',(select id from public.clan_parcours where joueur=j.membre_id and fin is null),
      'eligible',case when public.pouvoir_clan(c.id) then public.clan_eligible(c.id,j.membre_id) end) order by p.nom_gamer)
      from public.clan_joueurs j join public.membres p on p.id=j.membre_id
      where j.clan_id=c.id and j.role is not null and not p.donnees_effacees),'[]'),
    'bans',case when public.gestion_clan(c.id) then (select jsonb_agg(jsonb_build_object(
      'id',b.id,'nom',p.nom_gamer,'echeance',b.echeance,'debut',b.debut) order by b.id desc)
      from public.clan_bannissements b join public.membres p on p.id=b.joueur
      where b.clan_id=c.id and b.leve_le is null and (b.echeance is null or b.echeance>now())) end,
    'sorties',case when public.clan_direction_privee(c.id) then (select jsonb_agg(jsonb_build_object(
      'nom',a.nom_gamer,'fin',p.fin,'type',p.sortie,'motif',t.motif,'commentaire',t.commentaire,
      'leve_le',b.leve_le,'echeance',b.echeance) order by p.fin desc)
      from public.clan_parcours p join public.membres a on a.id=p.joueur
      left join public.clan_motifs t on t.periode=p.id left join public.clan_bannissements b on b.periode=p.id
      where p.clan_id=c.id and p.fin is not null) end,
    'demandes',coalesce((select jsonb_agg(case when public.est_admin() or d.cible=m.id then to_jsonb(d) else to_jsonb(d)-'argument'-'reponse' end || jsonb_build_object('demandeur',a.nom_gamer,'eligible',public.clan_eligible(c.id,d.cible)) order by d.id)
      from public.clan_demandes_direction d join public.membres a on a.id=d.auteur
      where d.clan_id=c.id and d.decision is null and (public.est_admin() or (d.auteur=m.id and public.pouvoir_clan(c.id))
        or (d.sujet='bannissement' and d.cible=m.id))),'[]'))
  from public.clans c join public.membres m on m.id=public.inscrit_clans()
  where c.id=p_clan and c.statut='reconnu' and (public.est_admin() or exists(
    select from public.clan_joueurs where clan_id=c.id and membre_id=m.id and role is not null))
$$;

create or replace function public.fiche_clan(p_clan bigint) returns jsonb
language sql stable security definer set search_path='' as $$
  select (to_jsonb(c)-'chef_absent'-'essai') || jsonb_build_object('gestion',public.gestion_clan(c.id),
    'blocage',case
      when public.clan_restriction(c.id,moi,'candidature') is not null then public.clan_restriction(c.id,moi,'candidature')
      when not public.clan_libre(moi) then 'Tu as déjà un clan ou une création en cours.'
      when exists(select from public.clan_joueurs where clan_id=c.id and membre_id=moi and etat='banni')
        then 'Tu ne peux pas rejoindre ce clan.'
      when exists(select from public.clan_candidatures where clan_id=c.id and joueur=moi and type='candidature'
        and statut='attente' and (expire_le is null or expire_le>now())) then 'Candidature déjà envoyée.' end)
  from public.clans c cross join public.inscrit_clans() moi
  where c.id=p_clan and c.statut='reconnu' and moi is not null
$$;

create or replace function public.mes_clans() returns jsonb
language sql stable security definer set search_path = '' as $$
  with effectif as (
    select clan_id,membre_id,etat,role from public.clan_joueurs
    union all
    select clan_id,joueur,'banni',null from public.clan_bannissements
      where leve_le is null and echeance>now()
    union all
    select clan_id,joueur,'demande',null from public.clan_candidatures
      where type='candidature' and statut='attente' and (expire_le is null or expire_le>now())
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'nom', c.nom, 'chef', chef.nom_gamer, 'etat', moi.etat,
    'periode',case when public.inscrit_clans() is not null then
      (select id from public.clan_parcours where joueur=m.id and clan_id=c.id and fin is null) end,
    'depart',moi.etat='membre' or (moi.etat='chef' and public.clan_successeur(c.id,m.id)),
    'restriction',case when public.inscrit_clans() is not null and moi.etat is distinct from 'chef'
      and moi.etat is distinct from 'membre' then public.clan_restriction(c.id,m.id,'candidature') end,
    'pouvoir', public.inscrit_clans() is not null and public.pouvoir_clan(c.id),
    'gestion', public.gestion_clan(c.id),
    'joueurs', case when (public.gestion_clan(c.id) or (moi.etat='chef' and not exists(
      select from public.parametres where cle='clans_actifs' and valeur='true'))) and m.statut = 'actif' then (
      select jsonb_agg(jsonb_build_object('id', j.membre_id, 'nom', p.nom_gamer,
        'matricule', p.matricule, 'etat', j.etat, 'role',j.role) order by p.nom_gamer)
      from effectif j join public.membres p on p.id = j.membre_id
      where j.clan_id = c.id and j.etat <> 'chef' and not p.donnees_effacees
    ) end) order by lower(c.nom)), '[]'::jsonb)
  from public.membres m cross join public.clans c
  left join effectif moi on moi.membre_id = m.id and moi.clan_id = c.id
  left join effectif dir on dir.clan_id = c.id and dir.etat = 'chef'
  left join public.membres chef on chef.id = dir.membre_id and chef.statut = 'actif' and not chef.donnees_effacees
  where c.statut='reconnu' and m.user_id = auth.uid() and not m.donnees_effacees
    and (m.statut = 'actif' or moi.etat is not null or public.est_admin())
    and (public.inscrit_clans() is not null or public.gestion_clan(c.id) or chef.id is not null or moi.etat is not null or public.est_admin())
$$;

create or replace function public.mes_dossiers_clan(p_admin boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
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
    where d.etat<>'brouillon' and case when p_admin then d.etat='examen' or
      (d.existant and d.etat='collecte' and d.echeance>now() and n.total=7)
      else d.demandeur=moi or (j.reponse='attente' and d.etat in ('collecte','examen','valide')
        and (d.etat<>'collecte' or d.echeance>now())
        and (d.etat<>'valide' or (exists(select from public.clans where id=d.id and statut='reconnu')
          and public.clan_restriction(d.id,moi,null) is null))) end
  ),'[]'));
end $$;


-- Filtrer les boutons d'invitation sans divulguer la raison d'une indisponibilité.
create function public.inviter_recherche_clan(p_clan bigint,p_texte text) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(public.chercher_creation_clan(p_texte)) x
  where public.gestion_clan(p_clan) and public.clan_libre((x->>'id')::bigint)
    and not public.est_suspendu((x->>'id')::bigint,now())
    and public.clan_restriction(p_clan,(x->>'id')::bigint,'invitation') is null
    and not exists(select from public.clan_preferences where joueur=(x->>'id')::bigint and refus)
    and not exists(select from public.clan_candidatures where joueur=(x->>'id')::bigint and clan_id=p_clan
      and type='invitation' and statut='attente' and (expire_le is null or expire_le>now()))
$$;
revoke all on function public.inviter_recherche_clan(bigint,text) from public,anon,authenticated;
grant execute on function public.inviter_recherche_clan(bigint,text) to authenticated;

revoke all on function public.clan_restriction(bigint,bigint,text),public.clan_filtre(),public.clan_periode(),
  public.clan_eligible(bigint,bigint),public.clan_successeur(bigint,bigint),public.clan_direction_privee(bigint),
  public.clan_sortir(bigint,bigint,text,text,text,integer,boolean,bigint),
  public.sortie_clan(bigint,bigint,text,text,text,integer),public.mon_parcours() from public,anon,authenticated;
grant execute on function public.sortie_clan(bigint,bigint,text,text,text,integer),public.mon_parcours() to authenticated;
commit;

-- Session B. Toutes les décisions sont sérialisées sur la ligne du clan.
begin;
alter table public.clans add chef_absent boolean not null default false,
  add essai text; -- null : rôle de recrue désactivé
create or replace function public.clan_limites() returns trigger
language plpgsql set search_path = '' as $$
begin
  if length(new.essai)>120 then raise exception 'Essai limité à 120 caractères.'; end if;
  if length(new.devise) > 120 then raise exception 'Devise limitée à 120 caractères.'; end if;
  if length(new.province) > 60 then raise exception 'Province limitée à 60 caractères.'; end if;
  if length(new.description) > 1000 then raise exception 'Description limitée à 1 000 caractères.'; end if;
  if length(new.reglement) > 5000 then raise exception 'Règlement limité à 5 000 caractères.'; end if;
  if jsonb_array_length(new.liens) > 5
    or exists(select from jsonb_array_elements_text(new.liens) l where length(l) > 300)
    then raise exception 'Cinq liens au plus, de 300 caractères chacun.'; end if;
  return new;
end $$;

create table public.clan_demandes_direction (
  id bigint generated always as identity primary key,
  clan_id bigint not null references public.clans,
  auteur bigint not null references public.membres,
  cible bigint not null references public.membres,
  sujet text not null check (sujet in ('succession','bannissement')),
  motif text check (length(motif) between 1 and 500),
  reponse text check (reponse in ('depart','contester','defense')),
  argument text check (length(argument)<=500),
  cree_le timestamptz not null default now(),
  decision text check (decision in ('valider','refuser','caduc'))
);
create unique index clan_succession on public.clan_demandes_direction(clan_id)
  where decision is null and sujet='succession';
create unique index clan_litige on public.clan_demandes_direction(clan_id,cible)
  where decision is null and sujet='bannissement';
alter table public.clan_demandes_direction enable row level security;
revoke all on public.clan_demandes_direction from public,anon,authenticated;
grant select on public.clan_demandes_direction to authenticated;
create policy sauvegarde on public.clan_demandes_direction for select to authenticated using ((select public.est_admin()));

-- Le titre survit à la suppression de la ligne d'affiliation par 0053.
create table public.clan_fondateurs (
  clan_id bigint references public.clans, membre_id bigint references public.membres,
  primary key(clan_id,membre_id)
);
alter table public.clan_fondateurs enable row level security;
revoke all on public.clan_fondateurs from public,anon,authenticated;
grant select on public.clan_fondateurs to authenticated;
create policy sauvegarde on public.clan_fondateurs for select to authenticated using ((select public.est_admin()));
insert into public.clan_fondateurs select clan_id,membre_id from public.clan_joueurs where fondateur;

create function public.clan_retour() returns trigger language plpgsql set search_path='' as $$
begin
  new.fondateur:=exists(select from public.clan_fondateurs where clan_id=new.clan_id and membre_id=new.membre_id);
  return new;
end $$;
create trigger clan_retour before insert on public.clan_joueurs for each row execute function public.clan_retour();

create function public.clan_relai(p_clan bigint) returns text
language sql stable set search_path='' as $$
  select case when bool_or(j.role='chef' and not c.chef_absent) then 'chef'
    when bool_or(j.role='vice_chef') then 'vice_chef' else 'admin' end
  from public.clans c join public.clan_joueurs j on j.clan_id=c.id
  join public.membres m on m.id=j.membre_id
  where c.id=p_clan and m.statut='actif' and not m.donnees_effacees and not public.est_suspendu(m.id,now())
$$;
create function public.pouvoir_clan(p_clan bigint) returns boolean
language sql stable set search_path='' as $$
  select coalesce(case public.clan_relai(p_clan) when 'admin' then public.est_admin()
    else (select role=public.clan_relai(p_clan) from public.clan_joueurs
      where clan_id=p_clan and membre_id=public.inscrit_clans()) end,false)
$$;
revoke all on function public.clan_relai(bigint),public.pouvoir_clan(bigint) from public,anon,authenticated;

create or replace function public.gestion_clan(p_clan bigint) returns boolean
language sql stable security definer set search_path='' as $$
  select public.inscrit_clans() is not null and exists(select from public.clans c where c.id=p_clan
    and c.statut='reconnu' and (public.pouvoir_clan(c.id) or exists(select from public.clan_joueurs
      where clan_id=c.id and membre_id=public.inscrit_clans() and role='vice_chef')))
$$;

-- Les réglages internes ne font pas partie de la fiche publique des inscrits.
create or replace function public.fiche_clan(p_clan bigint) returns jsonb
language sql stable security definer set search_path='' as $$
  select (to_jsonb(c)-'chef_absent'-'essai') || jsonb_build_object('gestion',public.gestion_clan(c.id))
  from public.clans c where c.id=p_clan and c.statut='reconnu' and public.inscrit_clans() is not null
$$;

create function public.effectif_clan(p_clan bigint) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('moi',m.id,'pouvoir',public.pouvoir_clan(c.id),'absence',c.chef_absent,
    'relai',public.clan_relai(c.id),'essai',c.essai,
    'joueurs',coalesce((select jsonb_agg(jsonb_build_object('id',j.membre_id,'nom',p.nom_gamer,
      'matricule',p.matricule,'role',j.role,'fondateur',j.fondateur) order by p.nom_gamer)
      from public.clan_joueurs j join public.membres p on p.id=j.membre_id
      where j.clan_id=c.id and j.role is not null and not p.donnees_effacees),'[]'),
    'demandes',coalesce((select jsonb_agg(case when public.est_admin() or d.cible=m.id then to_jsonb(d) else to_jsonb(d)-'argument'-'reponse' end || jsonb_build_object('demandeur',a.nom_gamer) order by d.id)
      from public.clan_demandes_direction d join public.membres a on a.id=d.auteur
      where d.clan_id=c.id and d.decision is null and (public.est_admin() or d.auteur=m.id
        or (d.sujet='bannissement' and d.cible=m.id))),'[]'))
  from public.clans c join public.membres m on m.id=public.inscrit_clans()
  where c.id=p_clan and c.statut='reconnu' and (public.est_admin() or exists(
    select from public.clan_joueurs where clan_id=c.id and membre_id=m.id and role is not null))
$$;

-- Une demande ne doit jamais viser une affiliation future.
create function public.clan_fin_mandat() returns trigger language plpgsql set search_path='' as $$
begin
  if old.role='chef' and new.role is distinct from 'chef' then
    update public.clans set chef_absent=false where id=old.clan_id;
  end if;
  if new.role is null or new.role is distinct from old.role then
    update public.clan_demandes_direction set decision='caduc'
      where clan_id=old.clan_id and decision is null and cible=old.membre_id
      and (new.role is null or (sujet='bannissement' and new.role<>'vice_chef'));
  end if;
  return null;
end $$;
create trigger clan_fin_mandat after update or delete on public.clan_joueurs
  for each row execute function public.clan_fin_mandat();

create or replace function public.mes_clans() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'nom', c.nom, 'chef', chef.nom_gamer, 'etat', moi.etat,
    'pouvoir', public.inscrit_clans() is not null and public.pouvoir_clan(c.id),
    'gestion', public.gestion_clan(c.id),
    'joueurs', case when (public.gestion_clan(c.id) or (moi.etat='chef' and not exists(
      select from public.parametres where cle='clans_actifs' and valeur='true'))) and m.statut = 'actif' then (
      select jsonb_agg(jsonb_build_object('id', j.membre_id, 'nom', p.nom_gamer,
        'matricule', p.matricule, 'etat', j.etat, 'role',j.role) order by p.nom_gamer)
      from public.clan_joueurs j join public.membres p on p.id = j.membre_id
      where j.clan_id = c.id and j.etat <> 'chef' and not p.donnees_effacees
    ) end) order by lower(c.nom)), '[]'::jsonb)
  from public.membres m cross join public.clans c
  left join public.clan_joueurs moi on moi.membre_id = m.id and moi.clan_id = c.id
  left join public.clan_joueurs dir on dir.clan_id = c.id and dir.etat = 'chef'
  left join public.membres chef on chef.id = dir.membre_id and chef.statut = 'actif' and not chef.donnees_effacees
  where m.user_id = auth.uid() and not m.donnees_effacees
    and (m.statut = 'actif' or moi.etat is not null or public.est_admin())
    and (chef.id is not null or moi.etat is not null or public.est_admin())
$$;

create or replace function public.gerer_clan(p_action text, p_clan bigint default null, p_joueur bigint default null,
  p_motif text default null, p_nom text default null, p_matricule integer default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  moi public.membres%rowtype; cible public.membres%rowtype; c public.clans%rowtype;
  chef bigint; etat_joueur text; motif text := regexp_replace(p_motif,'^[[:space:]]+|[[:space:]]+$','','g');
begin
  select * into moi from public.membres where user_id = auth.uid() and not donnees_effacees for share;
  if not found or (moi.statut <> 'actif' and p_action not in ('quitter','annuler')) then
    raise exception 'Compte indisponible pour cette action.';
  end if;
  if public.est_suspendu(moi.id,now()) then raise exception 'Compte suspendu.'; end if;
  if p_action = 'creer' then
    if not coalesce(public.est_admin(),false) then raise exception 'Réservé à Katana.'; end if;
    insert into public.clans(nom) values (trim(regexp_replace(p_nom,'[[:space:]]+',' ','g'))) returning * into c;
  else
    select * into c from public.clans where id = p_clan for update;
    if not found then raise exception 'Clan introuvable.'; end if;
  end if;
  select membre_id into chef from public.clan_joueurs where clan_id = c.id and etat = 'chef';
  if p_action in ('creer','nommer') then
    if not coalesce(public.est_admin(),false) then raise exception 'Réservé à Katana.'; end if;
    select * into cible from public.membres where matricule = p_matricule and statut = 'actif' and not donnees_effacees for share;
    if not found then raise exception 'Aucun membre actif avec ce matricule.'; end if;
    if chef = cible.id then raise exception 'Ce joueur dirige déjà le clan.'; end if;
    update public.clan_joueurs set etat = 'membre' where clan_id = c.id and etat = 'chef';
    insert into public.clan_joueurs values(c.id,cible.id,'chef')
      on conflict (clan_id,membre_id) do update set etat = 'chef' where clan_joueurs.etat <> 'banni';
    if not found then raise exception 'Ce joueur est banni du clan.'; end if;
    update public.clan_demandes_direction set decision='caduc'
      where clan_id=c.id and sujet='succession' and decision is null;
    if chef is not null then perform public.notifier(chef,'Tu restes membre de ' || c.nom || ' avec un nouveau chef.'); end if;
    perform public.notifier(cible.id,'Tu diriges désormais le clan ' || c.nom || '.');
    return;
  end if;
  if p_action in ('quitter','bannir') and (coalesce(motif,'') = '' or length(motif) > 500) then
    raise exception 'Indique un motif de 1 à 500 caractères.';
  end if;
  if p_action = 'demander' then
    if not exists(select from public.membres where id = chef and statut = 'actif' and not donnees_effacees) then
      raise exception 'Ce clan ne reçoit pas de demandes.';
    end if;
    insert into public.clan_joueurs values(c.id,moi.id,'demande');
    perform public.notifier(chef,moi.nom_gamer || ' demande à rejoindre ' || c.nom || '. Ouvre Mon compte → Clans.');
    return;
  end if;
  if p_action in ('annuler','quitter') then
    if chef=moi.id and exists(select from public.parametres where cle='clans_actifs' and valeur='true')
      and not exists(select from public.clan_demandes_direction where clan_id=c.id and sujet='succession'
        and auteur=moi.id and decision is null) then raise exception 'Propose d’abord un successeur.'; end if;
    delete from public.clan_joueurs where clan_id = c.id and membre_id = moi.id
      and ((p_action = 'annuler' and etat = 'demande') or (p_action = 'quitter' and etat in ('membre','chef')));
    if not found then raise exception 'Action impossible. Actualise la page.'; end if;
    if p_action = 'quitter' then
      if chef is null or chef = moi.id then
        select m.id into chef from public.admins a join public.membres m using(user_id);
      end if;
      perform public.notifier(chef,moi.nom_gamer || ' a quitté ' || c.nom || '. Motif : ' || motif);
    end if;
    return;
  end if;
  if exists(select from public.parametres where cle='clans_actifs' and valeur='true') then
    if not public.gestion_clan(c.id) or (p_action in ('bannir','debannir') and not public.pouvoir_clan(c.id))
      then raise exception 'Action non autorisée.'; end if;
  elsif chef is distinct from moi.id then raise exception 'Seul le chef de ce clan peut décider.'; end if;
  select etat into etat_joueur from public.clan_joueurs where clan_id = c.id and membre_id = p_joueur;
  if p_action = 'accepter' and etat_joueur = 'demande' then
    if not exists(select from public.membres where id = p_joueur and statut = 'actif' and not donnees_effacees) then
      raise exception 'Ce joueur est inactif.';
    end if;
    update public.clan_joueurs set etat = 'membre' where clan_id = c.id and membre_id = p_joueur;
    perform public.notifier(p_joueur,'Tu es membre de ' || c.nom || '.');
  elsif p_action = 'bannir' and etat_joueur = 'membre' then
    if exists(select from public.clan_joueurs where clan_id=c.id and membre_id=p_joueur and role='vice_chef')
      then raise exception 'Adresse une demande à Katana.'; end if;
    update public.clan_joueurs set etat = 'banni' where clan_id = c.id and membre_id = p_joueur;
    perform public.notifier(p_joueur,'Tu as été banni du clan ' || c.nom || '. Motif : ' || motif);
  elsif (p_action = 'refuser' and etat_joueur = 'demande') or (p_action = 'debannir' and etat_joueur = 'banni') then
    delete from public.clan_joueurs where clan_id = c.id and membre_id = p_joueur;
    perform public.notifier(p_joueur,case when p_action = 'refuser' then 'Demande refusée par ' else 'Bannissement levé pour ' end || c.nom || '.');
  else raise exception 'Action impossible. Actualise la page.';
  end if;
exception when unique_violation then raise exception 'Nom déjà pris, joueur déjà engagé ou banni de ce clan.';
end $$;

create function public.direction_clan(p_clan bigint,p_action text,p_joueur bigint default null,
  p_texte text default null,p_demande bigint default null) returns void
language plpgsql security definer set search_path='' as $$
declare
  moi bigint:=public.inscrit_clans(); admin boolean:=coalesce(public.est_admin(),false);
  c public.clans%rowtype; d public.clan_demandes_direction%rowtype;
  cible public.clan_joueurs%rowtype; texte text:=nullif(btrim(p_texte),''); katana bigint;
begin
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
        perform public.gerer_clan('nommer',c.id,p_matricule=>(select matricule from public.membres where id=d.cible));
      else
        update public.clan_joueurs set etat='banni' where clan_id=c.id and membre_id=d.cible and role='vice_chef';
        if not found then raise exception 'Vice-chef introuvable.'; end if;
      end if;
    end if;
    if d.sujet='bannissement' then
      perform public.notifier(d.cible,c.nom||case when p_action='valider' then ' · Bannissement confirmé.' else ' · Bannissement refusé.' end);
      perform public.notifier(d.auteur,c.nom||case when p_action='valider' then ' · Demande de bannissement acceptée.' else ' · Demande de bannissement refusée.' end);
    end if;
    return;
  end if;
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
    if p_action='bannissement' and texte is null then raise exception 'Indique un motif.'; end if;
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
revoke all on function public.direction_clan(bigint,text,bigint,text,bigint),public.effectif_clan(bigint) from public,anon;
grant execute on function public.direction_clan(bigint,text,bigint,text,bigint),public.effectif_clan(bigint) to authenticated;
commit;

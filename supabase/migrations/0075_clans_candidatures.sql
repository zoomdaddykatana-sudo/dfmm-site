-- Session D. Un seul historique, y compris pour les clients 0053.
begin;
lock table public.clan_joueurs in access exclusive mode;
alter table public.clans add conditions_recrutement text;
alter table public.clan_dossiers add conditions_recrutement text;
create or replace function public.clan_limites() returns trigger
language plpgsql set search_path = '' as $$
begin
  if length(new.conditions_recrutement)>1000 then raise exception 'Conditions limitées à 1 000 caractères.'; end if;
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

alter function public.modifier_clan(bigint,jsonb) rename to modifier_clan_71;
alter function public.creation_clan(text,bigint,jsonb) rename to creation_clan_74;
revoke all on function public.modifier_clan_71(bigint,jsonb), public.creation_clan_74(text,bigint,jsonb) from public,anon,authenticated;
create function public.modifier_clan(p_clan bigint,p_fiche jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.modifier_clan_71(p_clan,p_fiche);
  if p_fiche ? 'conditions_recrutement' then
    update public.clans set conditions_recrutement=trim(p_fiche->>'conditions_recrutement') where id=p_clan;
  end if;
end $$;
create function public.creation_clan(p_action text,p_id bigint default null,p_data jsonb default '{}') returns bigint
language plpgsql security definer set search_path='' as $$
declare d bigint;
begin
  d:=public.creation_clan_74(p_action,p_id,p_data);
  if p_action='deposer' then
    update public.clan_dossiers set conditions_recrutement=trim(p_data#>>'{fiche,conditions_recrutement}') where id=d;
  elsif p_action in ('valider','exception') then
    update public.clans c set conditions_recrutement=f.conditions_recrutement
      from public.clan_dossiers f where f.id=d and c.id=d;
  end if;
  return d;
end $$;

create table public.clan_candidatures (
  id bigint generated always as identity primary key,
  clan_id bigint not null references public.clans,
  joueur bigint not null references public.membres,
  type text not null check(type in ('candidature','invitation')),
  statut text not null default 'attente' check(statut in ('attente','acceptee','refusee','retiree','expiree','inactive')),
  message text check(message is null or (length(message)<=200 and type='invitation')),
  accord boolean not null default false check(not accord or type='candidature'),
  cree_le timestamptz default clock_timestamp(), expire_le timestamptz, decide_le timestamptz,
  alertes bigint[] not null default '{}'
);
create unique index clan_attente on public.clan_candidatures(joueur,clan_id,type) where statut='attente';
create index clan_delai on public.clan_candidatures(expire_le) where statut='attente';
create index clan_depots on public.clan_candidatures(joueur,cree_le);
create index clan_reception on public.clan_candidatures(clan_id);
create table public.clan_preferences (
  joueur bigint primary key references public.membres, refus boolean not null
);
-- Projection minimale des affiliations terminées, sans aucun champ libre.
create table public.clan_anciens (
  joueur bigint not null references public.membres, clan_id bigint not null references public.clans,
  depuis timestamptz, fin timestamptz not null default clock_timestamp(),
  role text not null check(role in ('chef','vice_chef','capitaine','affilie','recrue'))
);
create index clan_anciens_joueur on public.clan_anciens(joueur);
alter table public.clan_candidatures enable row level security;
alter table public.clan_preferences enable row level security;
alter table public.clan_anciens enable row level security;
revoke all on public.clan_candidatures,public.clan_preferences,public.clan_anciens from public,anon,authenticated;
revoke all on sequence public.clan_candidatures_id_seq from public,anon,authenticated;
grant all on public.clan_candidatures,public.clan_preferences,public.clan_anciens to service_role;
grant usage,select on sequence public.clan_candidatures_id_seq to service_role;
grant select on public.clan_candidatures,public.clan_preferences,public.clan_anciens to authenticated;
create policy sauvegarde on public.clan_candidatures for select to authenticated using ((select public.est_admin()));
create policy sauvegarde on public.clan_preferences for select to authenticated using ((select public.est_admin()));
create policy sauvegarde on public.clan_anciens for select to authenticated using ((select public.est_admin()));

-- Pas de date inventée. Rattacher la dernière alerte 0053 identifiable sans ambiguïté.
insert into public.clan_candidatures(clan_id,joueur,type,cree_le,alertes)
select j.clan_id,j.membre_id,'candidature',null,array(
  select n.id from public.notifications n join public.clan_joueurs h on h.membre_id=n.membre_id
  where h.clan_id=c.id and h.etat='chef'
    and n.texte=m.nom_gamer||' demande à rejoindre '||c.nom||'. Ouvre Mon compte → Clans.'
  order by n.id desc limit 1)
from public.clan_joueurs j join public.clans c on c.id=j.clan_id join public.membres m on m.id=j.membre_id
where j.etat='demande';
delete from public.clan_joueurs where etat='demande';
alter table public.clan_joueurs add constraint clan_effectif check(etat<>'demande');

create function public.expirer_clans() returns void
language plpgsql security definer set search_path='' as $$
declare r record;
begin
  -- Les demandes de l'ancien écran gardent leur durée illimitée jusqu'à l'ouverture.
  if exists(select from public.parametres where cle='clans_actifs' and valeur='true') then
    update public.clan_candidatures set expire_le=now()+make_interval(days=>
      (select valeur::text::integer from public.parametres where cle='clan_candidature_jours'))
      where statut='attente' and expire_le is null;
  end if;
  for r in update public.clan_candidatures set statut='expiree',decide_le=expire_le
    where statut='attente' and expire_le<=clock_timestamp() returning * loop
    if r.type='invitation' then
      perform public.notifier(r.joueur,'Invitation expirée · '||(select nom from public.clans where id=r.clan_id));
    end if;
  end loop;
end $$;
do $$ begin
  if exists(select from pg_extension where extname='pg_cron') then
    perform cron.schedule('dfmm-clans-expiration','*/5 * * * *','select public.expirer_clans()');
  end if;
end $$;

create function public.clan_affiliation() returns trigger
language plpgsql security definer set search_path='' as $$
declare r record;
begin
  if old.role is not null and new.role is null then
    insert into public.clan_anciens(joueur,clan_id,depuis,role) values(old.membre_id,old.clan_id,old.depuis,old.role);
  elsif new.role is not null and old.role is null then
    perform public.expirer_clans();
    for r in update public.clan_candidatures set statut='inactive',decide_le=clock_timestamp()
      where joueur=new.membre_id and statut='attente' returning alertes loop
      update public.notifications set texte=texte||' · Ce joueur appartient déjà à un autre clan' where id=any(r.alertes);
    end loop;
  end if;
  return null;
end $$;
create trigger clan_affiliation after insert or update or delete on public.clan_joueurs
  for each row execute function public.clan_affiliation();

create or replace function public.fiche_clan(p_clan bigint) returns jsonb
language sql stable security definer set search_path='' as $$
  select (to_jsonb(c)-'chef_absent'-'essai') || jsonb_build_object('gestion',public.gestion_clan(c.id),
    'blocage',case
      when not public.clan_libre(moi) then 'Tu as déjà un clan ou une création en cours.'
      when exists(select from public.clan_joueurs where clan_id=c.id and membre_id=moi and etat='banni')
        then 'Tu ne peux pas rejoindre ce clan.'
      when exists(select from public.clan_candidatures where clan_id=c.id and joueur=moi and type='candidature'
        and statut='attente' and (expire_le is null or expire_le>now())) then 'Candidature déjà envoyée.' end)
  from public.clans c cross join public.inscrit_clans() moi
  where c.id=p_clan and c.statut='reconnu' and moi is not null
$$;

-- L’accord cesse avec la demande et ne vaut que pour le clan destinataire.
create function public.recrutement_clan(p_clan bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare moi bigint:=public.inscrit_clans();
begin
  if moi is null or (p_clan is not null and not public.gestion_clan(p_clan)) then
    raise exception 'Accès au recrutement indisponible.';
  end if;
  perform public.expirer_clans();
  return jsonb_build_object('refus',coalesce((select refus from public.clan_preferences where joueur=moi),false),
    'demandes',coalesce((select jsonb_agg(jsonb_build_object(
      'id',d.id,'clan',c.nom,'clan_id',c.id,'nom',m.nom_gamer,'matricule',m.matricule,
      'type',d.type,'statut',d.statut,'message',d.message,'cree_le',d.cree_le,'expire_le',d.expire_le,
      'decide_le',d.decide_le,'parcours',case when p_clan is not null and d.accord and d.statut='attente'
        then coalesce((select jsonb_agg(jsonb_build_object('clan',a.nom,'depuis',h.depuis,'fin',h.fin,'role',h.role)
          order by h.fin desc) from public.clan_anciens h join public.clans a on a.id=h.clan_id
          where h.joueur=d.joueur),'[]') end) order by (d.statut='attente') desc,d.id desc)
      from public.clan_candidatures d join public.clans c on c.id=d.clan_id join public.membres m on m.id=d.joueur
      where case when p_clan is null then d.joueur=moi else d.clan_id=p_clan and not m.donnees_effacees end),'[]'));
end $$;

-- Même verrou que les confirmations de création, avant de lire le quota et la décision.
create function public.clan_traiter(p_action text,p_clan bigint,p_id bigint,p_joueur bigint,
  p_message text,p_accord boolean,ancien boolean) returns void
language plpgsql set search_path='' as $$
declare
  moi bigint; gamer text; c public.clans%rowtype; d public.clan_candidatures%rowtype;
  ouvert boolean; gestion boolean; cible bigint; destinataire bigint; jours integer; plafond integer;
  invitation boolean:=p_action='inviter'; instant timestamptz; libelle text;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  select id,nom_gamer into moi,gamer from public.membres where user_id=auth.uid() and statut='actif'
    and matricule is not null and not donnees_effacees and not public.est_suspendu(id,now()) for share;
  if moi is null or (not ancien and public.inscrit_clans() is null) then raise exception 'Compte indisponible.'; end if;
  select exists(select from public.parametres where cle='clans_actifs' and valeur='true') into ouvert;
  if p_action='preference' and not ancien and p_accord is not null then
    insert into public.clan_preferences values(moi,p_accord) on conflict(joueur) do update set refus=excluded.refus;
    return;
  end if;
  select * into c from public.clans where id=p_clan and statut='reconnu' for update;
  if not found then raise exception 'Clan indisponible.'; end if;
  gestion:=case when ancien and not ouvert then exists(select from public.clan_joueurs
    where clan_id=c.id and membre_id=moi and etat='chef') else public.gestion_clan(c.id) end;
  perform public.expirer_clans();
  instant:=clock_timestamp();
  if p_action in ('postuler','inviter') then
    if invitation then
      if not gestion or p_joueur=moi then raise exception 'Invitation réservée aux responsables du clan.'; end if;
      if length(p_message)>200 then raise exception 'Message limité à 200 caractères.'; end if;
      cible:=p_joueur;
      if exists(select from public.clan_preferences where joueur=cible and refus) then
        raise exception 'Ce joueur ne reçoit pas d’invitations.';
      end if;
    else
      if not c.recrutement_ouvert and (ouvert or not ancien) then raise exception 'Recrutement fermé.'; end if;
      cible:=moi;
      if ancien and not ouvert then
        if not exists(select from public.clan_joueurs j join public.membres m on m.id=j.membre_id
          where j.clan_id=c.id and j.etat='chef' and m.statut='actif' and not m.donnees_effacees)
          then raise exception 'Ce clan ne reçoit pas de demandes.'; end if;
        if exists(select from public.clan_candidatures where joueur=moi and type='candidature' and statut='attente')
          then raise exception 'Une demande est déjà en cours.'; end if;
      else
        select valeur::text::integer into plafond from public.parametres where cle='clan_candidatures_par_jour';
        if plafond is null or (select count(*) from public.clan_candidatures where joueur=moi and type='candidature'
          and cree_le>instant-interval '24 hours')>=plafond then raise exception 'Limite de candidatures sur 24 h atteinte.'; end if;
      end if;
    end if;
    if not exists(select from public.membres where id=cible and statut='actif' and matricule is not null
        and not donnees_effacees and not public.est_suspendu(id,now()))
      or not public.clan_libre(cible) or exists(select from public.clan_joueurs where clan_id=c.id and membre_id=cible)
      then raise exception 'Joueur indisponible, déjà engagé ou banni du clan.'; end if;
    if ouvert or not ancien then
      select valeur::text::integer into jours from public.parametres
        where cle=case when invitation then 'clan_invitation_jours' else 'clan_candidature_jours' end;
      if jours is null or jours<1 then raise exception 'Délai de réponse invalide.'; end if;
    end if;
    insert into public.clan_candidatures(clan_id,joueur,type,message,accord,cree_le,expire_le)
      values(c.id,cible,case when invitation then 'invitation' else 'candidature' end,
        case when invitation then nullif(trim(p_message),'') end,not invitation and coalesce(p_accord,false),
        instant,instant+make_interval(days=>jours)) returning * into d;
    libelle:=case when invitation then 'Invitation à rejoindre · '||c.nom
      else gamer||' demande à rejoindre '||c.nom||'. Ouvre Mon compte → Clans.' end;
    for destinataire in
      select cible where invitation
      union
      select j.membre_id from public.clan_joueurs j join public.membres m on m.id=j.membre_id
        where not invitation and j.clan_id=c.id and m.statut='actif' and not m.donnees_effacees
        and case when ancien and not ouvert then j.role='chef' else
          (j.role='vice_chef' or (j.role='chef' and not c.chef_absent)) and not public.est_suspendu(m.id,now()) end
      union
      select m.id from public.admins a join public.membres m using(user_id)
        where not invitation and ouvert and public.clan_relai(c.id)='admin' and m.statut='actif'
          and not m.donnees_effacees and not public.est_suspendu(m.id,now())
    loop
      perform public.notifier(destinataire,libelle);
      update public.clan_candidatures set alertes=array_append(alertes,currval('public.notifications_id_seq')) where id=d.id;
    end loop;
    return;
  end if;

  select * into d from public.clan_candidatures where clan_id=c.id and statut='attente'
    and case when ancien then type='candidature' and joueur=case when p_action='retirer' then moi else p_joueur end
      else id=p_id end for update;
  if not found or d.expire_le<=clock_timestamp() then raise exception 'Demande terminée ou indisponible.'; end if;
  if p_action='retirer' and d.type='candidature' and d.joueur=moi then
    update public.clan_candidatures set statut='retiree',decide_le=instant where id=d.id;
    return;
  end if;
  if p_action is null or p_action not in ('accepter','refuser') or
    (case when d.type='invitation' then moi<>d.joueur else not gestion or moi=d.joueur end)
    then raise exception 'Décision non autorisée.'; end if;
  update public.clan_candidatures set statut=case when p_action='accepter' then 'acceptee' else 'refusee' end,
    decide_le=instant where id=d.id;
  if p_action='accepter' then
    perform from public.membres where id=d.joueur and statut='actif' and matricule is not null
      and not donnees_effacees and not public.est_suspendu(id,now()) for share;
    if not found or not public.clan_libre(d.joueur)
      or exists(select from public.clan_joueurs where clan_id=c.id and membre_id=d.joueur)
      then raise exception 'Ce joueur ne peut plus rejoindre ce clan.'; end if;
    insert into public.clan_joueurs(clan_id,membre_id,etat,role)
      values(c.id,d.joueur,'membre',case when c.essai is null then 'affilie' else 'recrue' end);
  end if;
  if d.type='candidature' then
    perform public.notifier(d.joueur,case when p_action='accepter' then 'Tu es membre de ' else 'Demande refusée par ' end||c.nom||'.');
  end if;
exception when unique_violation then raise exception 'Demande déjà en cours ou joueur déjà affilié.';
end $$;

create function public.repondre_clan(p_action text,p_clan bigint default null,p_id bigint default null,
  p_joueur bigint default null,p_message text default null,p_accord boolean default false) returns void
language sql security definer set search_path='' as $$
  select public.clan_traiter(p_action,p_clan,p_id,p_joueur,p_message,p_accord,false)
$$;

alter function public.gerer_clan(text,bigint,bigint,text,text,integer) rename to gerer_clan_73;
revoke all on function public.gerer_clan_73(text,bigint,bigint,text,text,integer) from public,anon,authenticated;
create function public.gerer_clan(p_action text, p_clan bigint default null, p_joueur bigint default null,
  p_motif text default null, p_nom text default null, p_matricule integer default null) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_action in ('demander','annuler','accepter','refuser') then
    perform public.clan_traiter(case p_action when 'demander' then 'postuler' when 'annuler' then 'retirer' else p_action end,
      p_clan,null,p_joueur,null,false,true);
  else
    if p_action in ('creer','nommer') then perform pg_advisory_xact_lock(hashtext('clan_creation')); end if;
    perform public.gerer_clan_73(p_action,p_clan,p_joueur,p_motif,p_nom,p_matricule);
  end if;
end $$;

create or replace function public.mes_clans() returns jsonb
language sql stable security definer set search_path = '' as $$
  with effectif as (
    select clan_id,membre_id,etat,role from public.clan_joueurs
    union all
    select clan_id,joueur,'demande',null from public.clan_candidatures
      where type='candidature' and statut='attente' and (expire_le is null or expire_le>now())
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'nom', c.nom, 'chef', chef.nom_gamer, 'etat', moi.etat,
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
  where m.user_id = auth.uid() and not m.donnees_effacees
    and (m.statut = 'actif' or moi.etat is not null or public.est_admin())
    and (public.gestion_clan(c.id) or chef.id is not null or moi.etat is not null or public.est_admin())
$$;

revoke all on function public.clan_traiter(text,bigint,bigint,bigint,text,boolean,boolean),
  public.expirer_clans(),public.clan_affiliation() from public,anon,authenticated;
revoke all on function public.gerer_clan(text,bigint,bigint,text,text,integer),public.modifier_clan(bigint,jsonb),
  public.creation_clan(text,bigint,jsonb),public.recrutement_clan(bigint),
  public.repondre_clan(text,bigint,bigint,bigint,text,boolean) from public,anon;
grant execute on function public.gerer_clan(text,bigint,bigint,text,text,integer),public.modifier_clan(bigint,jsonb),
  public.creation_clan(text,bigint,jsonb),public.recrutement_clan(bigint),
  public.repondre_clan(text,bigint,bigint,bigint,text,boolean) to authenticated;
commit;

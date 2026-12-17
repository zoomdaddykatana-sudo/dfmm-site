-- L'ancien champ privé de l'inscription ne confère aucun droit.
create table public.clans (
  id bigint generated always as identity primary key,
  nom text not null check (length(nom) between 1 and 60)
);
create unique index clans_nom on public.clans(lower(nom));
create table public.clan_joueurs (
  clan_id bigint references public.clans(id),
  membre_id bigint references public.membres(id),
  etat text not null check (etat in ('chef','membre','demande','banni')),
  primary key (clan_id, membre_id)
);
create unique index clan_unique on public.clan_joueurs(membre_id) where etat <> 'banni';
create unique index chef_unique on public.clan_joueurs(clan_id) where etat = 'chef';
alter table public.clans enable row level security;
alter table public.clan_joueurs enable row level security;
revoke all on public.clans, public.clan_joueurs from public, anon, authenticated;
revoke all on sequence public.clans_id_seq from anon, authenticated;
grant select on public.clans, public.clan_joueurs to authenticated;
create policy sauvegarde on public.clans for select to authenticated using ((select public.est_admin()));
create policy sauvegarde on public.clan_joueurs for select to authenticated using ((select public.est_admin()));

create function public.mes_clans() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'nom', c.nom, 'chef', chef.nom_gamer, 'etat', moi.etat,
    'joueurs', case when moi.etat = 'chef' and m.statut = 'actif' then (
      select jsonb_agg(jsonb_build_object('id', j.membre_id, 'nom', p.nom_gamer,
        'matricule', p.matricule, 'etat', j.etat) order by p.nom_gamer)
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

create function public.gerer_clan(p_action text, p_clan bigint default null, p_joueur bigint default null,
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
  if chef is distinct from moi.id then raise exception 'Seul le chef de ce clan peut décider.'; end if;
  select etat into etat_joueur from public.clan_joueurs where clan_id = c.id and membre_id = p_joueur;
  if p_action = 'accepter' and etat_joueur = 'demande' then
    if not exists(select from public.membres where id = p_joueur and statut = 'actif' and not donnees_effacees) then
      raise exception 'Ce joueur est inactif.';
    end if;
    update public.clan_joueurs set etat = 'membre' where clan_id = c.id and membre_id = p_joueur;
    perform public.notifier(p_joueur,'Tu es membre de ' || c.nom || '.');
  elsif p_action = 'bannir' and etat_joueur = 'membre' then
    update public.clan_joueurs set etat = 'banni' where clan_id = c.id and membre_id = p_joueur;
    perform public.notifier(p_joueur,'Tu as été banni du clan ' || c.nom || '. Motif : ' || motif);
  elsif (p_action = 'refuser' and etat_joueur = 'demande') or (p_action = 'debannir' and etat_joueur = 'banni') then
    delete from public.clan_joueurs where clan_id = c.id and membre_id = p_joueur;
    perform public.notifier(p_joueur,case when p_action = 'refuser' then 'Demande refusée par ' else 'Bannissement levé pour ' end || c.nom || '.');
  else raise exception 'Action impossible. Actualise la page.';
  end if;
exception when unique_violation then raise exception 'Nom déjà pris, joueur déjà engagé ou banni de ce clan.';
end $$;
revoke all on function public.mes_clans(), public.gerer_clan(text,bigint,bigint,text,text,integer) from public, anon;
grant execute on function public.mes_clans(), public.gerer_clan(text,bigint,bigint,text,text,integer) to authenticated;

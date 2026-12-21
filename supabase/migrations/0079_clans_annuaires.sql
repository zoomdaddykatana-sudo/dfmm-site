-- Session F. Les anciennes préférences restent privées et sans inscription automatique.
alter table public.clan_preferences add cherche boolean not null default false,
  add constraint clan_choix_unique check (not (cherche and refus));

create function public.recherche_clan(p_cherche boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare moi bigint;
begin
  if p_cherche is not null then perform pg_advisory_xact_lock(hashtext('clan_creation')); end if;
  moi:=public.inscrit_clans();
  if moi is null then raise exception 'Compte indisponible.'; end if;
  if p_cherche is not null then
    if p_cherche and (not public.clan_libre(moi) or exists(select from public.clan_preferences where joueur=moi and refus))
      then raise exception 'Tu dois être libre et accepter les invitations.'; end if;
    insert into public.clan_preferences(joueur,refus,cherche) values(moi,false,p_cherche)
      on conflict(joueur) do update set cherche=excluded.cherche;
  end if;
  return jsonb_build_object('libre',public.clan_libre(moi),
    'cherche',coalesce((select cherche from public.clan_preferences where joueur=moi),false));
end $$;

-- Ne pas réinscrire un ancien affilié sans son accord après son départ.
create function public.clan_fin_recherche() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update public.clan_preferences set cherche=false where joueur=new.membre_id and cherche;
  return new;
end $$;
create trigger clan_fin_recherche after insert or update of etat on public.clan_joueurs
  for each row when (new.etat in ('chef','membre')) execute function public.clan_fin_recherche();

create function public.annuaire_clans() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'nom',nom,'tag',tag,'province',province,
    'modes',modes,'recrutement_ouvert',recrutement_ouvert,'logo',logo) order by nom),'[]')
  from public.clans where statut='reconnu' and (select public.inscrit_clans()) is not null
$$;

create function public.annuaire_joueurs_clan() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('nom',m.nom_gamer,'matricule',m.matricule) order by m.nom_gamer),'[]')
  from public.clan_preferences p join public.membres m on m.id=p.joueur
  where (select public.inscrit_clans()) is not null and p.cherche and not p.refus
    and m.statut='actif' and m.matricule is not null and not m.donnees_effacees
    and not public.est_suspendu(m.id,now()) and public.clan_libre(m.id)
$$;

-- Seuls les matricules déjà publiés peuvent recevoir un logo en lecture anonyme.
create function public.logos_clans(p_profils boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if p_profils is null or (p_profils and public.inscrit_clans() is null)
    or (not public.est_admin() and not exists(select from public.parametres where cle='clans_actifs' and valeur='true'))
    then return '{}'; end if;
  return (select coalesce(jsonb_object_agg('DFMM-'||m.matricule,
      case when p_profils then jsonb_build_object('logo',c.logo,'nom',c.nom) else to_jsonb(c.logo) end),'{}')
    from public.clan_joueurs j join public.clans c on c.id=j.clan_id join public.membres m on m.id=j.membre_id
    where j.etat in ('chef','membre') and c.statut='reconnu' and m.matricule is not null and not m.donnees_effacees
      and (p_profils or (c.logo is not null and 'DFMM-'||m.matricule in
        (select x #>> '{}' from public.publications p,
          lateral jsonb_path_query(p.contenu,'$.categories[*].lignes[*].mat') x))));
end $$;

revoke all on function public.clan_fin_recherche(),public.recherche_clan(boolean),public.annuaire_clans(),
  public.annuaire_joueurs_clan(),public.logos_clans(boolean) from public,anon,authenticated;
grant execute on function public.recherche_clan(boolean),public.annuaire_clans(),
  public.annuaire_joueurs_clan() to authenticated;
grant execute on function public.logos_clans(boolean) to anon,authenticated;

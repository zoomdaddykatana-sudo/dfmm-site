-- Session J. Les déclencheurs de 0076 ferment la période, conservent
-- le dernier rôle et archivent le clan si son dernier affilié s'en va.
begin;
create function public.clan_effacement() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  delete from public.clan_joueurs where membre_id=new.id and role is not null;
  update public.clan_motifs set commentaire=null where auteur=new.id and commentaire is not null;
  return null;
end $$;
create trigger clan_effacement after update of donnees_effacees on public.membres
  for each row when (new.donnees_effacees and old.donnees_effacees is distinct from true)
  execute function public.clan_effacement();

-- La nomination et la relève du chef ont déjà leurs propres notifications.
create function public.clan_grade_notifier() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform public.notifier(new.membre_id, (select nom from public.clans where id=new.clan_id)
    ||' · Ton nouveau rôle dans le clan est '
    ||case new.role when 'vice_chef' then 'vice-chef' when 'capitaine' then 'capitaine'
      when 'recrue' then 'recrue' else 'affilié' end||'.');
  return null;
end $$;
create trigger clan_grade_notifier after update on public.clan_joueurs
  for each row when (old.etat='membre' and new.etat='membre' and old.role is distinct from new.role)
  execute function public.clan_grade_notifier();
revoke all on function public.clan_effacement(),public.clan_grade_notifier() from public,anon,authenticated;
-- Seul le total est public. Aucune fiche ni liste de joueurs.
create function public.nombre_clans_reconnus() returns bigint
language sql stable security definer set search_path='' as $$
  select count(*) from public.clans where statut='reconnu'
    having exists(select from public.parametres where cle='clans_actifs' and valeur='true')
$$;
revoke all on function public.nombre_clans_reconnus() from public;
grant execute on function public.nombre_clans_reconnus() to anon, authenticated;

-- Dernière opération du lancement.
update public.parametres set valeur='true' where cle='clans_actifs';
commit;

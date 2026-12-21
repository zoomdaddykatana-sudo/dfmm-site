-- DFMM · Migration 0072 : limites des fiches de clan (contrôle 1 de Claude Code, 21/12/2026)
-- 0071 ne limitait ni la longueur des textes facultatifs ni le nombre de logos déposés par clan.
begin;

-- Textes de la fiche : messages clairs, sans toucher modifier_clan.
create function public.clan_limites() returns trigger
language plpgsql set search_path = '' as $$
begin
  if length(new.devise) > 120 then raise exception 'Devise limitée à 120 caractères.'; end if;
  if length(new.province) > 60 then raise exception 'Province limitée à 60 caractères.'; end if;
  if length(new.description) > 1000 then raise exception 'Description limitée à 1 000 caractères.'; end if;
  if length(new.reglement) > 5000 then raise exception 'Règlement limité à 5 000 caractères.'; end if;
  if jsonb_array_length(new.liens) > 5
    or exists(select from jsonb_array_elements_text(new.liens) l where length(l) > 300)
    then raise exception 'Cinq liens au plus, de 300 caractères chacun.'; end if;
  return new;
end $$;
create trigger clan_limites before insert or update on public.clans
  for each row execute function public.clan_limites();

-- Trois fichiers au plus par dossier de clan : le logo en place, le nouveau, un reste éventuel.
-- Le verrou évite que deux envois simultanés dépassent la limite.
create function public.depot_logo_clan_nouveau(chemin text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.depot_logo_clan(chemin) then return false; end if;
  perform pg_advisory_xact_lock(hashtext('logo_clan_' || split_part(chemin,'/',1)));
  return (select count(*) < 3 from storage.objects
    where bucket_id = 'clans' and split_part(name,'/',1) = split_part(chemin,'/',1));
end $$;
revoke all on function public.clan_limites(), public.depot_logo_clan_nouveau(text) from public, anon, authenticated;
grant execute on function public.depot_logo_clan_nouveau(text) to authenticated;

drop policy clans_depot on storage.objects;
create policy clans_depot on storage.objects for insert to authenticated
  with check (bucket_id = 'clans' and public.depot_logo_clan_nouveau(name));
commit;

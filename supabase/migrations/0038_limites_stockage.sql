-- =====================================================================
-- DFMM · Migration 0038 : limites du stockage des images (audit de décembre 2026, lot 2, points 2 et 24)
-- - Dossier « profils » : seul un membre actif, non suspendu, dépose la capture de son 2e compte, dans son
--   propre dossier, sous le nom que le site lui donne ; nombre de dépôts limité par jour et en tout.
-- - Dossier « captures » : un responsable garde au plus « captures_fichiers_max » fichiers par match libre.
-- - Une capture de 2e compte refusée par la base (demande non créée) peut être supprimée par son auteur.
-- - Katana voit la place utilisée et supprime les fichiers orphelins (Administration > Sauvegarde).
-- Ne supprime aucune donnée : 3 réglages, 5 fonctions, règles du stockage remplacées ou ajoutées.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('profils_depots_max_jour', '3',  'entier', 'Captures de profil (demande de 2e compte) envoyées par un membre en 24 h, au plus', 'Limites', 6),
  ('profils_fichiers_max',    '10', 'entier', 'Captures de profil (demande de 2e compte) gardées pour un membre, au plus',        'Limites', 7),
  ('captures_fichiers_max',   '4',  'entier', 'Fichiers de capture gardés pour un responsable dans un même match libre, au plus', 'Limites', 8);

-- ---------- Dossier « profils » : dépôt d'un membre ----------
-- Appelée par la règle du stockage. Le verrou évite que des envois simultanés dépassent la limite.
create function public.profils_depot_autorise(p_nom text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_u uuid := (select auth.uid()); v_m bigint; n int; n_jour int;
begin
  if v_u is null or coalesce(p_nom, '') !~ ('^' || v_u::text || '/compte2-[0-9]{1,16}\.jpg$') then return false; end if;
  select id into v_m from public.membres where user_id = v_u and statut = 'actif';
  if v_m is null or public.est_suspendu(v_m, clock_timestamp()) then return false; end if;
  perform pg_advisory_xact_lock(hashtext('dfmm-profils:' || v_u::text));
  select count(*), count(*) filter (where created_at > clock_timestamp() - interval '24 hours') into n, n_jour
    from storage.objects where bucket_id = 'profils' and left(name, 37) = v_u::text || '/';
  return n < coalesce((public.lire_param('profils_fichiers_max') #>> '{}')::int, 10)
     and n_jour < coalesce((public.lire_param('profils_depots_max_jour') #>> '{}')::int, 3);
end $$;

-- Capture de 2e compte du membre connecté qu'aucune demande n'utilise (envoi refusé par la base) :
-- il peut la voir et la supprimer.
create function public.profils_fichier_libre(p_nom text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
     and left(coalesce(p_nom, ''), 45) = (select auth.uid())::text || '/compte2-'
     and not exists (select 1 from public.demandes where details ->> 'capture' = p_nom)
$$;

-- Fichier de « profils » qui ne sert plus (aucune demande ni fiche d'inscription ne le cite) : Katana peut le supprimer.
create function public.profils_orphelin(p_nom text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select not exists (select 1 from public.demandes where details ->> 'capture' = p_nom)
     and not exists (select 1 from public.membres_prives where capture_profil = p_nom)
$$;

-- ---------- Dossier « captures » : nombre de fichiers par responsable et par match ----------
create function public.captures_depot_quota(p_nom text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_m bigint := public.mon_membre_lecteur(); v_pref text;
begin
  if v_m is null then return false; end if;
  v_pref := split_part(p_nom, '/', 1) || '/m' || v_m || '-';
  perform pg_advisory_xact_lock(hashtext('dfmm-captures:' || v_pref));
  return (select count(*) from storage.objects where bucket_id = 'captures' and left(name, length(v_pref)) = v_pref)
       < coalesce((public.lire_param('captures_fichiers_max') #>> '{}')::int, 4);
end $$;

-- ---------- Katana : place utilisée et fichiers orphelins ----------
-- Orphelin : fichier de plus d'une heure qu'aucune ligne ne cite (capture de match, demande, fiche d'inscription).
create function public.stockage_etat() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'dossiers', coalesce((select jsonb_object_agg(bucket_id, jsonb_build_object('fichiers', n, 'octets', o))
                            from (select bucket_id, count(*) n, coalesce(sum((metadata ->> 'size')::bigint), 0) o
                                    from storage.objects where bucket_id in ('profils', 'captures') group by bucket_id) t), '{}'::jsonb),
    'orphelins', coalesce((select jsonb_agg(jsonb_build_object('dossier', bucket_id, 'nom', name, 'octets', coalesce((metadata ->> 'size')::bigint, 0)) order by bucket_id, name)
                             from storage.objects o
                            where created_at < clock_timestamp() - interval '1 hour'
                              and ((bucket_id = 'captures' and not exists (select 1 from public.captures c where c.chemin = o.name))
                                or (bucket_id = 'profils' and public.profils_orphelin(o.name)))), '[]'::jsonb));
end $$;

-- ---------- Règles du stockage ----------
drop policy "profils : dépôt dans son dossier" on storage.objects;
create policy "profils : dépôt dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'profils' and public.profils_depot_autorise(name));
create policy "profils : lecture d'une capture non utilisée" on storage.objects for select to authenticated
  using (bucket_id = 'profils' and public.profils_fichier_libre(name));
create policy "profils : suppression d'une capture non utilisée" on storage.objects for delete to authenticated
  using (bucket_id = 'profils' and public.profils_fichier_libre(name));
create policy "profils : suppression administrateur des orphelins" on storage.objects for delete to authenticated
  using (bucket_id = 'profils' and (select public.est_admin()) and public.profils_orphelin(name));

drop policy "captures : dépôt par un responsable" on storage.objects;
create policy "captures : dépôt par un responsable" on storage.objects for insert to authenticated
  with check (bucket_id = 'captures' and public.depot_capture_autorise(name) and public.captures_depot_quota(name));

revoke all on function public.profils_depot_autorise(text), public.profils_fichier_libre(text), public.profils_orphelin(text),
  public.captures_depot_quota(text), public.stockage_etat() from public, anon;
grant execute on function public.profils_depot_autorise(text), public.profils_fichier_libre(text), public.profils_orphelin(text),
  public.captures_depot_quota(text), public.stockage_etat() to authenticated;

commit;

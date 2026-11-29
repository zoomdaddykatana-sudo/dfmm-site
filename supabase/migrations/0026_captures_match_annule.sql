-- =====================================================================
-- LEAGUE UV — DFMM · Supprimer les captures d'un match annulé · migration 0026
-- Décision de Katana du 29/11/2026 (texte « Données personnelles ») : les captures des matchs validés
-- sont gardées sans limite (archives de la ligue) ; celles d'un match annulé peuvent être effacées.
-- Bouton « Supprimer les captures » dans Administration > Créneaux. Le site fait 3 pas :
--   1. captures_match_annule(match) : liste des fichiers encore présents (match annulé seulement) ;
--   2. le site supprime ces fichiers dans le stockage « captures » (droit déjà donné à l'administrateur) ;
--   3. noter_captures_match_annule(match) : captures notées « écartées » avec le motif, registre complété.
-- Le vrai Supabase interdit d'effacer un fichier en SQL : c'est pour cela que le site s'en charge.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- Ne supprime rien : ajoute 2 fonctions réservées à l'administrateur.
-- =====================================================================
begin;

-- Fichiers encore présents : capture reçue, retenue ou refusée (une capture écartée ou annulée par
-- l'envoyeur n'a déjà plus de fichier).
create function public.captures_match_annule(p_match bigint) returns text[]
language plpgsql stable security definer set search_path = ''
as $$
declare v_st text;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  select statut into v_st from public.matchs where id = p_match;
  if v_st is null then raise exception 'Match introuvable.'; end if;
  if v_st <> 'annule' then raise exception 'Seules les captures d''un match annulé se suppriment.'; end if;
  return coalesce((select array_agg(chemin order by id) from public.captures
                    where match_id = p_match and statut in ('recue', 'retenue', 'refusee')), '{}');
end $$;

-- À appeler une fois les fichiers supprimés. Renvoie le nombre de captures notées.
create function public.noter_captures_match_annule(p_match bigint) returns int
language plpgsql security definer set search_path = ''
as $$
declare v_st text; v_motif text := 'Match annulé : capture supprimée'; n int;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  select statut into v_st from public.matchs where id = p_match for update;
  if v_st is null then raise exception 'Match introuvable.'; end if;
  if v_st <> 'annule' then raise exception 'Seules les captures d''un match annulé se suppriment.'; end if;
  insert into public.registre (match_id, type, membre_id, detail)
    select p_match, 'capture_ecartee', envoyeur_id, v_motif from public.captures
     where match_id = p_match and statut in ('recue', 'retenue', 'refusee');
  update public.captures set statut = 'ecartee', motif = v_motif
   where match_id = p_match and statut in ('recue', 'retenue', 'refusee');
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.captures_match_annule(bigint), public.noter_captures_match_annule(bigint) from public, anon;
grant execute on function public.captures_match_annule(bigint), public.noter_captures_match_annule(bigint) to authenticated;

commit;

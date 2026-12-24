-- 0112 : « Stockage des images » (Administration > Sauvegarde) compte aussi les logos des clans (audit du site, problème 23).
-- Mêmes cinq espaces que la copie des images (stockage_fichiers, 0108). Les fichiers orphelins ne changent pas. Rejouable.
CREATE OR REPLACE FUNCTION public.stockage_etat()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'dossiers', coalesce((select jsonb_object_agg(bucket_id, jsonb_build_object('fichiers', n, 'octets', o))
                            from (select bucket_id, count(*) n, coalesce(sum((metadata ->> 'size')::bigint), 0) o
                                    from storage.objects where bucket_id in ('profils', 'captures', 'affiches', 'clans', 'briefing-cartes') group by bucket_id) t), '{}'::jsonb),
    'orphelins', coalesce((select jsonb_agg(jsonb_build_object('dossier', bucket_id, 'nom', name, 'octets', coalesce((metadata ->> 'size')::bigint, 0)) order by bucket_id, name)
                             from storage.objects o
                            where created_at < clock_timestamp() - interval '1 hour'
                              and ((bucket_id = 'captures' and not exists (select 1 from public.captures c where c.chemin = o.name))
                                or (bucket_id = 'profils' and public.profils_orphelin(o.name))
                                or (bucket_id = 'affiches' and not exists (select 1 from public.agenda_evenements e where (e.affiche = o.name or e.vignette = o.name))
                                                           and not exists (select 1 from public.equipe_resultats r where r.affiche = o.name))
                                or (bucket_id = 'briefing-cartes' and not exists (select 1 from public.briefing_cartes b where b.fichier = o.name)))), '[]'::jsonb));
end $function$;

-- =====================================================================
-- DFMM Community — Migration 0070 : Équipe nationale, partie publique des rencontres (session 2, demande de Katana du 21/12/2026)
-- - Affiche de chaque manche, dessinée par le site (sans aucun chiffre de joueur) et rangée dans l'espace public « affiches ».
-- - Carte « Dernière victoire » sur l'accueil, visible « equipe_victoire_jours » jours après la publication des résultats.
-- - Rien ne compte dans la LEAGUE UV ; jamais de classement ni de « meilleur » (lignes par ordre alphabétique).
-- À exécuter UNE fois dans Supabase. Ne supprime rien.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre, minimum) values
  ('equipe_victoire_jours', '14', 'entier', 'Accueil : carte « Dernière victoire » de l''équipe nationale visible X jours après la publication des résultats (0 = jamais)', 'Équipe nationale', 4, 0);

-- ---------- 1. Affiche de chaque manche ----------
alter table public.equipe_resultats add column affiche text check (affiche is null or affiche ~ '^[0-9a-z-]{1,80}\.jpg$');
comment on column public.equipe_resultats.affiche is 'Affiche de la manche (espace public « affiches »), dessinée par le site, sans chiffre de joueur';

-- Katana note l'affiche qu'il vient d'envoyer ; renvoie l'ancienne (à supprimer par le site).
create function public.equipe_affiche_manche(p_match bigint, p_manche integer, p_nom text) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_anc text;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if p_nom is not null and p_nom !~ '^[0-9a-z-]{1,80}\.jpg$' then raise exception 'Nom d''affiche invalide.'; end if;
  select affiche into v_anc from public.equipe_resultats where match_id = p_match and manche = p_manche for update;
  if not found then raise exception 'Manche introuvable.'; end if;
  update public.equipe_resultats set affiche = p_nom where match_id = p_match and manche = p_manche;
  return case when v_anc is distinct from p_nom then v_anc end;
end $$;

-- ---------- 2. Lecture d'une rencontre : l'affiche en plus ----------
create or replace function public.equipe_rencontre_json(p_match bigint, p_admin boolean) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'resultat', public.equipe_resultat_match(p_match),
    'manches', coalesce((select jsonb_agg(jsonb_build_object('n', r.manche, 'carte', r.carte, 'joue_le', r.joue_le, 'resultat', r.resultat, 'affiche', r.affiche)
                           || case when p_admin then jsonb_build_object('faction', r.faction) else '{}'::jsonb end order by r.manche)
                         from public.equipe_resultats r where r.match_id = p_match), '[]'),
    'lignes', coalesce((select jsonb_agg(jsonb_build_object('manche', p.manche, 'joueur_id', p.joueur_id, 'pseudo', p.pseudo,
                           'score', p.score, 'elim', p.elim, 'morts', p.morts, 'assist', p.assist, 'med', p.med, 'ing', p.ing,
                           'obj', p.obj, 'tac', p.tac, 'parti', p.parti) order by p.manche, lower(p.pseudo))
                         from public.equipe_participations p where p.match_id = p_match), '[]'))
$$;

-- ---------- 3. Accueil : dernière victoire publiée, pendant « equipe_victoire_jours » jours ----------
create function public.equipe_derniere_victoire() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', e.id, 'type', e.type, 'adversaire', e.adversaire, 'debut', e.debut, 'publies_le', e.resultats_publies_le,
           'manches', coalesce((select jsonb_agg(jsonb_build_object('n', r.manche, 'carte', r.carte, 'resultat', r.resultat, 'affiche', r.affiche) order by r.manche)
                                  from public.equipe_resultats r where r.match_id = e.id and r.resultat <> 'non_jouee'), '[]'))
    from public.equipe_matchs e
   where e.resultats_publies_le is not null and e.statut <> 'annule'
     and public.equipe_param_int('equipe_victoire_jours', 14) > 0
     and e.resultats_publies_le + make_interval(days => public.equipe_param_int('equipe_victoire_jours', 14)) > clock_timestamp()
     and public.equipe_resultat_match(e.id) = 'victoire'
   order by e.debut desc
   limit 1
$$;

-- ---------- 4. Stockage des images : une affiche de manche n'est pas orpheline ----------
create or replace function public.stockage_etat() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'dossiers', coalesce((select jsonb_object_agg(bucket_id, jsonb_build_object('fichiers', n, 'octets', o))
                            from (select bucket_id, count(*) n, coalesce(sum((metadata ->> 'size')::bigint), 0) o
                                    from storage.objects where bucket_id in ('profils', 'captures', 'affiches', 'briefing-cartes') group by bucket_id) t), '{}'::jsonb),
    'orphelins', coalesce((select jsonb_agg(jsonb_build_object('dossier', bucket_id, 'nom', name, 'octets', coalesce((metadata ->> 'size')::bigint, 0)) order by bucket_id, name)
                             from storage.objects o
                            where created_at < clock_timestamp() - interval '1 hour'
                              and ((bucket_id = 'captures' and not exists (select 1 from public.captures c where c.chemin = o.name))
                                or (bucket_id = 'profils' and public.profils_orphelin(o.name))
                                or (bucket_id = 'affiches' and not exists (select 1 from public.agenda_evenements e where (e.affiche = o.name or e.vignette = o.name))
                                                           and not exists (select 1 from public.equipe_resultats r where r.affiche = o.name))
                                or (bucket_id = 'briefing-cartes' and not exists (select 1 from public.briefing_cartes b where b.fichier = o.name)))), '[]'::jsonb));
end $$;

-- ---------- 5. Droits ----------
revoke all on function public.equipe_affiche_manche(bigint, integer, text) from public, anon;
grant execute on function public.equipe_affiche_manche(bigint, integer, text) to authenticated;
revoke all on function public.equipe_derniere_victoire() from public;
grant execute on function public.equipe_derniere_victoire() to anon, authenticated;
revoke all on function public.equipe_rencontre_json(bigint, boolean) from public, anon, authenticated;

commit;

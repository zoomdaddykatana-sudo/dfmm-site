-- =====================================================================
-- DFMM Community — Migration 0081 : Équipe nationale, publication manche par manche (demande de Katana du 21/12/2026)
-- - Case « Publier cette manche » (cochée par défaut) : une manche décochée reste enregistrée, mais ni ses chiffres,
--   ni ses joueurs, ni son affiche ne sont montrés au public (étranger dans l'équipe, erreur de saisie…).
-- - Le résultat (« Victoire ») et le total des manches gagnées se calculent toujours sur TOUTES les manches jouées.
-- À exécuter UNE fois dans Supabase. Ne supprime rien.
-- =====================================================================
begin;

alter table public.equipe_resultats add column publiee boolean not null default true;
comment on column public.equipe_resultats.publiee is 'Faux : manche gardée hors du public (chiffres, joueurs, affiche), mais comptée dans le résultat';

-- ---------- 1. Katana coche ou décoche une manche ----------
create function public.equipe_publier_manche(p_match bigint, p_manche integer, p_publiee boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  update public.equipe_resultats set publiee = coalesce(p_publiee, true) where match_id = p_match and manche = p_manche;
  if not found then raise exception 'Manche introuvable.'; end if;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Match n° ' || p_match,
    'Manche ' || p_manche || case when coalesce(p_publiee, true) then ' publiée' else ' gardée hors du public' end);
end $$;

-- ---------- 2. Lecture d'une rencontre : manches publiées seulement pour le public, total des manches pour tous ----------
create or replace function public.equipe_rencontre_json(p_match bigint, p_admin boolean) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'resultat', public.equipe_resultat_match(p_match),
    'bilan', (select jsonb_build_object('jouees', count(*) filter (where resultat <> 'non_jouee'),
                       'victoires', count(*) filter (where resultat = 'victoire'), 'defaites', count(*) filter (where resultat = 'defaite'),
                       'nuls', count(*) filter (where resultat = 'nul'),
                       'cachees', count(*) filter (where resultat <> 'non_jouee' and not publiee))
                from public.equipe_resultats where match_id = p_match),
    'manches', coalesce((select jsonb_agg(jsonb_build_object('n', r.manche, 'carte', r.carte, 'joue_le', r.joue_le, 'resultat', r.resultat, 'affiche', r.affiche)
                           || case when p_admin then jsonb_build_object('faction', r.faction, 'publiee', r.publiee) else '{}'::jsonb end order by r.manche)
                         from public.equipe_resultats r where r.match_id = p_match and (p_admin or r.publiee)), '[]'),
    'lignes', coalesce((select jsonb_agg(jsonb_build_object('manche', p.manche, 'joueur_id', p.joueur_id, 'pseudo', p.pseudo,
                           'score', p.score, 'elim', p.elim, 'morts', p.morts, 'assist', p.assist, 'med', p.med, 'ing', p.ing,
                           'obj', p.obj, 'tac', p.tac, 'parti', p.parti) order by p.manche, lower(p.pseudo))
                         from public.equipe_participations p join public.equipe_resultats r on r.match_id = p.match_id and r.manche = p.manche
                        where p.match_id = p_match and (p_admin or r.publiee)), '[]'))
$$;

-- ---------- 3. Liste publique : un joueur seulement présent dans une manche cachée n'apparaît pas comme invité ----------
create or replace function public.equipe_publique() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'maintenant', clock_timestamp(),
    'moi', jsonb_build_object('connecte', (select auth.uid()) is not null, 'admin', public.est_admin(),
                              'commandant', public.est_commandant(),
                              'joueur_id', (select j.id from public.equipe_joueurs j
                                             join public.comptes_jeu c on c.uid = j.uid
                                             join public.membres m on m.id = c.membre_id
                                            where m.user_id = (select auth.uid()) limit 1)),
    'joueurs', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'categories', to_jsonb(j.categories),
                          'ancien', j.ancien, 'entree_le', j.entree_le, 'inscrit', public.equipe_membre_du_uid(j.uid) is not null)
                          order by lower(j.pseudo)) from public.equipe_joueurs j where j.effectif), '[]'),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'inscrit', public.equipe_membre_du_uid(j.uid) is not null)
                          order by lower(j.pseudo)) from public.equipe_joueurs j
                          where not j.effectif and exists (select 1 from public.equipe_participations p join public.equipe_matchs e on e.id = p.match_id
                                                             join public.equipe_resultats r on r.match_id = p.match_id and r.manche = p.manche
                                                             where p.joueur_id = j.id and e.resultats_publies_le is not null and r.publiee)), '[]'),
    'matchs', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'type', e.type, 'adversaire', e.adversaire, 'format', e.format,
                          'debut', e.debut, 'manches', e.manches, 'notes', e.notes, 'statut', e.statut, 'composition_le', e.composition_le,
                          'composition', (select coalesce(jsonb_agg(jsonb_build_object('joueur_id', c.joueur_id, 'pseudo', coalesce(j.pseudo, c.pseudo),
                                            'role', c.role, 'squad', c.squad) order by c.role desc, c.squad nulls last, lower(coalesce(j.pseudo, c.pseudo))), '[]')
                                          from public.equipe_compositions c left join public.equipe_joueurs j on j.id = c.joueur_id
                                         where c.match_id = e.id),
                          'rencontre', case when e.resultats_publies_le is not null then public.equipe_rencontre_json(e.id, false) end)
                          order by e.debut) from public.equipe_matchs e), '[]'))
$$;

-- ---------- 4. Accueil : affiches et cartes des manches publiées seulement ----------
create or replace function public.equipe_derniere_victoire() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', e.id, 'type', e.type, 'adversaire', e.adversaire, 'debut', e.debut, 'publies_le', e.resultats_publies_le,
           'manches', coalesce((select jsonb_agg(jsonb_build_object('n', r.manche, 'carte', r.carte, 'resultat', r.resultat, 'affiche', r.affiche) order by r.manche)
                                  from public.equipe_resultats r where r.match_id = e.id and r.resultat <> 'non_jouee' and r.publiee), '[]'))
    from public.equipe_matchs e
   where e.resultats_publies_le is not null and e.statut <> 'annule'
     and public.equipe_param_int('equipe_victoire_jours', 14) > 0
     and e.resultats_publies_le + make_interval(days => public.equipe_param_int('equipe_victoire_jours', 14)) > clock_timestamp()
     and public.equipe_resultat_match(e.id) = 'victoire'
   order by e.debut desc
   limit 1
$$;

-- ---------- 5. Publier : au moins une manche cochée ----------
create or replace function public.equipe_publier_resultats(p_match bigint, p_publier boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if coalesce(p_publier, false) and not exists (select 1 from public.equipe_resultats where match_id = p_match) then
    raise exception 'Enregistre d''abord au moins une manche.';
  end if;
  if coalesce(p_publier, false) and not exists (select 1 from public.equipe_resultats where match_id = p_match and publiee) then
    raise exception 'Coche au moins une manche à publier.';
  end if;
  update public.equipe_matchs set resultats_publies_le = case when coalesce(p_publier, false) then coalesce(resultats_publies_le, clock_timestamp()) end
   where id = p_match;
  if not found then raise exception 'Match introuvable.'; end if;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Match n° ' || p_match,
    case when coalesce(p_publier, false) then 'Résultats publiés' else 'Résultats retirés du public' end);
end $$;

revoke all on function public.equipe_publier_manche(bigint, integer, boolean) from public, anon;
grant execute on function public.equipe_publier_manche(bigint, integer, boolean) to authenticated;

commit;

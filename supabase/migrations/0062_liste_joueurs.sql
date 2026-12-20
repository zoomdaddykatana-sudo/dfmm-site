-- =====================================================================
-- DFMM · Liste des joueurs pour les membres · migration 0062
-- Demande de Katana du 20/12/2026 : dans Discussions, une liste de tous les membres validés
-- (actifs et suspendus), visible seulement par les membres inscrits connectés :
--   - nom de gamer, matricule, pseudos de ses comptes (le compte actif en premier), bouton « Copier » ;
--   - l'UID d'un compte n'apparaît que si le joueur a coché « Afficher mon UID aux membres »
--     dans Mon compte (décoché par défaut ; texte du chapitre 13 validé par Katana le 20/12/2026) ;
--   - les fiches aux données effacées n'apparaissent pas ; les comptes remplacés non plus.
-- Contenu : 1 colonne, 2 fonctions. Aucune donnée modifiée.
-- =====================================================================
begin;

alter table public.membres add column uid_public boolean not null default false;

-- Liste : réservée aux membres validés (statut actif, même suspendus) et à l'administration.
create function public.liste_joueurs() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_admin boolean := public.est_admin();
begin
  if not v_admin and not exists (select 1 from public.membres
                                  where user_id = (select auth.uid()) and statut = 'actif' and matricule is not null) then
    raise exception 'Liste réservée aux membres inscrits.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'matricule', m.matricule,
             'nom', m.nom_gamer,
             'suspendu', public.est_suspendu(m.id, clock_timestamp()),
             'comptes', coalesce((
               select jsonb_agg(jsonb_build_object(
                        'pseudo', c.pseudo,
                        'actif', c.statut = 'actif',
                        'uid', case when m.uid_public then c.uid end)
                      order by (c.statut = 'actif') desc, c.id)
                 from public.comptes_jeu c
                where c.membre_id = m.id and c.statut <> 'remplace'), '[]'::jsonb))
           order by m.matricule)
      from public.membres m
     where m.statut = 'actif' and m.matricule is not null and not m.donnees_effacees), '[]'::jsonb);
end $$;

-- Mon compte : afficher ou cacher mon UID dans la liste. Rend la nouvelle valeur.
create function public.regler_uid_public(p_public boolean) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  if p_public is null then raise exception 'Choix manquant.'; end if;
  update public.membres set uid_public = p_public
   where user_id = (select auth.uid()) and statut = 'actif' and not donnees_effacees
   returning id into v_id;
  if v_id is null then raise exception 'Réglage réservé aux membres inscrits.'; end if;
  return p_public;
end $$;

revoke all on function public.liste_joueurs() from public, anon;
revoke all on function public.regler_uid_public(boolean) from public, anon;
grant execute on function public.liste_joueurs() to authenticated;
grant execute on function public.regler_uid_public(boolean) to authenticated;

commit;

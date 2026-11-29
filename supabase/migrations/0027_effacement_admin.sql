-- =====================================================================
-- LEAGUE UV — DFMM · Pas d'effacement des données d'un compte administrateur · migration 0027
-- Décision de Katana du 29/11/2026 (étape G, choix A) : quand Katana est connecté en administrateur,
-- il voit aussi son espace membre « Mon compte » (DFMM-6, hors concours, relié à sa connexion
-- administrateur), sans le bouton « Demander l'effacement de mes données ».
-- Raison : effacer les données de DFMM-6 supprimerait le compte de connexion, donc l'accès
-- administrateur de Katana. La base le refuse désormais aussi, à la demande comme à l'exécution.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- Ne supprime rien : remplace 2 fonctions existantes (mêmes droits qu'avant).
-- =====================================================================
begin;

-- Demande d'effacement : refusée pour un compte administrateur.
create or replace function public.demander_effacement() returns bigint
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype; v_id bigint;
begin
  if (select public.est_admin()) then
    raise exception 'Le compte administrateur ne peut pas demander l''effacement de ses données : cela fermerait l''accès à l''administration.';
  end if;
  select * into m from public.membres where user_id = (select auth.uid());
  if not found then raise exception 'Aucune fiche membre liée à ce compte.'; end if;
  if m.donnees_effacees then raise exception 'Vos données sont déjà effacées.'; end if;
  if exists (select 1 from public.demandes where membre_id = m.id and type = 'effacement' and statut in ('en_attente', 'precisions')) then
    raise exception 'Une demande d''effacement est déjà en cours.';
  end if;
  insert into public.demandes (membre_id, type, details) values (m.id, 'effacement', '{}'::jsonb) returning id into v_id;
  insert into public.journal (type, objet, decision) values ('Demande', coalesce('DFMM-' || m.matricule, m.id::text), 'Demande d''effacement des données reçue');
  return v_id;
end $$;

-- Exécution de l'effacement (fonction « effacer-donnees », rôle serveur) : refusée si le membre est
-- relié à un compte administrateur. Rien n'est effacé dans ce cas.
create or replace function public.effacer_donnees_membre(p_demande bigint) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare d public.demandes%rowtype; m public.membres%rowtype; v_captures text[];
begin
  select * into d from public.demandes where id = p_demande for update;
  if not found or d.type <> 'effacement' then raise exception 'Demande d''effacement introuvable.'; end if;
  if d.statut not in ('en_attente', 'precisions') then raise exception 'Cette demande a déjà été traitée.'; end if;
  select * into m from public.membres where id = d.membre_id for update;
  if m.user_id is not null and exists (select 1 from public.admins where user_id = m.user_id) then
    raise exception 'Ce membre est relié au compte administrateur : ses données ne peuvent pas être effacées (l''accès à l''administration serait fermé).';
  end if;
  select array_remove(array_agg(distinct x), null) into v_captures from (
    select capture_profil as x from public.membres_prives where membre_id = m.id
    union all
    select details->>'capture' from public.demandes where membre_id = m.id and type = 'compte2') t;
  update public.membres_prives set nom_reel = null, date_naissance = null, genre = null, residence = null, province = null,
    zone = null, pays = null, comprend_mg = null, parle_mg = null, email = null, facebook = null, capture_profil = null,
    modifie_le = clock_timestamp()
  where membre_id = m.id;
  update public.demandes set details = details - 'capture' where membre_id = m.id and type = 'compte2';
  update public.membres set donnees_effacees = true where id = m.id;
  update public.demandes set statut = 'acceptee', decide_le = clock_timestamp(), motif_decision = 'Données personnelles effacées' where id = d.id;
  insert into public.journal (type, objet, decision)
  values ('Données', coalesce('DFMM-' || m.matricule, m.id::text), 'Données personnelles effacées sur demande ; accès fermé');
  return jsonb_build_object('user_id', m.user_id, 'captures', coalesce(to_jsonb(v_captures), '[]'::jsonb));
end $$;

-- Droits inchangés (rappelés par sécurité).
revoke all on function public.effacer_donnees_membre(bigint) from public, anon, authenticated;
grant execute on function public.effacer_donnees_membre(bigint) to service_role;
revoke all on function public.demander_effacement() from public, anon;
grant execute on function public.demander_effacement() to authenticated;

commit;

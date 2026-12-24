-- 0113 : effacement des données relançable (audit du site, problème 4).
-- Avant : si la suppression des captures ou du compte échouait, la demande était déjà « acceptée » et ne pouvait plus être relancée.
-- Maintenant : ce qui reste à supprimer est noté dans la demande (details.a_finir : identifiant du compte et noms de fichiers),
-- la fonction « effacer-donnees » peut être rappelée, et la note est retirée quand tout est supprimé. Rejouable.
create or replace function public.effacer_donnees_membre(p_demande bigint) returns jsonb
language plpgsql security definer set search_path = ''
as $function$
declare d public.demandes%rowtype; m public.membres%rowtype; v_captures text[]; v_reste jsonb;
begin
  select * into d from public.demandes where id = p_demande for update;
  if not found or d.type <> 'effacement' then raise exception 'Demande d''effacement introuvable.'; end if;
  -- Relance : les données de la base sont déjà effacées, seul le reste est rendu.
  if d.statut = 'acceptee' and jsonb_typeof(d.details -> 'a_finir') = 'object' then return d.details -> 'a_finir'; end if;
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
  -- L'alias redevient le pseudo (déjà public) et les notifications reçues sont supprimées (Katana, 24/12/2026).
  update public.membres set donnees_effacees = true, alias = nom_gamer where id = m.id;
  delete from public.notifications where membre_id = m.id;
  v_reste := jsonb_build_object('user_id', m.user_id, 'captures', coalesce(to_jsonb(v_captures), '[]'::jsonb));
  update public.demandes set statut = 'acceptee', decide_le = clock_timestamp(), motif_decision = 'Données personnelles effacées',
    details = coalesce(details, '{}'::jsonb) || jsonb_build_object('a_finir', v_reste) where id = d.id;
  insert into public.journal (type, objet, decision)
  values ('Données', coalesce('DFMM-' || m.matricule, m.id::text), 'Données personnelles effacées sur demande ; accès fermé');
  return v_reste;
end $function$;
revoke all on function public.effacer_donnees_membre(bigint) from public, anon, authenticated;
grant execute on function public.effacer_donnees_membre(bigint) to service_role;

-- Appelée par la fonction « effacer-donnees » quand les captures et le compte sont vraiment supprimés.
create or replace function public.effacement_termine(p_demande bigint) returns void
language sql security definer set search_path = ''
as $$ update public.demandes set details = details - 'a_finir' where id = p_demande and type = 'effacement'; $$;
revoke all on function public.effacement_termine(bigint) from public, anon, authenticated;
grant execute on function public.effacement_termine(bigint) to service_role;

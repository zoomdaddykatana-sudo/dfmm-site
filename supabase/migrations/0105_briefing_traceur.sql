-- =====================================================================
-- DFMM · Salle de briefing · traceur des phases, versions et usages · migration 0105
-- Refonte du briefing, session 6 (docs/REFONTE-BRIEFING.md, travail 10, parties C6 et F2.6).
--   - briefing_calque_garder : enregistre une phase seulement si elle n'a pas changé ailleurs depuis sa lecture (modifie_le) ;
--   - briefing_calque_usages : séances et plans qui utilisent une phase, montrés avant de la supprimer.
-- briefing_calque_enregistrer (0102) ne change pas : une page restée sur l'ancienne version du site continue de marcher.
-- Aucune donnée modifiée ni supprimée.
-- =====================================================================
begin;

-- p_id nul : nouvelle phase. Sinon p_version = modifie_le lu avec la phase.
create function public.briefing_calque_garder(p_carte bigint, p_id bigint, p_nom text, p_ordre integer, p_donnees jsonb, p_version timestamptz) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_version timestamptz; v_id bigint;
begin
  perform public.briefing_verifier_admin();
  if p_id is not null then
    -- Verrou gardé jusqu'à la fin : deux appareils ne passent pas le contrôle ensemble.
    select k.modifie_le into v_version from public.briefing_calques k where k.id = p_id and k.carte_id = p_carte for update;
    if not found then raise exception 'Phase introuvable, elle a été supprimée sur un autre appareil.'; end if;
    if v_version is distinct from p_version then raise exception 'Une autre version de cette phase existe, enregistrée sur un autre appareil.'; end if;
  end if;
  v_id := public.briefing_calque_enregistrer(p_carte, p_id, p_nom, p_ordre, p_donnees);
  return (select jsonb_build_object('id', k.id, 'modifie_le', k.modifie_le) from public.briefing_calques k where k.id = v_id);
end $$;

-- Mêmes règles que briefing_calque_supprimer (0103) : une séance ouverte ou un plan bloque, une séance fermée non.
create function public.briefing_calque_usages(p_id bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_carte bigint;
begin
  perform public.briefing_verifier_admin();
  select k.carte_id into v_carte from public.briefing_calques k where k.id = p_id;
  if not found then raise exception 'Phase introuvable.'; end if;
  return jsonb_build_object(
    'ouvertes', coalesce((select jsonb_agg(s.titre order by s.id) from public.briefing_seances s where s.statut = 'ouverte'
       and (s.calque_id = p_id or exists (select 1 from public.briefing_traits(s.id, v_carte, p_id)))), '[]'),
    'fermees', (select count(*) from public.briefing_seances s where s.statut = 'fermee' and s.calque_id = p_id),
    'plans', coalesce((select jsonb_agg(p.nom order by p.id) from public.briefing_plans p
       where exists (select 1 from public.briefing_plan_phases f where f.plan_id = p.id and f.calque_id = p_id)), '[]'));
end $$;

revoke all on function public.briefing_calque_garder(bigint, bigint, text, integer, jsonb, timestamptz), public.briefing_calque_usages(bigint) from public, anon, authenticated;
grant execute on function public.briefing_calque_garder(bigint, bigint, text, integer, jsonb, timestamptz), public.briefing_calque_usages(bigint) to authenticated;

commit;

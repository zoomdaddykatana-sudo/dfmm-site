-- =====================================================================
-- LEAGUE UV — DFMM · Copie des discussions pour lire sans Internet · migration 0093
-- Demande de Katana du 22/12/2026 : tout doit être lisible hors connexion, selon la dernière connexion.
-- L'application prépare la copie des discussions sans les ouvrir : cette lecture ne marque donc rien comme lu.
-- Mêmes droits et même réponse que discussions_lire. À exécuter UNE fois dans Supabase. Ne supprime rien.
-- =====================================================================
begin;

create or replace function public.discussions_copie(p_cle text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_gid bigint; v_avant bigint; v_res jsonb;
begin
  m := public.disc_moi();
  select id into v_gid from public.discussions_groupes where cle = p_cle;
  select dernier_id into v_avant from public.discussions_lus where membre_id = m.id and groupe_id = v_gid for update;
  v_res := public.discussions_lire(p_cle);   -- refuse une discussion introuvable ou réservée
  -- discussions_lire note la lecture : remise comme avant.
  if v_avant is null then
    delete from public.discussions_lus where membre_id = m.id and groupe_id = v_gid;
  else
    update public.discussions_lus set dernier_id = v_avant where membre_id = m.id and groupe_id = v_gid;
  end if;
  return v_res;
end $$;
revoke all on function public.discussions_copie(text) from public, anon;
grant execute on function public.discussions_copie(text) to authenticated;

commit;

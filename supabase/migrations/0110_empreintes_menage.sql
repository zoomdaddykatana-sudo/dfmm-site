-- DFMM · Empreintes de connexion effacées seules · migration 0110
-- Accord de Katana du 24/12/2026 (audit du site, problème 19, texte du chapitre 13 : « au plus tard après 3 jours »).
-- Avant : une empreinte de plus de 24 h partait seulement à la demande suivante. Maintenant : ménage chaque nuit.
-- Les limites portent sur 24 h au plus : rien d'utile n'est effacé. Les lignes d'inscription et de don restent, sans empreinte.
begin;

create function public.empreintes_menage() returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_avant timestamptz := clock_timestamp() - interval '24 hours'; n int; t int := 0;
begin
  update public.inscription_essais set empreinte_ip = null where empreinte_ip is not null and cree_le < v_avant;
  get diagnostics n = row_count; t := t + n;
  update public.contributions set empreinte_ip = null where empreinte_ip is not null and declare_le < v_avant;
  get diagnostics n = row_count; t := t + n;
  delete from prive.mdp_oublis where cree_le < v_avant;
  get diagnostics n = row_count; t := t + n;
  return t;
end $$;
revoke all on function public.empreintes_menage() from public, anon, authenticated;

-- Chaque nuit à 00 h 41 UTC = 03 h 41 à Madagascar (pg_cron, absent de la base locale de test).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dfmm-empreintes-menage', '41 0 * * *', 'select public.empreintes_menage()');
  end if;
end $$;

-- Premier passage tout de suite.
select public.empreintes_menage();

commit;

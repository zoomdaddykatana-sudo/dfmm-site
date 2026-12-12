-- =====================================================================
-- DFMM · Agenda : durée de conservation des inscriptions · migration 0036
-- Décision de Katana du 12/12/2026 (« 30 jours ») : les inscriptions à un événement de l'agenda (Extraction,
-- Détonation) sont supprimées 30 jours après l'événement, avec ses squads, ses équipes et le tableau du tournoi.
-- L'événement lui-même (titre, date, carte, paramètres : aucune donnée personnelle) est gardé.
-- Durée réglable dans Administration > Paramètres, section « Agenda » (réglage agenda_conservation_jours).
-- Ménage chaque nuit à 03 h 17 (heure de Madagascar) par une tâche pg_cron « dfmm-agenda-menage ».
-- Contenu : 1 réglage, 1 fonction, 1 tâche. Aucune donnée existante n'est modifiée.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('agenda_conservation_jours', '30', 'entier',
   'Inscriptions aux événements de l''agenda (squads, équipes, tableau du tournoi) supprimées X jours après l''événement', 'Agenda', 1);

-- Supprime les inscriptions, squads, équipes et rencontres des événements commencés depuis plus de X jours.
-- Renvoie le nombre d'inscriptions supprimées ; une ligne dans le journal si quelque chose a été supprimé.
create function public.agenda_menage() returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_jours int := coalesce((select (valeur #>> '{}')::int from public.parametres where cle = 'agenda_conservation_jours'), 30);
  v_evts bigint[];
  n int := 0; q int := 0;
begin
  select array_agg(id) into v_evts from public.agenda_evenements
   where debut < clock_timestamp() - make_interval(days => v_jours);
  if v_evts is null then return 0; end if;
  delete from public.agenda_rencontres where evenement_id = any (v_evts);
  delete from public.agenda_inscrits where evenement_id = any (v_evts);
  get diagnostics n = row_count;
  delete from public.agenda_equipes where evenement_id = any (v_evts);
  get diagnostics q = row_count;
  if n > 0 or q > 0 then
    insert into public.journal (type, objet, decision)
    values ('Agenda', 'Ménage', n || ' inscription(s) et ' || q || ' squad(s) ou équipe(s) supprimée(s), ' || v_jours || ' jours après l''événement');
  end if;
  return n;
end $$;
revoke all on function public.agenda_menage() from public, anon, authenticated;

-- Tâche chaque nuit à 00 h 17 UTC = 03 h 17 à Madagascar (pg_cron, absent de la base locale de test).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dfmm-agenda-menage', '17 0 * * *', 'select public.agenda_menage()');
  end if;
end $$;

commit;

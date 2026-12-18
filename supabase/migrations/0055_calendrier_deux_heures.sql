-- =====================================================================
-- DFMM · LEAGUE UV · Calendrier à deux heures · migration 0055
-- Décision de Katana du 18/12/2026 : matchs de l'administration le mercredi à 20 h 30 et le dimanche à 15 h 00,
-- dès maintenant (le samedi 19/12/2026 est retiré ; premier dimanche le 20/12/2026).
--  - nouveau réglage « calendrier_heure_2 » : heure du 2e jour (« calendrier_heure » devient l'heure du 1er jour) ;
--  - debut_jour prend l'heure du jour de la semaine ;
--  - calendrier_preparer se réorganise seul quand les jours changent : une date à venir tombée sur un jour retiré
--    (sans salle ni match) est supprimée, les dates manquantes sont créées, les heures et les cartes recalculées.
-- Ne touche ni aux dates passées ni aux matchs enregistrés.
-- =====================================================================
begin;

-- ---------- Réglages (Administration > Paramètres > Calendrier) ----------
update public.parametres set ordre = ordre + 1 where section = 'Calendrier' and ordre >= 2;
update public.parametres set ordre = 2, libelle = 'Heure de début des matchs de Katana (1er jour)' where cle = 'calendrier_heure';
insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('calendrier_heure_2', '"15:00"', 'heure', 'Heure de début des matchs de Katana (2e jour)', 'Calendrier', 4)
on conflict (cle) do nothing;

-- ---------- Début d'une date : heure du 2e jour si la date tombe ce jour-là ----------
create or replace function public.debut_jour(p_jour date) returns timestamptz
language sql stable security definer set search_path = ''
as $$ select (p_jour + (case when extract(dow from p_jour)::int = (public.lire_param('calendrier_jour_2') #>> '{}')::int
                                  and (public.lire_param('calendrier_jour_1') #>> '{}')::int <> (public.lire_param('calendrier_jour_2') #>> '{}')::int
                                  and public.lire_param('calendrier_heure_2') is not null
                             then public.lire_param('calendrier_heure_2') else public.lire_param('calendrier_heure') end #>> '{}')::time)
              at time zone 'Indian/Antananarivo' $$;

-- ---------- Dates à venir : suivent les jours et les heures réglés ----------
create or replace function public.calendrier_preparer() returns void
language plpgsql security definer set search_path = ''
as $$
declare v_j1 int := (public.lire_param('calendrier_jour_1') #>> '{}')::int; v_j2 int := (public.lire_param('calendrier_jour_2') #>> '{}')::int;
        v_n int := greatest(1, coalesce((public.lire_param('calendrier_dates_affichees') #>> '{}')::int, 4));
        v_d date := (clock_timestamp() at time zone 'Indian/Antananarivo')::date; v_futures int := 0; i int := 0; v_auj date := (clock_timestamp() at time zone 'Indian/Antananarivo')::date;
        v_change boolean := false; v_nb int;
begin
  perform pg_advisory_xact_lock(hashtext('dfmm_calendrier'));
  -- Dates manquantes, à partir d'aujourd'hui, jusqu'à « calendrier_dates_affichees » dates à venir.
  while v_futures < v_n and i < 800 loop
    if extract(dow from v_d)::int in (v_j1, v_j2) and public.debut_jour(v_d) > clock_timestamp() then
      insert into public.jours_match (jour, debut) values (v_d, public.debut_jour(v_d)) on conflict (jour) do nothing;
      get diagnostics v_nb = row_count; v_change := v_change or v_nb > 0;
      v_futures := v_futures + 1;
    end if;
    v_d := v_d + 1; i := i + 1;
  end loop;
  -- Dates à venir sur un jour retiré, jusqu'à la dernière date préparée : supprimées si aucune salle ni aucun match
  -- n'y est rattaché (leur « Je participe » part avec elles).
  delete from public.jours_match j
   where j.debut > clock_timestamp() and j.jour between v_auj and v_d - 1 and extract(dow from j.jour)::int not in (v_j1, v_j2)
     and not exists (select 1 from public.salles s where s.jour_id = j.id)
     and not exists (select 1 from public.matchs m where m.jour_id = j.id);
  get diagnostics v_nb = row_count; v_change := v_change or v_nb > 0;
  -- Heure changée dans les réglages : les dates prévues à venir prennent la nouvelle heure.
  if not v_change then
    v_change := exists (select 1 from public.jours_match j where j.debut > clock_timestamp() and j.jour between v_auj and v_d - 1
                                                              and j.statut = 'prevu' and j.debut is distinct from public.debut_jour(j.jour));
  end if;
  if v_change then perform public.calendrier_recalculer(); end if;
end $$;

revoke all on function public.debut_jour(date), public.calendrier_preparer() from public, anon, authenticated;

-- ---------- Décision du 18/12/2026 : mercredi 20 h 30, dimanche 15 h 00 ----------
update public.parametres set valeur = '0' where cle = 'calendrier_jour_2';
update public.parametres set valeur = '"20:30"' where cle = 'calendrier_heure';
update public.parametres set valeur = '"15:00"' where cle = 'calendrier_heure_2';
select public.calendrier_preparer();

commit;

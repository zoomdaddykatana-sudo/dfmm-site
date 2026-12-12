-- =====================================================================
-- DFMM · Test de la migration 0036 (durée de conservation des inscriptions de l'agenda)
-- À exécuter APRÈS la migration 0036. Faux comptes seulement (@test.invalid), faux matricules 9936x posés à la main
-- (le compteur des matricules n'est pas touché). Aucun appel extérieur.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
create temp table ids (nom text primary key, id bigint);

-- ---------- 1. Réglage, droits, tâche ----------
do $$
declare v jsonb; t text;
begin
  select valeur, type into v, t from public.parametres where cle = 'agenda_conservation_jours';
  insert into resultats (test, ok, detail) values ('Réglage « agenda_conservation_jours » à 30 jours (entier, section Agenda)',
    v = '30'::jsonb and t = 'entier' and (select section from public.parametres where cle = 'agenda_conservation_jours') = 'Agenda', coalesce(v::text, 'absent'));
  insert into resultats (test, ok, detail) values ('Ménage réservé à la base (ni visiteur, ni membre)',
    not has_function_privilege('anon', 'public.agenda_menage()', 'execute')
    and not has_function_privilege('authenticated', 'public.agenda_menage()', 'execute'), 'droits');
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute 'select count(*)::text from cron.job where jobname = ''dfmm-agenda-menage'' and schedule = ''17 0 * * *''' into t;
    insert into resultats (test, ok, detail) values ('Tâche de chaque nuit « dfmm-agenda-menage »', t = '1', t || ' tâche(s)');
  else
    insert into resultats (test, ok, detail) values ('Tâche de chaque nuit (pg_cron absent : base locale)', true, 'non vérifié ici');
  end if;
end $$;

-- ---------- Faux membres et 3 événements : il y a 40 jours, il y a 10 jours, dans 2 jours ----------
insert into auth.users (id, email)
  select ('00000000-0000-4000-8000-0000000036' || x || '1')::uuid, 'faux.36' || x || '@test.invalid' from unnest(array['a', 'b', 'c']) x;
do $$
declare x bigint; v text; e bigint; q1 bigint; q2 bigint;
begin
  foreach v in array array['a', 'b', 'c'] loop
    insert into public.membres (user_id, matricule, nom_gamer, statut)
      values (('00000000-0000-4000-8000-0000000036' || v || '1')::uuid, 99360 + ascii(v) - 96, 'Faux 36' || upper(v), 'actif') returning id into x;
    insert into ids values (upper(v), x);
  end loop;
  -- Tournoi joué il y a 40 jours : 2 équipes, 3 inscrits, 1 rencontre.
  insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe, places)
    values ('detonation', 'tournoi', 'Tournoi ancien (test 0036)', clock_timestamp() - interval '40 days', 2, 4) returning id into e;
  insert into ids values ('VIEUX', e);
  insert into public.agenda_equipes (evenement_id, nom, chef_id) values (e, 'Q1', (select id from ids where nom = 'A')) returning id into q1;
  insert into public.agenda_equipes (evenement_id, nom, chef_id) values (e, 'Q2', (select id from ids where nom = 'C')) returning id into q2;
  insert into public.agenda_inscrits (evenement_id, membre_id, equipe_id) values
    (e, (select id from ids where nom = 'A'), q1), (e, (select id from ids where nom = 'B'), q1), (e, (select id from ids where nom = 'C'), q2);
  insert into public.agenda_rencontres (evenement_id, tour, ordre, equipe_a, equipe_b, vainqueur, score) values (e, 1, 1, q1, q2, q1, '2-0');
  -- Rendez-vous Extraction il y a 10 jours : 1 squad, 2 inscrits.
  insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe)
    values ('extraction', 'rendez_vous', 'Rendez-vous récent (test 0036)', clock_timestamp() - interval '10 days', 3) returning id into e;
  insert into ids values ('RECENT', e);
  insert into public.agenda_equipes (evenement_id, nom, chef_id) values (e, 'S1', (select id from ids where nom = 'A')) returning id into q1;
  insert into public.agenda_inscrits (evenement_id, membre_id, equipe_id) values
    (e, (select id from ids where nom = 'A'), q1), (e, (select id from ids where nom = 'B'), q1);
  -- Soirée Détonation dans 2 jours : 1 inscrit.
  insert into public.agenda_evenements (activite, type, titre, debut)
    values ('detonation', 'soiree', 'Soirée à venir (test 0036)', clock_timestamp() + interval '2 days') returning id into e;
  insert into ids values ('AVENIR', e);
  insert into public.agenda_inscrits (evenement_id, membre_id) values (e, (select id from ids where nom = 'C'));
end $$;

-- ---------- 2. Ménage avec 30 jours ----------
do $$
declare n int; j0 int; j1 int; vieux bigint := (select id from ids where nom = 'VIEUX');
begin
  select count(*) into j0 from public.journal where type = 'Agenda' and objet = 'Ménage';
  n := public.agenda_menage();
  select count(*) into j1 from public.journal where type = 'Agenda' and objet = 'Ménage';
  insert into resultats (test, ok, detail) values ('Événement d''il y a 40 jours : 3 inscriptions supprimées', n = 3, n || ' inscription(s)');
  insert into resultats (test, ok, detail) values ('… ses équipes et son tableau aussi',
    not exists (select 1 from public.agenda_equipes where evenement_id = vieux)
    and not exists (select 1 from public.agenda_rencontres where evenement_id = vieux)
    and not exists (select 1 from public.agenda_inscrits where evenement_id = vieux), 'équipes et rencontres');
  insert into resultats (test, ok, detail) values ('… l''événement lui-même est gardé (aucune donnée personnelle)',
    exists (select 1 from public.agenda_evenements where id = vieux), 'événement');
  insert into resultats (test, ok, detail) values ('Événement d''il y a 10 jours : gardé avec son squad',
    (select count(*) from public.agenda_inscrits where evenement_id = (select id from ids where nom = 'RECENT')) = 2
    and (select count(*) from public.agenda_equipes where evenement_id = (select id from ids where nom = 'RECENT')) = 1, 'récent');
  insert into resultats (test, ok, detail) values ('Événement à venir : gardé',
    (select count(*) from public.agenda_inscrits where evenement_id = (select id from ids where nom = 'AVENIR')) = 1, 'à venir');
  insert into resultats (test, ok, detail) values ('Une ligne dans le journal (sans nom ni matricule)', j1 = j0 + 1
    and (select decision from public.journal where type = 'Agenda' and objet = 'Ménage' order by id desc limit 1) = '3 inscription(s) et 2 squad(s) ou équipe(s) supprimée(s), 30 jours après l''événement',
    (j1 - j0) || ' ligne(s)');
  n := public.agenda_menage();
  select count(*) into j0 from public.journal where type = 'Agenda' and objet = 'Ménage';
  insert into resultats (test, ok, detail) values ('Deuxième passage : rien à supprimer, pas de nouvelle ligne au journal', n = 0 and j0 = j1, n || '');
end $$;

-- ---------- 3. Réglage changé : 7 jours ----------
update public.parametres set valeur = '7' where cle = 'agenda_conservation_jours';
do $$
declare n int;
begin
  n := public.agenda_menage();
  insert into resultats (test, ok, detail) values ('Réglage à 7 jours : l''événement d''il y a 10 jours est vidé aussi', n = 2
    and not exists (select 1 from public.agenda_equipes where evenement_id = (select id from ids where nom = 'RECENT')), n || ' inscription(s)');
  insert into resultats (test, ok, detail) values ('… l''événement à venir reste intact',
    (select count(*) from public.agenda_inscrits where evenement_id = (select id from ids where nom = 'AVENIR')) = 1, 'à venir');
end $$;

-- ---------- Résultat (tout est annulé) ----------
do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

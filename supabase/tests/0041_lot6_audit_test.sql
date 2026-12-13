-- =====================================================================
-- DFMM · Test de la migration 0041 (lot 6 de l'audit : écart des factions, droits, index)
-- À exécuter APRÈS la migration 0041. Faux compte seulement (@test.invalid), fausse saison, faux matchs,
-- fausses lignes de capture (aucun vrai fichier). Tout est annulé à la fin : le résultat s'affiche
-- dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- ---------- 1. Structure ----------
do $$
declare n int;
begin
  select count(*) into n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'reserver_essai_inscription';
  insert into resultats (test, ok, detail) values ('Ancienne fonction retirée, la nouvelle reste', n = 1
    and to_regprocedure('public.reserver_essai_inscription()') is null
    and to_regprocedure('public.reserver_essai_inscription(text)') is not null, n || ' fonction(s)');
  insert into resultats (test, ok, detail) values ('RLS active sur les 2 tables prive',
    (select bool_and(relrowsecurity) from pg_class where oid in ('prive.equipe_config'::regclass, 'prive.rappels_config'::regclass)), 'rowsecurity');
  select count(*) into n from pg_indexes where schemaname = 'public' and indexname like '%\_fk';
  insert into resultats (test, ok, detail) values ('38 index des clés étrangères', n = 38, n || ' index');
  select count(*) into n from pg_constraint c
   where c.contype = 'f' and c.connamespace = 'public'::regnamespace
     and not exists (select 1 from pg_index i where i.indrelid = c.conrelid
                       and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey
                       and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] <@ c.conkey);
  insert into resultats (test, ok, detail) values ('Plus aucune clé étrangère sans index', n = 0, n || ' sans index');
  insert into resultats (test, ok, detail) values ('Clé primaire sur equipe_compositions',
    exists (select 1 from pg_constraint where conrelid = 'public.equipe_compositions'::regclass and contype = 'p'), 'contrainte');
  insert into resultats (test, ok, detail) values ('decider_match : droits inchangés',
    has_function_privilege('authenticated', 'public.decider_match(bigint, text, text)', 'execute')
    and not has_function_privilege('anon', 'public.decider_match(bigint, text, text)', 'execute'), 'droits');
end $$;

-- ---------- 2. Préparation : faux administrateur, fausse saison, 3 faux matchs ----------
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000041d1', 'faux.41k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000041d1');
do $$
declare s bigint; m1 bigint; m2 bigint; m3 bigint; i int;
begin
  insert into public.saisons (nom, debut, fin) values ('Saison test 0041', current_date - 10, current_date + 60) returning id into s;
  -- M1 : 3 HAAVK, 1 GTI (écart 2) ; M2 : 2 HAAVK, 1 GTI (écart 1) ; M3 : 3 HAAVK, 1 GTI + 1 ligne sans faction.
  insert into public.matchs (saison_id, type, statut, fin) values (s, 'katana', 'brouillon', now() - interval '2 hours') returning id into m1;
  insert into public.matchs (saison_id, type, statut, fin) values (s, 'katana', 'brouillon', now() - interval '2 hours') returning id into m2;
  insert into public.matchs (saison_id, type, statut, fin) values (s, 'katana', 'attente',  now() - interval '2 hours') returning id into m3;
  insert into ids values ('M1', m1), ('M2', m2), ('M3', m3);
  insert into public.captures (match_id, chemin, envoyee_le)
    select x, 'test0041/' || x || '/a.jpg', now() - interval '110 minutes' from unnest(array[m1, m2, m3]) x;
  for i in 1..3 loop insert into public.match_lignes (match_id, rang, faction, pseudo) values (m1, i, 'HAAVK', 'Faux41-' || i); end loop;
  insert into public.match_lignes (match_id, rang, faction, pseudo) values (m1, 4, 'GTI', 'Faux41-4');
  insert into public.match_lignes (match_id, rang, faction, pseudo) values (m2, 1, 'HAAVK', 'Faux41-1'), (m2, 2, 'HAAVK', 'Faux41-2'), (m2, 3, 'GTI', 'Faux41-3');
  for i in 1..3 loop insert into public.match_lignes (match_id, rang, faction, pseudo) values (m3, i, 'HAAVK', 'Faux41-' || i); end loop;
  insert into public.match_lignes (match_id, rang, faction, pseudo) values (m3, 4, 'GTI', 'Faux41-4'), (m3, 5, null, 'Faux41-5');
end $$;

-- ---------- 3. Validation par l'administrateur ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000041d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000041d1', true);
set local role authenticated;
do $$
declare st text; n int;
begin
  begin perform public.decider_match((select id from ids where nom = 'M1'), 'valider', null);
    insert into resultats (test, ok, detail) values ('Écart de 2 : validation refusée', false, 'accepté');
  exception when raise_exception then
    insert into resultats (test, ok, detail) values ('Écart de 2 : validation refusée', sqlerrm like 'Écart d''effectif de 2 (HAAVK 3, GTI 1)%', sqlerrm);
  end;
  select statut into st from public.matchs where id = (select id from ids where nom = 'M1');
  insert into resultats (test, ok, detail) values ('Après le refus : match toujours en brouillon', st = 'brouillon', st);
  select count(*) into n from public.captures where match_id = (select id from ids where nom = 'M1') and statut = 'recue';
  insert into resultats (test, ok, detail) values ('Après le refus : capture toujours reçue', n = 1, n || ' capture(s)');

  perform public.decider_match((select id from ids where nom = 'M2'), 'valider', null);
  select statut into st from public.matchs where id = (select id from ids where nom = 'M2');
  insert into resultats (test, ok, detail) values ('Écart de 1 : match validé', st = 'valide', st);

  begin perform public.decider_match((select id from ids where nom = 'M3'), 'valider', null);
    insert into resultats (test, ok, detail) values ('Match en attente, écart de 2 (ligne sans faction non comptée) : refusé', false, 'accepté');
  exception when raise_exception then
    insert into resultats (test, ok, detail) values ('Match en attente, écart de 2 (ligne sans faction non comptée) : refusé', sqlerrm like 'Écart d''effectif de 2%', sqlerrm);
  end;

  -- Refuser un match hors écart reste possible.
  perform public.decider_match((select id from ids where nom = 'M1'), 'refuser', 'Écart de 2 joueurs');
  select statut into st from public.matchs where id = (select id from ids where nom = 'M1');
  insert into resultats (test, ok, detail) values ('Écart de 2 : refus possible', st = 'refuse', st);
end $$;
reset role;

-- Le réglage est bien lu : avec un écart maximum de 2, M3 se valide.
update public.parametres set valeur = '2' where cle = 'ecart_factions_max';
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000041d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000041d1', true);
set local role authenticated;
do $$
declare st text;
begin
  perform public.decider_match((select id from ids where nom = 'M3'), 'valider', null);
  select statut into st from public.matchs where id = (select id from ids where nom = 'M3');
  insert into resultats (test, ok, detail) values ('Réglage ecart_factions_max lu (2 : match validé)', st = 'valide', st);
end $$;
reset role;

-- ---------- 4. Clé primaire : les compositions s'enregistrent toujours ----------
do $$
declare em bigint; n int;
begin
  insert into public.equipe_matchs (adversaire, format, debut) values ('Faux 41', 'Best of 3', now() + interval '5 days') returning id into em;
  insert into public.equipe_compositions (match_id, pseudo, role) values (em, 'Faux41', 'remplacant'), (em, 'Faux41b', 'remplacant');
  select count(distinct id) into n from public.equipe_compositions where match_id = em;
  insert into resultats (test, ok, detail) values ('Compositions : numéro donné automatiquement', n = 2, n || ' numéro(s)');
exception when others then
  insert into resultats (test, ok, detail) values ('Compositions : numéro donné automatiquement', false, sqlerrm);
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

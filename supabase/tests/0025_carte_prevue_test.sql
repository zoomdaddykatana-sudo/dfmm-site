-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0025 (carte prévue des matchs libres)
-- À exécuter APRÈS la migration 0025. Faux membres seulement (anciens matricules fictifs 99251 et 99252),
-- fausse saison (rendue active le temps du test), faux matchs libres. Tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- ---------- 1. Réglage, liste et colonne ----------
do $$
declare n int; l text[];
begin
  select count(*) into n from public.parametres where cle = 'cartes_matchs_libres' and type = 'texte' and section = 'Matchs';
  insert into resultats (test, ok, detail) values ('Réglage « cartes_matchs_libres » ajouté (section Matchs)', n = 1, n || ' réglage(s)');
  l := public.liste_cartes_libres();
  insert into resultats (test, ok, detail) values ('Liste des cartes : 12 cartes, sans Canal d''Akh',
    cardinality(l) = 12 and 'Le Mog' = any(l) and 'Port Zénith' = any(l) and not ('Canal d''Akh' = any(l)), array_to_string(l, ', '));
  select count(*) into n from information_schema.columns where table_schema = 'public' and table_name = 'creneaux' and column_name = 'carte_prevue';
  insert into resultats (test, ok, detail) values ('Colonne « carte_prevue » ajoutée aux matchs libres', n = 1, n || ' colonne(s)');
  select count(*) into n from public.creneaux where carte_prevue is not null;
  insert into resultats (test, ok, detail) values ('Matchs libres déjà déclarés : carte prévue vide', n = 0, n || ' rempli(s)');
end $$;

-- ---------- Faux membres et fausse saison ----------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000025d1', 'faux.25k@test.invalid'),
  ('00000000-0000-4000-8000-0000000025a1', 'faux.25a@test.invalid'),
  ('00000000-0000-4000-8000-0000000025b1', 'faux.25b@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000025d1');
insert into public.matricules_anciens (matricule, nom_gamer, date_approbation) values
  (99251, 'Faux 25A', '2026-11-18'), (99252, 'Faux 25B', '2026-11-18');

set local role service_role;
do $$ begin
  insert into ids select 'A', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000025a1','nom_gamer','Faux 25A','email','25a@x','facebook','fb/25a','pseudo','Vingt-cinq A','uid','9925001','empreinte_email','e25a','empreinte_facebook','f25a','residence','Madagascar','comprend_mg',true,'parle_mg',true,'origine_mg',true));
  insert into ids select 'B', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000025b1','nom_gamer','Faux 25B','email','25b@x','facebook','fb/25b','pseudo','Vingt-cinq B','uid','9925002','empreinte_email','e25b','empreinte_facebook','f25b','residence','Madagascar','comprend_mg',true,'parle_mg',true,'origine_mg',true));
end $$;
reset role;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000025d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000025d1', true);
set local role authenticated;
do $$
declare x bigint;
begin
  perform public.decider_inscription((select id from ids where nom = 'A'), 'approuver', null, 99251);
  perform public.decider_inscription((select id from ids where nom = 'B'), 'approuver', null, 99252);
  insert into public.saisons (nom, debut, fin) values ('Saison test 0025', current_date - 10, current_date + 60) returning id into x;
  insert into ids values ('S', x);
  perform public.activer_saison(x);
  update public.parametres set valeur = 'true' where cle = 'matchs_libres_ouverts';
end $$;
reset role;

-- ---------- 2. Déclaration : carte prévue obligatoire et prise dans la liste ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000025a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000025a1', true);
set local role authenticated;
do $$
declare j jsonb; v text; d text := to_char(clock_timestamp() + interval '3 hours', 'YYYY-MM-DD"T"HH24:MI:SSOF');
begin
  begin perform public.declarer_match_libre(jsonb_build_object('debut', d, 'resp_haavk', 99251, 'resp_gti', 99252));
    insert into resultats (test, ok, detail) values ('Sans carte prévue : déclaration refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Sans carte prévue : déclaration refusée', sqlerrm like '%carte prévue%', sqlerrm); end;
  begin perform public.declarer_match_libre(jsonb_build_object('debut', d, 'carte', 'Carte inventée', 'resp_haavk', 99251, 'resp_gti', 99252));
    insert into resultats (test, ok, detail) values ('Carte hors liste : déclaration refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Carte hors liste : déclaration refusée', sqlerrm like '%inconnue%', sqlerrm); end;
  j := public.declarer_match_libre(jsonb_build_object('debut', d, 'carte', ' Le Mog ', 'resp_haavk', 99251, 'resp_gti', 99252));
  insert into ids values ('L1', (j->>'id')::bigint);
  select carte_prevue into v from public.creneaux where id = (j->>'id')::bigint;
  insert into resultats (test, ok, detail) values ('Carte de la liste : match libre annoncé avec sa carte prévue', j->>'statut' = 'annonce' and v = 'Le Mog', j::text || ' · ' || coalesce(v, 'vide'));
end $$;
reset role;

-- ---------- 3. Listes : carte prévue visible des membres ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000025b1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000025b1', true);
set local role authenticated;
do $$
declare l1 bigint := (select id from ids where nom = 'L1'); j jsonb; e jsonb;
begin
  select x into e from jsonb_array_elements(public.liste_matchs_libres()) x where (x->>'id')::bigint = l1;
  insert into resultats (test, ok, detail) values ('Mon compte (liste des matchs libres) : carte prévue', e->>'carte_prevue' = 'Le Mog', coalesce(e::text, 'absent'));
  j := public.prochains_evenements();
  select x into e from jsonb_array_elements(j->'libres') x where (x->>'id')::bigint = l1;
  insert into resultats (test, ok, detail) values ('Prochains événements : carte prévue du match libre', e->>'carte_prevue' = 'Le Mog', coalesce(e::text, 'absent'));
  insert into resultats (test, ok, detail) values ('Prochains événements : liste des cartes au choix', jsonb_array_length(j->'cartes_libres') = 12, coalesce((j->'cartes_libres')::text, 'absent'));
end $$;
reset role;

-- ---------- 4. Changer la carte prévue ----------
-- B n'est pas l'organisateur : refusé.
set local role authenticated;
do $$ begin
  begin perform public.modifier_carte_prevue((select id from ids where nom = 'L1'), 'Seuil');
    insert into resultats (test, ok, detail) values ('Autre membre : changement refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Autre membre : changement refusé', sqlerrm like '%organisateur%', sqlerrm); end;
end $$;
reset role;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000025a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000025a1', true);
set local role authenticated;
do $$
declare l1 bigint := (select id from ids where nom = 'L1'); v text; n int; n2 int;
begin
  begin perform public.modifier_carte_prevue(l1, 'Carte inventée');
    insert into resultats (test, ok, detail) values ('Organisateur, carte hors liste : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Organisateur, carte hors liste : refusé', true, sqlerrm); end;
  perform public.modifier_carte_prevue(l1, 'Seuil');
  select carte_prevue into v from public.creneaux where id = l1;
  insert into resultats (test, ok, detail) values ('Organisateur avant le début : carte prévue changée', v = 'Seuil', coalesce(v, 'vide'));
end $$;
reset role;
do $$
declare l1 bigint := (select id from ids where nom = 'L1'); n int;
begin
  select count(*) into n from public.journal where objet = 'L-' || l1 and decision = 'Carte prévue changée par l''organisateur : Le Mog → Seuil';
  insert into resultats (test, ok, detail) values ('Changement noté au journal', n = 1, n || ' ligne(s)');
  select count(*) into n from public.notifications where membre_id in (select id from ids where nom in ('A', 'B')) and texte ilike '%carte%';
  insert into resultats (test, ok, detail) values ('Aucune notification pour le changement', n = 0, n || ' notification(s)');
end $$;
set local role authenticated;
do $$
declare l1 bigint := (select id from ids where nom = 'L1'); n int;
begin
  perform public.modifier_carte_prevue(l1, 'Seuil');
end $$;
reset role;
do $$
declare l1 bigint := (select id from ids where nom = 'L1'); n int;
begin
  select count(*) into n from public.journal where objet = 'L-' || l1 and decision like 'Carte prévue changée%';
  insert into resultats (test, ok, detail) values ('Même carte choisie : rien de plus au journal', n = 1, n || ' ligne(s)');
  -- L'heure de début passe (imitée en avançant le début du créneau).
  update public.creneaux set debut = clock_timestamp() - interval '1 minute' where id = l1;
end $$;
set local role authenticated;
do $$
declare l1 bigint := (select id from ids where nom = 'L1');
begin
  begin perform public.modifier_carte_prevue(l1, 'Faille');
    insert into resultats (test, ok, detail) values ('Organisateur après l''heure de début : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Organisateur après l''heure de début : refusé', sqlerrm like '%heure de début%', sqlerrm); end;
end $$;
reset role;

-- Katana : change la carte prévue après le début ; plus rien après l'annulation.
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000025d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000025d1', true);
set local role authenticated;
do $$
declare l1 bigint := (select id from ids where nom = 'L1'); v text;
begin
  perform public.modifier_carte_prevue(l1, 'Faille');
  select carte_prevue into v from public.creneaux where id = l1;
  insert into resultats (test, ok, detail) values ('Katana après le début : carte prévue changée', v = 'Faille', coalesce(v, 'vide'));
  perform public.annuler_creneau(l1, 'Essai 0025');
  begin perform public.modifier_carte_prevue(l1, 'Seuil');
    insert into resultats (test, ok, detail) values ('Match libre annulé : changement refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Match libre annulé : changement refusé', sqlerrm like '%annulé%', sqlerrm); end;
end $$;
reset role;

-- ---------- 5. Rappels sur les téléphones : « carte prévue : … » ----------
update public.parametres set valeur = '0' where cle = 'delai_declaration_h';
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000025a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000025a1', true);
set local role authenticated;
do $$
declare j jsonb;
begin
  j := public.declarer_match_libre(jsonb_build_object('debut', to_char(clock_timestamp() + interval '20 minutes', 'YYYY-MM-DD"T"HH24:MI:SSOF'),
                                                      'carte', 'Port Zénith', 'resp_haavk', 99251, 'resp_gti', 99251));
  insert into ids values ('L2', (j->>'id')::bigint);
end $$;
reset role;
do $$
declare l2 bigint := (select id from ids where nom = 'L2'); t text; n int;
begin
  select texte into t from public.rappels_dus() where cle = 'c' || l2 || ':avant';
  insert into resultats (test, ok, detail) values ('Rappel avant le match libre : carte prévue indiquée', t like '%carte prévue : Port Zénith%', coalesce(t, 'aucun rappel'));
  select count(*) into n from public.rappels_dus() where tag = 'c' || l2 and texte like '%carte au choix%';
  insert into resultats (test, ok, detail) values ('Rappels : plus de « carte au choix de l''organisateur »', n = 0, n || ' rappel(s)');
end $$;

-- ---------- 6. Visiteur : aucun accès ----------
set local role anon;
do $$
begin
  begin perform public.modifier_carte_prevue((select id from ids where nom = 'L2'), 'Seuil');
    insert into resultats (test, ok, detail) values ('Visiteur : changement impossible', false, 'accepté');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('Visiteur : changement impossible', true, 'refusé');
            when others then insert into resultats (test, ok, detail) values ('Visiteur : changement impossible', false, 'autre erreur : ' || sqlerrm); end;
end $$;
reset role;

-- ---------- Résultat (tout est annulé) ----------
do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

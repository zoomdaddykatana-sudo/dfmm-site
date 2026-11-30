-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0030 (cartes disponibles)
-- À exécuter APRÈS la migration 0030. Faux membres seulement (anciens matricules fictifs 99301 et 99302),
-- fausse saison (rendue active le temps du test), faux match libre. Tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint, txt text);
grant all on ids to anon, authenticated, service_role;

-- ---------- 1. Réglages, liste des 14 cartes, nouveau nom ----------
do $$
declare n int; l text[];
begin
  select count(*) into n from public.parametres where cle in ('cartes_indisponibles', 'cartes_indisponibles_motif') and type = 'texte' and section = 'Matchs' and valeur = '""';
  insert into resultats (test, ok, detail) values ('2 réglages ajoutés, vides (section Matchs)', n = 2, n || ' réglage(s)');
  l := public.liste_cartes_jeu();
  insert into resultats (test, ok, detail) values ('14 cartes du jeu, par ordre alphabétique',
    array_to_string(l, ', ') = 'Accident de train, Ascension, Colisée, Contraint, Craqué, Cyclone, Faille, Le Mog, Lignes de tranchées, Monument, Port Zénith, Réplique, Seuil, Tranchant de couteau',
    array_to_string(l, ', '));
  insert into resultats (test, ok, detail) values ('Toutes disponibles au départ : 14 cartes au choix pour un match libre',
    cardinality(public.liste_cartes_libres()) = 14, cardinality(public.liste_cartes_libres()) || ' carte(s)');
  select (select count(*) from public.jours_match where carte = 'Ligne de tranchées') + (select count(*) from public.matchs where carte = 'Ligne de tranchées')
       + (select count(*) from public.creneaux where carte_prevue = 'Ligne de tranchées')
       + (select count(*) from public.parametres where cle = 'rotation_cartes' and (valeur #>> '{}') like '%Ligne de tranchées%') into n;
  insert into resultats (test, ok, detail) values ('Ancien nom « Ligne de tranchées » remplacé partout', n = 0, n || ' reste(s)');
end $$;

-- Rotation réelle du 29/11/2026 (la base imitée garde l'ancienne rotation de 0016).
update public.parametres set valeur = '"Craqué, Ascension, Lignes de tranchées, Accident de train, Faille"' where cle = 'rotation_cartes';

-- ---------- 2. Contrôle des réglages ----------
do $$
declare v text;
begin
  begin update public.parametres set valeur = '"Craqué, Canal d''Akh"' where cle = 'rotation_cartes';
    insert into resultats (test, ok, detail) values ('Rotation : carte hors du jeu refusée', false, 'acceptée');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Rotation : carte hors du jeu refusée', sqlerrm like '%absente%Canal%', sqlerrm); end;
  begin update public.parametres set valeur = '"Seuil, Carte inventée"' where cle = 'cartes_indisponibles';
    insert into resultats (test, ok, detail) values ('Carte indisponible inconnue refusée', false, 'acceptée');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Carte indisponible inconnue refusée', sqlerrm like '%inconnue%Carte inventée%', sqlerrm); end;
  begin update public.parametres set valeur = '"Seuil, Faille, Seuil"' where cle = 'cartes_matchs_libres';
    insert into resultats (test, ok, detail) values ('Cartes du jeu : doublon refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Cartes du jeu : doublon refusé', sqlerrm like '%double%Seuil%', sqlerrm); end;
  begin update public.parametres set valeur = '"Seuil, Faille"' where cle = 'cartes_matchs_libres';
    insert into resultats (test, ok, detail) values ('Cartes du jeu : carte de la rotation retirée refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Cartes du jeu : carte de la rotation retirée refusée', sqlerrm like '%rotation%', sqlerrm); end;
  begin update public.parametres set valeur = to_jsonb(repeat('x', 201)) where cle = 'cartes_indisponibles_motif';
    insert into resultats (test, ok, detail) values ('Motif de plus de 200 caractères refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Motif de plus de 200 caractères refusé', sqlerrm like '%trop long%', sqlerrm); end;
  update public.parametres set valeur = '"  Seuil , Accident de train,, "' where cle = 'cartes_indisponibles';
  select valeur #>> '{}' into v from public.parametres where cle = 'cartes_indisponibles';
  insert into resultats (test, ok, detail) values ('Cartes indisponibles rangées dans l''ordre du jeu', v = 'Accident de train, Seuil', v);
  insert into resultats (test, ok, detail) values ('Historique : valeur rangée notée',
    exists (select 1 from public.parametres_historique where cle = 'cartes_indisponibles' and nouvelle_valeur = '"Accident de train, Seuil"'::jsonb), '');
  insert into resultats (test, ok, detail) values ('Matchs libres : 12 cartes au choix, sans les 2 indisponibles',
    cardinality(public.liste_cartes_libres()) = 12 and not ('Seuil' = any(public.liste_cartes_libres())), array_to_string(public.liste_cartes_libres(), ', '));
  insert into resultats (test, ok, detail) values ('Journal : cartes indisponibles notées',
    exists (select 1 from public.journal where type = 'Cartes' and decision = 'Cartes indisponibles : Accident de train, Seuil'), '');
  update public.parametres set valeur = '""' where cle = 'cartes_indisponibles';
  insert into resultats (test, ok, detail) values ('Toutes de nouveau disponibles : 14 cartes',
    cardinality(public.liste_cartes_libres()) = 14 and exists (select 1 from public.journal where type = 'Cartes' and decision = 'Toutes les cartes sont disponibles'), '');
end $$;

-- ---------- 3. Rotation : carte indisponible sautée, dates à venir recalculées ----------
do $$
declare v_id bigint; v_x text; v_y text; v_rot text[] := public.liste_cartes(); v_suiv text; n int;
begin
  perform public.calendrier_preparer();
  perform public.calendrier_recalculer();
  select id, carte into v_id, v_x from public.jours_match where debut > clock_timestamp() and statut = 'prevu' and carte is not null order by jour limit 1;
  insert into resultats (test, ok, detail) values ('Prochaine date du calendrier avec une carte', v_id is not null, coalesce(v_x, 'aucune'));
  v_suiv := v_rot[(array_position(v_rot, v_x) % cardinality(v_rot)) + 1];
  update public.parametres set valeur = to_jsonb(v_x) where cle = 'cartes_indisponibles';
  select carte into v_y from public.jours_match where id = v_id;
  insert into resultats (test, ok, detail) values ('Carte indisponible : la date prend la carte suivante de la rotation', v_y = v_suiv, v_x || ' → ' || coalesce(v_y, 'aucune'));
  select count(*) into n from public.jours_match where debut > clock_timestamp() and carte = v_x;
  insert into resultats (test, ok, detail) values ('Aucune date à venir sur la carte indisponible', n = 0, n || ' date(s)');
  update public.parametres set valeur = '""' where cle = 'cartes_indisponibles';
  select carte into v_y from public.jours_match where id = v_id;
  insert into resultats (test, ok, detail) values ('Carte de nouveau disponible : la date la retrouve', v_y = v_x, coalesce(v_y, 'aucune'));
  update public.parametres set valeur = to_jsonb(array_to_string(v_rot, ', ')) where cle = 'cartes_indisponibles';
  select count(*) into n from public.jours_match where debut > clock_timestamp() and statut = 'prevu' and carte is not null;
  insert into resultats (test, ok, detail) values ('Toute la rotation indisponible : dates à venir sans carte', n = 0, n || ' date(s) avec carte');
  update public.parametres set valeur = '""' where cle = 'cartes_indisponibles';
  select carte into v_y from public.jours_match where id = v_id;
  insert into resultats (test, ok, detail) values ('Rotation de nouveau disponible : carte rendue', v_y = v_x, coalesce(v_y, 'aucune'));
end $$;

-- ---------- Faux membres et fausse saison ----------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000030d1', 'faux.30k@test.invalid'),
  ('00000000-0000-4000-8000-0000000030a1', 'faux.30a@test.invalid'),
  ('00000000-0000-4000-8000-0000000030b1', 'faux.30b@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000030d1');
insert into public.matricules_anciens (matricule, nom_gamer, date_approbation) values
  (99301, 'Faux 30A', '2026-11-18'), (99302, 'Faux 30B', '2026-11-18');

set local role service_role;
do $$ begin
  insert into ids select 'A', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000030a1','nom_gamer','Faux 30A','email','30a@x','facebook','fb/30a','pseudo','Trente A','uid','9930001','empreinte_email','e30a','empreinte_facebook','f30a','residence','Madagascar','comprend_mg',true,'parle_mg',true,'origine_mg',true));
  insert into ids select 'B', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000030b1','nom_gamer','Faux 30B','email','30b@x','facebook','fb/30b','pseudo','Trente B','uid','9930002','empreinte_email','e30b','empreinte_facebook','f30b','residence','Madagascar','comprend_mg',true,'parle_mg',true,'origine_mg',true));
end $$;
reset role;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000030d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000030d1', true);
set local role authenticated;
do $$
declare x bigint;
begin
  perform public.decider_inscription((select id from ids where nom = 'A'), 'approuver', null, 99301);
  perform public.decider_inscription((select id from ids where nom = 'B'), 'approuver', null, 99302);
  insert into public.saisons (nom, debut, fin) values ('Saison test 0030', current_date - 10, current_date + 60) returning id into x;
  insert into ids values ('S', x);
  perform public.activer_saison(x);
  update public.parametres set valeur = 'true' where cle = 'matchs_libres_ouverts';
end $$;
reset role;

-- ---------- 4. Match libre déclaré sur Colisée ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000030a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000030a1', true);
set local role authenticated;
do $$
declare j jsonb; d text := to_char(clock_timestamp() + interval '3 hours', 'YYYY-MM-DD"T"HH24:MI:SSOF');
begin
  j := public.declarer_match_libre(jsonb_build_object('debut', d, 'carte', 'Colisée', 'resp_haavk', 99301, 'resp_gti', 99302));
  insert into ids values ('L1', (j->>'id')::bigint);
  insert into resultats (test, ok, detail) values ('Match libre déclaré sur Colisée (disponible)', j->>'statut' = 'annonce', j::text);
  begin update public.parametres set valeur = '"Colisée"' where cle = 'cartes_indisponibles';
  exception when others then null; end;
  insert into resultats (test, ok, detail) values ('Membre : réglage des cartes impossible',
    (select valeur from public.parametres where cle = 'cartes_indisponibles') = '""'::jsonb, '');
end $$;
reset role;

-- Katana : Colisée indisponible, avec un motif
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000030d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000030d1', true);
set local role authenticated;
do $$ begin
  update public.parametres set valeur = '"  Le jeu bug : certaines cartes ne démarrent pas.  "' where cle = 'cartes_indisponibles_motif';
  update public.parametres set valeur = '"Colisée"' where cle = 'cartes_indisponibles';
end $$;
reset role;

do $$
declare n int; t text; v_l bigint := (select id from ids where nom = 'L1');
        v_a bigint := (select id from public.membres where matricule = 99301); v_b bigint := (select id from public.membres where matricule = 99302);
begin
  insert into resultats (test, ok, detail) values ('Motif enregistré sans espaces autour',
    (select valeur #>> '{}' from public.parametres where cle = 'cartes_indisponibles_motif') = 'Le jeu bug : certaines cartes ne démarrent pas.', '');
  select count(*), max(texte) into n, t from public.notifications where membre_id = v_a and texte like '%L-' || v_l || ' %';
  insert into resultats (test, ok, detail) values ('Organisateur notifié une fois (carte, motif, quoi faire)',
    n = 1 and t like '%(Colisée) est indisponible pour le moment (motif : Le jeu bug : certaines cartes ne démarrent pas). Choisissez une autre carte prévue%', coalesce(t, 'aucune'));
  select count(*) into n from public.notifications where membre_id = v_b and texte like '%L-' || v_l || ' %';
  insert into resultats (test, ok, detail) values ('Responsable GTI : pas de notification', n = 0, n || ' notification(s)');
  insert into resultats (test, ok, detail) values ('La carte prévue reste Colisée',
    (select carte_prevue from public.creneaux where id = v_l) = 'Colisée', '');
end $$;

-- Katana ajoute Seuil : Colisée était déjà indisponible, pas de nouvelle notification
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000030d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000030d1', true);
set local role authenticated;
do $$ begin update public.parametres set valeur = '"Colisée, Seuil"' where cle = 'cartes_indisponibles'; end $$;
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.notifications where membre_id = (select id from public.membres where matricule = 99301)
     and texte like '%L-' || (select id from ids where nom = 'L1') || ' %';
  insert into resultats (test, ok, detail) values ('Carte déjà indisponible : pas de nouvelle notification', n = 1, n || ' notification(s)');
end $$;

-- ---------- 5. L'organisateur ne peut plus choisir une carte indisponible ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000030a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000030a1', true);
set local role authenticated;
do $$
declare v_l bigint := (select id from ids where nom = 'L1'); d text := to_char(clock_timestamp() + interval '4 hours', 'YYYY-MM-DD"T"HH24:MI:SSOF');
begin
  begin perform public.modifier_carte_prevue(v_l, 'Seuil');
    insert into resultats (test, ok, detail) values ('Changement vers une carte indisponible refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Changement vers une carte indisponible refusé', true, sqlerrm); end;
  perform public.modifier_carte_prevue(v_l, 'Faille');
  insert into resultats (test, ok, detail) values ('Changement vers une carte disponible accepté',
    (select carte_prevue from public.creneaux where id = v_l) = 'Faille', '');
  begin perform public.declarer_match_libre(jsonb_build_object('debut', d, 'carte', 'Colisée', 'resp_haavk', 99301, 'resp_gti', 99302));
    insert into resultats (test, ok, detail) values ('Déclaration sur une carte indisponible refusée', false, 'acceptée');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Déclaration sur une carte indisponible refusée', true, sqlerrm); end;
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

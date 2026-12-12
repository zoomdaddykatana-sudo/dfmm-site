-- =====================================================================
-- DFMM · Test de la migration 0035 (agenda et événements des activités)
-- À exécuter APRÈS la migration 0035. Faux comptes seulement (@test.invalid), faux matricules 99xxx posés à la main
-- (le compteur des matricules n'est pas touché). Aucun appel extérieur.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- Petits outils du test : agir comme un faux compte, vérifier un refus.
create function pg_temp.comme(p_qui text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000035' || p_qui || '1"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000035' || p_qui || '1', true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------- 1. Tables et droits ----------
do $$
declare n int;
begin
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
   where s.nspname = 'public' and c.relname in ('agenda_evenements', 'agenda_equipes', 'agenda_inscrits', 'agenda_rencontres') and c.relrowsecurity;
  insert into resultats (test, ok, detail) values ('4 tables ajoutées, toutes protégées (RLS)', n = 4, n || ' table(s)');
  insert into resultats (test, ok, detail) values ('Visiteur : ne lit aucune table, lit l''agenda public',
    not has_table_privilege('anon', 'public.agenda_inscrits', 'select') and not has_table_privilege('anon', 'public.agenda_evenements', 'select')
    and has_function_privilege('anon', 'public.agenda_public()', 'execute') and not has_function_privilege('anon', 'public.agenda_participer(bigint, boolean)', 'execute'), 'anon');
  insert into resultats (test, ok, detail) values ('Membre : aucune écriture directe dans les inscriptions',
    not has_table_privilege('authenticated', 'public.agenda_inscrits', 'insert') and not has_table_privilege('authenticated', 'public.agenda_equipes', 'insert')
    and not has_table_privilege('authenticated', 'public.agenda_rencontres', 'update')
    and not has_function_privilege('authenticated', 'public.agenda_depart(bigint, bigint)', 'execute'), 'authenticated');
  insert into resultats (test, ok, detail) values ('Rôle serveur : droits accordés',
    has_table_privilege('service_role', 'public.agenda_inscrits', 'delete') and has_table_privilege('service_role', 'public.agenda_evenements', 'insert'), 'service_role');
end $$;

-- ---------- Faux comptes : A à F membres actifs, G retiré, K administrateur ----------
insert into auth.users (id, email)
  select ('00000000-0000-4000-8000-0000000035' || x || '1')::uuid, 'faux.35' || x || '@test.invalid' from unnest(array['a', 'b', 'c', 'd', 'e', 'f']) x;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000003501', 'faux.35g@test.invalid'),
                                          ('00000000-0000-4000-8000-000000003521', 'faux.35k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000003521');
do $$
declare x bigint; v text;
begin
  foreach v in array array['a', 'b', 'c', 'd', 'e', 'f'] loop
    insert into public.membres (user_id, matricule, nom_gamer, statut)
      values (('00000000-0000-4000-8000-0000000035' || v || '1')::uuid, 99350 + ascii(v) - 96, 'Faux 35' || upper(v), 'actif') returning id into x;
    insert into ids values (upper(v), x);
  end loop;
  insert into public.membres (user_id, matricule, nom_gamer, statut)
    values ('00000000-0000-4000-8000-000000003501', 99359, 'Faux 35G', 'retire') returning id into x;
  insert into ids values ('G', x);
end $$;

-- ---------- 2. Katana publie les événements (écriture directe permise à l'administrateur seul) ----------
select pg_temp.comme('a');
set local role authenticated;
do $$
begin
  begin insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe) values ('extraction', 'rendez_vous', 'Essai', clock_timestamp() + interval '1 day', 3);
    insert into resultats (test, ok, detail) values ('Membre : ne publie pas d''événement', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Membre : ne publie pas d''événement', true, sqlerrm); end;
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000003521"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000003521', true);
set local role authenticated;
do $$
declare x bigint;
begin
  insert into public.agenda_evenements (activite, type, titre, debut, rdv_min, carte, parametres, taille_equipe)
    values ('extraction', 'rendez_vous', 'Rendez-vous Extraction (test 0035)', clock_timestamp() + interval '2 days', 10, 'Barrage', 'Normal', 3) returning id into x;
  insert into ids values ('EX', x);
  insert into public.agenda_evenements (activite, type, titre, debut) values ('detonation', 'soiree', 'Soirée Détonation (test 0035)', clock_timestamp() + interval '3 days') returning id into x;
  insert into ids values ('SO', x);
  insert into public.agenda_evenements (activite, type, titre, debut, format, taille_equipe, places, inscription_fin)
    values ('detonation', 'tournoi', 'Mini-tournoi (test 0035)', clock_timestamp() + interval '4 days', 'Élimination directe', 2, 3, clock_timestamp() + interval '3 days') returning id into x;
  insert into ids values ('TO', x);
  insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe, inscription_fin)
    values ('extraction', 'rendez_vous', 'Rendez-vous fermé (test 0035)', clock_timestamp() + interval '1 day', 3, clock_timestamp() - interval '1 minute') returning id into x;
  insert into ids values ('FE', x);
  insert into resultats (test, ok, detail) values ('Katana : 4 événements publiés', true, '4');
  begin insert into public.agenda_evenements (activite, type, titre, debut) values ('extraction', 'soiree', 'Mauvais type', clock_timestamp() + interval '1 day');
    insert into resultats (test, ok, detail) values ('Extraction : seulement des rendez-vous', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Extraction : seulement des rendez-vous', true, sqlerrm); end;
  begin insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe) values ('detonation', 'tournoi', 'Sans places', clock_timestamp() + interval '1 day', 5);
    insert into resultats (test, ok, detail) values ('Tournoi : nombre d''équipes obligatoire', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Tournoi : nombre d''équipes obligatoire', true, sqlerrm); end;
  begin insert into public.agenda_evenements (activite, type, titre, debut) values ('detonation', 'soiree', repeat('x', 500), clock_timestamp() + interval '1 day');
    insert into resultats (test, ok, detail) values ('Titre trop long refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Titre trop long refusé', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 3. Extraction : squads ----------
select pg_temp.comme('a');
set local role authenticated;
do $$ begin
  perform public.agenda_participer(pg_temp.id('EX'), true);
  perform public.agenda_participer(pg_temp.id('EX'), true);   -- deux fois : sans effet
  insert into ids values ('ALPHA', public.agenda_creer_equipe(pg_temp.id('EX'), 'Alpha'));
end $$;
reset role;
do $$ declare n int; c bigint;
begin
  select count(*) into n from public.agenda_inscrits where evenement_id = pg_temp.id('EX');
  select chef_id into c from public.agenda_equipes where id = pg_temp.id('ALPHA');
  insert into resultats (test, ok, detail) values ('A inscrit une fois et chef du squad Alpha', n = 1 and c = pg_temp.id('A'), n || ' inscrit(s)');
end $$;
select pg_temp.comme('b'); set local role authenticated;
do $$ begin perform public.agenda_rejoindre_equipe(pg_temp.id('ALPHA')); end $$; reset role;
select pg_temp.comme('c'); set local role authenticated;
do $$ begin perform public.agenda_rejoindre_equipe(pg_temp.id('ALPHA')); end $$; reset role;
select pg_temp.comme('d'); set local role authenticated;
do $$ begin
  begin perform public.agenda_rejoindre_equipe(pg_temp.id('ALPHA'));
    insert into resultats (test, ok, detail) values ('Squad complet (3 joueurs) : 4e refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Squad complet (3 joueurs) : 4e refusé', true, sqlerrm); end;
  begin perform public.agenda_creer_equipe(pg_temp.id('EX'), ' alpha ');
    insert into resultats (test, ok, detail) values ('Nom de squad déjà pris refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Nom de squad déjà pris refusé', true, sqlerrm); end;
end $$; reset role;
select pg_temp.comme('a'); set local role authenticated;
do $$ begin insert into ids values ('BRAVO', public.agenda_creer_equipe(pg_temp.id('EX'), 'Bravo')); end $$; reset role;
do $$ declare c bigint; n int;
begin
  select chef_id into c from public.agenda_equipes where id = pg_temp.id('ALPHA');
  select count(*) into n from public.agenda_inscrits where equipe_id = pg_temp.id('ALPHA');
  insert into resultats (test, ok, detail) values ('A part fonder Bravo : B devient chef d''Alpha (2 joueurs)', c = pg_temp.id('B') and n = 2, n || ' joueur(s)');
end $$;
select pg_temp.comme('a'); set local role authenticated;
do $$ begin perform public.agenda_quitter_equipe(pg_temp.id('EX')); end $$; reset role;
do $$ declare n int; i int;
begin
  select count(*) into n from public.agenda_equipes where id = pg_temp.id('BRAVO');
  select count(*) into i from public.agenda_inscrits where evenement_id = pg_temp.id('EX') and membre_id = pg_temp.id('A') and equipe_id is null;
  insert into resultats (test, ok, detail) values ('A quitte Bravo : squad vide supprimé, A reste inscrit', n = 0 and i = 1, n || ' / ' || i);
end $$;
select pg_temp.comme('a'); set local role authenticated;
do $$ begin perform public.agenda_participer(pg_temp.id('EX'), false); end $$; reset role;
do $$ declare n int;
begin
  select count(*) into n from public.agenda_inscrits where evenement_id = pg_temp.id('EX') and membre_id = pg_temp.id('A');
  insert into resultats (test, ok, detail) values ('A se désinscrit', n = 0, n || '');
end $$;

-- ---------- 4. Soirée, événement fermé, membre non actif ----------
select pg_temp.comme('a'); set local role authenticated;
do $$ begin
  perform public.agenda_participer(pg_temp.id('SO'), true);
  insert into resultats (test, ok, detail) values ('Soirée Détonation : « Je participe »', true, 'ok');
  begin perform public.agenda_creer_equipe(pg_temp.id('SO'), 'Équipe');
    insert into resultats (test, ok, detail) values ('Soirée : pas d''équipe', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Soirée : pas d''équipe', true, sqlerrm); end;
  begin perform public.agenda_participer(pg_temp.id('FE'), true);
    insert into resultats (test, ok, detail) values ('Inscriptions fermées : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Inscriptions fermées : refusé', true, sqlerrm); end;
end $$; reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000003501"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000003501', true);
set local role authenticated;
do $$ begin
  begin perform public.agenda_participer(pg_temp.id('SO'), true);
    insert into resultats (test, ok, detail) values ('Membre retiré : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre retiré : refusé', true, sqlerrm); end;
end $$; reset role;

-- ---------- 5. Tournoi : équipes, places, tableau ----------
select pg_temp.comme('a'); set local role authenticated;
do $$ begin
  begin perform public.agenda_participer(pg_temp.id('TO'), true);
    insert into resultats (test, ok, detail) values ('Tournoi : inscription seule refusée (par équipe)', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Tournoi : inscription seule refusée (par équipe)', true, sqlerrm); end;
  insert into ids values ('T1', public.agenda_creer_equipe(pg_temp.id('TO'), 'T1'));
end $$; reset role;
select pg_temp.comme('b'); set local role authenticated;
do $$ begin perform public.agenda_rejoindre_equipe(pg_temp.id('T1')); end $$; reset role;
select pg_temp.comme('c'); set local role authenticated;
do $$ begin insert into ids values ('T2', public.agenda_creer_equipe(pg_temp.id('TO'), 'T2'));
  begin perform public.agenda_rejoindre_equipe(pg_temp.id('T1'));
    insert into resultats (test, ok, detail) values ('Équipe complète (2 joueurs) : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Équipe complète (2 joueurs) : refusé', true, sqlerrm); end;
end $$; reset role;
select pg_temp.comme('d'); set local role authenticated;
do $$ begin insert into ids values ('T3', public.agenda_creer_equipe(pg_temp.id('TO'), 'T3')); end $$; reset role;
select pg_temp.comme('e'); set local role authenticated;
do $$ begin
  begin perform public.agenda_creer_equipe(pg_temp.id('TO'), 'T4');
    insert into resultats (test, ok, detail) values ('Tournoi complet (3 équipes) : 4e refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Tournoi complet (3 équipes) : 4e refusée', true, sqlerrm); end;
  begin perform public.agenda_tableau_generer(pg_temp.id('TO'));
    insert into resultats (test, ok, detail) values ('Membre : ne tire pas le tableau', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : ne tire pas le tableau', true, sqlerrm); end;
end $$; reset role;
-- Visiteur : l'agenda public montre les noms dans les équipes, jamais la liste des inscrits de Katana
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$ declare j jsonb; e jsonb;
begin
  j := public.agenda_public();
  select x into e from jsonb_array_elements(j -> 'evenements') x where (x ->> 'id')::bigint = pg_temp.id('TO');
  insert into resultats (test, ok, detail) values ('Visiteur : agenda public (3 équipes, noms de gamer, pas de liste privée)',
    jsonb_array_length(e -> 'equipes') = 3 and e -> 'inscrits' = 'null'::jsonb and (e -> 'equipes' -> 0 -> 'membres' -> 0 ->> 'nom_gamer') = 'Faux 35A'
    and not (j ->> 'peut_participer')::boolean and not (e ->> 'moi_inscrit')::boolean, jsonb_array_length(e -> 'equipes') || ' équipe(s)');
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000003521"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000003521', true);
set local role authenticated;
do $$ declare n int; j jsonb; e jsonb; r record; t2 bigint;
begin
  j := public.agenda_public();
  select x into e from jsonb_array_elements(j -> 'evenements') x where (x ->> 'id')::bigint = pg_temp.id('TO');
  insert into resultats (test, ok, detail) values ('Katana : voit la liste des inscrits', jsonb_array_length(e -> 'inscrits') = 4, jsonb_array_length(e -> 'inscrits') || ' inscrit(s)');
  n := public.agenda_tableau_generer(pg_temp.id('TO'));
  select count(*) into n from public.agenda_rencontres where evenement_id = pg_temp.id('TO');
  select * into r from public.agenda_rencontres where evenement_id = pg_temp.id('TO') and tour = 2;
  insert into resultats (test, ok, detail) values ('Tableau tiré : 2 rencontres au 1er tour, l''équipe seule passe en finale',
    n = 3 and (r.equipe_a is not null or r.equipe_b is not null) and r.vainqueur is null, n || ' rencontre(s)');
  select * into r from public.agenda_rencontres where evenement_id = pg_temp.id('TO') and tour = 1 and equipe_b is not null;
  begin perform public.agenda_resultat(r.id, pg_temp.id('ALPHA'), null);
    insert into resultats (test, ok, detail) values ('Vainqueur hors de la rencontre refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Vainqueur hors de la rencontre refusé', true, sqlerrm); end;
  perform public.agenda_resultat(r.id, r.equipe_b, '2-1');
  select * into r from public.agenda_rencontres where evenement_id = pg_temp.id('TO') and tour = 2;
  insert into resultats (test, ok, detail) values ('Résultat noté : le vainqueur passe en finale', r.equipe_a is not null and r.equipe_b is not null, coalesce(r.equipe_a::text, '-') || ' / ' || coalesce(r.equipe_b::text, '-'));
  perform public.agenda_resultat(r.id, r.equipe_a, null);
  select count(*) into n from public.agenda_rencontres where evenement_id = pg_temp.id('TO') and tour = 3;
  insert into resultats (test, ok, detail) values ('Finale notée : pas de tour de plus', n = 0, n || '');
  begin perform public.agenda_tableau_generer(pg_temp.id('TO'));
    insert into resultats (test, ok, detail) values ('Résultats notés : tableau plus tiré à nouveau', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Résultats notés : tableau plus tiré à nouveau', true, sqlerrm); end;
end $$;
reset role;
select pg_temp.comme('c'); set local role authenticated;
do $$ begin
  begin perform public.agenda_quitter_equipe(pg_temp.id('TO'));
    insert into resultats (test, ok, detail) values ('Tableau fait : un membre ne quitte plus le tournoi seul', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Tableau fait : un membre ne quitte plus le tournoi seul', true, sqlerrm); end;
end $$; reset role;

-- ---------- 6. Katana retire un inscrit, change l'heure, puis retire l'événement : les membres sont prévenus ----------
do $$ declare n0 int; n1 int; m0 int; m1 int; j jsonb;
begin
  select count(*) into n0 from public.notifications where membre_id = pg_temp.id('C');
  select count(*) into m0 from public.notifications where membre_id = pg_temp.id('B');
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000003521"}', true);
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000003521', true);
  perform public.agenda_retirer_inscrit(pg_temp.id('EX'), pg_temp.id('C'), 'Essai');
  select count(*) into n1 from public.notifications where membre_id = pg_temp.id('C');
  insert into resultats (test, ok, detail) values ('Inscrit retiré par Katana : prévenu',
    n1 = n0 + 1 and not exists (select 1 from public.agenda_inscrits where evenement_id = pg_temp.id('EX') and membre_id = pg_temp.id('C')), (n1 - n0) || ' notification(s)');
  update public.agenda_evenements set debut = debut + interval '1 hour', modifie_le = clock_timestamp() where id = pg_temp.id('EX');
  select count(*) into m1 from public.notifications where membre_id = pg_temp.id('B');
  insert into resultats (test, ok, detail) values ('Heure changée : inscrits prévenus (pas les autres)',
    m1 = m0 + 1 and (select count(*) from public.notifications where membre_id = pg_temp.id('C')) = n1, (m1 - m0) || ' notification(s)');
  m0 := m1;
  update public.agenda_evenements set retire_le = clock_timestamp(), motif_retrait = 'Serveurs en panne' where id = pg_temp.id('EX');
  select count(*) into m1 from public.notifications where membre_id = pg_temp.id('B');
  insert into resultats (test, ok, detail) values ('Événement retiré : inscrits prévenus', m1 = m0 + 1, (m1 - m0) || ' notification(s)');
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  j := public.agenda_public();
  insert into resultats (test, ok, detail) values ('Événement retiré : plus dans l''agenda public',
    not exists (select 1 from jsonb_array_elements(j -> 'evenements') x where (x ->> 'id')::bigint = pg_temp.id('EX')), 'agenda');
end $$;

-- ---------- 7. Effacement des données d'un membre : ses inscriptions disparaissent ----------
do $$ declare n int;
begin
  update public.membres set donnees_effacees = true where id = pg_temp.id('A');
  select count(*) into n from public.agenda_inscrits where membre_id = pg_temp.id('A');
  insert into resultats (test, ok, detail) values ('Effacement : inscriptions du membre supprimées', n = 0, n || ' inscription(s)');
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

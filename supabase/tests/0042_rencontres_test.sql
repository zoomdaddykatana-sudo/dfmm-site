-- =====================================================================
-- DFMM · Test de la migration 0042 (Rencontres en vrai)
-- À exécuter APRÈS la migration 0042. Faux comptes seulement (@test.invalid), faux matricules 99xxx posés à la main
-- (le compteur des matricules n'est pas touché). Aucun appel extérieur.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

create function pg_temp.comme(p_qui text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000042' || p_qui || '1"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000042' || p_qui || '1', true)
$$;
create function pg_temp.katana() returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-000000004221"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000004221', true)
$$;
create function pg_temp.personne() returns void language sql as $$
  select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
-- L'événement EV tel que le voit la personne actuelle dans l'agenda public.
create function pg_temp.vu() returns jsonb language sql as $$
  select x from jsonb_array_elements(public.agenda_public() -> 'evenements') x where (x ->> 'id')::bigint = pg_temp.id('EV')
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------- Faux comptes : A, B, C membres actifs, G retiré, K administrateur ----------
insert into auth.users (id, email)
  select ('00000000-0000-4000-8000-0000000042' || x || '1')::uuid, 'faux.42' || x || '@test.invalid' from unnest(array['a', 'b', 'c']) x;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000004201', 'faux.42g@test.invalid'),
                                          ('00000000-0000-4000-8000-000000004221', 'faux.42k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000004221');
do $$
declare x bigint; v text;
begin
  foreach v in array array['a', 'b', 'c'] loop
    insert into public.membres (user_id, matricule, nom_gamer, statut)
      values (('00000000-0000-4000-8000-0000000042' || v || '1')::uuid, 99420 + ascii(v) - 96, 'Faux 42' || upper(v), 'actif') returning id into x;
    insert into ids values (upper(v), x);
  end loop;
  insert into public.membres (user_id, matricule, nom_gamer, statut)
    values ('00000000-0000-4000-8000-000000004201', 99429, 'Faux 42G', 'retire') returning id into x;
  insert into ids values ('G', x);
end $$;

-- ---------- 1. Katana publie une rencontre ; contraintes ----------
select pg_temp.katana();
set local role authenticated;
do $$
declare x bigint;
begin
  insert into public.agenda_evenements (activite, type, titre, debut, lieu, adresse, participation, places, description)
    values ('rencontre', 'rencontre', 'Fête de fin d''année (test 0042)', clock_timestamp() + interval '5 days',
            'Antananarivo', 'Adresse fictive de test', 'Gratuit', 2, 'Essai') returning id into x;
  insert into ids values ('EV', x);
  insert into resultats (test, ok, detail) values ('Katana publie une rencontre (lieu, adresse, participation, places)', x is not null, 'id ' || x);
  begin insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe) values ('rencontre', 'rencontre', 'X', clock_timestamp() + interval '1 day', 3);
    insert into resultats (test, ok, detail) values ('Rencontre : pas de squad ni d''équipe', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Rencontre : pas de squad ni d''équipe', true, sqlerrm); end;
  begin insert into public.agenda_evenements (activite, type, titre, debut) values ('rencontre', 'soiree', 'X', clock_timestamp() + interval '1 day');
    insert into resultats (test, ok, detail) values ('Rencontre : seulement le type « rencontre »', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Rencontre : seulement le type « rencontre »', true, sqlerrm); end;
  begin insert into public.agenda_evenements (activite, type, titre, debut, places) values ('rencontre', 'rencontre', 'X', clock_timestamp() + interval '1 day', 501);
    insert into resultats (test, ok, detail) values ('Rencontre : 500 places au plus', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Rencontre : 500 places au plus', true, sqlerrm); end;
  begin insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe, places) values ('detonation', 'tournoi', 'X', clock_timestamp() + interval '1 day', 5, 65);
    insert into resultats (test, ok, detail) values ('Tournoi : toujours 64 équipes au plus', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Tournoi : toujours 64 équipes au plus', true, sqlerrm); end;
  begin insert into public.agenda_evenements (activite, type, titre, debut, adresse) values ('rencontre', 'rencontre', 'X', clock_timestamp() + interval '1 day', repeat('x', 5000));
    insert into resultats (test, ok, detail) values ('Adresse trop longue refusée', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Adresse trop longue refusée', true, sqlerrm); end;
  insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe) values ('extraction', 'rendez_vous', 'Extraction (test 0042)', clock_timestamp() + interval '2 days', 3) returning id into x;
  insert into public.agenda_evenements (activite, type, titre, debut) values ('detonation', 'soiree', 'Soirée (test 0042)', clock_timestamp() + interval '2 days') returning id into x;
  insert into resultats (test, ok, detail) values ('Extraction et Détonation : toujours acceptées', x is not null, 'id ' || x);
end $$;
reset role;

-- ---------- 2. Un membre ne publie pas ; adresse cachée aux visiteurs et aux non-inscrits ----------
select pg_temp.comme('a');
set local role authenticated;
do $$
begin
  begin insert into public.agenda_evenements (activite, type, titre, debut) values ('rencontre', 'rencontre', 'X', clock_timestamp() + interval '1 day');
    insert into resultats (test, ok, detail) values ('Membre : ne publie pas de rencontre', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Membre : ne publie pas de rencontre', true, sqlerrm); end;
  begin perform 1 from public.agenda_evenements where id = pg_temp.id('EV') and adresse is not null;
    insert into resultats (test, ok, detail) values ('Membre : ne lit pas la table directement',
      not exists (select 1 from public.agenda_evenements where id = pg_temp.id('EV')), 'RLS');
  exception when others then insert into resultats (test, ok, detail) values ('Membre : ne lit pas la table directement', true, sqlerrm); end;
  insert into resultats (test, ok, detail) values ('Membre pas inscrit : lieu visible, adresse cachée',
    pg_temp.vu() ->> 'lieu' = 'Antananarivo' and pg_temp.vu() -> 'adresse' = 'null'::jsonb and (pg_temp.vu() ->> 'adresse_cachee')::boolean
    and pg_temp.vu() ->> 'participation' = 'Gratuit', coalesce(pg_temp.vu() ->> 'adresse', 'cachée'));
end $$;
reset role;
select pg_temp.personne();
set local role anon;
do $$
begin
  insert into resultats (test, ok, detail) values ('Visiteur : voit la rencontre, pas l''adresse',
    pg_temp.vu() is not null and pg_temp.vu() -> 'adresse' = 'null'::jsonb and (pg_temp.vu() ->> 'adresse_cachee')::boolean, coalesce(pg_temp.vu() ->> 'adresse', 'cachée'));
end $$;
reset role;

-- ---------- 3. « Je viens » : places, membres actifs seulement, adresse montrée aux inscrits ----------
do $$
declare ok_c boolean := false; msg text := '';
begin
  perform pg_temp.comme('a'); perform public.agenda_participer(pg_temp.id('EV'), true);
  perform public.agenda_participer(pg_temp.id('EV'), true);   -- deuxième clic : sans effet, sans erreur
  insert into resultats (test, ok, detail) values ('Inscrit : voit l''adresse exacte',
    pg_temp.vu() ->> 'adresse' = 'Adresse fictive de test' and not (pg_temp.vu() ->> 'adresse_cachee')::boolean and (pg_temp.vu() ->> 'moi_inscrit')::boolean, 'A');
  perform pg_temp.comme('b'); perform public.agenda_participer(pg_temp.id('EV'), true);
  perform pg_temp.comme('c');
  begin perform public.agenda_participer(pg_temp.id('EV'), true); exception when others then ok_c := true; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Complet (2 places) : 3e inscription refusée', ok_c and msg like '%complet%', msg);
  perform pg_temp.comme('a');
  insert into resultats (test, ok, detail) values ('Nombre d''inscrits : 2', (pg_temp.vu() ->> 'nb_inscrits')::int = 2, pg_temp.vu() ->> 'nb_inscrits');
  ok_c := false;
  perform pg_temp.comme('g');
  begin perform public.agenda_participer(pg_temp.id('EV'), true); exception when others then ok_c := true; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Membre retiré : ne peut pas s''inscrire', ok_c, msg);
  perform pg_temp.katana();
  insert into resultats (test, ok, detail) values ('Katana : voit l''adresse et la liste des inscrits',
    pg_temp.vu() ->> 'adresse' = 'Adresse fictive de test' and jsonb_array_length(pg_temp.vu() -> 'inscrits') = 2, 'K');
end $$;

-- ---------- 4. Lieu ou adresse changés : les inscrits sont prévenus ; autre changement : rien ----------
do $$
declare a0 int; b0 int; c0 int; a1 int; c1 int; a2 int;
begin
  select count(*) into a0 from public.notifications where membre_id = pg_temp.id('A');
  select count(*) into b0 from public.notifications where membre_id = pg_temp.id('B');
  select count(*) into c0 from public.notifications where membre_id = pg_temp.id('C');
  update public.agenda_evenements set adresse = 'Autre adresse fictive' where id = pg_temp.id('EV');
  select count(*) into a1 from public.notifications where membre_id = pg_temp.id('A');
  select count(*) into c1 from public.notifications where membre_id = pg_temp.id('C');
  insert into resultats (test, ok, detail) values ('Adresse changée : inscrits prévenus, pas les autres',
    a1 = a0 + 1 and (select count(*) from public.notifications where membre_id = pg_temp.id('B')) = b0 + 1 and c1 = c0, (a1 - a0) || ' / ' || (c1 - c0));
  update public.agenda_evenements set description = 'Autre texte' where id = pg_temp.id('EV');
  update public.agenda_evenements set lieu = 'Antananarivo' where id = pg_temp.id('EV');   -- même valeur
  select count(*) into a2 from public.notifications where membre_id = pg_temp.id('A');
  insert into resultats (test, ok, detail) values ('Description changée ou lieu identique : pas de notification', a2 = a1, (a2 - a1) || ' notification(s)');
end $$;

-- ---------- 5. Désinscription : la place se libère ; l'ancien inscrit ne voit plus l'adresse ----------
do $$
begin
  perform pg_temp.comme('a'); perform public.agenda_participer(pg_temp.id('EV'), false);
  insert into resultats (test, ok, detail) values ('Désinscrit : adresse de nouveau cachée',
    pg_temp.vu() -> 'adresse' = 'null'::jsonb and (pg_temp.vu() ->> 'adresse_cachee')::boolean, 'A');
  perform pg_temp.comme('c'); perform public.agenda_participer(pg_temp.id('EV'), true);
  insert into resultats (test, ok, detail) values ('Place libérée : C s''inscrit', (pg_temp.vu() ->> 'moi_inscrit')::boolean, 'C');
end $$;

-- ---------- 6. Annulation : inscrits prévenus, rencontre retirée de l'agenda public ----------
do $$
declare b0 int; b1 int;
begin
  perform pg_temp.katana();
  select count(*) into b0 from public.notifications where membre_id = pg_temp.id('B');
  update public.agenda_evenements set retire_le = clock_timestamp(), motif_retrait = 'Essai' where id = pg_temp.id('EV');
  select count(*) into b1 from public.notifications where membre_id = pg_temp.id('B');
  perform pg_temp.personne();
  insert into resultats (test, ok, detail) values ('Annulée : inscrits prévenus, plus dans l''agenda public', b1 = b0 + 1 and pg_temp.vu() is null, (b1 - b0) || ' notification(s)');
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

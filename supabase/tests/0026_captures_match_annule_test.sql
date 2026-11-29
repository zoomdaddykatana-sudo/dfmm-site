-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0026 (supprimer les captures d'un match annulé)
-- À exécuter APRÈS la migration 0026. Faux comptes seulement (@test.invalid), fausse saison, faux matchs
-- et fausses lignes de captures (aucun vrai fichier n'est créé ni supprimé). Tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- ---------- 1. Fonctions et droits ----------
do $$
declare n int;
begin
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname in ('captures_match_annule', 'noter_captures_match_annule');
  insert into resultats (test, ok, detail) values ('2 fonctions ajoutées', n = 2, n || ' fonction(s)');
  insert into resultats (test, ok, detail) values ('Visiteur : fonctions interdites',
    not has_function_privilege('anon', 'public.captures_match_annule(bigint)', 'execute')
    and not has_function_privilege('anon', 'public.noter_captures_match_annule(bigint)', 'execute'), 'droits du rôle anon');
end $$;

-- ---------- Faux comptes, fausse saison, faux matchs et captures ----------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000026d1', 'faux.26k@test.invalid'),
  ('00000000-0000-4000-8000-0000000026a1', 'faux.26a@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000026d1');
do $$
declare s bigint; m1 bigint; m2 bigint;
begin
  insert into public.saisons (nom, debut, fin) values ('Saison test 0026', current_date - 10, current_date + 60) returning id into s;
  insert into public.matchs (saison_id, type, statut) values (s, 'libre', 'brouillon') returning id into m1;
  insert into public.matchs (saison_id, type, statut) values (s, 'katana', 'brouillon') returning id into m2;
  insert into ids values ('M1', m1), ('M2', m2);
  insert into public.captures (match_id, chemin) values
    (m1, 'test0026/' || m1 || '/a.jpg'), (m1, 'test0026/' || m1 || '/b.jpg'), (m1, 'test0026/' || m1 || '/c.jpg'),
    (m1, 'test0026/' || m1 || '/d.jpg'), (m1, 'test0026/' || m1 || '/e.jpg'), (m2, 'test0026/' || m2 || '/a.jpg');
  update public.captures set statut = 'retenue' where chemin = 'test0026/' || m1 || '/b.jpg';
  update public.captures set statut = 'refusee', motif = 'Illisible' where chemin = 'test0026/' || m1 || '/c.jpg';
  update public.captures set statut = 'annulee' where chemin = 'test0026/' || m1 || '/d.jpg';
  update public.captures set statut = 'ecartee', motif = 'Capture identique : une seule conservée' where chemin = 'test0026/' || m1 || '/e.jpg';
  update public.matchs set statut = 'valide', valide_le = now() where id = m2;
end $$;

-- ---------- 2. Membre non administrateur : refusé ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000026a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000026a1', true);
set local role authenticated;
do $$ begin
  begin perform public.captures_match_annule((select id from ids where nom = 'M1'));
    insert into resultats (test, ok, detail) values ('Membre : liste des captures refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : liste des captures refusée', sqlerrm like '%administrateur%', sqlerrm); end;
  begin perform public.noter_captures_match_annule((select id from ids where nom = 'M1'));
    insert into resultats (test, ok, detail) values ('Membre : notation refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : notation refusée', sqlerrm like '%administrateur%', sqlerrm); end;
end $$;
reset role;

-- ---------- 3. Administrateur : match non annulé refusé ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000026d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000026d1', true);
set local role authenticated;
do $$
declare n int;
begin
  begin perform public.captures_match_annule((select id from ids where nom = 'M1'));
    insert into resultats (test, ok, detail) values ('Brouillon : liste refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Brouillon : liste refusée', sqlerrm like '%annulé%', sqlerrm); end;
  begin perform public.noter_captures_match_annule((select id from ids where nom = 'M2'));
    insert into resultats (test, ok, detail) values ('Match validé : notation refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Match validé : notation refusée', sqlerrm like '%annulé%', sqlerrm); end;
  begin perform public.captures_match_annule(-1);
    insert into resultats (test, ok, detail) values ('Match inconnu : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Match inconnu : refusé', sqlerrm like '%introuvable%', sqlerrm); end;
  select count(*) into n from public.captures where match_id = (select id from ids where nom = 'M2') and statut = 'recue';
  insert into resultats (test, ok, detail) values ('Match validé : sa capture reste intacte', n = 1, n || ' capture(s) reçue(s)');
end $$;
reset role;

-- ---------- 4. Match annulé : liste, notation, deuxième passage ----------
update public.matchs set statut = 'annule', motif = 'Test 0026' where id = (select id from ids where nom = 'M1');
set local role authenticated;
do $$
declare m bigint := (select id from ids where nom = 'M1'); l text[]; n int; r int; e int; a int;
begin
  l := public.captures_match_annule(m);
  insert into resultats (test, ok, detail) values ('Liste : reçue, retenue et refusée seulement (pas l''annulée ni l''écartée)',
    cardinality(l) = 3 and l[1] like '%/a.jpg' and l[2] like '%/b.jpg' and l[3] like '%/c.jpg', array_to_string(l, ', '));
  n := public.noter_captures_match_annule(m);
  insert into resultats (test, ok, detail) values ('Notation : 3 captures notées', n = 3, n::text);
  select count(*) filter (where statut = 'ecartee' and motif = 'Match annulé : capture supprimée'),
         count(*) filter (where statut = 'annulee'),
         count(*) filter (where statut = 'ecartee' and motif like 'Capture identique%')
    into e, a, r from public.captures where match_id = m;
  insert into resultats (test, ok, detail) values ('Captures notées écartées avec le motif ; les autres inchangées', e = 3 and a = 1 and r = 1,
    e || ' notée(s), ' || a || ' annulée(s), ' || r || ' écartée(s) avant');
  select count(*) into n from public.registre where match_id = m and type = 'capture_ecartee' and detail = 'Match annulé : capture supprimée';
  insert into resultats (test, ok, detail) values ('Registre : 3 lignes ajoutées', n = 3, n || ' ligne(s)');
  l := public.captures_match_annule(m);
  n := public.noter_captures_match_annule(m);
  insert into resultats (test, ok, detail) values ('Deuxième passage : plus rien à supprimer', cardinality(l) = 0 and n = 0, cardinality(l) || ' fichier(s), ' || n || ' notée(s)');
end $$;
reset role;

-- ---------- 5. Visiteur : refusé ----------
set local role anon;
do $$ begin
  begin perform public.captures_match_annule((select id from ids where nom = 'M1'));
    insert into resultats (test, ok, detail) values ('Visiteur : appel impossible', false, 'accepté');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('Visiteur : appel impossible', true, 'refusé');
            when others then insert into resultats (test, ok, detail) values ('Visiteur : appel impossible', false, 'autre erreur : ' || sqlerrm); end;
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

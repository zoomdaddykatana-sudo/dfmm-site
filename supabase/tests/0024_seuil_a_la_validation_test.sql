-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0024 (seuil de membres confirmés gardé à la validation)
-- À exécuter APRÈS la migration 0024. Un faux administrateur, une fausse saison (non active) et
-- deux faux matchs seulement ; tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-00000000ad24', 'faux.admin24@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-00000000ad24');

-- ---------- 1. Colonne ajoutée et matchs déjà validés remplis ----------
do $$
declare n int; v int;
begin
  select count(*) into n from information_schema.columns
   where table_schema = 'public' and table_name = 'matchs' and column_name = 'seuil_membres_pct';
  insert into resultats (test, ok, detail) values ('Colonne « seuil_membres_pct » ajoutée aux matchs', n = 1, n || ' colonne(s)');
  select count(*) into n from public.matchs where statut = 'valide' and seuil_membres_pct is null;
  insert into resultats (test, ok, detail) values ('Matchs déjà validés : tous ont leur seuil', n = 0, n || ' sans seuil');
  select count(*) into n from public.matchs where statut <> 'valide' and seuil_membres_pct is not null;
  insert into resultats (test, ok, detail) values ('Matchs non validés : aucun seuil noté', n = 0, n || ' avec seuil');
end $$;

-- ---------- Faux matchs (fausse saison non active, une capture et une ligne chacun) ----------
do $$
declare v_s bigint; v_m bigint; i int;
begin
  insert into public.saisons (nom, debut, fin, active) values ('Saison test 0024', '2026-11-10', '2027-01-21', false) returning id into v_s;
  insert into ids values ('S', v_s);
  for i in 1..2 loop
    insert into public.matchs (saison_id, type, demarrage, fin) values (v_s, 'katana', true, '2026-11-25T13:30:00Z') returning id into v_m;
    insert into ids values ('M' || i, v_m);
    insert into public.captures (match_id, chemin, envoyee_le) values (v_m, 'test0024/' || v_m || '.jpg', '2026-11-25T13:35:00Z');
    insert into public.match_lignes (match_id, rang, faction, pseudo, score, elim, morts, assist, med, ing, obj, tac)
    values (v_m, 1, 'HAAVK', 'Faux 0024', 0, 0, 0, 0, 0, 0, 0, 0);
  end loop;
end $$;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-00000000ad24"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000ad24', true);
set local role authenticated;

-- ---------- 2. Validation avec le seuil du moment, gardé ensuite ----------
do $$
declare m1 bigint := (select id from ids where nom = 'M1'); m2 bigint := (select id from ids where nom = 'M2'); v int; d text; vl timestamptz;
begin
  update public.parametres set valeur = '0'::jsonb where cle = 'seuil_membres_pct';
  perform public.decider_match(m1, 'valider', null);
  select seuil_membres_pct into v from public.matchs where id = m1;
  insert into resultats (test, ok, detail) values ('Réglage à 0 % : M1 validé garde 0 %', v = 0, coalesce(v::text, 'vide'));
  select detail into d from public.registre where match_id = m1 and type = 'decision' order by id desc limit 1;
  insert into resultats (test, ok, detail) values ('Registre : seuil écrit dans la décision', d like '%seuil de membres confirmés 0 %%', coalesce(d, 'absent'));

  update public.parametres set valeur = '50'::jsonb where cle = 'seuil_membres_pct';
  select seuil_membres_pct into v from public.matchs where id = m1;
  insert into resultats (test, ok, detail) values ('Réglage relevé à 50 % : M1 garde 0 %', v = 0, coalesce(v::text, 'vide'));

  perform public.decider_match(m2, 'valider', null);
  select seuil_membres_pct into v from public.matchs where id = m2;
  insert into resultats (test, ok, detail) values ('M2 validé après : prend 50 %', v = 50, coalesce(v::text, 'vide'));

  perform public.decider_match(m1, 'brouillon', 'Essai 0024');
  select seuil_membres_pct, valide_le into v, vl from public.matchs where id = m1;
  insert into resultats (test, ok, detail) values ('M1 repassé en brouillon : seuil effacé', v is null and vl is null, coalesce(v::text, 'vide'));

  perform public.decider_match(m1, 'valider', null);
  select seuil_membres_pct into v from public.matchs where id = m1;
  insert into resultats (test, ok, detail) values ('M1 revalidé : prend le seuil du moment (50 %)', v = 50, coalesce(v::text, 'vide'));

  perform public.decider_match(m2, 'annuler', 'Essai 0024');
  select seuil_membres_pct into v from public.matchs where id = m2;
  insert into resultats (test, ok, detail) values ('M2 annulé : seuil de sa validation gardé (trace)', v = 50, coalesce(v::text, 'vide'));
end $$;
reset role;

-- ---------- 3. Valeurs impossibles refusées ----------
do $$
begin
  begin
    update public.matchs set seuil_membres_pct = 150 where id = (select id from ids where nom = 'M1');
    insert into resultats (test, ok, detail) values ('Seuil de 150 % refusé', false, 'accepté');
  exception when check_violation then
    insert into resultats (test, ok, detail) values ('Seuil de 150 % refusé', true, 'refusé');
  end;
end $$;

-- ---------- 4. Visiteur : ne lit pas les matchs ----------
set local role anon;
do $$
declare n int;
begin
  begin
    select count(*) into n from public.matchs where seuil_membres_pct is not null;
    insert into resultats (test, ok, detail) values ('Visiteur : aucun accès aux matchs', n = 0, n || ' ligne(s)');
  exception when insufficient_privilege then
    insert into resultats (test, ok, detail) values ('Visiteur : aucun accès aux matchs', true, 'refusé');
  end;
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

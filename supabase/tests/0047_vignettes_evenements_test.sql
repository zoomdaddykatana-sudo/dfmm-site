-- =====================================================================
-- DFMM · Test de la migration 0047 (vignettes de partage des événements)
-- À exécuter APRÈS la migration 0047. Faux comptes seulement (@test.invalid), faux matricule 99471 posé à la main.
-- Les « fichiers » d'essai sont de simples lignes de storage.objects (aucune image envoyée). Aucun appel extérieur.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;
create function pg_temp.comme(p_sub text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || p_sub || '"}', true), set_config('request.jwt.claim.sub', p_sub, true)
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000004711', 'faux.47a@test.invalid'),
                                          ('00000000-0000-4000-8000-000000004721', 'faux.47k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000004721');
insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-000000004711', 99471, 'Faux 47A', 'actif');

-- ---------- 1. Katana dépose la vignette et la cite dans l'événement ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004721');
set local role authenticated;
do $$
declare x bigint; n int;
begin
  insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe)
    values ('extraction', 'rendez_vous', 'Rendez-vous (test 0047)', clock_timestamp() + interval '3 days', 3) returning id into x;
  insert into ids values ('EV', x);
  insert into storage.objects (bucket_id, name) values ('affiches', 'vignette-e' || x || '-test0047.jpg'), ('affiches', 'vignette-e' || x || '-ancienne.jpg');
  update public.agenda_evenements set vignette = 'vignette-e' || x || '-test0047.jpg' where id = x;
  get diagnostics n = row_count;
  insert into resultats (test, ok, detail) values ('Katana : enregistre la vignette de l''événement', n = 1, n || ' ligne(s)');
  begin update public.agenda_evenements set vignette = 'dossier/vignette.png' where id = x;
    insert into resultats (test, ok, detail) values ('Colonne : nom de vignette invalide refusé', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Colonne : nom de vignette invalide refusé', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 2. Un membre ne change pas la vignette ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004711');
set local role authenticated;
do $$
declare n int;
begin
  update public.agenda_evenements set vignette = null where id = (select id from ids where nom = 'EV');
  get diagnostics n = row_count;
  insert into resultats (test, ok, detail) values ('Membre : ne change pas la vignette', n = 0, n || ' ligne(s)');
end $$;
reset role;

-- ---------- 3. Visiteur : voit le nom de la vignette, jamais l'adresse ----------
set local role anon;
do $$
declare j jsonb; x bigint := (select id from ids where nom = 'EV');
begin
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  select e into j from jsonb_array_elements(public.agenda_public() -> 'evenements') e where (e ->> 'id')::bigint = x;
  insert into resultats (test, ok, detail) values ('Visiteur : voit la vignette dans l''agenda public', j ->> 'vignette' = 'vignette-e' || x || '-test0047.jpg', coalesce(j ->> 'vignette', 'absente'));
  insert into resultats (test, ok, detail) values ('Visiteur : affiche et adresse toujours renvoyées comme avant', j ? 'affiche' and (j ->> 'adresse') is null, 'clés');
end $$;
reset role;

-- ---------- 4. Stockage des images : vignette citée non orpheline, ancienne orpheline ----------
update storage.objects set created_at = clock_timestamp() - interval '2 hours', metadata = '{"size": 1000}'
 where bucket_id = 'affiches' and name like 'vignette-e%';
select pg_temp.comme('00000000-0000-4000-8000-000000004721');
set local role authenticated;
do $$
declare j jsonb; x bigint := (select id from ids where nom = 'EV');
begin
  j := public.stockage_etat();
  insert into resultats (test, ok, detail) values ('Stockage : vignette utilisée pas orpheline, ancienne orpheline',
    not exists (select 1 from jsonb_array_elements(j -> 'orphelins') o where o ->> 'nom' = 'vignette-e' || x || '-test0047.jpg')
    and exists (select 1 from jsonb_array_elements(j -> 'orphelins') o where o ->> 'nom' = 'vignette-e' || x || '-ancienne.jpg'), 'orphelins');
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

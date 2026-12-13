-- =====================================================================
-- DFMM · Test de la migration 0043 (affiche ou photo du lieu d'une rencontre)
-- À exécuter APRÈS la migration 0043. Faux comptes seulement (@test.invalid), faux matricule 99431 posé à la main.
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
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000004311', 'faux.43a@test.invalid'),
                                          ('00000000-0000-4000-8000-000000004321', 'faux.43k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000004321');
insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-000000004311', 99431, 'Faux 43A', 'actif');

-- ---------- 1. Espace de stockage ----------
insert into resultats (test, ok, detail)
  select 'Espace « affiches » public, 2 Mo, images seulement', public and file_size_limit = 2097152 and 'image/jpeg' = any (allowed_mime_types), coalesce(file_size_limit::text, '?')
    from storage.buckets where id = 'affiches';

-- ---------- 2. Envoi : Katana seul, nom contrôlé ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004311');
set local role authenticated;
do $$
begin
  begin insert into storage.objects (bucket_id, name) values ('affiches', 'test-0043-membre.jpg');
    insert into resultats (test, ok, detail) values ('Membre : ne dépose pas d''affiche', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Membre : ne dépose pas d''affiche', true, sqlerrm); end;
end $$;
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004321');
set local role authenticated;
do $$
begin
  insert into storage.objects (bucket_id, name) values ('affiches', 'test-0043-a.jpg'), ('affiches', 'test-0043-b.jpg');
  insert into resultats (test, ok, detail) values ('Katana : dépose une affiche', true, '2 fichiers');
  begin insert into storage.objects (bucket_id, name) values ('affiches', 'dossier/../test.png');
    insert into resultats (test, ok, detail) values ('Katana : nom de fichier contrôlé', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Katana : nom de fichier contrôlé', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 3. Colonne affiche et lecture publique ----------
do $$
declare x bigint; j jsonb;
begin
  insert into public.agenda_evenements (activite, type, titre, debut, lieu, affiche)
    values ('rencontre', 'rencontre', 'Rencontre (test 0043)', clock_timestamp() + interval '3 days', 'Antananarivo', 'test-0043-a.jpg') returning id into x;
  insert into ids values ('EV', x);
  begin update public.agenda_evenements set affiche = 'image.png' where id = x;
    insert into resultats (test, ok, detail) values ('Colonne : nom d''affiche invalide refusé', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Colonne : nom d''affiche invalide refusé', true, sqlerrm); end;
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  select e into j from jsonb_array_elements(public.agenda_public() -> 'evenements') e where (e ->> 'id')::bigint = x;
  insert into resultats (test, ok, detail) values ('Visiteur : voit l''affiche dans l''agenda public', j ->> 'affiche' = 'test-0043-a.jpg', coalesce(j ->> 'affiche', 'absente'));
end $$;

-- ---------- 4. Stockage des images : affiches comptées ; affiche citée par aucun événement = orpheline ----------
-- Supabase refuse l'effacement direct d'un fichier en SQL : permis ici, pour ce test seulement (tout est annulé à la fin).
select set_config('storage.allow_delete_query', 'true', true);
update storage.objects set created_at = clock_timestamp() - interval '2 hours', metadata = '{"size": 1000}'
 where bucket_id = 'affiches' and name in ('test-0043-a.jpg', 'test-0043-b.jpg');
select pg_temp.comme('00000000-0000-4000-8000-000000004321');
set local role authenticated;
do $$
declare j jsonb;
begin
  j := public.stockage_etat();
  insert into resultats (test, ok, detail) values ('Stockage : dossier « affiches » compté', (j #>> '{dossiers,affiches,fichiers}')::int >= 2, coalesce(j #>> '{dossiers,affiches}', 'absent'));
  insert into resultats (test, ok, detail) values ('Stockage : affiche utilisée pas orpheline, affiche inutilisée orpheline',
    not exists (select 1 from jsonb_array_elements(j -> 'orphelins') o where o ->> 'nom' = 'test-0043-a.jpg')
    and exists (select 1 from jsonb_array_elements(j -> 'orphelins') o where o ->> 'dossier' = 'affiches' and o ->> 'nom' = 'test-0043-b.jpg'), 'orphelins');
  delete from storage.objects where bucket_id = 'affiches' and name = 'test-0043-b.jpg';
  insert into resultats (test, ok, detail) values ('Katana : supprime une affiche',
    not exists (select 1 from storage.objects where bucket_id = 'affiches' and name = 'test-0043-b.jpg'), 'b');
end $$;
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004311');
set local role authenticated;
do $$
declare n int;
begin
  delete from storage.objects where bucket_id = 'affiches' and name = 'test-0043-a.jpg';
  get diagnostics n = row_count;
  insert into resultats (test, ok, detail) values ('Membre : ne supprime pas d''affiche', n = 0, n || ' fichier(s)');
  begin perform public.stockage_etat();
    insert into resultats (test, ok, detail) values ('Membre : pas d''accès au stockage', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Membre : pas d''accès au stockage', true, sqlerrm); end;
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

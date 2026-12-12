-- =====================================================================
-- DFMM · Test de la migration 0038 (limites du stockage des images)
-- À exécuter APRÈS la migration 0038. Faux comptes seulement (@test.invalid), faux matricules 9938x posés à la main
-- (le compteur des matricules n'est pas touché), faux fichiers (aucune image réelle : seulement des lignes de test).
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- Faux comptes : A, D, E membres actifs ; B inscription en attente ; C suspendu ; F Katana.
create function pg_temp.u(p_qui text) returns text language sql as $$ select '00000000-0000-4000-8000-0000000038' || p_qui || '1' $$;
create function pg_temp.comme(p_qui text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || pg_temp.u(p_qui) || '"}', true),
         set_config('request.jwt.claim.sub', pg_temp.u(p_qui), true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
-- Essai de dépôt : vrai si la règle du stockage l'accepte.
create function pg_temp.depot(p_dossier text, p_nom text) returns boolean language plpgsql as $$
begin
  insert into storage.objects (bucket_id, name) values (p_dossier, p_nom);
  return true;
exception when insufficient_privilege then return false;
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email)
  select pg_temp.u(x)::uuid, 'faux.38' || x || '@test.invalid' from unnest(array['a', 'b', 'c', 'd', 'e', 'f']) x;
insert into public.admins (user_id) values (pg_temp.u('f')::uuid);
do $$
declare x bigint; v text;
begin
  foreach v in array array['a', 'b', 'c', 'd', 'e', 'f'] loop
    insert into public.membres (user_id, matricule, nom_gamer, statut)
      values (pg_temp.u(v)::uuid, case when v = 'b' then null else 99380 + ascii(v) - 96 end, 'Faux 38' || upper(v),
              case when v = 'b' then 'en_attente' else 'actif' end) returning id into x;
    insert into ids values (upper(v), x);
  end loop;
  insert into public.sanctions (membre_id, type, motif, debut, fin, recours_jusqu)
    values (pg_temp.id('C'), 'suspension', 'Test 0038', clock_timestamp() - interval '1 day', clock_timestamp() + interval '5 days', clock_timestamp() + interval '1 day');
end $$;

-- ---------- 1. Réglages, fonctions, droits ----------
do $$
declare n int;
begin
  select count(*) into n from public.parametres where (cle, valeur) in (('profils_depots_max_jour', '3'::jsonb), ('profils_fichiers_max', '10'::jsonb), ('captures_fichiers_max', '4'::jsonb)) and section = 'Limites';
  insert into resultats (test, ok, detail) values ('3 réglages ajoutés (Limites : 3 par jour, 10 en tout, 4 par match)', n = 3, n || ' réglage(s)');
  insert into resultats (test, ok, detail) values ('Visiteur : aucune fonction ; membre : fonctions des règles seulement',
    not has_function_privilege('anon', 'public.stockage_etat()', 'execute') and not has_function_privilege('anon', 'public.profils_depot_autorise(text)', 'execute')
    and has_function_privilege('authenticated', 'public.captures_depot_quota(text)', 'execute'), 'droits');
  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects';
  insert into resultats (test, ok, detail) values ('Règles du stockage : 8 avant, 11 après (2 remplacées, 3 ajoutées)', n = 11, n || ' règle(s)');
end $$;

-- ---------- 2. Dossier « profils » : qui peut déposer ----------
select pg_temp.comme('a');
set local role authenticated;
do $$
begin
  insert into resultats (test, ok, detail) values ('Membre actif : capture de 2e compte acceptée dans son dossier',
    pg_temp.depot('profils', pg_temp.u('a') || '/compte2-1.jpg'), '');
  insert into resultats (test, ok, detail) values ('Nom différent de celui du site : refusé',
    not pg_temp.depot('profils', pg_temp.u('a') || '/autre.jpg') and not pg_temp.depot('profils', pg_temp.u('a') || '/x/compte2-2.jpg')
    and not pg_temp.depot('profils', pg_temp.u('a') || '/compte2-2.png'), '');
  insert into resultats (test, ok, detail) values ('Dossier d''un autre compte : refusé',
    not pg_temp.depot('profils', pg_temp.u('d') || '/compte2-1.jpg'), '');
end $$;
reset role;

select pg_temp.comme('b');
set local role authenticated;
do $$ begin
  insert into resultats (test, ok, detail) values ('Inscription en attente (pas encore membre) : refusé (point 2 de l''audit)',
    not pg_temp.depot('profils', pg_temp.u('b') || '/compte2-1.jpg'), '');
end $$;
reset role;

select pg_temp.comme('c');
set local role authenticated;
do $$ begin
  insert into resultats (test, ok, detail) values ('Membre suspendu : refusé', not pg_temp.depot('profils', pg_temp.u('c') || '/compte2-1.jpg'), '');
end $$;
reset role;

set local role anon;
do $$ begin
  insert into resultats (test, ok, detail) values ('Visiteur : refusé', not pg_temp.depot('profils', pg_temp.u('a') || '/compte2-9.jpg'), '');
end $$;
reset role;

-- ---------- 3. Limites par jour et en tout ----------
select pg_temp.comme('a');
set local role authenticated;
do $$
declare ok2 boolean; ok3 boolean; ok4 boolean;
begin
  ok2 := pg_temp.depot('profils', pg_temp.u('a') || '/compte2-2.jpg');
  ok3 := pg_temp.depot('profils', pg_temp.u('a') || '/compte2-3.jpg');
  ok4 := pg_temp.depot('profils', pg_temp.u('a') || '/compte2-4.jpg');
  insert into resultats (test, ok, detail) values ('3 dépôts en 24 h acceptés, le 4e refusé', ok2 and ok3 and not ok4, ok2 || ' ' || ok3 || ' ' || ok4);
end $$;
reset role;

-- Les 3 fichiers datent d'avant-hier (test) ; Katana abaisse la limite totale à 4.
update storage.objects set created_at = clock_timestamp() - interval '2 days' where bucket_id = 'profils' and name like pg_temp.u('a') || '/%';
select pg_temp.comme('f');
set local role authenticated;
do $$ begin update public.parametres set valeur = '4' where cle = 'profils_fichiers_max'; end $$;
reset role;

select pg_temp.comme('a');
set local role authenticated;
do $$
declare ok5 boolean; ok6 boolean;
begin
  ok5 := pg_temp.depot('profils', pg_temp.u('a') || '/compte2-5.jpg');
  ok6 := pg_temp.depot('profils', pg_temp.u('a') || '/compte2-6.jpg');
  insert into resultats (test, ok, detail) values ('Le lendemain : nouveau dépôt accepté jusqu''à la limite totale (réglable), puis refusé', ok5 and not ok6, ok5 || ' ' || ok6);
end $$;
reset role;

-- ---------- 4. Capture non utilisée : son auteur la voit et la supprime (point 24) ----------
select pg_temp.comme('a');
set local role authenticated;
do $$
declare n int; v bigint;
begin
  select count(*) into n from storage.objects where bucket_id = 'profils';
  insert into resultats (test, ok, detail) values ('Il voit ses 4 captures non utilisées', n = 4, n || '');
  v := public.demander_compte2('Pseudo 38 bis', '9938099', 'Test 0038', pg_temp.u('a') || '/compte2-1.jpg', false);
  select count(*) into n from storage.objects where bucket_id = 'profils';
  insert into resultats (test, ok, detail) values ('Capture citée par sa demande : plus visible ni supprimable par lui', n = 3, n || '');
  perform set_config('storage.allow_delete_query', 'true', true);  -- le vrai Supabase bloque l'effacement direct en SQL ; le site passe par le service de stockage
  delete from storage.objects where bucket_id = 'profils' and name = pg_temp.u('a') || '/compte2-1.jpg';
  get diagnostics n = row_count;
  insert into resultats (test, ok, detail) values ('Suppression de la capture de sa demande : refusée', n = 0, n || '');
  delete from storage.objects where bucket_id = 'profils' and name = pg_temp.u('a') || '/compte2-2.jpg';
  get diagnostics n = row_count;
  insert into resultats (test, ok, detail) values ('Suppression d''une capture non utilisée : acceptée', n = 1, n || '');
end $$;
reset role;

select pg_temp.comme('d');
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from storage.objects where bucket_id = 'profils';
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where bucket_id = 'profils' and name like pg_temp.u('a') || '/%';
  insert into resultats (test, ok, detail) values ('Un autre membre ne voit ni ne supprime les captures de A', n = 0 and not found, n || '');
end $$;
reset role;

-- ---------- 5. Dossier « captures » : 4 fichiers au plus par responsable et par match ----------
select pg_temp.comme('f');
set local role authenticated;
do $$
declare x bigint;
begin
  update public.parametres set valeur = 'true' where cle = 'matchs_libres_ouverts';
  insert into public.saisons (nom, debut, fin) values ('Saison test 0038', current_date - 10, current_date + 60) returning id into x;
  perform public.activer_saison(x);
end $$;
reset role;

select pg_temp.comme('a');
set local role authenticated;
do $$
declare j jsonb;
begin
  j := public.declarer_match_libre(jsonb_build_object('debut', to_char(clock_timestamp() + interval '3 hours', 'YYYY-MM-DD"T"HH24:MI:SSOF'), 'carte', (public.liste_cartes_libres())[1], 'resp_haavk', 99384, 'resp_gti', 99385));
  insert into ids values ('L', (j->>'id')::bigint), ('M', (j->>'match')::bigint);
  insert into resultats (test, ok, detail) values ('Match libre de test annoncé', j->>'statut' = 'annonce', j::text);
end $$;
reset role;
update public.creneaux set debut = clock_timestamp() - interval '10 minutes' where id = pg_temp.id('L');  -- le match a commencé (test)

select pg_temp.comme('d');
set local role authenticated;
do $$
declare p text := pg_temp.id('M') || '/m' || pg_temp.id('D') || '-'; ok4 boolean; ok5 boolean; n int;
begin
  ok4 := pg_temp.depot('captures', p || '1.jpg') and pg_temp.depot('captures', p || '2.jpg') and pg_temp.depot('captures', p || '3.jpg') and pg_temp.depot('captures', p || '4.jpg');
  ok5 := pg_temp.depot('captures', p || '5.jpg');
  insert into resultats (test, ok, detail) values ('Responsable : 4 fichiers acceptés, le 5e refusé', ok4 and not ok5, ok4 || ' ' || ok5);
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where bucket_id = 'captures' and name = p || '4.jpg';
  get diagnostics n = row_count;
  ok5 := pg_temp.depot('captures', p || '5.jpg');
  insert into resultats (test, ok, detail) values ('Après suppression d''un fichier non envoyé : nouveau dépôt accepté', n = 1 and ok5, n || ' ' || ok5);
end $$;
reset role;

select pg_temp.comme('a');
set local role authenticated;
do $$
declare v bigint;
begin
  insert into resultats (test, ok, detail) values ('La limite est propre à chaque responsable (organisateur : dépôt accepté)',
    pg_temp.depot('captures', pg_temp.id('M') || '/m' || pg_temp.id('A') || '-1.jpg'), '');
  v := public.envoyer_capture(pg_temp.id('M') || '/m' || pg_temp.id('A') || '-1.jpg', 'unique');
  insert into resultats (test, ok, detail) values ('Envoi de la capture enregistré comme avant', v is not null, coalesce(v::text, 'aucun'));
  insert into resultats (test, ok, detail) values ('Toujours refusé : match d''un autre ou nom d''un autre membre',
    not pg_temp.depot('captures', pg_temp.id('M') || '/m' || pg_temp.id('D') || '-9.jpg') and not pg_temp.depot('captures', '999999/m' || pg_temp.id('A') || '-1.jpg'), '');
end $$;
reset role;

-- ---------- 6. Katana : place utilisée et fichiers orphelins ----------
set local role service_role;
insert into storage.objects (bucket_id, name, created_at, metadata) values
  ('captures', pg_temp.id('M') || '/orphelin-test.jpg', clock_timestamp() - interval '2 hours', '{"size": 1000}'),
  ('captures', pg_temp.id('M') || '/recent-test.jpg', clock_timestamp(), '{"size": 1000}');
reset role;
update storage.objects set created_at = clock_timestamp() - interval '2 hours' where bucket_id = 'profils' and name like pg_temp.u('a') || '/%';

select pg_temp.comme('a');
set local role authenticated;
do $$ begin
  begin perform public.stockage_etat(); insert into resultats (test, ok, detail) values ('Membre : état du stockage refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : état du stockage refusé', true, sqlerrm); end;
end $$;
reset role;

select pg_temp.comme('f');
set local role authenticated;
do $$
declare j jsonb; noms text; attendu text; n int;
begin
  j := public.stockage_etat();
  select string_agg(x->>'nom', ',' order by x->>'nom') into noms from jsonb_array_elements(j->'orphelins') x
   where x->>'nom' like '%' || pg_temp.u('a') || '%' or x->>'nom' like pg_temp.id('M') || '/%';
  select string_agg(y, ',' order by y) into attendu from unnest(array[pg_temp.id('M') || '/orphelin-test.jpg',
    pg_temp.u('a') || '/compte2-3.jpg', pg_temp.u('a') || '/compte2-5.jpg']) y;
  insert into resultats (test, ok, detail) values ('Orphelins : fichier sans match ni demande de plus d''1 h ; ni les récents, ni ceux qui servent',
    noms = attendu, coalesce(noms, 'aucun'));
  insert into resultats (test, ok, detail) values ('Place par dossier donnée', (j->'dossiers'->'captures'->>'fichiers')::int >= 7, j->>'dossiers');
  perform set_config('storage.allow_delete_query', 'true', true);
  delete from storage.objects where bucket_id = 'profils' and name = pg_temp.u('a') || '/compte2-3.jpg';
  get diagnostics n = row_count;
  insert into resultats (test, ok, detail) values ('Katana supprime une capture de profil orpheline', n = 1, n || '');
  delete from storage.objects where bucket_id = 'profils' and name = pg_temp.u('a') || '/compte2-1.jpg';
  get diagnostics n = row_count;
  insert into resultats (test, ok, detail) values ('Katana ne peut pas supprimer la capture d''une demande', n = 0, n || '');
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

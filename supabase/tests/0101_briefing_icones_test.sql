-- =====================================================================
-- DFMM · Test de la migration 0101 (Salle de briefing : corrections des icônes)
-- À exécuter APRÈS la migration 0101. Faux comptes seulement (@test.invalid), faux matricules 99101 et 99102.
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
create function pg_temp.essai(p_test text, p_sql text, p_ok_si_accepte boolean) returns void language plpgsql as $$
begin
  execute p_sql;
  insert into resultats (test, ok, detail) values (p_test, p_ok_si_accepte, 'accepté');
exception when others then
  insert into resultats (test, ok, detail) values (p_test, not p_ok_si_accepte, sqlerrm);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;


-- K = Katana (administrateur), A = spectateur invité, C = membre non invité.
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000010100', 'faux.101k@test.invalid'), ('00000000-0000-4000-8000-000000010101', 'faux.101a@test.invalid'), ('00000000-0000-4000-8000-000000010102', 'faux.101c@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000010100');
insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-000000010101', 99101, 'Faux 101A', 'actif'), ('00000000-0000-4000-8000-000000010102', 99102, 'Faux 101C', 'actif');
insert into ids select 'A', id from public.membres where matricule = 99101;

select pg_temp.comme('00000000-0000-4000-8000-000000010100');
set local role authenticated;
insert into ids select 'carte', public.briefing_carte_ajouter('Test 0101 carte', 'test-0101.jpg', 1024, 1024);
insert into ids select 'autre', public.briefing_carte_ajouter('Test 0101 autre', 'test-0101-b.jpg', 1024, 1024);
insert into ids select 's', public.briefing_creer('Test 0101', pg_temp.id('carte'));
insert into ids select 's2', public.briefing_creer('Test 0101 autre', pg_temp.id('autre'));
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('A'), 'ecoute');
insert into resultats (test, ok, detail) select 'Carte sans correction : version 0', public.briefing_icones(pg_temp.id('carte')) = '{"version":0,"donnees":{"a":[],"r":[]}}'::jsonb, '';
insert into resultats (test, ok, detail) select 'Séance : aucune correction', public.briefing_seance(pg_temp.id('s')) -> 'carte' -> 'icones' = 'null'::jsonb, '';
insert into resultats (test, ok, detail) select 'Premier enregistrement : version 1', public.briefing_icones_enregistrer(pg_temp.id('carte'), 0,
  '{"a":[{"t":"artillerie","x":0.1234567,"y":0.5,"r":45.55,"n":" Côte ","p":[1,0,1],"z":"jeté"}],"r":[{"t":"munitions","x":0.28099,"y":0.3833}]}'::jsonb) = 1, '';
insert into resultats (test, ok, detail) select 'Copie propre', donnees = '{"a":[{"t":"artillerie","x":0.12346,"y":0.5,"r":45.6,"n":"Côte","p":[0,1]}],"r":[{"t":"munitions","x":0.28099,"y":0.3833,"o":false}]}'::jsonb, donnees::text
  from public.briefing_icones where carte_id = pg_temp.id('carte');
insert into resultats (test, ok, detail) select 'Séance ouverte prévenue, pas celle d''une autre carte', array_agg(seance_id) = array[pg_temp.id('s')], count(*)::text
  from public.briefing_flux where type = 'calque' and seance_id in (pg_temp.id('s'), pg_temp.id('s2'));
select pg_temp.essai('Ancienne version : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 0, '{}'::jsonb)$q$, false);
select pg_temp.essai('Hors de la carte : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 1, '{"a":[{"t":"artillerie","x":1.2,"y":0.5,"p":[1]}]}'::jsonb)$q$, false);
select pg_temp.essai('Sans phase : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 1, '{"a":[{"t":"artillerie","x":0.2,"y":0.5,"p":[]}]}'::jsonb)$q$, false);
select pg_temp.essai('Phases absentes : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 1, '{"a":[{"t":"artillerie","x":0.2,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Phase mal écrite : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 1, '{"a":[{"t":"artillerie","x":0.2,"y":0.5,"p":["1"]}]}'::jsonb)$q$, false);
select pg_temp.essai('Type mal écrit : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 1, '{"a":[{"t":"<b>","x":0.2,"y":0.5,"p":[1]}]}'::jsonb)$q$, false);
select pg_temp.essai('Position absente : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 1, '{"r":[{"t":"artillerie","x":0.2}]}'::jsonb)$q$, false);
select pg_temp.essai('Angle trop grand : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 1, '{"a":[{"t":"artillerie","x":0.2,"y":0.5,"r":400,"p":[1]}]}'::jsonb)$q$, false);
select pg_temp.essai('301 icônes : refusé', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 1,
  jsonb_build_object('a', (select jsonb_agg('{"t":"artillerie","x":0.2,"y":0.5,"p":[1]}'::jsonb) from generate_series(1, 301))))$q$, false);
select pg_temp.essai('Carte inconnue : refusé', $q$select public.briefing_icones_enregistrer(-1, 0, '{}'::jsonb)$q$, false);
insert into resultats (test, ok, detail) select 'Deuxième enregistrement : version 2', public.briefing_icones_enregistrer(pg_temp.id('carte'), 1,
  '{"a":[{"t":"artillerie","x":0.3,"y":0.5,"p":[2]}]}'::jsonb) = 2, '';
reset role;

select pg_temp.comme('00000000-0000-4000-8000-000000010101');
set local role authenticated;
insert into resultats (test, ok, detail) select 'Spectateur : reçoit les corrections avec la séance', r -> 'carte' -> 'icones' -> 'a' -> 0 ->> 't' = 'artillerie' and r ->> 'titre' = 'Test 0101', left(r::text, 200)
  from (select public.briefing_seance(pg_temp.id('s')) r) t;
insert into resultats (test, ok, detail) select 'Spectateur : table vide pour lui', count(*) = 0, count(*)::text from public.briefing_icones;
select pg_temp.essai('Membre : ne lit pas la page des icônes', $q$select public.briefing_icones(pg_temp.id('carte'))$q$, false);
select pg_temp.essai('Membre : n''enregistre pas', $q$select public.briefing_icones_enregistrer(pg_temp.id('carte'), 2, '{}'::jsonb)$q$, false);
select pg_temp.essai('Membre : n''écrit pas dans la table', $q$update public.briefing_icones set version = 9 where carte_id = pg_temp.id('carte')$q$, false);
select pg_temp.essai('Membre : pas de fonction de contrôle', $q$select public.briefing_icones_propres('{}'::jsonb)$q$, false);
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000010102');
set local role authenticated;
select pg_temp.essai('Non invité : rien', $q$select public.briefing_seance(pg_temp.id('s'))$q$, false);
reset role;

select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
select pg_temp.essai('Visiteur : pas de lecture', $q$select public.briefing_icones(1)$q$, false);
select pg_temp.essai('Visiteur : pas d''enregistrement', $q$select public.briefing_icones_enregistrer(1, 0, '{}'::jsonb)$q$, false);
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

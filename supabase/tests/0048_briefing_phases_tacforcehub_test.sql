-- =====================================================================
-- DFMM · Test de la migration 0048 (Salle de briefing : phases et véhicules de TacForce Hub)
-- À exécuter APRÈS la migration 0046. Faux comptes seulement (@test.invalid), faux matricules 99481.
-- Aucune image envoyée, aucun appel extérieur (aucune donnée de TacForce Hub : repères et véhicules fictifs).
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

-- K = Katana (administrateur), A = invité qui parle.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000004800', 'faux.48k@test.invalid'),
  ('00000000-0000-4000-8000-000000004801', 'faux.48a@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000004800');
insert into public.membres (user_id, matricule, nom_gamer, statut) values
  ('00000000-0000-4000-8000-000000004801', 99481, 'Faux 48A', 'actif');
insert into ids select 'A', id from public.membres where matricule = 99481;

-- ---------- 1. Katana : carte, séance ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004800');
set local role authenticated;
insert into ids select 'carte', public.briefing_carte_ajouter('Test 0048 Carte', 'tfh-test-0048-1.jpg', 4096, 4096);
insert into ids select 's', public.briefing_creer('Test 0048 briefing', pg_temp.id('carte'));
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('A'), 'parle');

-- ---------- 2. Phase avec repères « tfh », véhicules et source ----------
insert into ids select 'kA', public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase A', 1,
  '{"src":"tfh","z":[{"t":"grise","p":[[0.1,0.1],[0.4,0.1],[0.4,0.5]]}],
    "m":[{"t":"tfh","i":"q_test_a","c":"#ffffff","n":"A","x":0.25,"y":0.25,"autre":1},{"t":"tfh","i":"q_test2","c":"#FFFFFF","x":0.3,"y":0.3,"r":295.6789}],
    "v":[{"s":"attaque","n":"Test Boat","cd":90,"x":1},{"s":"defense","n":"Test Tank"}]}'::jsonb);
insert into resultats (test, ok, detail)
  select 'Phase gardée et remise en forme (icône, angle arrondi, véhicules, source)',
         donnees = '{"src":"tfh","z":[{"t":"grise","n":"","p":[[0.1,0.1],[0.4,0.1],[0.4,0.5]]}],
                     "m":[{"t":"tfh","i":"q_test_a","c":"#FFFFFF","n":"A","x":0.25,"y":0.25},{"t":"tfh","i":"q_test2","c":"#FFFFFF","n":"","x":0.3,"y":0.3,"r":295.7}],
                     "v":[{"s":"attaque","n":"Test Boat","cd":90},{"s":"defense","n":"Test Tank"}]}'::jsonb, donnees::text
    from public.briefing_calques where id = pg_temp.id('kA');
insert into ids select 'kB', public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase B', 2, '{"z":[],"m":[],"v":[],"src":""}'::jsonb);
insert into resultats (test, ok, detail)
  select 'Phase sans véhicule ni source : forme d''avant (z et m seulement)', donnees = '{"z":[],"m":[]}'::jsonb, donnees::text
    from public.briefing_calques where id = pg_temp.id('kB');
select pg_temp.essai('Repère tfh sans icône : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"m":[{"t":"tfh","c":"#FFFFFF","x":0.5,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Icône avec un chemin : refusée', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"m":[{"t":"tfh","i":"../x","c":"#FFFFFF","x":0.5,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Angle écrit en texte : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"m":[{"t":"tfh","i":"q_a","r":"90","c":"#FFFFFF","x":0.5,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Angle trop grand : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"m":[{"t":"tfh","i":"q_a","r":5000,"c":"#FFFFFF","x":0.5,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Véhicule d''un camp inconnu : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"v":[{"s":"attack","n":"Jet"}]}'::jsonb)$q$, false);
select pg_temp.essai('Véhicule sans nom : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"v":[{"s":"attaque","n":" "}]}'::jsonb)$q$, false);
select pg_temp.essai('Nom de véhicule de 41 caractères : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, jsonb_build_object('v', jsonb_build_array(jsonb_build_object('s', 'attaque', 'n', repeat('x', 41)))))$q$, false);
select pg_temp.essai('Réapparition négative : refusée', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"v":[{"s":"attaque","n":"Jet","cd":-5}]}'::jsonb)$q$, false);
select pg_temp.essai('41 véhicules : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, jsonb_build_object('v', (select jsonb_agg(jsonb_build_object('s', 'attaque', 'n', 'V' || g)) from generate_series(1, 41) g)))$q$, false);
select pg_temp.essai('Véhicules qui ne sont pas une liste : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"v":{"s":"attaque"}}'::jsonb)$q$, false);
select pg_temp.essai('Source inconnue : refusée', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"src":"autre"}'::jsonb)$q$, false);
select pg_temp.essai('40 véhicules : acceptés', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, jsonb_build_object('v', (select jsonb_agg(jsonb_build_object('s', 'defense', 'n', 'V' || g, 'cd', 3600)) from generate_series(1, 40) g)))$q$, true);
select pg_temp.essai('Anciens repères toujours acceptés', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase D', 4, '{"m":[{"t":"lettre","c":"#FFFFFF","n":"D1","x":0.5,"y":0.5},{"t":"apparition","c":"#35D66F","x":0.2,"y":0.2}]}'::jsonb)$q$, true);
select pg_temp.essai('Katana : affiche la phase A', $q$select public.briefing_envoyer(pg_temp.id('s'), 'calque', jsonb_build_object('calque_id', pg_temp.id('kA')))$q$, true);
reset role;

-- ---------- 3. L'invité voit les véhicules de la phase affichée ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004801');
set local role authenticated;
insert into resultats (test, ok, detail)
  select 'Invité : la phase affichée porte ses véhicules et sa source',
         r -> 'calque' -> 'donnees' -> 'v' = '[{"s":"attaque","n":"Test Boat","cd":90},{"s":"defense","n":"Test Tank"}]'::jsonb and r -> 'calque' -> 'donnees' ->> 'src' = 'tfh', (r -> 'calque')::text
    from (select public.briefing_seance(pg_temp.id('s')) r) t;
select pg_temp.essai('Invité : n''enregistre pas de phase', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase X', 9, '{}'::jsonb)$q$, false);
select pg_temp.essai('Invité : pas d''accès à la fonction de contrôle', $q$select public.briefing_calque_propre('{}'::jsonb)$q$, false);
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

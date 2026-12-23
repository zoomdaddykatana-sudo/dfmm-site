-- =====================================================================
-- DFMM · Test de la migration 0105 (Salle de briefing : versions et usages des phases)
-- À exécuter APRÈS la migration 0105. Faux comptes seulement (@test.invalid), faux matricule 99111.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;
create function pg_temp.comme(p text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000105' || p || '"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000105' || p, true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
-- Garde le numéro rendu sous un nom.
create function pg_temp.note(p text, p_id bigint) returns void language sql as $$ insert into ids values (p, p_id) on conflict (nom) do update set id = excluded.id $$;
create function pg_temp.verif(p_test text, p_ok boolean, p_detail text default '') returns void language sql as $$
  insert into resultats (test, ok, detail) values (p_test, coalesce(p_ok, false), p_detail)
$$;
-- p_attendu nul : doit être accepté ; sinon le message doit le contenir.
create function pg_temp.essai(p_test text, p_sql text, p_attendu text default null) returns void language plpgsql as $$
begin
  execute p_sql;
  insert into resultats (test, ok, detail) values (p_test, p_attendu is null, 'accepté');
exception when others then
  insert into resultats (test, ok, detail) values (p_test, p_attendu is not null and position(p_attendu in sqlerrm) > 0, sqlerrm);
end $$;
create function pg_temp.lue(p text) returns timestamptz language sql as $$ select (k ->> 'modifie_le')::timestamptz from jsonb_array_elements(public.briefing_calques(pg_temp.id('c1'))) k where (k ->> 'id')::bigint = pg_temp.id(p) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- 00 = Katana (administrateur), 01 = membre.
insert into auth.users (id, email) select ('00000000-0000-4000-8000-0000000105' || x)::uuid, 'faux.105.' || x || '@test.invalid' from unnest(array['00', '01']) x;
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000010500');
insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-000000010501', 99111, 'Faux 105-01', 'actif');

select pg_temp.comme('00');
set local role authenticated;
insert into ids select 'c1', public.briefing_carte_ajouter('Test 0105', 'test-0105-a.jpg', 1024, 1024);
insert into ids select 'c2', public.briefing_carte_ajouter('Test 0105 deux', 'test-0105-b.jpg', 1024, 1024);
create temp table rendu as select public.briefing_calque_garder(pg_temp.id('c1'), null, 'Phase A', 1, '{"z":[{"t":"verte","p":[[0.1,0.1],[0.2,0.1],[0.2,0.2]]}]}', null) r;
insert into ids select 'A', (r ->> 'id')::bigint from rendu;
select pg_temp.verif('Nouvelle phase : numéro et version rendus', (select (r ->> 'modifie_le')::timestamptz from rendu) = pg_temp.lue('A'));
select pg_temp.essai('Nom déjà pris : refusé', $q$select public.briefing_calque_garder(pg_temp.id('c1'), null, 'phase a', 2, '{}', null)$q$, 'porte déjà ce nom');
create temp table v1 as select pg_temp.lue('A') v;
select pg_temp.essai('Version lue : acceptée', $q$select public.briefing_calque_garder(pg_temp.id('c1'), pg_temp.id('A'), 'Phase A', 1, '{"z":[]}', (select v from v1))$q$);
select pg_temp.verif('Version changée après l''écriture', pg_temp.lue('A') > (select v from v1));
select pg_temp.essai('Ancienne version : refusée', $q$select public.briefing_calque_garder(pg_temp.id('c1'), pg_temp.id('A'), 'Écrasée', 9, '{}', (select v from v1))$q$, 'autre version');
select pg_temp.essai('Sans version : refusée', $q$select public.briefing_calque_garder(pg_temp.id('c1'), pg_temp.id('A'), 'Écrasée', 9, '{}', null)$q$, 'autre version');
select pg_temp.verif('Rien n''a été remplacé', exists (select 1 from public.briefing_calques where id = pg_temp.id('A') and nom = 'Phase A' and ordre = 1));
select pg_temp.essai('Phase d''une autre carte : refusée', $q$select public.briefing_calque_garder(pg_temp.id('c2'), pg_temp.id('A'), 'X', 1, '{}', pg_temp.lue('A'))$q$, 'introuvable');
select pg_temp.essai('Contenu contrôlé comme avant', $q$select public.briefing_calque_garder(pg_temp.id('c1'), pg_temp.id('A'), 'Phase A', 1, '{"z":[{"t":"verte","p":[[0,0],[1,1]]}]}', pg_temp.lue('A'))$q$, 'mal formée');
select pg_temp.essai('Station, mitrailleuse, canon, artillerie : acceptés', $q$select public.briefing_calque_garder(pg_temp.id('c1'), pg_temp.id('A'), 'Phase A', 1,
  (select jsonb_build_object('m', jsonb_agg(jsonb_build_object('t', 'tfh', 'i', i, 'c', '#FFFFFF', 'x', 0.5, 'y', 0.5))) from unnest(array['ravitaillement', 'station', 'tourelle', 'antiaerien', 'artillerie']) i), pg_temp.lue('A'))$q$);
select pg_temp.essai('Ancienne version du site : toujours acceptée', $q$select public.briefing_calque_enregistrer(pg_temp.id('c1'), pg_temp.id('A'), 'Phase A', 1, '{}')$q$);

-- Usages
select pg_temp.verif('Phase libre : aucun usage', public.briefing_calque_usages(pg_temp.id('A')) = '{"ouvertes": [], "fermees": 0, "plans": []}');
insert into ids select 's', public.briefing_creer('Séance 0105', pg_temp.id('c1'));
select public.briefing_envoyer(pg_temp.id('s'), 'calque', jsonb_build_object('calque_id', pg_temp.id('A')));
select pg_temp.verif('Affichée en séance ouverte', public.briefing_calque_usages(pg_temp.id('A')) -> 'ouvertes' = '["Séance 0105"]');
select public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"stylo","c":"#E53935","l":0.004,"p":[[0.5,0.5]]}');
select public.briefing_envoyer(pg_temp.id('s'), 'calque', '{"calque_id":null}');
select pg_temp.verif('Dessinée sans être affichée', public.briefing_calque_usages(pg_temp.id('A')) -> 'ouvertes' = '["Séance 0105"]');
select pg_temp.essai('Suppression bloquée comme annoncé', $q$select public.briefing_calque_supprimer(pg_temp.id('A'))$q$, 'séance ouverte');
select public.briefing_envoyer(pg_temp.id('s'), 'calque', jsonb_build_object('calque_id', pg_temp.id('A')));
select public.briefing_fermer(pg_temp.id('s'));
select pg_temp.verif('Séance fermée : signalée, ne bloque pas', public.briefing_calque_usages(pg_temp.id('A')) = '{"ouvertes": [], "fermees": 1, "plans": []}');
select public.briefing_plan_creer('Plan 0105', pg_temp.id('c1'), jsonb_build_array(jsonb_build_object('calque', pg_temp.id('A'), 'traits', '[{"o":"stylo","c":"#E53935","e":4,"p":[[0.5,0.5]]}]'::jsonb)));
select pg_temp.verif('Plan signalé', public.briefing_calque_usages(pg_temp.id('A')) -> 'plans' = '["Plan 0105"]');
select pg_temp.essai('Phase inconnue', $q$select public.briefing_calque_usages(-1)$q$, 'introuvable');

select pg_temp.comme('01');
select pg_temp.essai('Membre : n''enregistre pas', $q$select public.briefing_calque_garder(pg_temp.id('c1'), null, 'X', 1, '{}', null)$q$, 'administrat');
select pg_temp.essai('Membre : ne lit pas les usages', $q$select public.briefing_calque_usages(pg_temp.id('A'))$q$, 'administrat');
reset role;
set local role anon;
select pg_temp.essai('Visiteur : n''enregistre pas', $q$select public.briefing_calque_garder(1, null, 'X', 1, '{}', null)$q$, 'permission denied');
select pg_temp.essai('Visiteur : ne lit pas les usages', $q$select public.briefing_calque_usages(1)$q$, 'permission denied');
reset role;

do $$
declare v_ok int; v_total int; v_ko text;
begin
  select count(*) filter (where ok), count(*), string_agg(test || ' [' || coalesce(detail, '') || ']', ' ; ' order by n) filter (where not ok) into v_ok, v_total, v_ko from resultats;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    v_ok, v_total, case when v_ko is null then 'Tout est bon.' else 'À CORRIGER : ' || v_ko end;
end $$;
rollback;

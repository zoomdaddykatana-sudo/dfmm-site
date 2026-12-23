-- =====================================================================
-- DFMM · Test de la migration 0103 (Salle de briefing : plans préparés à l'avance)
-- À exécuter APRÈS la migration 0103. Faux comptes seulement (@test.invalid), faux matricules 99114 à 99116.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;
create function pg_temp.comme(p text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000103' || p || '"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000103' || p, true)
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
create function pg_temp.trait(p_x numeric) returns jsonb language sql as $$ select jsonb_build_object('o', 'stylo', 'c', '#E53935', 'l', 0.004, 'p', jsonb_build_array(jsonb_build_array(p_x, 0.5))) $$;
create function pg_temp.op(p_cle text, p_carte text, p_phase text, p_plus jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('op', jsonb_build_object('cle', 'cle-test-' || p_cle, 'carte', pg_temp.id(p_carte), 'calque', pg_temp.id(p_phase)) || p_plus)
$$;
create function pg_temp.env(p_type text, p_d jsonb) returns bigint language sql as $$ select public.briefing_envoyer(pg_temp.id('s'), p_type, p_d) $$;
create function pg_temp.phase(p text) returns bigint language sql as $$ select pg_temp.env('calque', jsonb_build_object('calque_id', pg_temp.id(p))) $$;
-- Abscisses des dessins affichés, dans l'ordre.
create function pg_temp.vus() returns text language sql as $$
  select coalesce(string_agg((t -> 'd' -> 'p' -> 0 ->> 0)::float8::text, ' ' order by (t ->> 'id')::bigint), '') from jsonb_array_elements(public.briefing_seance(pg_temp.id('s')) -> 'traits') t
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- 00 = Katana (administrateur), 01 = P (parle), 02 = E (écoute), 04 = visiteur extérieur.
insert into auth.users (id, email, raw_app_meta_data) select ('00000000-0000-4000-8000-0000000103' || x)::uuid, 'faux.103.' || x || '@test.invalid', case when x = '04' then '{"dfmm_role":"visiteur"}'::jsonb else '{}' end
  from unnest(array['00', '01', '02', '04']) x;
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000010300');
insert into public.membres (user_id, matricule, nom_gamer, statut) select ('00000000-0000-4000-8000-0000000103' || x)::uuid, 99113 + x::int, 'Faux 103-' || x, 'actif' from unnest(array['01', '02']) x;
insert into ids select 'm' || (matricule - 99113), id from public.membres where matricule between 99114 and 99115;
-- Nombre de dessins d'une phase du plan ('' : absente).
create function pg_temp.dans(p_plan text, p_phase text) returns text language sql as $$
  select coalesce((select string_agg((t -> 'p' -> 0 ->> 0)::float8::text, ' ' order by o) from jsonb_array_elements(public.briefing_plan(pg_temp.id(p_plan)) -> 'phases') f,
    jsonb_array_elements(f -> 'traits') with ordinality u (t, o) where public.briefing_nombre(f ->> 'calque') is not distinct from pg_temp.id(p_phase)), '') $$;
create function pg_temp.version(p text) returns int language sql as $$ select (public.briefing_plan(pg_temp.id(p)) ->> 'version')::int $$;
create function pg_temp.ph(p_phase text, variadic p_x numeric[]) returns jsonb language sql as $$
  select jsonb_build_object('calque', pg_temp.id(p_phase), 'traits', coalesce((select jsonb_agg(pg_temp.trait(x) - 'l' order by o) from unnest(p_x) with ordinality u (x, o)), '[]')) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
grant execute on function public.briefing_nombre(text) to authenticated;  -- annulé avec le reste

select pg_temp.comme('00');
set local role authenticated;
insert into ids select 'c1', public.briefing_carte_ajouter('Test 0103 un', 'test-0103-a.jpg', 1024, 1024);
insert into ids select 'c2', public.briefing_carte_ajouter('Test 0103 deux', 'test-0103-b.jpg', 1024, 1024);
insert into ids select 'A', public.briefing_calque_enregistrer(pg_temp.id('c1'), null, 'Phase A', 1, '{}');
insert into ids select 'B', public.briefing_calque_enregistrer(pg_temp.id('c1'), null, 'Phase B', 2, '{}');
insert into ids select 'Z', public.briefing_calque_enregistrer(pg_temp.id('c2'), null, 'Phase Z', 1, '{}');
insert into ids select 's', public.briefing_creer('Test 0103', pg_temp.id('c1'));
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m1'), 'parle');
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'ecoute');
select public.briefing_visiteur(pg_temp.id('s'), 'faux.103.04@test.invalid', true);

-- ---------- Préparer un plan hors séance ----------
select pg_temp.note('p', public.briefing_plan_creer('  Plan test 0103 ', pg_temp.id('c1')));
select pg_temp.verif('Plan créé vide, nom nettoyé', public.briefing_plan(pg_temp.id('p')) ->> 'nom' = 'Plan test 0103' and public.briefing_plan(pg_temp.id('p')) -> 'phases' = '[]');
select pg_temp.essai('Même nom, autre casse : refusé', $q$select public.briefing_plan_creer('PLAN TEST 0103', pg_temp.id('c1'))$q$, 'porte déjà ce nom');
select pg_temp.essai('Nom vide : refusé', $q$select public.briefing_plan_creer(' ', pg_temp.id('c1'))$q$, 'Donne un nom');
select pg_temp.essai('Nom de 81 caractères : refusé', $q$select public.briefing_plan_creer(repeat('a', 81), pg_temp.id('c1'))$q$, 'Donne un nom');
select pg_temp.essai('Sans carte : refusé', $q$select public.briefing_plan_creer('Sans carte 0103', null)$q$, 'Choisis une carte');
select pg_temp.verif('Enregistrer deux phases : version suivante', public.briefing_plan_enregistrer(pg_temp.id('p'), 1, 'Plan test 0103', jsonb_build_array(pg_temp.ph('aucune', 0.10), pg_temp.ph('A', 0.11, 0.12))) = 2);
select pg_temp.verif('Dessins par phase, dans l''ordre', pg_temp.dans('p', 'aucune') = '0.1' and pg_temp.dans('p', 'A') = '0.11 0.12', pg_temp.dans('p', 'A'));
select public.briefing_plan_enregistrer(pg_temp.id('p'), 2, 'Plan test 0103', jsonb_build_array(pg_temp.ph('aucune', 0.15)));
select pg_temp.verif('Une seule entrée « Sans phase », autres phases intactes', pg_temp.dans('p', 'aucune') = '0.15' and pg_temp.dans('p', 'A') = '0.11 0.12' and jsonb_array_length(public.briefing_plan(pg_temp.id('p')) -> 'phases') = 2);
select pg_temp.essai('Version dépassée : refusé', $q$select public.briefing_plan_enregistrer(pg_temp.id('p'), 2, 'Plan test 0103', '[]')$q$, 'autre appareil');
select pg_temp.verif('Refus : rien n''est changé', pg_temp.version('p') = 3 and pg_temp.dans('p', 'aucune') = '0.15');
select pg_temp.essai('Phase d''une autre carte : refusé', $q$select public.briefing_plan_enregistrer(pg_temp.id('p'), 3, 'Plan test 0103', jsonb_build_array(pg_temp.ph('Z', 0.1)))$q$, 'Phase introuvable');
select pg_temp.essai('Phase mal écrite : refusé', $q$select public.briefing_plan_enregistrer(pg_temp.id('p'), 3, 'Plan test 0103', '[{"calque":"x","traits":[]}]')$q$, 'Phase introuvable');
select pg_temp.essai('Forme inconnue : refusé', $q$select public.briefing_plan_enregistrer(pg_temp.id('p'), 3, 'Plan test 0103', '[{"calque":null,"traits":[{"o":"autre","c":"#E53935","p":[[0.1,0.1]]}]}]')$q$, 'forme inconnue');
select pg_temp.essai('Point mal formé : refusé', $q$select public.briefing_plan_enregistrer(pg_temp.id('p'), 3, 'Plan test 0103', '[{"calque":null,"traits":[{"o":"stylo","c":"#E53935","p":[[0.1,"a"],3]}]}]')$q$, 'points mal formés');
select pg_temp.essai('Dessins absents : refusé', $q$select public.briefing_plan_enregistrer(pg_temp.id('p'), 3, 'Plan test 0103', '[{"calque":null}]')$q$, 'mal formés');
select public.briefing_plan_enregistrer(pg_temp.id('p'), 3, 'Plan test 0103', jsonb_build_array(jsonb_build_object('calque', pg_temp.id('B'), 'traits',
  '[{"o":"texte","c":"#FFFFFF","e":4,"t":"Go","p":[[0.13,0.5]],"membre_id":5,"auteur":"x"},{"o":"stylo","forme":"rectangle","c":"#FFFFFF","e":4,"p":[[0.14,0.5],[0.2,0.5]]},{"o":"cercle","c":"#FFFFFF","e":4,"r":0.1,"p":[[0.16,0.5]]},{"o":"icone","i":"objectif","c":"#FFFFFF","e":4,"p":[[0.17,0.5]]}]'::jsonb)));
select pg_temp.verif('Champs inconnus retirés, champs utiles gardés', public.briefing_plan(pg_temp.id('p'))::text !~ '"membre_id"|"auteur"' and public.briefing_plan(pg_temp.id('p'))::text ~ 'rectangle' and pg_temp.dans('p', 'B') = '0.13 0.14 0.16 0.17', pg_temp.dans('p', 'B'));
select public.briefing_plan_enregistrer(pg_temp.id('p'), 4, 'Plan renommé 0103', jsonb_build_array(jsonb_build_object('calque', pg_temp.id('B'), 'traits', '[]'::jsonb)));
select pg_temp.verif('Phase vidée : plus de ligne ; plan renommé', pg_temp.dans('p', 'B') = '' and jsonb_array_length(public.briefing_plan(pg_temp.id('p')) -> 'phases') = 2 and public.briefing_plan(pg_temp.id('p')) ->> 'nom' = 'Plan renommé 0103');
select pg_temp.note('q', public.briefing_plan_dupliquer(pg_temp.id('p'), 'Copie 0103'));
select public.briefing_plan_enregistrer(pg_temp.id('q'), 1, 'Copie 0103', jsonb_build_array(pg_temp.ph('A', 0.9)));
select pg_temp.verif('Copie indépendante', pg_temp.dans('q', 'A') = '0.9' and pg_temp.dans('p', 'A') = '0.11 0.12');
select pg_temp.essai('Renommer comme un autre plan : refusé', $q$select public.briefing_plan_enregistrer(pg_temp.id('q'), 2, 'plan renommé 0103', '[]')$q$, 'porte déjà ce nom');
select pg_temp.verif('Liste : phases, nombre et place', (select x -> 'phases' -> 0 ->> 'calque' is null and (x -> 'phases' -> 1 ->> 'n')::int = 2 and x -> 'phases' -> 1 ->> 'nom' = 'Phase A' and (x ->> 'octets')::int > 50 and x ->> 'carte' = 'Test 0103 un'
  from jsonb_array_elements(public.briefing_plans() -> 'plans') x where (x ->> 'id')::bigint = pg_temp.id('p')));

-- ---------- Montrer une phase ----------
select pg_temp.comme('01');
select pg_temp.env('trait', pg_temp.trait(0.50));
select pg_temp.comme('00');
select pg_temp.env('trait', pg_temp.trait(0.40));
select pg_temp.note('avant', (select max(id) from public.briefing_flux));
select pg_temp.essai('Dessins de l''hôte présents : demander d''abord', $q$select public.briefing_plan_montrer(pg_temp.id('s'), pg_temp.id('p'), null)$q$, 'confirme de nouveau');
select pg_temp.verif('Demande refusée : rien d''envoyé', (select max(id) from public.briefing_flux) = pg_temp.id('avant') and pg_temp.vus() = '0.5 0.4', pg_temp.vus());
select pg_temp.verif('Montrer « Sans phase » : dessins de l''hôte remplacés', public.briefing_plan_montrer(pg_temp.id('s'), pg_temp.id('p'), null, 1) = '{"montres":1,"remplaces":1,"deja":false}');
select pg_temp.verif('Dessin de l''invité intact', pg_temp.vus() = '0.5 0.15', pg_temp.vus());
select pg_temp.note('avant', (select max(id) from public.briefing_flux));
select pg_temp.verif('Même phase montrée deux fois : rien de renvoyé', (public.briefing_plan_montrer(pg_temp.id('s'), pg_temp.id('p'), null) ->> 'deja')::boolean and (select max(id) from public.briefing_flux) = pg_temp.id('avant'));
select public.briefing_plan_montrer(pg_temp.id('s'), pg_temp.id('p'), pg_temp.id('A'));
select pg_temp.verif('Montrer la phase A : la séance y passe', (public.briefing_seance(pg_temp.id('s')) -> 'calque' ->> 'id')::bigint = pg_temp.id('A') and pg_temp.vus() = '0.11 0.12', pg_temp.vus());
select pg_temp.verif('Ligne « plan » : seulement le nombre de dessins', donnees = '{"total":2}' and carte_id = pg_temp.id('c1') and calque_id = pg_temp.id('A'), donnees::text) from public.briefing_flux where type = 'plan' order by id desc limit 1;
select pg_temp.verif('Aucune trace du plan dans le direct', not exists (select 1 from public.briefing_flux where donnees::text ~ 'renommé|plan'));
select pg_temp.essai('Phase vide du plan : refusé', $q$select public.briefing_plan_montrer(pg_temp.id('s'), pg_temp.id('p'), pg_temp.id('B'))$q$, 'est vide');
select pg_temp.env('efface', jsonb_build_object('id', (select max(id) from public.briefing_flux where type = 'trait')));
select pg_temp.env('vide', '{"portee":"carte"}');
select pg_temp.verif('Gommer et effacer en séance : plan intact', pg_temp.vus() = '' and pg_temp.dans('p', 'A') = '0.11 0.12');
select pg_temp.env('carte', jsonb_build_object('carte_id', pg_temp.id('c2')));
select pg_temp.essai('Autre carte affichée : refusé', $q$select public.briefing_plan_montrer(pg_temp.id('s'), pg_temp.id('p'), null)$q$, 'la carte de ce plan');
select pg_temp.env('trait', pg_temp.trait(0.70));
select pg_temp.env('carte', jsonb_build_object('carte_id', pg_temp.id('c1')));
select pg_temp.phase('A');

-- ---------- Garder ses dessins, jamais ceux d'un invité ----------
select pg_temp.env('trait', pg_temp.trait(0.21));
select pg_temp.env('trait', pg_temp.trait(0.22));
select pg_temp.comme('01');
select pg_temp.note('inv', pg_temp.env('trait', pg_temp.trait(0.60)));
select pg_temp.comme('00');
select pg_temp.env('efface', jsonb_build_object('id', pg_temp.id('inv')));
select pg_temp.env('trait', pg_temp.op('rem1', 'c1', 'A', jsonb_build_object('de', pg_temp.id('inv'))));
select pg_temp.env('efface', jsonb_build_object('id', (select id from public.briefing_flux where type = 'trait' and hote and donnees -> 'p' -> 0 ->> 0 = '0.22')));
select pg_temp.verif('Dessins comptés : hôte et invités séparés, autre carte signalée', (select x -> 0 ->> 'affichee' = 'true' and x -> 1 ->> 'carte' = 'Test 0103 deux' and (x -> 1 -> 'phases' -> 0 ->> 'n')::int = 1
    and jsonb_array_length(x -> 0 -> 'phases') = 3 and x -> 0 -> 'phases' -> 1 @> '{"nom":"Phase A","n":1,"autres":1}' from (select public.briefing_dessins(pg_temp.id('s')) x) y), public.briefing_dessins(pg_temp.id('s'))::text);
select pg_temp.note('g', public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c1'), array[null, pg_temp.id('A')], p_nom => 'Gardé 0103'));
select pg_temp.verif('Nouveau plan : seul le dessin de l''hôte encore visible', pg_temp.dans('g', 'A') = '0.21' and pg_temp.dans('g', 'aucune') = '', pg_temp.dans('g', 'A'));
select pg_temp.essai('Phases sans dessin de l''hôte : pas de nouveau plan', $q$select public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c1'), array[pg_temp.id('B')], p_nom => 'Vide 0103')$q$, 'Aucun de tes dessins');
select pg_temp.essai('Aucune phase choisie : refusé', $q$select public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c1'), '{}', p_nom => 'Vide 0103')$q$, 'au moins une phase');
select pg_temp.essai('Plan d''une autre carte : refusé', $q$select public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c2'), array[null]::bigint[], pg_temp.id('p'), pg_temp.version('p'))$q$, 'autre carte');
select public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c1'), array[pg_temp.id('A')], pg_temp.id('p'), pg_temp.version('p'));
select pg_temp.verif('Mettre à jour : phase cochée seule remplacée', pg_temp.dans('p', 'A') = '0.21' and pg_temp.dans('p', 'aucune') = '0.15');
select pg_temp.essai('Mettre à jour avec une vieille version : refusé', $q$select public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c1'), array[pg_temp.id('A')], pg_temp.id('p'), 1)$q$, 'autre appareil');
select pg_temp.essai('Vider une phase du plan : demander d''abord', $q$select public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c1'), array[null]::bigint[], pg_temp.id('p'), pg_temp.version('p'))$q$, 'Confirme d''abord');
select public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c1'), array[null]::bigint[], pg_temp.id('p'), pg_temp.version('p'), p_vider => true);
select pg_temp.verif('Vider une phase, après accord', pg_temp.dans('p', 'aucune') = '' and pg_temp.dans('p', 'A') = '0.21');

-- ---------- Limites ----------
reset role;
update public.parametres set valeur = to_jsonb((select count(*) from public.briefing_plans)) where cle = 'briefing_plans_max';
update public.parametres set valeur = '10' where cle = 'briefing_plan_max_ko';
select pg_temp.comme('00');
set local role authenticated;
select pg_temp.essai('Trop de plans : refusé', $q$select public.briefing_plan_dupliquer(pg_temp.id('p'), 'De trop 0103')$q$, 'Supprime un plan');
select pg_temp.essai('Plan trop lourd : refusé', $q$select public.briefing_plan_enregistrer(pg_temp.id('p'), pg_temp.version('p'), 'Plan renommé 0103', (select jsonb_build_array(jsonb_build_object('calque', pg_temp.id('B'), 'traits', jsonb_agg(pg_temp.trait(0.1)))) from generate_series(1, 200)))$q$, 'Réduis ses dessins');
select pg_temp.verif('Refus de place : plan inchangé', pg_temp.dans('p', 'B') = '' and pg_temp.dans('p', 'A') = '0.21');
reset role;
select pg_temp.verif('Place du direct comptée comme les lignes gardées', direct_octets = (select sum(octet_length(donnees::text)) from public.briefing_flux where seance_id = pg_temp.id('s') and type <> 'vue'), direct_octets::text)
  from public.briefing_seances where id = pg_temp.id('s');
update public.briefing_seances set direct_octets = 5120 * 1024 - 10 where id = pg_temp.id('s');
select pg_temp.comme('00');
set local role authenticated;
select pg_temp.essai('Place du direct pleine : montrer refusé', $q$select public.briefing_plan_montrer(pg_temp.id('s'), pg_temp.id('q'), pg_temp.id('A'), 1)$q$, 'Plus de place');
select pg_temp.verif('Refus de place : dessins en place', pg_temp.vus() = '0.21 0.6', pg_temp.vus());

-- ---------- Phases et cartes utilisées ----------
select pg_temp.phase('aucune');
select pg_temp.env('vide', '{"portee":"carte"}');
select pg_temp.essai('Phase d''un plan : suppression refusée', $q$select public.briefing_calque_supprimer(pg_temp.id('A'))$q$, 'dans le plan');
select pg_temp.essai('Phase hors plan : supprimée', $q$select public.briefing_calque_supprimer(pg_temp.id('B'))$q$);
select pg_temp.env('carte', jsonb_build_object('carte_id', pg_temp.id('c2')));
select pg_temp.essai('Carte d''un plan : suppression refusée', $q$select public.briefing_carte_supprimer(pg_temp.id('c1'))$q$, 'utilisée par le plan');

-- ---------- Tous les autres : aucun accès ----------
do $$
declare x text; f text;
begin
  foreach x in array array['01', '02', '04'] loop
    perform pg_temp.comme(x);
    foreach f in array array['briefing_plans()', 'briefing_plan(pg_temp.id(''p''))', 'briefing_plan_creer(''Intrus'', pg_temp.id(''c1''))', 'briefing_plan_enregistrer(pg_temp.id(''p''), 1, ''Intrus'', ''[]'')',
      'briefing_plan_dupliquer(pg_temp.id(''p''), ''Intrus'')', 'briefing_plan_supprimer(pg_temp.id(''p''))', 'briefing_dessins(pg_temp.id(''s''))',
      'briefing_plan_garder(pg_temp.id(''s''), pg_temp.id(''c1''), array[null]::bigint[])', 'briefing_plan_montrer(pg_temp.id(''s''), pg_temp.id(''p''), null)'] loop
      perform pg_temp.essai('Compte ' || x || ', refusé : ' || f, 'select public.' || f, 'Réservé à l''administrateur');
    end loop;
    perform pg_temp.verif('Compte ' || x || ' : aucun plan lisible', (select count(*) from public.briefing_plans) + (select count(*) from public.briefing_plan_phases) = 0);
    perform pg_temp.essai('Compte ' || x || ' : écriture directe refusée', 'insert into public.briefing_plans (nom, carte_id) values (''x'', 1)', 'permission denied');
  end loop;
end $$;
select pg_temp.comme('00');
select pg_temp.essai('Fonction interne : fermée', $q$select public.briefing_plan_ecrire(pg_temp.id('p'), '[]')$q$, 'permission denied');
select pg_temp.essai('Envoi « plan » par la page : refusé', $q$select pg_temp.env('plan', '{"total":0}')$q$, 'type inconnu');
select pg_temp.verif('Sauvegarde : l''administration lit les deux tables', (select count(*) from public.briefing_plans) >= 3 and (select count(*) from public.briefing_plan_phases) >= 3);

-- ---------- Fermeture, ménage, suppression ----------
select public.briefing_fermer(pg_temp.id('s'));
select pg_temp.essai('Séance fermée : rien à garder', $q$select public.briefing_plan_garder(pg_temp.id('s'), pg_temp.id('c1'), array[pg_temp.id('A')], p_nom => 'Tard 0103')$q$, 'déjà effacés');
select pg_temp.essai('Séance fermée : montrer refusé', $q$select public.briefing_plan_montrer(pg_temp.id('s'), pg_temp.id('p'), pg_temp.id('A'))$q$, 'Séance fermée');
select pg_temp.verif('Fermeture : plan gardé', pg_temp.dans('p', 'A') = '0.21');
reset role;
create temp table avant as select count(*) n from public.briefing_plans;
select public.briefing_menage();
select pg_temp.verif('Ménage : aucun plan ajouté ni retiré', (select count(*) from public.briefing_plans) = (select n from avant));
-- Restauration d'une sauvegarde : les lignes se remettent telles quelles.
create temp table sp as select * from public.briefing_plans where id = pg_temp.id('p');
create temp table sf as select * from public.briefing_plan_phases where plan_id = pg_temp.id('p');
select pg_temp.comme('00');
set local role authenticated;
select public.briefing_plan_supprimer(pg_temp.id('p'));
select pg_temp.essai('Plan supprimé : introuvable', $q$select public.briefing_plan(pg_temp.id('p'))$q$, 'introuvable');
select pg_temp.verif('Ses phases partent avec lui', not exists (select 1 from public.briefing_plan_phases where plan_id = pg_temp.id('p')));
reset role;
insert into public.briefing_plans overriding system value select * from sp;
insert into public.briefing_plan_phases overriding system value select * from sf;
select pg_temp.comme('00');
set local role authenticated;
select pg_temp.verif('Plan restauré à l''identique', pg_temp.dans('p', 'A') = '0.21');
reset role;
select pg_temp.verif('Plans absents du direct', not exists (select 1 from pg_publication_tables where tablename in ('briefing_plans', 'briefing_plan_phases')));

do $$
declare v_ok int; v_total int; v_ko text;
begin
  select count(*) filter (where ok), count(*), string_agg(test || ' [' || coalesce(detail, '') || ']', ' ; ' order by n) filter (where not ok) into v_ok, v_total, v_ko from resultats;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    v_ok, v_total, case when v_ko is null then 'Tout est bon.' else 'À CORRIGER : ' || v_ko end;
end $$;
rollback;

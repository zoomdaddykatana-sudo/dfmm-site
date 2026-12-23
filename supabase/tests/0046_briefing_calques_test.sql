-- =====================================================================
-- DFMM · Test de la migration 0046 (Salle de briefing : calques des phases)
-- À exécuter APRÈS la migration 0046. Faux comptes seulement (@test.invalid), faux matricules 99461 à 99463.
-- Aucune image envoyée, aucun appel extérieur.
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

-- K = Katana (administrateur), A = invité qui parle, B = spectateur, C = membre non invité.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000004600', 'faux.46k@test.invalid'),
  ('00000000-0000-4000-8000-000000004601', 'faux.46a@test.invalid'),
  ('00000000-0000-4000-8000-000000004602', 'faux.46b@test.invalid'),
  ('00000000-0000-4000-8000-000000004603', 'faux.46c@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000004600');
insert into public.membres (user_id, matricule, nom_gamer, statut) values
  ('00000000-0000-4000-8000-000000004601', 99461, 'Faux 46A', 'actif'),
  ('00000000-0000-4000-8000-000000004602', 99462, 'Faux 46B', 'actif'),
  ('00000000-0000-4000-8000-000000004603', 99463, 'Faux 46C', 'actif');
insert into ids select 'A', id from public.membres where matricule = 99461;
insert into ids select 'B', id from public.membres where matricule = 99462;
insert into ids select 'C', id from public.membres where matricule = 99463;

-- ---------- 1. Katana : cartes, séance, invités ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004600');
set local role authenticated;
insert into ids select 'carte', public.briefing_carte_ajouter('Test 0046 Cyclone', 'test-0046-cyclone.jpg', 1120, 650);
insert into ids select 'carte2', public.briefing_carte_ajouter('Test 0046 Fault', 'test-0046-fault.jpg', 1024, 768);
insert into ids select 's', public.briefing_creer('Test 0046 briefing', pg_temp.id('carte'));
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('A'), 'parle');
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('B'), 'ecoute');

-- ---------- 2. Enregistrer un calque : forme contrôlée ----------
insert into ids select 'kA', public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase A', 1,
  '{"z":[{"t":"verte","p":[[0.1,0.1],[0.4,0.1],[0.4,0.5]]},{"t":"objectif","n":"A","p":[[0.2,0.2],[0.3,0.2],[0.25,0.3]],"extra":"jeté"}],
    "m":[{"t":"lettre","c":"#e53935","n":"A","x":0.25,"y":0.25},{"t":"apparition","c":"#35D66F","x":0.12,"y":0.4}],"autre":1}'::jsonb);
insert into resultats (test, ok, detail)
  select 'Calque enregistré et remis en forme (champs inconnus retirés, couleur en majuscules)',
         donnees = '{"z":[{"t":"verte","n":"","p":[[0.1,0.1],[0.4,0.1],[0.4,0.5]]},{"t":"objectif","n":"A","p":[[0.2,0.2],[0.3,0.2],[0.25,0.3]]}],
                     "m":[{"t":"lettre","c":"#E53935","n":"A","x":0.25,"y":0.25},{"t":"apparition","c":"#35D66F","n":"","x":0.12,"y":0.4}]}'::jsonb, donnees::text
    from public.briefing_calques where id = pg_temp.id('kA');
insert into ids select 'kB', public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase B', 2, '{"z":[],"m":[]}'::jsonb);
insert into ids select 'kF', public.briefing_calque_enregistrer(pg_temp.id('carte2'), null, 'Phase A', 1, '{}'::jsonb);
select pg_temp.essai('Même nom de phase sur une autre carte : accepté', $q$select 1$q$, true);
select pg_temp.essai('Deux phases du même nom sur une carte : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'phase a', 3, '{}'::jsonb)$q$, false);
select pg_temp.essai('Nom vide : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, '  ', 3, '{}'::jsonb)$q$, false);
select pg_temp.essai('Ordre 0 : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 0, '{}'::jsonb)$q$, false);
select pg_temp.essai('Zone de 2 points : refusée', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"z":[{"t":"rouge","p":[[0,0],[1,1]]}]}'::jsonb)$q$, false);
select pg_temp.essai('Type de zone inconnu : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"z":[{"t":"bleue","p":[[0,0],[1,1],[0,1]]}]}'::jsonb)$q$, false);
select pg_temp.essai('Point hors de la carte : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"z":[{"t":"rouge","p":[[0,0],[2,1],[0,1]]}]}'::jsonb)$q$, false);
select pg_temp.essai('Point écrit en texte : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"z":[{"t":"rouge","p":[["0",0],[1,1],[0,1]]}]}'::jsonb)$q$, false);
select pg_temp.essai('Repère d''un type inconnu : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"m":[{"t":"bombe","c":"#FFFFFF","x":0.5,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Lettre sans texte : refusée', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"m":[{"t":"lettre","c":"#FFFFFF","x":0.5,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Couleur mal écrite : refusée', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"m":[{"t":"danger","c":"red","x":0.5,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Nom de lettre de 13 caractères : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase C', 3, '{"m":[{"t":"lettre","c":"#FFFFFF","n":"ABCDEFGHIJKLM","x":0.5,"y":0.5}]}'::jsonb)$q$, false);
select pg_temp.essai('Phase d''une carte inconnue : refusée', $q$select public.briefing_calque_enregistrer(-1, null, 'Phase C', 3, '{}'::jsonb)$q$, false);
select pg_temp.essai('Modifier une phase avec une autre carte : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte2'), pg_temp.id('kA'), 'Phase Z', 3, '{}'::jsonb)$q$, false);
-- Modification : même id, nouveau contenu.
insert into resultats (test, ok, detail)
  select 'Katana : modifie une phase (même numéro)', public.briefing_calque_enregistrer(pg_temp.id('carte'), pg_temp.id('kB'), 'Phase B', 2,
           '{"z":[{"t":"rouge","p":[[0.5,0.5],[0.9,0.5],[0.9,0.9],[0.5,0.9]]}]}'::jsonb) = pg_temp.id('kB'), '';
insert into resultats (test, ok, detail)
  select 'Phase B : 1 zone rouge de 4 points', jsonb_array_length(donnees -> 'z') = 1 and jsonb_array_length(donnees -> 'z' -> 0 -> 'p') = 4, donnees::text
    from public.briefing_calques where id = pg_temp.id('kB');
insert into resultats (test, ok, detail)
  select 'Katana : lit les phases dans l''ordre', (select jsonb_agg(x ->> 'nom') from jsonb_array_elements(public.briefing_calques(pg_temp.id('carte'))) x) = '["Phase A","Phase B"]'::jsonb, '';
insert into resultats (test, ok, detail)
  select 'Journal : 3 phases tracées', count(*) = 3, count(*)::text from public.journal where type = 'Salle de briefing' and decision = 'Phase tracée';
reset role;

-- ---------- 3. Les membres ne tracent pas et ne lisent pas les calques directement ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004601');
set local role authenticated;
select pg_temp.essai('Membre : n''enregistre pas de phase', $q$select public.briefing_calque_enregistrer(pg_temp.id('carte'), null, 'Phase X', 9, '{}'::jsonb)$q$, false);
select pg_temp.essai('Membre : ne lit pas la liste des phases', $q$select public.briefing_calques(pg_temp.id('carte'))$q$, false);
select pg_temp.essai('Membre : ne supprime pas de phase', $q$select public.briefing_calque_supprimer(pg_temp.id('kA'))$q$, false);
select pg_temp.essai('Membre : pas d''accès à la fonction de contrôle', $q$select public.briefing_calque_propre('{}'::jsonb)$q$, false);
insert into resultats (test, ok, detail)
  select 'Membre : lecture directe de la table vide pour lui', count(*) = 0, count(*)::text from public.briefing_calques;
select pg_temp.essai('Invité « parle » : ne change pas la phase', $q$select public.briefing_envoyer(pg_temp.id('s'), 'calque', jsonb_build_object('calque_id', pg_temp.id('kA')))$q$, false);
insert into resultats (test, ok, detail)
  select 'Invité : voit la liste des phases de la carte, aucune affichée', jsonb_array_length(r -> 'calques') = 2 and (r -> 'calque') = 'null'::jsonb, left(r::text, 200)
    from (select public.briefing_seance(pg_temp.id('s')) r) t;
reset role;

-- ---------- 4. Katana choisit la phase affichée dans la séance ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004600');
set local role authenticated;
select pg_temp.essai('Katana : affiche la phase A', $q$select public.briefing_envoyer(pg_temp.id('s'), 'calque', jsonb_build_object('calque_id', pg_temp.id('kA')))$q$, true);
select pg_temp.essai('Katana : phase d''une autre carte refusée', $q$select public.briefing_envoyer(pg_temp.id('s'), 'calque', jsonb_build_object('calque_id', pg_temp.id('kF')))$q$, false);
select pg_temp.essai('Katana : numéro de phase mal écrit refusé', $q$select public.briefing_envoyer(pg_temp.id('s'), 'calque', '{"calque_id":"x"}'::jsonb)$q$, false);
reset role;

select pg_temp.comme('00000000-0000-4000-8000-000000004602');
set local role authenticated;
insert into resultats (test, ok, detail)
  select 'Spectateur : reçoit la phase A et ses zones', (r -> 'calque' ->> 'nom') = 'Phase A' and jsonb_array_length(r -> 'calque' -> 'donnees' -> 'z') = 2, left(r::text, 200)
    from (select public.briefing_seance(pg_temp.id('s')) r) t;
insert into resultats (test, ok, detail)
  select 'Spectateur : le message « calque » du flux lui est lisible (direct)', count(*) = 1, count(*)::text from public.briefing_flux where type = 'calque';
reset role;

select pg_temp.comme('00000000-0000-4000-8000-000000004603');
set local role authenticated;
select pg_temp.essai('Non invité : rien', $q$select public.briefing_seance(pg_temp.id('s'))$q$, false);
insert into resultats (test, ok, detail)
  select 'Non invité : flux invisible', count(*) = 0, count(*)::text from public.briefing_flux where type = 'calque';
reset role;

select pg_temp.comme('00000000-0000-4000-8000-000000004600');
set local role authenticated;
select pg_temp.essai('Katana : retire la phase (aucune)', $q$select public.briefing_envoyer(pg_temp.id('s'), 'calque', '{"calque_id":null}'::jsonb)$q$, true);
insert into resultats (test, ok, detail)
  select 'Séance sans phase affichée', calque_id is null, coalesce(calque_id::text, 'aucune') from public.briefing_seances where id = pg_temp.id('s');
select public.briefing_envoyer(pg_temp.id('s'), 'calque', jsonb_build_object('calque_id', pg_temp.id('kB')));
select public.briefing_envoyer(pg_temp.id('s'), 'carte', jsonb_build_object('carte_id', pg_temp.id('carte2')));
insert into resultats (test, ok, detail)
  select 'Changement de carte : la phase affichée est retirée', calque_id is null, coalesce(calque_id::text, 'aucune') from public.briefing_seances where id = pg_temp.id('s');
select public.briefing_envoyer(pg_temp.id('s'), 'calque', jsonb_build_object('calque_id', pg_temp.id('kF')));
-- Depuis 0102 : refusé tant que la phase est affichée.
select pg_temp.essai('Phase affichée : suppression refusée', $q$select public.briefing_calque_supprimer(pg_temp.id('kF'))$q$, false);
select public.briefing_envoyer(pg_temp.id('s'), 'calque', '{"calque_id":null}'::jsonb);
select public.briefing_calque_supprimer(pg_temp.id('kF'));
insert into resultats (test, ok, detail)
  select 'Phase supprimée : la séance n''en affiche plus', calque_id is null, coalesce(calque_id::text, 'aucune') from public.briefing_seances where id = pg_temp.id('s');
select pg_temp.essai('Phase déjà supprimée : refusée', $q$select public.briefing_calque_supprimer(pg_temp.id('kF'))$q$, false);
-- Les anciens envois marchent toujours (fonction remplacée).
select pg_temp.essai('Trait toujours accepté', $q$select public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"stylo","c":"#E53935","e":4,"p":[[0.1,0.1],[0.2,0.2]]}'::jsonb)$q$, true);
select pg_temp.essai('Type inconnu toujours refusé', $q$select public.briefing_envoyer(pg_temp.id('s'), 'bidon', '{}'::jsonb)$q$, false);
-- Suppression de la carte : ses phases partent avec elle.
select public.briefing_envoyer(pg_temp.id('s'), 'carte', jsonb_build_object('carte_id', pg_temp.id('carte2')));
select public.briefing_fermer(pg_temp.id('s'));
select public.briefing_carte_supprimer(pg_temp.id('carte'));
insert into resultats (test, ok, detail)
  select 'Carte supprimée : ses phases aussi', count(*) = 0, count(*)::text from public.briefing_calques where carte_id = pg_temp.id('carte');
reset role;

-- ---------- 5. Visiteur ----------
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
select pg_temp.essai('Visiteur : pas de lecture des phases', $q$select public.briefing_calques(1)$q$, false);
select pg_temp.essai('Visiteur : pas d''enregistrement', $q$select public.briefing_calque_enregistrer(1, null, 'X', 1, '{}'::jsonb)$q$, false);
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

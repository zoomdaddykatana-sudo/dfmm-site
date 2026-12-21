-- =====================================================================
-- DFMM · Test de la migration 0069 (équipe nationale : rencontres jouées, fiches sans UID, case « Fait partie de l'équipe »)
-- À exécuter APRÈS la migration 0069. Faux comptes seulement (@test.invalid), faux matricules 99690 à 99692,
-- faux UID 996900x, faux pseudos « Faux69… ». Tout est annulé à la fin (message rouge voulu « FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

do $$
begin
  insert into resultats (test, ok, detail) values ('2 tables ajoutées, protégées (RLS), lisibles par le rôle serveur',
    (select count(*) from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public'
      and c.relname in ('equipe_resultats', 'equipe_participations') and c.relrowsecurity) = 2
    and not has_table_privilege('anon', 'public.equipe_participations', 'select')
    and not has_table_privilege('authenticated', 'public.equipe_participations', 'insert')
    and has_table_privilege('service_role', 'public.equipe_participations', 'insert'), 'tables');
  insert into resultats (test, ok, detail) values ('Visiteur : pas d''accès aux fonctions de Katana',
    not has_function_privilege('anon', 'public.equipe_enregistrer_manche(bigint, integer, jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.equipe_publier_resultats(bigint, boolean)', 'execute')
    and not has_function_privilege('authenticated', 'public.equipe_rencontre_json(bigint, boolean)', 'execute'), 'droits');
end $$;

-- Faux comptes : A membre actif (compte « Faux69A »), K administrateur.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000069a1', 'faux.69a@test.invalid'),
  ('00000000-0000-4000-8000-0000000069b1', 'faux.69b@test.invalid'),
  ('00000000-0000-4000-8000-0000000069f1', 'faux.69k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000069f1');
do $$
declare x bigint;
begin
  insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000069a1', 99690, 'Faux 69A', 'actif') returning id into x;
  insert into ids values ('A', x);
  insert into public.comptes_jeu (membre_id, uid, pseudo, statut) values (x, '9969001', 'Faux69A', 'actif');
  insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000069b1', 99691, 'Faux 69B', 'en_attente') returning id into x;
  insert into ids values ('B', x);
  insert into public.equipe_matchs (type, adversaire, format, debut, manches) values ('scrim', 'Faux69 adversaire', 'Best of 3',
    clock_timestamp() - interval '3 hours', '[{"n":1,"carte":"Cyclone","cote":"attaque"},{"n":2,"carte":"Craqué","cote":"defense"}]') returning id into x;
  insert into ids values ('M', x);
end $$;

-- ---------- Membre ordinaire : refusé ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000069a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000069a1', true);
set local role authenticated;
do $$
declare ok boolean := false;
begin
  begin perform public.equipe_enregistrer_manche((select id from ids where nom = 'M'), 1, '{"resultat":"victoire","lignes":[]}');
  exception when others then ok := sqlerrm like '%administrateur%'; end;
  insert into resultats (test, ok, detail) values ('Membre : ne peut pas enregistrer une manche', ok, 'refus');
end $$;
reset role;

-- ---------- Katana ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000069f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000069f1', true);
set local role authenticated;
do $$
declare m bigint := (select id from ids where nom = 'M'); r jsonb; ok boolean; j public.equipe_joueurs%rowtype; p jsonb;
begin
  r := public.equipe_enregistrer_manche(m, 1, '{"carte":"Cyclone","joue_le":"2026-12-20T22:25:51+03:00","faction":"GTI","resultat":"victoire","lignes":[
    {"pseudo":"Faux69¬Zébu","score":25942,"elim":54,"morts":16,"assist":20,"med":4,"ing":0,"obj":27,"tac":17},
    {"pseudo":"Faux69A","score":12988,"elim":12,"morts":12,"assist":2,"med":4,"ing":0,"obj":24,"tac":null},
    {"pseudo":"Faux69么Invité","score":"9456","elim":8,"morts":14,"assist":6,"med":2,"ing":0,"obj":18,"tac":2}]}');
  insert into resultats (test, ok, detail) values ('Manche 1 : 3 lignes, 3 fiches créées dont 1 reliée au compte du même pseudo',
    (r ->> 'lignes')::int = 3 and (r ->> 'fiches_creees')::int = 3 and (r ->> 'reliees_compte')::int = 1, r::text);
  select * into j from public.equipe_joueurs where pseudo = 'Faux69¬Zébu';
  insert into resultats (test, ok, detail) values ('Joueur non inscrit : fiche sans UID, hors équipe (à cocher)',
    j.uid is null and not j.effectif, coalesce(j.uid, 'sans UID'));
  select * into j from public.equipe_joueurs where pseudo = 'Faux69A';
  insert into resultats (test, ok, detail) values ('Joueur inscrit : fiche avec l''UID de son compte', j.uid = '9969001' and not j.effectif, coalesce(j.uid, '?'));
  insert into resultats (test, ok, detail) values ('Valeur illisible gardée vide (pas zéro), caractères spéciaux gardés',
    (select tac is null from public.equipe_participations where pseudo = 'Faux69A')
    and exists (select 1 from public.equipe_participations where pseudo = 'Faux69么Invité' and score = 9456), 'tac vide');

  -- Réenregistrer la même manche remplace ses lignes, sans doublon de fiche
  r := public.equipe_enregistrer_manche(m, 1, '{"carte":"Cyclone","faction":"GTI","resultat":"victoire","lignes":[
    {"pseudo":"Faux69¬Zébu","score":1,"elim":1,"morts":1,"assist":1,"med":1,"ing":1,"obj":1,"tac":1},
    {"pseudo":"Faux69A","score":2},{"pseudo":"Faux69么Invité","score":3}]}');
  insert into resultats (test, ok, detail) values ('Manche réenregistrée : lignes remplacées, aucune fiche en double',
    (r ->> 'fiches_creees')::int = 0 and (select count(*) from public.equipe_participations where match_id = m and manche = 1) = 3
    and (select count(*) from public.equipe_joueurs where pseudo like 'Faux69%') = 3, r::text);

  ok := false;
  begin perform public.equipe_enregistrer_manche(m, 2, '{"resultat":"victoire","lignes":[{"pseudo":"Faux69A","score":-4}]}');
  exception when others then ok := sqlerrm like '%nombre entier%'; end;
  insert into resultats (test, ok, detail) values ('Nombre invalide refusé', ok, 'refus');
  ok := false;
  begin perform public.equipe_enregistrer_manche(m, 2, '{"resultat":"victoire","lignes":[{"pseudo":"Faux69A"},{"pseudo":"Faux69A"}]}');
  exception when others then ok := sqlerrm like '%deux fois%'; end;
  insert into resultats (test, ok, detail) values ('Même joueur deux fois dans une manche : refusé', ok, 'refus');
  ok := false;
  begin perform public.equipe_enregistrer_manche(m, 2, '{"resultat":"non_jouee","lignes":[{"pseudo":"Faux69A"}]}');
  exception when others then ok := sqlerrm like '%non jouée%'; end;
  insert into resultats (test, ok, detail) values ('Manche non jouée avec des lignes : refusée', ok, 'refus');
  perform public.equipe_enregistrer_manche(m, 2, '{"carte":"Craqué","resultat":"non_jouee","lignes":[]}');
end $$;
reset role;
do $$
declare m bigint := (select id from ids where nom = 'M');
begin
  insert into resultats (test, ok, detail) values ('Résultat de la rencontre : victoire (manche non jouée ignorée)',
    public.equipe_resultat_match(m) = 'victoire', coalesce(public.equipe_resultat_match(m), 'vide'));
end $$;

-- ---------- Visiteur avant publication ----------
set local role anon;
do $$
declare p jsonb := public.equipe_publique(); m jsonb;
begin
  select x into m from jsonb_array_elements(p -> 'matchs') x where (x ->> 'id')::bigint = (select id from ids where nom = 'M');
  insert into resultats (test, ok, detail) values ('Avant publication : rien de visible, fiches hors équipe absentes de l''effectif',
    m -> 'rencontre' = 'null'::jsonb and not exists (select 1 from jsonb_array_elements(p -> 'joueurs') j where j ->> 'pseudo' like 'Faux69%')
    and not exists (select 1 from jsonb_array_elements(p -> 'invites') j where j ->> 'pseudo' like 'Faux69%'), coalesce(m ->> 'rencontre', 'vide'));
end $$;
reset role;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000069f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000069f1', true);
set local role authenticated;
do $$
begin
  perform public.equipe_publier_resultats((select id from ids where nom = 'M'), true);
  perform public.equipe_joueur_effectif((select id from public.equipe_joueurs where pseudo = 'Faux69¬Zébu'), true);
end $$;
reset role;

-- ---------- Visiteur après publication ----------
set local role anon;
do $$
declare p jsonb := public.equipe_publique(); m jsonb;
begin
  select x into m from jsonb_array_elements(p -> 'matchs') x where (x ->> 'id')::bigint = (select id from ids where nom = 'M');
  -- L'ordre alphabétique dépend du classement de la base (symboles) : le site trie lui-même les lignes.
  insert into resultats (test, ok, detail) values ('Après publication : victoire, 2 manches, 3 lignes, faction cachée',
    m -> 'rencontre' ->> 'resultat' = 'victoire' and jsonb_array_length(m -> 'rencontre' -> 'manches') = 2
    and jsonb_array_length(m -> 'rencontre' -> 'lignes') = 3 and not (m -> 'rencontre' -> 'manches' -> 0) ? 'faction'
    and exists (select 1 from jsonb_array_elements(m -> 'rencontre' -> 'lignes') l where l ->> 'pseudo' = 'Faux69A'), m::text);
  insert into resultats (test, ok, detail) values ('Effectif : seulement la fiche cochée ; les autres en « invités »',
    exists (select 1 from jsonb_array_elements(p -> 'joueurs') j where j ->> 'pseudo' = 'Faux69¬Zébu')
    and (select count(*) from jsonb_array_elements(p -> 'invites') j where j ->> 'pseudo' like 'Faux69%') = 2, 'listes');
  insert into resultats (test, ok, detail) values ('Aucun UID rendu au public', position('9969001' in p::text) = 0, 'UID');
end $$;
reset role;

-- ---------- Inscription d'un joueur dont la fiche existe sans UID ----------
do $$
declare j public.equipe_joueurs%rowtype;
begin
  insert into public.comptes_jeu (membre_id, uid, pseudo, statut) values ((select id from ids where nom = 'B'), '9969002', 'Faux69¬Zébu', 'en_pause');
  select * into j from public.equipe_joueurs where pseudo = 'Faux69¬Zébu';
  insert into resultats (test, ok, detail) values ('Inscription avec le même pseudo : fiche reliée toute seule (UID complété)',
    j.uid = '9969002' and exists (select 1 from public.journal where decision like 'Fiche reliée toute seule%'), coalesce(j.uid, 'sans UID'));
  insert into resultats (test, ok, detail) values ('Pseudos relus chez volsever : jamais de fiche sans UID',
    not exists (select 1 from jsonb_array_elements(public.equipe_a_relire()) x where x ->> 'uid' is null), 'a_relire');
end $$;

-- ---------- Ajout par UID : reprend la fiche hors équipe au lieu d'en créer une 2e ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000069f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000069f1', true);
set local role authenticated;
do $$
declare v bigint; ok boolean := false;
begin
  v := public.equipe_ajouter_joueur('9969001', 'Faux69A', array['Medic']);
  insert into resultats (test, ok, detail) values ('Ajout par UID d''un joueur déjà fiché hors équipe : même fiche, cochée',
    v = (select id from public.equipe_joueurs where uid = '9969001') and (select effectif from public.equipe_joueurs where id = v)
    and (select count(*) from public.equipe_joueurs where pseudo = 'Faux69A') = 1, 'fiche ' || v);
end $$;
reset role;
do $$
declare ok boolean := false;
begin
  begin perform public.equipe_controle_liste(jsonb_build_array(jsonb_build_object('joueur_id',
    (select id from public.equipe_joueurs where pseudo = 'Faux69么Invité'), 'role', 'retenu')));
  exception when others then ok := sqlerrm like '%hors de l''équipe%'; end;
  insert into resultats (test, ok, detail) values ('Sélection : un joueur hors équipe ne peut pas être retenu', ok, 'refus');
end $$;

do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

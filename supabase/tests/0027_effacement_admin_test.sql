-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0027 (pas d'effacement des données d'un compte administrateur)
-- À exécuter APRÈS la migration 0027. Faux comptes seulement (@test.invalid), anciens matricules
-- fictifs 99271 et 99272. Aucun vrai fichier ni compte de connexion n'est touché. Tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- ---------- 1. Droits (inchangés) ----------
do $$ begin
  insert into resultats (test, ok, detail) values ('Visiteur : demande d''effacement interdite',
    not has_function_privilege('anon', 'public.demander_effacement()', 'execute'), 'droits du rôle anon');
  insert into resultats (test, ok, detail) values ('Connecté : demande d''effacement permise',
    has_function_privilege('authenticated', 'public.demander_effacement()', 'execute'), 'droits du rôle authenticated');
  insert into resultats (test, ok, detail) values ('Connecté : exécution de l''effacement interdite',
    not has_function_privilege('authenticated', 'public.effacer_donnees_membre(bigint)', 'execute'), 'droits du rôle authenticated');
  insert into resultats (test, ok, detail) values ('Serveur : exécution de l''effacement permise',
    has_function_privilege('service_role', 'public.effacer_donnees_membre(bigint)', 'execute'), 'droits du rôle service_role');
end $$;

-- ---------- Faux comptes : K = administrateur relié à un membre (comme Katana et DFMM-6), A = membre normal ----------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000027d1', 'faux.27k@test.invalid'),
  ('00000000-0000-4000-8000-0000000027a1', 'faux.27a@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000027d1');
insert into public.matricules_anciens (matricule, nom_gamer, date_approbation) values
  (99271, 'Faux 27K', '2026-11-18'), (99272, 'Faux 27A', '2026-11-18');
set local role service_role;
do $$ begin
  insert into ids select 'K', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000027d1','nom_gamer','Faux 27K','nom_reel','Nom K','email','27k@x','facebook','fb/27k','pseudo','Vingt-sept K','uid','9927001','empreinte_email','e27k','empreinte_facebook','f27k','residence','Madagascar','comprend_mg',true,'parle_mg',true,'origine_mg',true));
  insert into ids select 'A', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000027a1','nom_gamer','Faux 27A','nom_reel','Nom A','email','27a@x','facebook','fb/27a','pseudo','Vingt-sept A','uid','9927002','empreinte_email','e27a','empreinte_facebook','f27a','residence','Madagascar','comprend_mg',true,'parle_mg',true,'origine_mg',true));
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000027d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000027d1', true);
set local role authenticated;
do $$ begin
  perform public.decider_inscription((select id from ids where nom = 'K'), 'approuver', null, 99271);
  perform public.decider_inscription((select id from ids where nom = 'A'), 'approuver', null, 99272);
end $$;
reset role;

-- ---------- 2. L'administrateur ne peut pas demander l'effacement de ses données ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000027d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000027d1', true);
set local role authenticated;
do $$ begin
  begin perform public.demander_effacement();
    insert into resultats (test, ok, detail) values ('Administrateur : demande d''effacement refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Administrateur : demande d''effacement refusée',
    sqlerrm like '%compte administrateur%', sqlerrm); end;
end $$;
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.demandes where membre_id = (select id from ids where nom = 'K') and type = 'effacement';
  insert into resultats (test, ok, detail) values ('Administrateur : aucune demande créée', n = 0, n || ' demande(s)');
end $$;

-- ---------- 3. Un membre normal peut toujours demander l'effacement ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000027a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000027a1', true);
set local role authenticated;
do $$ begin
  insert into ids select 'DA', public.demander_effacement();
  insert into resultats (test, ok, detail) values ('Membre : demande d''effacement acceptée', true, 'demande créée');
exception when others then insert into resultats (test, ok, detail) values ('Membre : demande d''effacement acceptée', false, sqlerrm);
end $$;
do $$ begin
  begin perform public.demander_effacement();
    insert into resultats (test, ok, detail) values ('Membre : 2e demande refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Membre : 2e demande refusée', sqlerrm like '%déjà en cours%', sqlerrm); end;
end $$;
reset role;

-- ---------- 4. Exécution (rôle serveur, comme la fonction « effacer-donnees ») ----------
-- Demande d'effacement de l'administrateur glissée directement dans la base (impossible par le site) :
insert into public.demandes (membre_id, type, details) select id, 'effacement', '{}'::jsonb from ids where nom = 'K';
insert into ids select 'DK', max(id) from public.demandes where membre_id = (select id from ids where nom = 'K') and type = 'effacement';
set local role service_role;
do $$
declare r jsonb;
begin
  begin r := public.effacer_donnees_membre((select id from ids where nom = 'DK'));
    insert into resultats (test, ok, detail) values ('Administrateur : effacement refusé', false, 'effectué');
  exception when others then insert into resultats (test, ok, detail) values ('Administrateur : effacement refusé',
    sqlerrm like '%compte administrateur%', sqlerrm); end;
  begin r := public.effacer_donnees_membre((select id from ids where nom = 'DA'));
    insert into resultats (test, ok, detail) values ('Membre : effacement effectué',
      r->>'user_id' = '00000000-0000-4000-8000-0000000027a1', 'user_id renvoyé : ' || coalesce(r->>'user_id', 'aucun'));
  exception when others then insert into resultats (test, ok, detail) values ('Membre : effacement effectué', false, sqlerrm); end;
end $$;
reset role;
do $$
declare k public.membres%rowtype; a public.membres%rowtype; nk text; na text; sk text; sa text;
begin
  select * into k from public.membres where id = (select id from ids where nom = 'K');
  select * into a from public.membres where id = (select id from ids where nom = 'A');
  select nom_reel into nk from public.membres_prives where membre_id = k.id;
  select nom_reel into na from public.membres_prives where membre_id = a.id;
  select statut into sk from public.demandes where id = (select id from ids where nom = 'DK');
  select statut into sa from public.demandes where id = (select id from ids where nom = 'DA');
  insert into resultats (test, ok, detail) values ('Administrateur : données intactes',
    not k.donnees_effacees and nk = 'Nom K', 'effacé : ' || k.donnees_effacees || ', nom réel ' || coalesce(nk, 'vide'));
  insert into resultats (test, ok, detail) values ('Administrateur : demande toujours en attente', sk = 'en_attente', coalesce(sk, '?'));
  insert into resultats (test, ok, detail) values ('Administrateur : toujours administrateur',
    exists (select 1 from public.admins where user_id = '00000000-0000-4000-8000-0000000027d1'), 'ligne admins');
  insert into resultats (test, ok, detail) values ('Membre : données effacées',
    a.donnees_effacees and na is null, 'effacé : ' || a.donnees_effacees || ', nom réel ' || coalesce(na, 'vide'));
  insert into resultats (test, ok, detail) values ('Membre : demande acceptée', sa = 'acceptee', coalesce(sa, '?'));
end $$;

-- ---------- Résultat (tout est annulé) ----------
do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0032 (sondage permanent des disponibilités)
-- À exécuter APRÈS la migration 0032. Faux comptes seulement (@test.invalid), faux membres sans matricule
-- (le compteur des matricules n'est pas touché). Tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- ---------- 1. Table, fonctions et droits ----------
do $$
declare n int;
begin
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname in ('enregistrer_disponibilites', 'mes_disponibilites', 'disponibilites_effacement');
  insert into resultats (test, ok, detail) values ('3 fonctions ajoutées', n = 3, n || ' fonction(s)');
  insert into resultats (test, ok, detail) values ('Table protégée (RLS active)',
    (select relrowsecurity from pg_class where oid = 'public.disponibilites'::regclass), 'rowsecurity');
  insert into resultats (test, ok, detail) values ('Visiteur : ni table ni fonctions',
    not has_table_privilege('anon', 'public.disponibilites', 'select')
    and not has_function_privilege('anon', 'public.enregistrer_disponibilites(jsonb, text[], text, text)', 'execute')
    and not has_function_privilege('anon', 'public.mes_disponibilites()', 'execute'), 'droits du rôle anon');
  insert into resultats (test, ok, detail) values ('Membre : aucune écriture directe dans la table',
    not has_table_privilege('authenticated', 'public.disponibilites', 'insert')
    and not has_table_privilege('authenticated', 'public.disponibilites', 'update')
    and not has_table_privilege('authenticated', 'public.disponibilites', 'delete'), 'droits du rôle authenticated');
  insert into resultats (test, ok, detail) values ('Rôle serveur : droits accordés',
    has_table_privilege('service_role', 'public.disponibilites', 'select')
    and has_table_privilege('service_role', 'public.disponibilites', 'insert'), 'service_role');
end $$;

-- ---------- Faux comptes : A et B actifs, S suspendu, W en attente, C actif sans réponse, K administrateur ----------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000032a1', 'faux.32a@test.invalid'),
  ('00000000-0000-4000-8000-0000000032b1', 'faux.32b@test.invalid'),
  ('00000000-0000-4000-8000-0000000032c1', 'faux.32c@test.invalid'),
  ('00000000-0000-4000-8000-0000000032e1', 'faux.32s@test.invalid'),
  ('00000000-0000-4000-8000-0000000032f1', 'faux.32w@test.invalid'),
  ('00000000-0000-4000-8000-0000000032d1', 'faux.32k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000032d1');
do $$
declare x bigint;
begin
  insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000032a1', 'Faux 32A', 'actif') returning id into x; insert into ids values ('A', x);
  insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000032b1', 'Faux 32B', 'actif') returning id into x; insert into ids values ('B', x);
  insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000032c1', 'Faux 32C', 'actif') returning id into x; insert into ids values ('C', x);
  insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000032e1', 'Faux 32S', 'actif') returning id into x; insert into ids values ('S', x);
  insert into public.sanctions (membre_id, type, motif, debut, fin, recours_jusqu)
    values (x, 'suspension', 'Test 0032', clock_timestamp() - interval '1 day', clock_timestamp() + interval '5 days', clock_timestamp() + interval '1 day');
  insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000032f1', 'Faux 32W', 'en_attente') returning id into x; insert into ids values ('W', x);
end $$;

-- ---------- 2. Membre A : premier enregistrement, puis modification (la nouvelle réponse remplace l'ancienne) ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000032a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000032a1', true);
set local role authenticated;
do $$
declare e jsonb; n int; d record; t1 timestamptz; t2 timestamptz;
begin
  e := public.mes_disponibilites();
  insert into resultats (test, ok, detail) values ('A sans réponse : état « vide »', e ->> 'etat' = 'vide', e::text);
  t1 := public.enregistrer_disponibilites('[{"jour":"mer","creneau":"14-16","niveau":"ideal"},{"jour":"sam","creneau":"14-16","niveau":"possible"}]',
                                          array['horaires', 'connexion'], 'veille', '  Le dimanche soir aussi  ');
  select count(*) into n from public.disponibilites;
  insert into resultats (test, ok, detail) values ('A enregistre : 1 ligne visible', n = 1, n || ' ligne(s)');
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('A : réponse enregistrée telle quelle (commentaire sans espaces autour)',
    jsonb_array_length(d.cases) = 2 and d.obstacles = array['connexion', 'horaires'] and d.preavis = 'veille' and d.commentaire = 'Le dimanche soir aussi',
    d.cases::text || ' / ' || d.obstacles::text || ' / ' || coalesce(d.preavis, '∅') || ' / ' || coalesce(d.commentaire, '∅'));
  e := public.mes_disponibilites();
  insert into resultats (test, ok, detail) values ('A : état « rempli » avec la réponse',
    e ->> 'etat' = 'rempli' and jsonb_array_length(e -> 'ligne' -> 'cases') = 2 and e -> 'ligne' ->> 'preavis' = 'veille', left(e::text, 200));
  perform pg_sleep(0.01);
  t2 := public.enregistrer_disponibilites('[{"jour":"lun","creneau":"21-23","niveau":"possible"}]', array['rien'], null, '');
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('A modifie : l''ancienne réponse est remplacée (cases, obstacles, préavis, commentaire)',
    d.cases = '[{"jour":"lun","creneau":"21-23","niveau":"possible"}]'::jsonb and d.obstacles = array['rien'] and d.preavis is null and d.commentaire is null,
    d.cases::text || ' / ' || d.obstacles::text);
  insert into resultats (test, ok, detail) values ('A modifie : date de mise à jour avancée', t2 > t1 and d.maj_le = t2, t1 || ' → ' || t2);
  perform public.enregistrer_disponibilites('[{"jour":"dim","creneau":"12-14","niveau":"ideal"}]', '{}', 'jour_meme', null);
  select count(*) into n from public.disponibilites;
  insert into resultats (test, ok, detail) values ('A : 3 enregistrements, toujours 1 seule ligne', n = 1, n || ' ligne(s)');
  -- Écriture directe refusée (même sur sa propre ligne)
  begin
    insert into public.disponibilites (membre_id, cases) values ((select id from ids where nom = 'A'), '[{"jour":"lun","creneau":"12-14","niveau":"possible"}]');
    insert into resultats (test, ok, detail) values ('A : insertion directe refusée', false, 'acceptée');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('A : insertion directe refusée', true, sqlerrm); end;
  begin
    update public.disponibilites set commentaire = 'pirate' where membre_id = (select id from ids where nom = 'A');
    insert into resultats (test, ok, detail) values ('A : modification directe refusée', false, 'acceptée');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('A : modification directe refusée', true, sqlerrm); end;
  begin
    delete from public.disponibilites where membre_id = (select id from ids where nom = 'A');
    insert into resultats (test, ok, detail) values ('A : suppression directe refusée', false, 'acceptée');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('A : suppression directe refusée', true, sqlerrm); end;
end $$;

-- ---------- 3. Contrôles des réponses (membre A) ----------
do $$
declare essais text[][] := array[
  ['Grille vide', '[]', 'Coche au moins une case'],
  ['Jour inconnu', '[{"jour":"lundi","creneau":"12-14","niveau":"possible"}]', 'Case de la grille inconnue'],
  ['Créneau inconnu', '[{"jour":"lun","creneau":"16-17","niveau":"possible"}]', 'Case de la grille inconnue'],
  ['Niveau inconnu', '[{"jour":"lun","creneau":"12-14","niveau":"peut-etre"}]', 'Case de la grille inconnue'],
  ['Case en double', '[{"jour":"lun","creneau":"12-14","niveau":"possible"},{"jour":"lun","creneau":"12-14","niveau":"ideal"}]', 'en double']];
  i int; ok boolean; msg text;
begin
  for i in 1 .. array_length(essais, 1) loop
    begin
      perform public.enregistrer_disponibilites(essais[i][2]::jsonb, '{}', null, null); ok := false; msg := 'accepté';
    exception when others then ok := sqlerrm like '%' || essais[i][3] || '%'; msg := sqlerrm; end;
    insert into resultats (test, ok, detail) values ('Refusé : ' || essais[i][1], ok, msg);
  end loop;
  begin perform public.enregistrer_disponibilites(null, '{}', null, null); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%Coche au moins une case%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Refusé : grille absente', ok, msg);
  begin perform public.enregistrer_disponibilites('[{"jour":"lun","creneau":"12-14","niveau":"possible"}]', array['fatigue'], null, null); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%question 2%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Refusé : obstacle inconnu', ok, msg);
  begin perform public.enregistrer_disponibilites('[{"jour":"lun","creneau":"12-14","niveau":"possible"}]', '{}', 'semaine', null); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%question 3%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Refusé : délai de préavis inconnu', ok, msg);
  begin perform public.enregistrer_disponibilites('[{"jour":"lun","creneau":"12-14","niveau":"possible"}]', '{}', null, repeat('x', 201)); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%trop long%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Refusé : commentaire de plus de 200 caractères', ok, msg);
  insert into resultats (test, ok, detail) values ('Réponses refusées : la réponse enregistrée n''a pas changé',
    (select cases from public.disponibilites) = '[{"jour":"dim","creneau":"12-14","niveau":"ideal"}]'::jsonb, (select cases::text from public.disponibilites));
end $$;
reset role;

-- ---------- 4. Membre B : enregistre ; ne voit que sa ligne ; ne peut pas toucher celle de A ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000032b1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000032b1', true);
set local role authenticated;
do $$
declare n int; nA int;
begin
  perform public.enregistrer_disponibilites('[{"jour":"sam","creneau":"17-19","niveau":"ideal"},{"jour":"sam","creneau":"19-21","niveau":"ideal"},{"jour":"mer","creneau":"14-16","niveau":"possible"}]',
                                            array['annonce_tardive'], '2_3_jours', null);
  select count(*), count(*) filter (where membre_id = (select id from ids where nom = 'A')) into n, nA from public.disponibilites;
  insert into resultats (test, ok, detail) values ('B ne voit que sa propre ligne', n = 1 and nA = 0, n || ' ligne(s), dont ' || nA || ' de A');
  insert into resultats (test, ok, detail) values ('B ne lit pas la ligne de A même en la demandant',
    not exists (select 1 from public.disponibilites where membre_id = (select id from ids where nom = 'A')), 'filtre sur A');
end $$;
reset role;

-- ---------- 5. Membre suspendu : formulaire bloqué, écriture refusée ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000032e1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000032e1', true);
set local role authenticated;
do $$
declare e jsonb; ok boolean; msg text;
begin
  e := public.mes_disponibilites();
  insert into resultats (test, ok, detail) values ('Suspendu : état « suspendu » avec le message des démarches',
    e ->> 'etat' = 'suspendu' and e ->> 'message' like 'Démarche impossible pendant une suspension%', e::text);
  begin perform public.enregistrer_disponibilites('[{"jour":"lun","creneau":"12-14","niveau":"possible"}]', '{}', null, null); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like 'Démarche impossible pendant une suspension%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Suspendu : enregistrement refusé', ok, msg);
end $$;
reset role;

-- ---------- 6. Membre en attente : pas de formulaire, écriture refusée ; C : état « vide » ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000032f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000032f1', true);
set local role authenticated;
do $$
declare e jsonb; ok boolean; msg text;
begin
  e := public.mes_disponibilites();
  insert into resultats (test, ok, detail) values ('En attente : état « non_actif »', e ->> 'etat' = 'non_actif', e::text);
  begin perform public.enregistrer_disponibilites('[{"jour":"lun","creneau":"12-14","niveau":"possible"}]', '{}', null, null); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%réservée aux membres actifs%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('En attente : enregistrement refusé', ok, msg);
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000032c1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000032c1', true);
set local role authenticated;
do $$
declare n int;
begin
  insert into resultats (test, ok, detail) values ('C sans réponse : état « vide » et aucune ligne visible',
    public.mes_disponibilites() ->> 'etat' = 'vide' and not exists (select 1 from public.disponibilites), (public.mes_disponibilites())::text);
end $$;
reset role;

-- ---------- 7. Administrateur : lit toutes les lignes ; sans fiche de joueur, pas de formulaire ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000032d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000032d1', true);
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.disponibilites where membre_id in (select id from ids);
  insert into resultats (test, ok, detail) values ('Administrateur : lit toutes les lignes (A et B)', n = 2, n || ' ligne(s)');
  insert into resultats (test, ok, detail) values ('Administrateur sans fiche : état « non_membre »',
    public.mes_disponibilites() ->> 'etat' = 'non_membre', (public.mes_disponibilites())::text);
  begin
    update public.disponibilites set commentaire = 'x' where membre_id = (select id from ids where nom = 'A');
    insert into resultats (test, ok, detail) values ('Administrateur : aucune modification directe', false, 'acceptée');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('Administrateur : aucune modification directe', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 8. Unicité et effacement des données ----------
do $$
declare n int;
begin
  begin
    insert into public.disponibilites (membre_id, cases) values ((select id from ids where nom = 'A'), '[{"jour":"lun","creneau":"12-14","niveau":"possible"}]');
    insert into resultats (test, ok, detail) values ('Base : une 2e ligne pour le même membre est impossible', false, 'acceptée');
  exception when unique_violation then insert into resultats (test, ok, detail) values ('Base : une 2e ligne pour le même membre est impossible', true, sqlerrm); end;
  update public.membres set donnees_effacees = true where id = (select id from ids where nom = 'A');
  select count(*) into n from public.disponibilites where membre_id = (select id from ids where nom = 'A');
  insert into resultats (test, ok, detail) values ('Effacement des données de A : sa réponse est supprimée', n = 0, n || ' ligne(s)');
  select count(*) into n from public.disponibilites where membre_id = (select id from ids where nom = 'B');
  insert into resultats (test, ok, detail) values ('Effacement de A : la réponse de B reste', n = 1, n || ' ligne(s)');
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

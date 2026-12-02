-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0031 (exceptions sur les contrôles d'un match)
-- À exécuter APRÈS la migration 0031. Faux comptes seulement (@test.invalid), fausse saison, faux matchs,
-- fausses lignes de captures (aucun vrai fichier). Tout est annulé à la fin.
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
   where s.nspname = 'public' and p.proname in ('poser_exception_match', 'retirer_exception_match');
  insert into resultats (test, ok, detail) values ('2 fonctions ajoutées', n = 2, n || ' fonction(s)');
  insert into resultats (test, ok, detail) values ('Table protégée (RLS active)',
    (select relrowsecurity from pg_class where oid = 'public.matchs_exceptions'::regclass), 'rowsecurity');
  insert into resultats (test, ok, detail) values ('Visiteur : ni table ni fonctions',
    not has_table_privilege('anon', 'public.matchs_exceptions', 'select')
    and not has_function_privilege('anon', 'public.poser_exception_match(bigint, text, text)', 'execute')
    and not has_function_privilege('anon', 'public.retirer_exception_match(bigint, text)', 'execute'), 'droits du rôle anon');
  insert into resultats (test, ok, detail) values ('Membre : aucune écriture directe dans la table',
    not has_table_privilege('authenticated', 'public.matchs_exceptions', 'insert')
    and not has_table_privilege('authenticated', 'public.matchs_exceptions', 'delete'), 'droits du rôle authenticated');
  insert into resultats (test, ok, detail) values ('Rôle serveur : droits accordés',
    has_table_privilege('service_role', 'public.matchs_exceptions', 'select'), 'service_role');
end $$;

-- ---------- Faux comptes, fausse saison, faux matchs et captures ----------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000031d1', 'faux.31k@test.invalid'),
  ('00000000-0000-4000-8000-0000000031a1', 'faux.31a@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000031d1');
do $$
declare s bigint; ml bigint; mk bigint; mv bigint; cr bigint; mb bigint;
begin
  insert into public.saisons (nom, debut, fin) values ('Saison test 0031', current_date - 10, current_date + 60) returning id into s;
  insert into public.membres (nom_gamer) values ('Faux 31') returning id into mb;
  insert into public.creneaux (saison_id, organisateur_id, resp_haavk_id, resp_gti_id, debut, statut)
    values (s, mb, mb, mb, now() - interval '3 hours', 'annonce') returning id into cr;
  -- Match libre : fin à « début », capture envoyée 35 min après (cas du jeu qui affiche l'heure de début).
  insert into public.matchs (saison_id, type, statut, creneau_id, fin) values (s, 'libre', 'brouillon', cr, now() - interval '2 hours') returning id into ml;
  insert into public.matchs (saison_id, type, statut, fin) values (s, 'katana', 'brouillon', now() - interval '2 hours') returning id into mk;
  insert into public.matchs (saison_id, type, statut, fin, valide_le) values (s, 'katana', 'valide', now() - interval '5 hours', now()) returning id into mv;
  insert into ids values ('ML', ml), ('MK', mk), ('MV', mv), ('CR', cr);
  insert into public.captures (match_id, chemin, envoyee_le) values (ml, 'test0031/' || ml || '/a.jpg', now() - interval '2 hours' + interval '35 minutes');
  insert into public.match_lignes (match_id, rang, faction, pseudo) values (ml, 1, 'HAAVK', 'Faux31');
end $$;

-- ---------- 2. Membre non administrateur : refusé ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000031a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000031a1', true);
set local role authenticated;
do $$
declare n int;
begin
  begin perform public.poser_exception_match((select id from ids where nom = 'MK'), 'delai', 'essai');
    insert into resultats (test, ok, detail) values ('Membre : pose refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : pose refusée', sqlerrm like '%administrateur%', sqlerrm); end;
  begin perform public.retirer_exception_match((select id from ids where nom = 'MK'), 'delai');
    insert into resultats (test, ok, detail) values ('Membre : retrait refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : retrait refusé', sqlerrm like '%administrateur%', sqlerrm); end;
end $$;
reset role;

-- ---------- 3. Administrateur : pose, remplacement, refus ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000031d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000031d1', true);
set local role authenticated;
do $$
declare mk bigint := (select id from ids where nom = 'MK'); mv bigint := (select id from ids where nom = 'MV'); n int; t text;
begin
  perform public.poser_exception_match(mk, 'delai', '  Le jeu affiche l''heure de début  ');
  select motif into t from public.matchs_exceptions where match_id = mk and critere = 'delai';
  insert into resultats (test, ok, detail) values ('Pose : motif enregistré (espaces retirés)', t = 'Le jeu affiche l''heure de début', coalesce(t, 'rien'));
  perform public.poser_exception_match(mk, 'delai', 'Motif corrigé');
  select count(*), max(motif) into n, t from public.matchs_exceptions where match_id = mk;
  insert into resultats (test, ok, detail) values ('Deuxième pose : motif remplacé, pas de doublon', n = 1 and t = 'Motif corrigé', n || ' ligne(s), ' || t);
  select count(*) into n from public.journal where objet = 'M-' || mk and decision = 'Exception accordée : delai';
  insert into resultats (test, ok, detail) values ('Journal : 2 poses notées', n = 2, n || ' ligne(s)');
  begin perform public.poser_exception_match(mk, 'stats', '   ');
    insert into resultats (test, ok, detail) values ('Motif vide : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Motif vide : refusé', sqlerrm like '%motif est obligatoire%', sqlerrm); end;
  begin perform public.poser_exception_match(mk, 'fin', 'x');
    insert into resultats (test, ok, detail) values ('Heure de fin : refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Heure de fin : refusée', sqlerrm like '%heure de fin%', sqlerrm); end;
  begin perform public.poser_exception_match(mk, 'ecart', 'x');
    insert into resultats (test, ok, detail) values ('Écart des factions : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Écart des factions : refusé', sqlerrm like '%écart%', sqlerrm); end;
  begin perform public.poser_exception_match(mk, 'Délai; drop', 'x');
    insert into resultats (test, ok, detail) values ('Critère mal formé : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Critère mal formé : refusé', sqlerrm like '%inconnu%', sqlerrm); end;
  begin perform public.poser_exception_match(mv, 'delai', 'x');
    insert into resultats (test, ok, detail) values ('Match validé : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Match validé : refusé', sqlerrm like '%brouillon%', sqlerrm); end;
  begin perform public.poser_exception_match(-1, 'delai', 'x');
    insert into resultats (test, ok, detail) values ('Match inconnu : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Match inconnu : refusé', sqlerrm like '%introuvable%', sqlerrm); end;
  -- Retrait
  perform public.retirer_exception_match(mk, 'delai');
  select count(*) into n from public.matchs_exceptions where match_id = mk;
  insert into resultats (test, ok, detail) values ('Retrait : exception supprimée', n = 0, n || ' ligne(s)');
  select count(*) into n from public.journal where objet = 'M-' || mk and decision = 'Exception annulée : delai' and motif = 'Motif corrigé';
  insert into resultats (test, ok, detail) values ('Journal : retrait noté avec l''ancien motif', n = 1, n || ' ligne(s)');
  begin perform public.retirer_exception_match(mk, 'delai');
    insert into resultats (test, ok, detail) values ('Retrait sans exception : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Retrait sans exception : refusé', sqlerrm like '%Aucune exception%', sqlerrm); end;
  select count(*) into n from public.matchs_exceptions;
  insert into resultats (test, ok, detail) values ('Administrateur : lecture de la table possible', n >= 0, n || ' ligne(s)');
end $$;
reset role;

-- ---------- 4. Membre : ne voit pas les exceptions ----------
insert into public.matchs_exceptions (match_id, critere, motif) values ((select id from ids where nom = 'MK'), 'stats', 'secret');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000031a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000031a1', true);
set local role authenticated;
do $$
declare n int;
begin
  select count(*) into n from public.matchs_exceptions;
  insert into resultats (test, ok, detail) values ('Membre : aucune exception visible', n = 0, n || ' ligne(s) vue(s)');
end $$;
reset role;

-- ---------- 5. decider_match : match libre avec capture en retard ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000031d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000031d1', true);
set local role authenticated;
do $$
declare ml bigint := (select id from ids where nom = 'ML'); st text; n int;
begin
  -- Sans exception : la capture en retard est refusée, la validation échoue.
  begin perform public.decider_match(ml, 'valider', null);
    insert into resultats (test, ok, detail) values ('Sans exception : validation refusée (capture en retard)', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Sans exception : validation refusée (capture en retard)', sqlerrm like '%hors délai%', sqlerrm); end;
  -- (l'erreur a annulé ce que la fonction avait fait : la capture est toujours « reçue »)
  select statut into st from public.captures where match_id = ml;
  insert into resultats (test, ok, detail) values ('Après l''échec : capture toujours reçue', st = 'recue', st);
  -- Avec l'exception « delai » : validation acceptée, capture retenue.
  perform public.poser_exception_match(ml, 'delai', 'Le jeu affiche l''heure de début');
  perform public.decider_match(ml, 'valider', null);
  select statut into st from public.matchs where id = ml;
  insert into resultats (test, ok, detail) values ('Avec l''exception « delai » : match validé', st = 'valide', st);
  select statut into st from public.captures where match_id = ml;
  insert into resultats (test, ok, detail) values ('Avec l''exception « delai » : capture retenue', st = 'retenue', st);
  -- Match validé : l'exception ne se retire plus.
  begin perform public.retirer_exception_match(ml, 'delai');
    insert into resultats (test, ok, detail) values ('Match validé : retrait refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Match validé : retrait refusé', sqlerrm like '%brouillon%', sqlerrm); end;
end $$;
reset role;

-- ---------- 6. decider_match : créneau annulé ----------
do $$
declare ml bigint := (select id from ids where nom = 'ML');
begin
  update public.matchs set statut = 'brouillon', valide_le = null where id = ml;
  update public.captures set statut = 'recue' where match_id = ml;
  update public.creneaux set statut = 'annule' where id = (select id from ids where nom = 'CR');
end $$;
set local role authenticated;
do $$
declare ml bigint := (select id from ids where nom = 'ML'); st text;
begin
  begin perform public.decider_match(ml, 'valider', null);
    insert into resultats (test, ok, detail) values ('Créneau annulé sans exception : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Créneau annulé sans exception : refusé', sqlerrm like '%créneau%annulé%', sqlerrm); end;
  perform public.poser_exception_match(ml, 'creneau', 'Créneau annulé par erreur');
  perform public.decider_match(ml, 'valider', null);
  select statut into st from public.matchs where id = ml;
  insert into resultats (test, ok, detail) values ('Créneau annulé avec l''exception « creneau » : validé', st = 'valide', st);
end $$;
reset role;

-- ---------- 7. Suppression d'un match : ses exceptions partent avec lui ----------
do $$
declare mk bigint := (select id from ids where nom = 'MK'); n int;
begin
  delete from public.matchs where id = mk;
  select count(*) into n from public.matchs_exceptions where match_id = mk;
  insert into resultats (test, ok, detail) values ('Match supprimé : exceptions supprimées', n = 0, n || ' ligne(s)');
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

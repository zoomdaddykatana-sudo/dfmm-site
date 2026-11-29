-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0023 (pseudos vérifiés avant la publication)
-- À exécuter APRÈS la migration 0023. Faux membres seulement (anciens matricules fictifs 99231 et 99232,
-- adresses @test.invalid, UID 99230xx). Aucun appel réel à volsever (résultats simulés). Tout est annulé à la fin.
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000023a0', 'faux.admin23@test.invalid'),
  ('00000000-0000-4000-8000-0000000023a1', 'faux.23a@test.invalid'),
  ('00000000-0000-4000-8000-0000000023b1', 'faux.23b@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000023a0');
insert into public.matricules_anciens (matricule, nom_gamer, date_approbation) values (99231, 'Faux 23A', '2026-11-18'), (99232, 'Faux 23B', '2026-11-18');

set local role service_role;
do $$ begin
  insert into ids select 'A', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000023a1','nom_gamer','Faux 23A','email','23a@test.invalid','facebook','facebook.com/faux23a','pseudo','Vingt3 A','uid','9923001','empreinte_email','e23a','empreinte_facebook','f23a','residence','Madagascar','comprend_mg',true,'parle_mg',true));
  insert into ids select 'B', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000023b1','nom_gamer','Faux 23B','email','23b@test.invalid','facebook','facebook.com/faux23b','pseudo','Vingt3 B','uid','9923002','empreinte_email','e23b','empreinte_facebook','f23b','residence','Madagascar','comprend_mg',true,'parle_mg',true));
end $$;
reset role;

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000023a0"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000023a0', true);
set local role authenticated;
do $$ begin
  perform public.decider_inscription((select id from ids where nom = 'A'), 'approuver', null, 99231);
  perform public.decider_inscription((select id from ids where nom = 'B'), 'approuver', null, 99232);
end $$;
reset role;
insert into ids select 'cA', id from public.comptes_jeu where membre_id = (select id from ids where nom = 'A');
insert into ids select 'cB', id from public.comptes_jeu where membre_id = (select id from ids where nom = 'B');

-- ---------- 1. Rôle serveur au nom de Katana ----------
set local role service_role;
do $$
declare v jsonb; a bigint := (select id from ids where nom = 'cA'); b bigint := (select id from ids where nom = 'cB');
        c public.comptes_jeu%rowtype; n int; h text; f timestamptz; mA bigint := (select id from ids where nom = 'A');
begin
  begin perform public.noter_pseudo_classement('00000000-0000-4000-8000-0000000023a1', a, 'trouve', 'X');
    insert into resultats (test, ok, detail) values ('Réservé à Katana', false, 'permis');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Réservé à Katana', true, sqlerrm); end;

  begin perform public.noter_pseudo_classement('00000000-0000-4000-8000-0000000023a0', a, 'bizarre', null);
    insert into resultats (test, ok, detail) values ('Résultat inconnu refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Résultat inconnu refusé', true, sqlerrm); end;

  -- Pseudo identique : rien ne change, vérification notée au journal, pas de notification
  v := public.noter_pseudo_classement('00000000-0000-4000-8000-0000000023a0', a, 'trouve', 'Vingt3 A');
  select count(*) into n from public.pseudos_historique where compte_id = a;
  insert into resultats (test, ok, detail) values ('Pseudo identique : inchangé, historique intact',
    (v->>'change')::boolean = false and v->>'apres' = 'Vingt3 A' and n = 1, v::text || ' / ' || n);
  select count(*) into n from public.notifications where membre_id = mA and texte like '%pseudo est mis à jour%';
  insert into resultats (test, ok, detail) values ('Pseudo identique : aucune notification', n = 0, n || ' notification(s)');

  -- Pseudo différent : remplace l'actuel, ancien gardé avec sa date de fin, journal, notification
  v := public.noter_pseudo_classement('00000000-0000-4000-8000-0000000023a0', a, 'trouve', '£S亗怪獣°3亗');
  select * into c from public.comptes_jeu where id = a;
  select pseudo into h from public.pseudos_historique where compte_id = a and fin is null;
  select fin into f from public.pseudos_historique where compte_id = a and pseudo = 'Vingt3 A';
  insert into resultats (test, ok, detail) values ('Pseudo différent : remplace l''actuel (caractères gardés tels quels)',
    (v->>'change')::boolean and v->>'avant' = 'Vingt3 A' and v->>'apres' = '£S亗怪獣°3亗' and c.pseudo = '£S亗怪獣°3亗' and h = '£S亗怪獣°3亗', v::text);
  insert into resultats (test, ok, detail) values ('Ancien pseudo gardé dans l''historique, fermé à la date du changement', f is not null, coalesce(f::text, 'null'));
  select count(*) into n from public.journal where type = 'Pseudo' and objet = 'DFMM-99231' and motif = 'Vérification avant la publication d''un classement';
  insert into resultats (test, ok, detail) values ('Les 2 vérifications notées au journal', n = 2, n || ' ligne(s)');
  select count(*) into n from public.notifications where membre_id = mA and texte like '%pseudo est mis à jour%£S亗怪獣°3亗%';
  insert into resultats (test, ok, detail) values ('Joueur averti par une notification', n = 1, n || ' notification(s)');

  -- volsever muet : rien ne change, rien au journal
  v := public.noter_pseudo_classement('00000000-0000-4000-8000-0000000023a0', b, 'quota', null);
  select pseudo into h from public.comptes_jeu where id = b;
  select count(*) into n from public.journal where objet = 'DFMM-99232' and type = 'Pseudo';
  insert into resultats (test, ok, detail) values ('volsever muet : pseudo inchangé, rien au journal',
    (v->>'change')::boolean = false and v->>'resultat' = 'quota' and h = 'Vingt3 B' and n = 0, v::text);

  begin perform public.noter_pseudo_classement('00000000-0000-4000-8000-0000000023a0', -1, 'trouve', 'X');
    insert into resultats (test, ok, detail) values ('Compte inconnu refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Compte inconnu refusé', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 2. Droits : refusée aux visiteurs et aux connectés ----------
insert into resultats (test, ok, detail) values
  ('Refusée aux visiteurs', not has_function_privilege('anon', 'public.noter_pseudo_classement(uuid, bigint, text, text)', 'execute'), ''),
  ('Refusée aux connectés', not has_function_privilege('authenticated', 'public.noter_pseudo_classement(uuid, bigint, text, text)', 'execute'), ''),
  ('Permise au serveur', has_function_privilege('service_role', 'public.noter_pseudo_classement(uuid, bigint, text, text)', 'execute'), '');

-- ---------- Résultat (tout est annulé) ----------
do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

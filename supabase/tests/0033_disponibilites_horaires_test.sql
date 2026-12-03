-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0033 (nouveaux horaires du sondage des disponibilités)
-- À exécuter APRÈS la migration 0033. Faux comptes seulement (@test.invalid), faux membres sans matricule
-- (le compteur des matricules n'est pas touché). Tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- ---------- 1. Fonction et droits inchangés ----------
do $$
begin
  insert into resultats (test, ok, detail) values ('Fonction enregistrer_disponibilites présente (mêmes paramètres)',
    to_regprocedure('public.enregistrer_disponibilites(jsonb, text[], text, text)') is not null, 'signature');
  insert into resultats (test, ok, detail) values ('Droits inchangés : membre oui, visiteur non',
    has_function_privilege('authenticated', 'public.enregistrer_disponibilites(jsonb, text[], text, text)', 'execute')
    and not has_function_privilege('anon', 'public.enregistrer_disponibilites(jsonb, text[], text, text)', 'execute'), 'execute');
end $$;

-- ---------- Faux comptes : A actif ; O actif avec une ancienne réponse (anciens horaires) ----------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000033a1', 'faux.33a@test.invalid'),
  ('00000000-0000-4000-8000-0000000033b1', 'faux.33o@test.invalid');
do $$
declare x bigint;
begin
  insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000033a1', 'Faux 33A', 'actif') returning id into x; insert into ids values ('A', x);
  insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000033b1', 'Faux 33O', 'actif') returning id into x; insert into ids values ('O', x);
  -- Réponse enregistrée avant la migration 0033 (anciens créneaux), écrite directement comme le faisait la 0032.
  insert into public.disponibilites (membre_id, cases, obstacles, preavis)
    values (x, '[{"jour":"sam","creneau":"14-16","niveau":"ideal"},{"jour":"sam","creneau":"17-19","niveau":"possible"},{"jour":"dim","creneau":"21-23","niveau":"ideal"}]', array['horaires'], 'veille');
end $$;

-- ---------- 2. Membre A : nouveaux créneaux acceptés, anciens refusés ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000033a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000033a1', true);
set local role authenticated;
do $$
declare d record; ok boolean; msg text; cr text;
begin
  perform public.enregistrer_disponibilites('[{"jour":"lun","creneau":"12-14","niveau":"possible"},{"jour":"mar","creneau":"14-16","niveau":"ideal"},{"jour":"mer","creneau":"16-18","niveau":"ideal"},{"jour":"sam","creneau":"18-20","niveau":"possible"},{"jour":"dim","creneau":"20-22","niveau":"ideal"}]',
                                            array['connexion'], 'veille', null);
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('Les 5 nouveaux créneaux (12-14, 14-16, 16-18, 18-20, 20-22) sont acceptés',
    jsonb_array_length(d.cases) = 5 and d.cases -> 2 ->> 'creneau' = '16-18' and d.cases -> 3 ->> 'creneau' = '18-20' and d.cases -> 4 ->> 'creneau' = '20-22', d.cases::text);
  foreach cr in array array['17-19', '19-21', '21-23', '22-24', '16-17'] loop
    begin
      perform public.enregistrer_disponibilites(('[{"jour":"lun","creneau":"' || cr || '","niveau":"possible"}]')::jsonb, '{}', null, null); ok := false; msg := 'accepté';
    exception when others then ok := sqlerrm like '%Case de la grille inconnue%'; msg := sqlerrm; end;
    insert into resultats (test, ok, detail) values ('Créneau ' || cr || ' refusé', ok, msg);
  end loop;
  insert into resultats (test, ok, detail) values ('Après les refus, la réponse de A n''a pas changé',
    (select jsonb_array_length(cases) from public.disponibilites) = 5, (select cases::text from public.disponibilites));
  -- Contrôles de la 0032 toujours là
  begin perform public.enregistrer_disponibilites('[{"jour":"lun","creneau":"16-18","niveau":"possible"},{"jour":"lun","creneau":"16-18","niveau":"ideal"}]', '{}', null, null); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%en double%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Case en double toujours refusée', ok, msg);
  begin perform public.enregistrer_disponibilites('[]', '{}', null, null); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%Coche au moins une case%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Grille vide toujours refusée', ok, msg);
end $$;
reset role;

-- ---------- 3. Membre O : son ancienne réponse est gardée telle quelle, puis remplacée quand il enregistre ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000033b1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000033b1', true);
set local role authenticated;
do $$
declare e jsonb; d record;
begin
  e := public.mes_disponibilites();
  insert into resultats (test, ok, detail) values ('Ancienne réponse gardée telle quelle (3 cases, dont 17-19 et 21-23)',
    e ->> 'etat' = 'rempli' and jsonb_array_length(e -> 'ligne' -> 'cases') = 3 and (e -> 'ligne' -> 'cases') @> '[{"creneau":"17-19"},{"creneau":"21-23"}]', left(e::text, 250));
  perform public.enregistrer_disponibilites('[{"jour":"sam","creneau":"14-16","niveau":"ideal"},{"jour":"sam","creneau":"16-18","niveau":"possible"}]', array['horaires'], 'veille', null);
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('O enregistre de nouveau : la nouvelle réponse remplace l''ancienne',
    d.cases = '[{"jour":"sam","creneau":"14-16","niveau":"ideal"},{"jour":"sam","creneau":"16-18","niveau":"possible"}]'::jsonb, d.cases::text);
end $$;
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

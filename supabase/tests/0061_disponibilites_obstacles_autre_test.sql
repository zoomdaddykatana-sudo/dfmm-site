-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0061 (réponse libre à la question 2 du sondage des disponibilités)
-- À exécuter APRÈS la migration 0061. Faux compte seulement (@test.invalid), faux membre sans matricule.
-- Tout est annulé à la fin. Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;

do $$
begin
  insert into resultats (test, ok, detail) values ('Nouvelle signature présente, ancienne retirée',
    to_regprocedure('public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text, text)') is not null
    and to_regprocedure('public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text)') is null, 'signature');
  insert into resultats (test, ok, detail) values ('Droits : membre oui, visiteur non',
    has_function_privilege('authenticated', 'public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text, text)', 'execute')
    and not has_function_privilege('anon', 'public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text, text)', 'execute'), 'execute');
end $$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000061a1', 'faux.61a@test.invalid');
insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000061a1', 'Faux 61A', 'actif');

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000061a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000061a1', true);
set local role authenticated;
do $$
declare d record; e jsonb; ok boolean; msg text; g constant jsonb := '[{"jour":"sam","creneau":"14-16","niveau":"ideal"}]';
begin
  perform public.enregistrer_disponibilites(g, array['autre'], null, null, array['veille'], 'Une semaine avant', '  Mon travail le soir  ');
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('Réponse libre de la question 2 gardée sans espaces autour',
    d.obstacles_autre = 'Mon travail le soir' and d.obstacles = array['autre'], coalesce(d.obstacles_autre, 'null'));
  insert into resultats (test, ok, detail) values ('Question 3 inchangée (liste et réponse libre)',
    d.preavis_choix = array['veille'] and d.preavis_autre = 'Une semaine avant', d.preavis_choix::text);
  e := public.mes_disponibilites();
  insert into resultats (test, ok, detail) values ('mes_disponibilites renvoie la réponse libre de la question 2',
    e -> 'ligne' ->> 'obstacles_autre' = 'Mon travail le soir', left(e::text, 300));
  -- Appel sans le nouveau paramètre (site d'avant) : la réponse libre est effacée, rien n'est refusé
  perform public.enregistrer_disponibilites(g, array['horaires'], null, null, array['veille'], null);
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('Appel sans le nouveau paramètre accepté',
    d.obstacles = array['horaires'] and d.obstacles_autre is null, coalesce(d.obstacles_autre, 'null'));
  begin perform public.enregistrer_disponibilites(g, '{}', null, null, '{}', null, repeat('x', 101)); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%question 2 trop longue%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Réponse libre de 101 caractères refusée', ok, msg);
  insert into resultats (test, ok, detail) values ('Après le refus, la réponse n''a pas changé',
    (select obstacles from public.disponibilites) = array['horaires'], (select obstacles::text from public.disponibilites));
end $$;
reset role;

do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

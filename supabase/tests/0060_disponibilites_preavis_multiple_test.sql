-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0060 (délai de prévenance à choix multiple et réponse libre)
-- À exécuter APRÈS la migration 0060. Faux comptes seulement (@test.invalid), faux membres sans matricule.
-- Tout est annulé à la fin. Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;

do $$
begin
  insert into resultats (test, ok, detail) values ('Nouvelle signature présente, ancienne retirée',
    to_regprocedure('public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text)') is not null
    and to_regprocedure('public.enregistrer_disponibilites(jsonb, text[], text, text)') is null, 'signature');
  insert into resultats (test, ok, detail) values ('Droits : membre oui, visiteur non',
    has_function_privilege('authenticated', 'public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text)', 'execute')
    and not has_function_privilege('anon', 'public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text)', 'execute'), 'execute');
end $$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000060a1', 'faux.60a@test.invalid');
insert into public.membres (user_id, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000060a1', 'Faux 60A', 'actif');

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000060a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000060a1', true);
set local role authenticated;
do $$
declare d record; e jsonb; ok boolean; msg text; g constant jsonb := '[{"jour":"sam","creneau":"14-16","niveau":"ideal"}]';
begin
  -- Plusieurs délais, dans le désordre et en double, avec une réponse libre
  perform public.enregistrer_disponibilites(g, '{}', null, null, array['2_3_jours', 'jour_meme', '2_3_jours'], '  Une semaine avant  ');
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('Plusieurs délais gardés, sans doublon, du plus court au plus long',
    d.preavis_choix = array['jour_meme', '2_3_jours'], d.preavis_choix::text);
  insert into resultats (test, ok, detail) values ('Ancienne colonne = délai le plus court', d.preavis = 'jour_meme', coalesce(d.preavis, 'null'));
  insert into resultats (test, ok, detail) values ('Réponse libre gardée sans espaces autour', d.preavis_autre = 'Une semaine avant', coalesce(d.preavis_autre, 'null'));
  e := public.mes_disponibilites();
  insert into resultats (test, ok, detail) values ('mes_disponibilites renvoie la liste et la réponse libre',
    e -> 'ligne' -> 'preavis_choix' = '["jour_meme","2_3_jours"]'::jsonb and e -> 'ligne' ->> 'preavis_autre' = 'Une semaine avant', left(e::text, 300));
  -- Réponse libre seule
  perform public.enregistrer_disponibilites(g, '{}', null, null, '{}', 'Ça dépend');
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('Réponse libre seule acceptée (aucune case cochée)',
    d.preavis_choix = '{}' and d.preavis is null and d.preavis_autre = 'Ça dépend', d.preavis_choix::text);
  -- Ancien site : délai unique
  perform public.enregistrer_disponibilites(g, '{}', 'veille', null);
  select * into d from public.disponibilites;
  insert into resultats (test, ok, detail) values ('Appel de l''ancien site (délai unique) accepté',
    d.preavis_choix = array['veille'] and d.preavis = 'veille' and d.preavis_autre is null, d.preavis_choix::text);
  -- Refus
  begin perform public.enregistrer_disponibilites(g, '{}', null, null, array['semaine'], null); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%question 3%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Délai inconnu refusé', ok, msg);
  begin perform public.enregistrer_disponibilites(g, '{}', null, null, '{}', repeat('x', 101)); ok := false; msg := 'accepté';
  exception when others then ok := sqlerrm like '%100 caractères%'; msg := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Réponse libre de 101 caractères refusée', ok, msg);
  insert into resultats (test, ok, detail) values ('Après les refus, la réponse n''a pas changé',
    (select preavis_choix from public.disponibilites) = array['veille'], (select preavis_choix::text from public.disponibilites));
end $$;
reset role;

-- Reprise des anciennes réponses (comme l'a fait l'update de la migration)
do $$
declare x bigint;
begin
  select id into x from public.membres where user_id = '00000000-0000-4000-8000-0000000060a1';
  update public.disponibilites set preavis_choix = array[preavis] where membre_id = x and preavis is not null;
  insert into resultats (test, ok, detail) values ('Reprise : un délai unique devient une liste d''un élément',
    (select preavis_choix from public.disponibilites where membre_id = x) = array['veille'], 'reprise');
end $$;

do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

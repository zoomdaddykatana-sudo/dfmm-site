-- =====================================================================
-- DFMM · Test de la migration 0081 (équipe nationale : publication manche par manche)
-- À exécuter APRÈS la migration 0081. Faux comptes seulement (@test.invalid), faux matricule 99810,
-- faux pseudos « Faux81… ». Tout est annulé à la fin (message rouge voulu « FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

do $$
begin
  insert into resultats (test, ok, detail) values ('Droits : seul un connecté (administrateur) peut cocher une manche',
    not has_function_privilege('anon', 'public.equipe_publier_manche(bigint, integer, boolean)', 'execute')
    and has_function_privilege('authenticated', 'public.equipe_publier_manche(bigint, integer, boolean)', 'execute'), 'droits');
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000081a1', 'faux.81a@test.invalid'),
  ('00000000-0000-4000-8000-0000000081f1', 'faux.81k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000081f1');
do $$
declare x bigint;
begin
  insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000081a1', 99810, 'Faux 81A', 'actif');
  insert into public.equipe_matchs (type, adversaire, format, debut, manches) values ('scrim', 'Faux81 adversaire', 'Best of 3',
    clock_timestamp() - interval '1 day', '[]') returning id into x;
  insert into ids values ('M', x);
end $$;

-- ---------- Katana : 3 manches, la 2e avec un étranger, gardée hors du public ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000081f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000081f1', true);
set local role authenticated;
do $$
declare m bigint := (select id from ids where nom = 'M'); ok boolean := false; a jsonb;
begin
  perform public.equipe_enregistrer_manche(m, 1, '{"carte":"Cyclone","faction":"GTI","resultat":"victoire","lignes":[{"pseudo":"Faux81Zébu","score":100}]}');
  perform public.equipe_enregistrer_manche(m, 2, '{"carte":"Craqué","faction":"HAAVK","resultat":"defaite","lignes":[{"pseudo":"Faux81Zébu","score":50},{"pseudo":"Faux81Étranger","score":70}]}');
  perform public.equipe_enregistrer_manche(m, 3, '{"carte":"Ascension","faction":"GTI","resultat":"victoire","lignes":[{"pseudo":"Faux81Zébu","score":90}]}');
  insert into resultats (test, ok, detail) values ('Nouvelle manche cochée par défaut',
    (select bool_and(publiee) from public.equipe_resultats where match_id = m), 'défaut');
  perform public.equipe_affiche_manche(m, 2, 'equipe-m81-2-abc.jpg');
  perform public.equipe_publier_manche(m, 2, false);
  -- Réenregistrer la manche ne la recoche pas.
  perform public.equipe_enregistrer_manche(m, 2, '{"carte":"Craqué","faction":"HAAVK","resultat":"defaite","lignes":[{"pseudo":"Faux81Zébu","score":50},{"pseudo":"Faux81Étranger","score":70}]}');
  insert into resultats (test, ok, detail) values ('Manche 2 décochée, et le reste après un nouvel enregistrement',
    not (select publiee from public.equipe_resultats where match_id = m and manche = 2), 'décochée');
  begin perform public.equipe_publier_manche(m, 7, false); exception when others then ok := sqlerrm like '%introuvable%'; end;
  insert into resultats (test, ok, detail) values ('Manche inconnue refusée', ok, 'refus');
  select x into a from jsonb_array_elements(public.equipe_admin() -> 'rencontres') x where (x ->> 'match_id')::bigint = m;
  insert into resultats (test, ok, detail) values ('Katana : voit les 3 manches, la case de chacune et toutes les lignes',
    jsonb_array_length(a -> 'manches') = 3 and a #>> '{manches,1,publiee}' = 'false' and jsonb_array_length(a -> 'lignes') = 4, left(a::text, 200));
  insert into resultats (test, ok, detail) values ('Journal : manche gardée hors du public notée',
    exists (select 1 from public.journal where objet = 'Match n° ' || m and decision = 'Manche 2 gardée hors du public'), 'journal');
  perform public.equipe_publier_resultats(m, true);
end $$;
reset role;

-- ---------- Membre ordinaire : ne peut pas cocher ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000081a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000081a1', true);
set local role authenticated;
do $$
declare ok boolean := false;
begin
  begin perform public.equipe_publier_manche((select id from ids where nom = 'M'), 2, true);
  exception when others then ok := sqlerrm like '%administrateur%'; end;
  insert into resultats (test, ok, detail) values ('Membre : ne peut pas cocher une manche', ok, 'refus');
end $$;
reset role;

-- ---------- Visiteur : la manche 2 n'apparaît nulle part ----------
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$
declare p jsonb := public.equipe_publique(); r jsonb; v jsonb := public.equipe_derniere_victoire();
begin
  select x -> 'rencontre' into r from jsonb_array_elements(p -> 'matchs') x where (x ->> 'id')::bigint = (select id from ids where nom = 'M');
  insert into resultats (test, ok, detail) values ('Visiteur : « Victoire » et total sur les 3 manches (2 gagnées, 1 non publiée)',
    r ->> 'resultat' = 'victoire' and (r #>> '{bilan,jouees}')::int = 3 and (r #>> '{bilan,victoires}')::int = 2
    and (r #>> '{bilan,defaites}')::int = 1 and (r #>> '{bilan,cachees}')::int = 1, coalesce(r ->> 'bilan', 'null'));
  insert into resultats (test, ok, detail) values ('Visiteur : manches 1 et 3 seulement, ni la carte, ni l''affiche, ni les lignes de la 2e',
    jsonb_array_length(r -> 'manches') = 2 and r::text not like '%Craqué%' and r::text not like '%equipe-m81-2%'
    and r::text not like '%Faux81Étranger%' and jsonb_array_length(r -> 'lignes') = 2 and r::text not like '%publiee%', left(coalesce(r::text, 'null'), 200));
  insert into resultats (test, ok, detail) values ('Visiteur : l''étranger n''est pas dans la liste des invités',
    p::text not like '%Faux81Étranger%', 'invités');
  insert into resultats (test, ok, detail) values ('Accueil : dernière victoire avec les manches 1 et 3 seulement',
    jsonb_array_length(v -> 'manches') = 2 and v::text not like '%Craqué%', coalesce(v::text, 'null'));
end $$;
reset role;

-- ---------- Katana : la recocher la rend publique ; tout décocher empêche de publier ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000081f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000081f1', true);
set local role authenticated;
do $$
declare m bigint := (select id from ids where nom = 'M'); ok boolean := false;
begin
  perform public.equipe_publier_manche(m, 2, true);
  insert into resultats (test, ok, detail) values ('Manche 2 recochée : publique (étranger compris)',
    (select x -> 'rencontre' from jsonb_array_elements(public.equipe_publique() -> 'matchs') x where (x ->> 'id')::bigint = m)::text like '%Faux81Étranger%', 'recochée');
  perform public.equipe_publier_resultats(m, false);
  perform public.equipe_publier_manche(m, 1, false); perform public.equipe_publier_manche(m, 2, false); perform public.equipe_publier_manche(m, 3, false);
  begin perform public.equipe_publier_resultats(m, true); exception when others then ok := sqlerrm like '%Coche au moins une manche%'; end;
  insert into resultats (test, ok, detail) values ('Aucune manche cochée : publication refusée', ok, 'refus');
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

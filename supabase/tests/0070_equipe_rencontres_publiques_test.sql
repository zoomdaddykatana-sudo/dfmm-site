-- =====================================================================
-- DFMM · Test de la migration 0070 (équipe nationale : affiches des manches, dernière victoire de l'accueil)
-- À exécuter APRÈS la migration 0070. Faux comptes seulement (@test.invalid), faux matricule 99700,
-- faux pseudos « Faux70… ». Tout est annulé à la fin (message rouge voulu « FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

do $$
begin
  insert into resultats (test, ok, detail) values ('Réglage « equipe_victoire_jours » à 14, minimum 0',
    exists (select 1 from public.parametres where cle = 'equipe_victoire_jours' and valeur #>> '{}' = '14' and minimum = 0), 'réglage');
  insert into resultats (test, ok, detail) values ('Droits : visiteur lit la dernière victoire, pas l''affiche ni le détail admin',
    has_function_privilege('anon', 'public.equipe_derniere_victoire()', 'execute')
    and not has_function_privilege('anon', 'public.equipe_affiche_manche(bigint, integer, text)', 'execute')
    and not has_function_privilege('anon', 'public.equipe_rencontre_json(bigint, boolean)', 'execute')
    and not has_function_privilege('authenticated', 'public.equipe_rencontre_json(bigint, boolean)', 'execute'), 'droits');
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000070a1', 'faux.70a@test.invalid'),
  ('00000000-0000-4000-8000-0000000070f1', 'faux.70k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000070f1');
do $$
declare x bigint;
begin
  insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-0000000070a1', 99700, 'Faux 70A', 'actif') returning id into x;
  insert into ids values ('A', x);
  insert into public.equipe_matchs (type, adversaire, format, debut, manches) values ('scrim', 'Faux70 adversaire', 'Best of 3',
    clock_timestamp() - interval '1 day', '[{"n":1,"carte":"Cyclone"},{"n":2,"carte":"Craqué"}]') returning id into x;
  insert into ids values ('M', x);
end $$;

-- ---------- Katana : deux manches gagnées, affiches ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000070f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000070f1', true);
set local role authenticated;
do $$
declare m bigint := (select id from ids where nom = 'M'); v text; ok boolean := false;
begin
  perform public.equipe_enregistrer_manche(m, 1, '{"carte":"Cyclone","faction":"GTI","resultat":"victoire","lignes":[{"pseudo":"Faux70Zébu","score":100}]}');
  perform public.equipe_enregistrer_manche(m, 2, '{"carte":"Craqué","faction":"HAAVK","resultat":"victoire","lignes":[{"pseudo":"Faux70Zébu","score":90}]}');
  perform public.equipe_enregistrer_manche(m, 3, '{"carte":"Ascension","resultat":"non_jouee","lignes":[]}');
  v := public.equipe_affiche_manche(m, 1, 'equipe-m1-1-abc.jpg');
  insert into resultats (test, ok, detail) values ('Première affiche notée : pas d''ancienne à supprimer', v is null, coalesce(v, 'aucune'));
  v := public.equipe_affiche_manche(m, 1, 'equipe-m1-1-def.jpg');
  insert into resultats (test, ok, detail) values ('Affiche refaite : l''ancienne est renvoyée pour être supprimée', v = 'equipe-m1-1-abc.jpg', coalesce(v, '?'));
  begin perform public.equipe_affiche_manche(m, 2, '../profils/x.png'); exception when others then ok := sqlerrm like '%invalide%'; end;
  insert into resultats (test, ok, detail) values ('Nom d''affiche invalide refusé', ok, 'refus');
  ok := false;
  begin perform public.equipe_affiche_manche(m, 7, 'equipe-x.jpg'); exception when others then ok := sqlerrm like '%introuvable%'; end;
  insert into resultats (test, ok, detail) values ('Affiche d''une manche inconnue refusée', ok, 'refus');
  insert into resultats (test, ok, detail) values ('Pas encore publiée : pas de dernière victoire à l''accueil',
    public.equipe_derniere_victoire() is null, 'non publiée');
  perform public.equipe_publier_resultats(m, true);
end $$;
reset role;

-- ---------- Membre ordinaire : ne peut pas poser d'affiche ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000070a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000070a1', true);
set local role authenticated;
do $$
declare ok boolean := false;
begin
  begin perform public.equipe_affiche_manche((select id from ids where nom = 'M'), 2, 'equipe-y.jpg');
  exception when others then ok := sqlerrm like '%administrateur%'; end;
  insert into resultats (test, ok, detail) values ('Membre : ne peut pas poser d''affiche', ok, 'refus');
end $$;
reset role;

-- ---------- Visiteur : dernière victoire et page publique ----------
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$
declare v jsonb := public.equipe_derniere_victoire(); p jsonb; r jsonb;
begin
  insert into resultats (test, ok, detail) values ('Visiteur : dernière victoire, 2 manches jouées (la non jouée exclue), affiche, aucun chiffre',
    (v ->> 'id')::bigint = (select id from ids where nom = 'M') and jsonb_array_length(v -> 'manches') = 2
    and v #>> '{manches,0,affiche}' = 'equipe-m1-1-def.jpg' and v::text not like '%score%' and v::text not like '%faction%', coalesce(v::text, 'null'));
  p := public.equipe_publique();
  select x -> 'rencontre' into r from jsonb_array_elements(p -> 'matchs') x where (x ->> 'id')::bigint = (select id from ids where nom = 'M');
  insert into resultats (test, ok, detail) values ('Visiteur : rencontre publiée avec affiche et chiffres, sans faction',
    r ->> 'resultat' = 'victoire' and r #>> '{manches,0,affiche}' = 'equipe-m1-1-def.jpg' and r::text not like '%faction%'
    and (r #>> '{lignes,0,score}')::int = 100, left(coalesce(r::text, 'null'), 200));
end $$;
reset role;

-- ---------- Durée de la carte de l'accueil ----------
do $$
declare m bigint := (select id from ids where nom = 'M');
begin
  update public.equipe_matchs set resultats_publies_le = clock_timestamp() - interval '15 days' where id = m;
  insert into resultats (test, ok, detail) values ('Après 14 jours : plus de carte à l''accueil', public.equipe_derniere_victoire() is null, 'expirée');
  update public.parametres set valeur = '20' where cle = 'equipe_victoire_jours';
  insert into resultats (test, ok, detail) values ('Durée réglée à 20 jours : la carte revient', public.equipe_derniere_victoire() is not null, 'réglage');
  update public.parametres set valeur = '0' where cle = 'equipe_victoire_jours';
  insert into resultats (test, ok, detail) values ('Durée à 0 : jamais de carte', public.equipe_derniere_victoire() is null, 'zéro');
  update public.parametres set valeur = '14' where cle = 'equipe_victoire_jours';
  update public.equipe_matchs set resultats_publies_le = clock_timestamp() where id = m;
  update public.equipe_resultats set resultat = 'defaite' where match_id = m;
  insert into resultats (test, ok, detail) values ('Défaite : pas de carte « Dernière victoire »', public.equipe_derniere_victoire() is null, 'défaite');
end $$;

do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

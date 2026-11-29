-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0029 (titulaire du compte MVola de DFMM)
-- À exécuter APRÈS la migration 0029. Aucune vraie valeur : faux nom « Titulaire Test 0029 ». Tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;

do $$ begin
  insert into resultats (test, ok, detail) values ('Réglage créé (texte, section Cagnotte)',
    exists (select 1 from public.parametres where cle = 'cagnotte_titulaire_mvola' and type = 'texte' and section = 'Cagnotte'), '');
end $$;
update public.parametres set valeur = '"Titulaire Test 0029"' where cle = 'cagnotte_titulaire_mvola';
do $$ begin
  insert into resultats (test, ok, detail) values ('Changement noté dans l''historique des réglages',
    exists (select 1 from public.parametres_historique where cle = 'cagnotte_titulaire_mvola' and nouvelle_valeur = '"Titulaire Test 0029"'::jsonb), '');
end $$;
do $$ begin
  begin update public.parametres set valeur = '12' where cle = 'cagnotte_titulaire_mvola';
    insert into resultats (test, ok, detail) values ('Valeur non texte refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Valeur non texte refusée', sqlerrm like '%texte attendu%', sqlerrm); end;
end $$;
-- Lisible par un visiteur (le site l'affiche avant toute connexion, comme le numéro MVola de DFMM)
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$ declare v text; begin
  select valeur #>> '{}' into v from public.parametres where cle = 'cagnotte_titulaire_mvola';
  insert into resultats (test, ok, detail) values ('Visiteur : titulaire lisible', v = 'Titulaire Test 0029', coalesce(v, 'illisible'));
  begin update public.parametres set valeur = '"Pirate"' where cle = 'cagnotte_titulaire_mvola';
    insert into resultats (test, ok, detail) values ('Visiteur : modification impossible',
      (select valeur #>> '{}' from public.parametres where cle = 'cagnotte_titulaire_mvola') = 'Titulaire Test 0029', 'aucune ligne modifiée');
  exception when others then insert into resultats (test, ok, detail) values ('Visiteur : modification impossible', true, sqlerrm); end;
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

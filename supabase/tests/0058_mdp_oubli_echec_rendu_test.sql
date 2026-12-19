-- =====================================================================
-- DFMM · Test de la migration 0058 (envoi raté du mot de passe oublié : la demande est rendue)
-- À exécuter APRÈS la migration 0058. Empreintes fictives seulement, aucun e-mail envoyé.
-- Tout est annulé à la fin (message rouge voulu « FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create function pg_temp.emp(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;
delete from prive.mdp_oublis where true;
update public.parametres set valeur = 'true'::jsonb where cle = 'mdp_oubli_actif';

set local role service_role;
insert into resultats (test, ok, detail) select '1re demande : ok', r = 'ok', r from public.reserver_mdp_oubli(pg_temp.emp('a@test.invalid'), pg_temp.emp('ip:1')) r;
insert into resultats (test, ok, detail) select 'Envoi raté : place rendue', r, r::text from public.liberer_mdp_oubli(pg_temp.emp('a@test.invalid')) r;
insert into resultats (test, ok, detail) select 'Nouvel essai permis : ok', r = 'ok', r from public.reserver_mdp_oubli(pg_temp.emp('a@test.invalid'), pg_temp.emp('ip:1')) r;
insert into resultats (test, ok, detail) select 'Après envoi réussi : limite', r = 'limite', r from public.reserver_mdp_oubli(pg_temp.emp('a@test.invalid'), null) r;
insert into resultats (test, ok, detail) select 'Une seule ligne retirée à la fois', count(*) = 1, count(*)::text from prive.mdp_oublis;
insert into resultats (test, ok, detail) select 'Autre adresse : rien à rendre', r = false, r::text from public.liberer_mdp_oubli(pg_temp.emp('b@test.invalid')) r;
reset role;
-- Demande vieille de plus de 15 minutes : jamais rendue.
update prive.mdp_oublis set cree_le = clock_timestamp() - interval '20 minutes' where empreinte = pg_temp.emp('a@test.invalid');
set local role service_role;
insert into resultats (test, ok, detail) select 'Plus de 15 min : pas rendue', r = false, r::text from public.liberer_mdp_oubli(pg_temp.emp('a@test.invalid')) r;
do $$ begin perform public.liberer_mdp_oubli('pas-une-empreinte');
  insert into resultats (test, ok, detail) values ('Empreinte invalide refusée', false, 'acceptée');
exception when others then insert into resultats (test, ok, detail) values ('Empreinte invalide refusée', true, sqlerrm); end $$;
reset role;

set local role anon;
do $$ begin perform public.liberer_mdp_oubli(pg_temp.emp('a@test.invalid'));
  insert into resultats (test, ok, detail) values ('Visiteur : ne rend rien', false, 'permis');
exception when others then insert into resultats (test, ok, detail) values ('Visiteur : ne rend rien', true, sqlerrm); end $$;
reset role;
set local role authenticated;
do $$ begin perform public.liberer_mdp_oubli(pg_temp.emp('a@test.invalid'));
  insert into resultats (test, ok, detail) values ('Joueur : ne rend rien', false, 'permis');
exception when others then insert into resultats (test, ok, detail) values ('Joueur : ne rend rien', true, sqlerrm); end $$;
reset role;

do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

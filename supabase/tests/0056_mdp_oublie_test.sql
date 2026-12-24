-- =====================================================================
-- DFMM · Test de la migration 0056 (mot de passe oublié en libre-service, 1 demande par jour)
-- À exécuter APRÈS la migration 0056. Aucune adresse réelle : seulement des empreintes fictives.
-- Aucun e-mail n'est envoyé. Tout est annulé à la fin (message rouge voulu « FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create function pg_temp.emp(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;
delete from prive.mdp_oublis where true;

-- ---------- 1. Réglages présents, service éteint par défaut ----------
insert into resultats (test, ok, detail)
select 'Quatre réglages ajoutés', count(*) = 4, count(*)::text from public.parametres where cle like 'mdp_oubli_%';
insert into resultats (test, ok, detail)
select 'Une demande par jour par défaut', (valeur #>> '{}') = '1', valeur::text from public.parametres where cle = 'mdp_oubli_par_jour';
set local role service_role;
insert into resultats (test, ok, detail) select 'Éteint : inactif', r = 'inactif', r from public.reserver_mdp_oubli(pg_temp.emp('a@test.invalid'), null) r;
reset role;
update public.parametres set valeur = 'true'::jsonb where cle = 'mdp_oubli_actif';

-- ---------- 2. Une demande par adresse et par 24 h ----------
set local role service_role;
insert into resultats (test, ok, detail) select '1re demande : ok', r = 'ok', r from public.reserver_mdp_oubli(pg_temp.emp('a@test.invalid'), pg_temp.emp('ip:1')) r;
insert into resultats (test, ok, detail) select '2e demande même adresse : limite', r = 'limite', r from public.reserver_mdp_oubli(pg_temp.emp('a@test.invalid'), pg_temp.emp('ip:2')) r;
insert into resultats (test, ok, detail) select 'Autre adresse : ok', r = 'ok', r from public.reserver_mdp_oubli(pg_temp.emp('b@test.invalid'), pg_temp.emp('ip:1')) r;
insert into resultats (test, ok, detail) select 'Refus non compté', count(*) = 2, count(*)::text from prive.mdp_oublis;
-- Demande vieille de plus de 24 h : de nouveau permise ; plus de 2 jours : supprimée.
update prive.mdp_oublis set cree_le = clock_timestamp() - interval '25 hours' where empreinte = pg_temp.emp('a@test.invalid');
update prive.mdp_oublis set cree_le = clock_timestamp() - interval '3 days' where empreinte = pg_temp.emp('b@test.invalid');
insert into resultats (test, ok, detail) select 'Après 24 h : ok', r = 'ok', r from public.reserver_mdp_oubli(pg_temp.emp('a@test.invalid'), null) r;
do $$ begin perform public.reserver_mdp_oubli('pas-une-empreinte', null);
  insert into resultats (test, ok, detail) values ('Empreinte invalide refusée', false, 'acceptée');
exception when others then insert into resultats (test, ok, detail) values ('Empreinte invalide refusée', true, sqlerrm); end $$;
insert into resultats (test, ok, detail) select 'Ménage : lignes de plus de 2 jours supprimées', count(*) = 0, count(*)::text
  from prive.mdp_oublis where empreinte = pg_temp.emp('b@test.invalid');
reset role;

-- ---------- 3. Limite par connexion (3) et pour tout le site ----------
delete from prive.mdp_oublis where true;
set local role service_role;
do $$ declare i int; r text; begin
  for i in 1..3 loop perform public.reserver_mdp_oubli(pg_temp.emp('ip' || i || '@test.invalid'), pg_temp.emp('ip:9')); end loop;
  r := public.reserver_mdp_oubli(pg_temp.emp('ip4@test.invalid'), pg_temp.emp('ip:9'));
  insert into resultats (test, ok, detail) values ('4e demande même connexion : limite_ip', r = 'limite_ip', r);
  r := public.reserver_mdp_oubli(pg_temp.emp('ip4@test.invalid'), null);
  insert into resultats (test, ok, detail) values ('Sans connexion connue : ok', r = 'ok', r);
end $$;
reset role;
update public.parametres set valeur = '5'::jsonb where cle = 'mdp_oubli_total_jour';
-- Depuis la migration 0111, la limite du site compte les e-mails vraiment envoyés.
update prive.mdp_oublis set envoi = true where id > 0;
set local role service_role;
do $$ declare r text; begin
  perform public.reserver_mdp_oubli(pg_temp.emp('t5@test.invalid'), null);
  while public.compter_envoi_mdp(pg_temp.emp('t5@test.invalid')) loop perform public.reserver_mdp_oubli(pg_temp.emp('t5@test.invalid'), null); end loop;
  r := public.reserver_mdp_oubli(pg_temp.emp('t6@test.invalid'), null);
  insert into resultats (test, ok, detail) values ('Plafond du site : limite_site', r = 'limite_site', r);
end $$;
reset role;

-- ---------- 4. Ni visiteur ni joueur n'y touchent ----------
set local role anon;
do $$ begin perform public.reserver_mdp_oubli(pg_temp.emp('x@test.invalid'), null);
  insert into resultats (test, ok, detail) values ('Visiteur : pas de réservation', false, 'permise');
exception when others then insert into resultats (test, ok, detail) values ('Visiteur : pas de réservation', true, sqlerrm); end $$;
reset role;
set local role authenticated;
do $$ begin perform 1 from prive.mdp_oublis;
  insert into resultats (test, ok, detail) values ('Joueur : ne lit pas les demandes', false, 'lu');
exception when others then insert into resultats (test, ok, detail) values ('Joueur : ne lit pas les demandes', true, sqlerrm); end $$;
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

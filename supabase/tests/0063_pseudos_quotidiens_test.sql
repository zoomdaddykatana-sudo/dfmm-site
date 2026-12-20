-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0063 (vérification automatique des pseudos chez volsever)
-- À exécuter APRÈS la migration 0063. Faux comptes seulement (@test.invalid), matricules fictifs 99xxx.
-- Tout est annulé à la fin. Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;

-- On ne garde que les faux membres dans la rotation : les vrais comptes sont mis de côté le temps du test (tout est annulé).
update public.comptes_jeu set statut = 'en_pause' where statut = 'actif';
delete from public.volsever_appels where id > 0;
update prive.pseudos_auto set curseur_matricule = 0, curseur_compte = 0, jour = null, faits = 0, essais = 0, dernier_reveil = null where id;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000063a1', 'faux.63a@test.invalid'),
  ('00000000-0000-4000-8000-0000000063a2', 'faux.63b@test.invalid'),
  ('00000000-0000-4000-8000-0000000063a3', 'faux.63c@test.invalid'),
  ('00000000-0000-4000-8000-0000000063a4', 'faux.63d@test.invalid');
insert into public.membres (user_id, nom_gamer, statut, matricule) values
  ('00000000-0000-4000-8000-0000000063a1', 'Faux 63A', 'actif', 99631),
  ('00000000-0000-4000-8000-0000000063a2', 'Faux 63B', 'actif', 99632),
  ('00000000-0000-4000-8000-0000000063a3', 'Faux 63C', 'actif', 99633),
  ('00000000-0000-4000-8000-0000000063a4', 'Faux 63D', 'retire', 99634);
insert into public.comptes_jeu (membre_id, uid, pseudo, statut)
select id, '9963100' || right(matricule::text, 1), 'Ancien' || right(matricule::text, 1), 'actif'
  from public.membres where matricule between 99631 and 99634;
insert into public.pseudos_historique (compte_id, pseudo)
select id, pseudo from public.comptes_jeu where uid like '996310%';

do $$
begin
  insert into resultats (test, ok, detail) values ('4 réglages ajoutés (10 par jour, heure 3, réserve 20, 4 essais)',
    (select count(*) from public.parametres where cle like 'pseudos_auto_%') = 4
    and (select valeur #>> '{}' from public.parametres where cle = 'pseudos_auto_par_jour') = '10', 'parametres');
  insert into resultats (test, ok, detail) values ('Droits : serveur oui, visiteur et connecté non',
    has_function_privilege('service_role', 'public.pseudos_auto_liste()', 'execute')
    and has_function_privilege('service_role', 'public.pseudos_auto_noter(bigint, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.pseudos_auto_liste()', 'execute')
    and not has_function_privilege('anon', 'public.pseudos_auto_noter(bigint, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.pseudos_auto_reveil()', 'execute'), 'execute');
  insert into resultats (test, ok, detail) values ('Table de la rotation hors de portée des connectés',
    not has_table_privilege('authenticated', 'prive.pseudos_auto', 'select'), 'prive');
end $$;

set local role service_role;
do $$
declare l jsonb; n jsonb; v_c1 bigint; v_c2 bigint; v_c3 bigint;
begin
  select id into v_c1 from public.comptes_jeu where uid = '99631001';
  select id into v_c2 from public.comptes_jeu where uid = '99631002';
  select id into v_c3 from public.comptes_jeu where uid = '99631003';
  update public.parametres set valeur = '2' where cle = 'pseudos_auto_par_jour';
  l := public.pseudos_auto_liste();
  insert into resultats (test, ok, detail) values ('Liste : 2 comptes, par ordre de matricule, membre retiré écarté',
    (l ->> 'reste')::int = 2 and jsonb_array_length(l -> 'liste') = 2
    and (l -> 'liste' -> 0 ->> 'compte')::bigint = v_c1 and (l -> 'liste' -> 1 ->> 'compte')::bigint = v_c2
    and l -> 'liste' -> 0 ->> 'uid' = '99631001', l::text);

  n := public.pseudos_auto_noter(v_c1, 'trouve', '  Nouveau1 ');
  insert into resultats (test, ok, detail) values ('Pseudo différent : remplacé, historique daté, journal, notification',
    (n ->> 'change')::boolean
    and (select pseudo from public.comptes_jeu where id = v_c1) = 'Nouveau1'
    and (select count(*) from public.pseudos_historique where compte_id = v_c1) = 2
    and (select count(*) from public.pseudos_historique where compte_id = v_c1 and fin is null and pseudo = 'Nouveau1') = 1
    and exists (select 1 from public.journal where objet = 'DFMM-99631' and motif = 'Vérification automatique quotidienne' and decision like '%Ancien1 → Nouveau1%')
    and exists (select 1 from public.notifications nt join public.membres m on m.id = nt.membre_id where m.matricule = 99631), n::text);

  n := public.pseudos_auto_noter(v_c2, 'trouve', 'Ancien2');
  insert into resultats (test, ok, detail) values ('Pseudo identique : rien de changé, rien au journal',
    not (n ->> 'change')::boolean and not exists (select 1 from public.journal where objet = 'DFMM-99632'), n::text);

  l := public.pseudos_auto_liste();
  insert into resultats (test, ok, detail) values ('Les 2 du jour faits : plus rien à relire aujourd''hui',
    (l ->> 'reste')::int = 0 and jsonb_array_length(l -> 'liste') = 0, l::text);

  update public.parametres set valeur = '10' where cle = 'pseudos_auto_par_jour';
  l := public.pseudos_auto_liste();
  insert into resultats (test, ok, detail) values ('Suite : DFMM-99633, puis retour au début de la liste',
    (l ->> 'reste')::int = 8 and jsonb_array_length(l -> 'liste') = 3
    and (l -> 'liste' -> 0 ->> 'compte')::bigint = v_c3 and (l -> 'liste' -> 1 ->> 'compte')::bigint = v_c1
    and (l -> 'liste' -> 2 ->> 'compte')::bigint = v_c2, l::text);

  n := public.pseudos_auto_noter(v_c3, 'erreur', null);
  l := public.pseudos_auto_liste();
  insert into resultats (test, ok, detail) values ('volsever muet : curseur et compteur inchangés',
    (l ->> 'reste')::int = 8 and (l -> 'liste' -> 0 ->> 'compte')::bigint = v_c3, l::text);

  n := public.pseudos_auto_noter(v_c3, 'introuvable', null);
  l := public.pseudos_auto_liste();
  insert into resultats (test, ok, detail) values ('UID introuvable : noté au journal, pseudo gardé, curseur avancé',
    (select pseudo from public.comptes_jeu where id = v_c3) = 'Ancien3'
    and exists (select 1 from public.journal where objet = 'DFMM-99633' and decision like 'UID introuvable%')
    and (l ->> 'reste')::int = 7 and (l -> 'liste' -> 0 ->> 'compte')::bigint = v_c1, l::text);

  -- Réserve du quota : 45 - 20 = 25 appels pour la relecture ; 24 appels déjà faits → 1 seul compte
  insert into public.volsever_appels (resultat) select 'trouve' from generate_series(1, 24);
  insert into public.volsever_appels (resultat) select 'quota' from generate_series(1, 5);
  l := public.pseudos_auto_liste();
  insert into resultats (test, ok, detail) values ('Réserve du quota respectée (refus pour limite non comptés)',
    (l ->> 'reste')::int = 1 and jsonb_array_length(l -> 'liste') = 1, l::text);
  insert into public.volsever_appels (resultat) values ('trouve');
  l := public.pseudos_auto_liste();
  insert into resultats (test, ok, detail) values ('Réserve atteinte : plus rien à relire',
    (l ->> 'reste')::int = 0, l::text);
end $$;
reset role;

-- Réveil (pg_net absent en local : la fonction s'arrête avant l'appel)
do $$
declare t text;
begin
  delete from public.volsever_appels where id > 0;
  update public.parametres set valeur = '0' where cle = 'pseudos_auto_heure';
  update public.parametres set valeur = '0' where cle = 'pseudos_auto_par_jour';
  t := public.pseudos_auto_reveil();
  insert into resultats (test, ok, detail) values ('Réveil : 0 par jour = arrêté', t = 'arrêté', t);
  update public.parametres set valeur = '10' where cle = 'pseudos_auto_par_jour';
  update public.parametres set valeur = '24' where cle = 'pseudos_auto_heure';
  t := public.pseudos_auto_reveil();
  insert into resultats (test, ok, detail) values ('Réveil : avant l''heure réglée = trop tôt', t = 'trop tôt', t);
  update public.parametres set valeur = '0' where cle = 'pseudos_auto_heure';
  t := public.pseudos_auto_reveil();
  insert into resultats (test, ok, detail) values ('Réveil : appel lancé et essai compté',
    t in ('pg_net absent', 'fonction appelée') and (select essais from prive.pseudos_auto) = 1, t);
  t := public.pseudos_auto_reveil();
  insert into resultats (test, ok, detail) values ('Réveil : pas deux fois en 20 minutes', t = 'réveil trop récent', t);
  update prive.pseudos_auto set dernier_reveil = null, essais = 4 where id;
  t := public.pseudos_auto_reveil();
  insert into resultats (test, ok, detail) values ('Réveil : 4 essais par jour au plus', t = 'essais du jour épuisés', t);
  update prive.pseudos_auto set essais = 0, faits = 10 where id;
  t := public.pseudos_auto_reveil();
  insert into resultats (test, ok, detail) values ('Réveil : 10 faits = déjà fait aujourd''hui', t = 'déjà fait aujourd''hui', t);
  update prive.pseudos_auto set faits = 10, jour = jour - 1 where id;
  t := public.pseudos_auto_reveil();
  insert into resultats (test, ok, detail) values ('Nouveau jour : compteurs remis à zéro, curseur gardé',
    t in ('pg_net absent', 'fonction appelée') and (select faits from prive.pseudos_auto) = 0
    and (select curseur_matricule from prive.pseudos_auto) = 99633, t);
end $$;

do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0091 (bouton « Vérifier le pseudo » et rotation quotidienne)
-- À exécuter APRÈS la migration 0091. Faux comptes seulement (@test.invalid), matricules fictifs 99xxx.
-- Tout est annulé à la fin. Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to service_role;
grant all on sequence resultats_n_seq to service_role;

-- Les vrais comptes sont mis de côté le temps du test (tout est annulé).
update public.comptes_jeu set statut = 'en_pause' where statut = 'actif';
delete from public.volsever_appels where id > 0;
update prive.pseudos_auto set curseur_matricule = 0, curseur_compte = 0, jour = null, faits = 0, essais = 0, tour = 1 where id;
update public.parametres set valeur = '2' where cle = 'pseudos_auto_par_jour';

-- 9 faux joueurs actifs (99911 à 99919), 1 retiré (99920), 1 administrateur.
insert into auth.users (id, email)
select ('00000000-0000-4000-8000-0000000' || g)::uuid, 'faux.' || g || '@test.invalid' from generate_series(99911, 99921) g;
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000099921');
insert into public.membres (user_id, nom_gamer, statut, matricule)
select ('00000000-0000-4000-8000-0000000' || g)::uuid, 'Faux ' || g, case when g = 99920 then 'retire' else 'actif' end, g from generate_series(99911, 99920) g;
insert into public.comptes_jeu (membre_id, uid, pseudo, statut)
select id, matricule || '000', 'Ancien' || matricule, 'actif' from public.membres where matricule between 99911 and 99920;
insert into public.pseudos_historique (compte_id, pseudo)
select id, pseudo from public.comptes_jeu where uid like '999__000';

create function pg_temp.cpt(p int) returns bigint language sql as $$ select id from public.comptes_jeu where uid = p || '000' $$;
-- Matricules (2 derniers chiffres) prévus au prochain réveil.
create function pg_temp.prevus() returns text language sql as $$
  select coalesce(string_agg(substr(x ->> 'uid', 4, 2), ',' order by ord), '')
    from jsonb_array_elements(public.pseudos_auto_liste() -> 'liste') with ordinality t(x, ord) $$;
create function pg_temp.manuel(p int, p_res text, p_ps text) returns jsonb language sql as $$
  select public.noter_pseudo_manuel('00000000-0000-4000-8000-000000099921', pg_temp.cpt(p), p_res, p_ps) $$;
-- Une journée : relit la liste prévue, rend les matricules relus, puis passe au jour suivant.
create function pg_temp.journee() returns text language plpgsql as $$
declare t text := pg_temp.prevus(); x text;
begin
  foreach x in array string_to_array(t, ',') loop
    perform public.pseudos_auto_noter(pg_temp.cpt(('999' || x)::int), 'trouve', 'Ancien999' || x);
  end loop;
  update prive.pseudos_auto set jour = jour - 1 where id;
  return t;
end $$;

do $$
declare n jsonb; t text; k int;
begin
  insert into resultats (test, ok, detail) values ('Droits : serveur seulement, tables hors de portée',
    has_function_privilege('service_role', 'public.noter_pseudo_manuel(uuid, bigint, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.noter_pseudo_manuel(uuid, bigint, text, text)', 'execute')
    and not has_function_privilege('anon', 'public.noter_pseudo_manuel(uuid, bigint, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.pseudos_auto_ordre()', 'execute')
    and not has_table_privilege('authenticated', 'prive.pseudos_manuels', 'select'), 'droits');

  begin
    perform public.noter_pseudo_manuel('00000000-0000-4000-8000-000000099911', pg_temp.cpt(99912), 'trouve', 'X'); t := 'accepté';
  exception when others then t := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Refus : pas administrateur', t like 'Accès réservé%', t);
  begin
    perform pg_temp.manuel(99920, 'trouve', 'X'); t := 'accepté';
  exception when others then t := sqlerrm; end;
  insert into resultats (test, ok, detail) values ('Refus : membre retiré', t like '%retiré%', t);

  t := pg_temp.journee();
  insert into resultats (test, ok, detail) values ('Jour 1 : 11 et 12', t = '11,12', t);

  n := pg_temp.manuel(99913, 'delai', null);
  t := pg_temp.prevus();
  insert into resultats (test, ok, detail) values ('volsever muet : rien de changé, le joueur garde sa place',
    t = '13,14' and not (n ->> 'attend_rotation')::boolean and not exists (select 1 from public.journal where objet = 'DFMM-99913'), t || ' ' || n);

  n := pg_temp.manuel(99913, 'trouve', '  Nouveau13 ');
  insert into resultats (test, ok, detail) values ('Pseudo différent : remplacé, historique, journal, notification',
    (n ->> 'change')::boolean and n ->> 'avant' = 'Ancien99913' and n ->> 'apres' = 'Nouveau13' and (n ->> 'attend_rotation')::boolean
    and (select pseudo from public.comptes_jeu where uid = '99913000') = 'Nouveau13'
    and (select count(*) from public.pseudos_historique where compte_id = pg_temp.cpt(99913)) = 2
    and exists (select 1 from public.journal where objet = 'DFMM-99913' and decision like '%Ancien99913 → Nouveau13' and motif like 'Vérification à la main%'
                 and auteur = '00000000-0000-4000-8000-000000099921')
    and exists (select 1 from public.notifications x join public.membres m on m.id = x.membre_id where m.matricule = 99913), n::text);

  insert into resultats (test, ok, detail) select 'La vérification à la main ne compte pas dans les relectures du jour', (public.pseudos_auto_liste() ->> 'reste')::int = 2, '';
  t := pg_temp.journee();
  insert into resultats (test, ok, detail) values ('Jour 2 : 13 sauté, sa place va au suivant (14 et 15)', t = '14,15', t);

  n := pg_temp.manuel(99918, 'introuvable', null);
  insert into resultats (test, ok, detail) values ('UID introuvable : journal, pseudo gardé, compte sauté',
    (n ->> 'attend_rotation')::boolean and not (n ->> 'change')::boolean
    and exists (select 1 from public.journal where objet = 'DFMM-99918' and decision like 'UID introuvable%'), n::text);
  n := pg_temp.manuel(99912, 'trouve', 'Ancien99912');
  insert into resultats (test, ok, detail) values ('Déjà passé et prochain passage après demain : relu normalement à la rotation suivante',
    not (n ->> 'attend_rotation')::boolean and exists (select 1 from public.journal where objet = 'DFMM-99912' and decision like '%inchangé%'), n::text);

  t := pg_temp.journee();
  insert into resultats (test, ok, detail) values ('Jour 3 : 16 et 17', t = '16,17', t);
  n := pg_temp.manuel(99911, 'trouve', 'Ancien99911');
  insert into resultats (test, ok, detail) values ('Déjà passé mais prévu demain : ce passage est sauté', (n ->> 'attend_rotation')::boolean, n::text);
  n := pg_temp.manuel(99911, 'trouve', 'Ancien99911');
  insert into resultats (test, ok, detail) values ('Deux vérifications de suite : un seul passage sauté',
    (n ->> 'attend_rotation')::boolean and (select tour from prive.pseudos_manuels where compte_id = pg_temp.cpt(99911)) = 2, n::text);
  t := pg_temp.journee();
  insert into resultats (test, ok, detail) values ('Jour 4 : 18 sauté, 19, puis nouvelle rotation sans 11 (12)', t = '19,12', t);
  t := pg_temp.journee();
  insert into resultats (test, ok, detail) values ('Jour 5 : 13 relu à la rotation suivante', t = '13,14', t);
  t := pg_temp.journee() || ',' || pg_temp.journee();
  insert into resultats (test, ok, detail) values ('Jours 6 et 7 : 18 relu aussi', t = '15,16,17,18', t);
  t := pg_temp.journee();
  insert into resultats (test, ok, detail) values ('Jour 8 : 19, puis 11 de retour à la troisième rotation', t = '19,11', t);

  -- Tous vérifiés à la main : la relecture n'est jamais bloquée.
  for k in 1..2 loop
    perform pg_temp.manuel(g, 'trouve', 'Ancien' || g) from generate_series(99911, 99919) g;
  end loop;
  t := pg_temp.prevus();
  insert into resultats (test, ok, detail) values ('Tous vérifiés à la main : la liste continue', t <> '', t);
end $$;

do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where ok is not true) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where ok is not true;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

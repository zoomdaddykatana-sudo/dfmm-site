-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0039 (inscription et cagnotte contre les robots)
-- À exécuter APRÈS la migration 0039. Faux comptes seulement (@test.invalid), matricules fictifs 99391 à 99393,
-- fausses empreintes (« test-39-… »), faux UID (« 9939000… »), fausse saison, fausses références MVola (99…),
-- faux numéro MVola de DFMM (000000). La vraie saison active est mise de côté le temps du test.
-- Aucun appel à volsever. Tout est annulé à la fin ; le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

create function pg_temp.u(p_qui text) returns text language sql as $$ select '00000000-0000-4000-8000-0000000039' || p_qui || '1' $$;
create function pg_temp.comme(p_qui text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || pg_temp.u(p_qui) || '"}', true),
         set_config('request.jwt.claim.sub', pg_temp.u(p_qui), true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
-- Alertes non vues d'un type : nombre de lignes et total du compteur (« lignes/total »).
create function pg_temp.alertes(p_type text) returns text language sql as $$
  select count(*) || '/' || coalesce(sum(nombre), 0) from public.alertes where type = p_type and vue_le is null
$$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

-- Faux membres : A (Gmail ancien, empreinte calculée sur l'adresse tapée), B (UID enregistré), F (administrateur).
insert into auth.users (id, email)
  select pg_temp.u(x)::uuid, 'faux.39' || x || '@test.invalid' from unnest(array['a', 'b', 'f']) x;
insert into public.admins (user_id) values (pg_temp.u('f')::uuid);
do $$
declare x bigint; v text;
begin
  foreach v in array array['a', 'b', 'f'] loop
    insert into public.membres (user_id, matricule, nom_gamer, statut, empreinte_email, empreinte_facebook)
      values (pg_temp.u(v)::uuid, 99390 + ascii(v) - 96, 'Faux 39' || upper(v), 'actif', 'test-39-mail-' || v, 'test-39-fb-' || v)
      returning id into x;
    insert into ids values (upper(v), x);
  end loop;
  insert into public.membres_prives (membre_id, email) values (pg_temp.id('A'), 'faux.test.39+ancien@googlemail.com');
  insert into public.comptes_jeu (membre_id, uid, pseudo, statut) values (pg_temp.id('B'), '99390001', 'Faux39B', 'actif');
end $$;
-- Fausse saison et cagnotte ouverte avec un faux numéro (le temps du test).
update public.saisons set active = false where active;
insert into public.saisons (nom, debut, fin, active, statut) values ('Test 0039 en cours', current_date - 10, current_date + 40, true, 'en_cours');
update public.parametres set valeur = 'true' where cle = 'cagnotte_ouverte';
update public.parametres set valeur = '"000000"' where cle = 'cagnotte_numero_mvola';
update public.parametres set valeur = '100' where cle = 'cagnotte_max_heure_ip';

-- ---------- 1. Table et droits ----------
do $$ begin
  insert into resultats (test, ok, detail) values ('Table « alertes » protégée (RLS)',
    (select relrowsecurity from pg_class where oid = 'public.alertes'::regclass), 'rls');
  insert into resultats (test, ok, detail) values ('Visiteur : aucune fonction nouvelle ; membre : « marquer_alertes_vues » seulement',
    not has_function_privilege('anon', 'public.noter_alerte(text)', 'execute')
    and not has_function_privilege('authenticated', 'public.noter_alerte(text)', 'execute')
    and not has_function_privilege('anon', 'public.inscription_doublon(text[], text, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.inscription_doublon(text[], text, text, text)', 'execute')
    and not has_function_privilege('anon', 'public.marquer_alertes_vues()', 'execute')
    and has_function_privilege('authenticated', 'public.marquer_alertes_vues()', 'execute')
    and has_function_privilege('service_role', 'public.noter_alerte(text)', 'execute')
    and has_function_privilege('service_role', 'public.inscription_doublon(text[], text, text, text)', 'execute'), 'droits');
  insert into resultats (test, ok, detail) values ('Droits inchangés : réservation (service_role seul), don (visiteur)',
    not has_function_privilege('anon', 'public.reserver_essai_inscription(text)', 'execute')
    and has_function_privilege('service_role', 'public.reserver_essai_inscription(text)', 'execute')
    and has_function_privilege('anon', 'public.declarer_don(jsonb)', 'execute'), 'droits');
  insert into resultats (test, ok, detail) values ('Table « alertes » : visiteur sans accès, service_role complet',
    not has_table_privilege('anon', 'public.alertes', 'select') and not has_table_privilege('authenticated', 'public.alertes', 'insert')
    and has_table_privilege('service_role', 'public.alertes', 'insert'), 'droits');
end $$;

-- ---------- 2. Gmail simplifié ----------
do $$ begin
  insert into resultats (test, ok, detail) values ('Gmail : sans « + … », sans points, domaine gmail.com',
    public.simplifier_email(' Jean.Rakoto+dfmm@GoogleMail.com ') = 'jeanrakoto@gmail.com'
    and public.simplifier_email('j.e.a.n@gmail.com') = 'jean@gmail.com', public.simplifier_email(' Jean.Rakoto+dfmm@GoogleMail.com '));
  insert into resultats (test, ok, detail) values ('Autres adresses : seulement minuscules et espaces retirés',
    public.simplifier_email(' Jean.R+x@Yahoo.fr ') = 'jean.r+x@yahoo.fr' and public.simplifier_email(null) = '', public.simplifier_email(' Jean.R+x@Yahoo.fr '));
end $$;

-- ---------- 3. Doublons (service_role, comme la fonction « inscription ») ----------
set local role service_role;
do $$ begin
  insert into resultats (test, ok, detail) values ('Nouvelle inscription sans doublon : non',
    not public.inscription_doublon(array['test-39-mail-x'], 'test-39-fb-x', 'nouveau39@gmail.com', '99390009'), 'non');
  insert into resultats (test, ok, detail) values ('Même empreinte d''e-mail : doublon',
    public.inscription_doublon(array['test-39-mail-x', 'test-39-mail-b'], 'test-39-fb-x', 'x@yahoo.fr', '99390009'), 'e-mail');
  insert into resultats (test, ok, detail) values ('Même lien Facebook : doublon',
    public.inscription_doublon(array['test-39-mail-x'], 'test-39-fb-b', 'x@yahoo.fr', '99390009'), 'facebook');
  insert into resultats (test, ok, detail) values ('Même UID : doublon',
    public.inscription_doublon(array['test-39-mail-x'], 'test-39-fb-x', 'x@yahoo.fr', '99390001'), 'uid');
  insert into resultats (test, ok, detail) values ('Ancien membre Gmail, même adresse simplifiée : doublon',
    public.inscription_doublon(array['test-39-mail-x'], 'test-39-fb-x', public.simplifier_email('Faux.Test.39+robot2@gmail.com'), '99390009'), 'gmail');
  insert into resultats (test, ok, detail) values ('Adresse non Gmail de même début : pas de doublon',
    not public.inscription_doublon(array['test-39-mail-x'], 'test-39-fb-x', 'fauxtest39@yahoo.fr', '99390009'), 'yahoo');
end $$;
reset role;

-- ---------- 4. Alertes : regroupement, lecture, « J'ai vu » ----------
set local role service_role;
select public.noter_alerte('volsever_quota');
select public.noter_alerte('volsever_quota');
do $$ begin
  insert into resultats (test, ok, detail) values ('Deux alertes du même type non vues : 1 ligne, compteur 2',
    pg_temp.alertes('volsever_quota') = '1/2', pg_temp.alertes('volsever_quota'));
  begin perform public.noter_alerte('autre');
    insert into resultats (test, ok, detail) values ('Type d''alerte inconnu refusé', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Type d''alerte inconnu refusé', true, 'refusé'); end;
end $$;
reset role;
select pg_temp.comme('a');
set local role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.alertes;
  insert into resultats (test, ok, detail) values ('Membre : ne voit aucune alerte', n = 0, n || '');
  begin perform public.marquer_alertes_vues();
    insert into resultats (test, ok, detail) values ('Membre : ne peut pas marquer les alertes vues', false, 'permis');
  exception when others then insert into resultats (test, ok, detail) values ('Membre : ne peut pas marquer les alertes vues', true, 'refusé'); end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform 1 from public.alertes limit 1;
    insert into resultats (test, ok, detail) values ('Visiteur : ne lit pas les alertes', false, 'lu');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('Visiteur : ne lit pas les alertes', true, 'refusé'); end;
end $$;
reset role;
select pg_temp.comme('f');
set local role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.alertes where type = 'volsever_quota' and vue_le is null;
  insert into resultats (test, ok, detail) values ('Katana : voit l''alerte', n = 1, n || '');
  n := public.marquer_alertes_vues();
  insert into resultats (test, ok, detail) values ('Katana : « J''ai vu » marque les alertes', n >= 1 and pg_temp.alertes('volsever_quota') = '0/0', n || ' marquée(s)');
end $$;
reset role;
set local role service_role;
select public.noter_alerte('volsever_quota');
do $$ begin
  insert into resultats (test, ok, detail) values ('Après « J''ai vu » : une nouvelle alerte repart à 1',
    pg_temp.alertes('volsever_quota') = '1/1', pg_temp.alertes('volsever_quota'));
end $$;
reset role;

-- ---------- 5. Limite d'inscriptions de l'heure : refus + alerte ----------
update public.parametres set valeur = '0' where cle = 'inscriptions_max_heure';
set local role service_role;
do $$ declare r text; begin
  r := public.reserver_essai_inscription('test-39-ip-1');
  insert into resultats (test, ok, detail) values ('Limite de l''heure atteinte : « limite » et alerte notée',
    r = 'limite' and pg_temp.alertes('inscriptions_limite') = '1/1', r || ' ' || pg_temp.alertes('inscriptions_limite'));
  r := public.reserver_essai_inscription('test-39-ip-1');
  insert into resultats (test, ok, detail) values ('Nouveau refus : même alerte, compteur 2',
    pg_temp.alertes('inscriptions_limite') = '1/2', pg_temp.alertes('inscriptions_limite'));
end $$;
reset role;
update public.parametres set valeur = '100000' where cle = 'inscriptions_max_heure';
set local role service_role;
do $$ declare r text; begin
  r := public.reserver_essai_inscription('test-39-ip-2');
  insert into resultats (test, ok, detail) values ('Sous la limite : « ok », pas de nouvelle alerte',
    r = 'ok' and pg_temp.alertes('inscriptions_limite') = '1/2', r || ' ' || pg_temp.alertes('inscriptions_limite'));
end $$;
reset role;

-- ---------- 6. Cagnotte : alerte quand la limite de l'heure est atteinte ----------
do $$ declare n int; begin
  select count(*) into n from public.contributions where not ajout_admin and declare_le > clock_timestamp() - interval '1 hour';
  update public.parametres set valeur = to_jsonb(n + 2) where cle = 'cagnotte_max_heure';
end $$;
create temp table etapes (n int, alertes text, erreur text);
grant all on etapes to anon;
set local role anon;
do $$ begin
  perform public.declarer_don('{"montant":"1000","reference":"9939000001","anonyme":true}');
end $$;
reset role;
insert into etapes values (1, pg_temp.alertes('cagnotte_limite'), null);
set local role anon;
do $$ begin
  perform public.declarer_don('{"montant":"1000","reference":"9939000002","anonyme":true}');
end $$;
reset role;
insert into etapes values (2, pg_temp.alertes('cagnotte_limite'), null);
set local role anon;
do $$ begin
  begin perform public.declarer_don('{"montant":"1000","reference":"9939000003","anonyme":true}');
    insert into etapes values (3, null, 'accepté');
  exception when others then insert into etapes values (3, null, sqlerrm); end;
end $$;
reset role;
do $$
declare a1 text := (select alertes from etapes where n = 1); a2 text := (select alertes from etapes where n = 2);
        e3 text := (select erreur from etapes where n = 3);
begin
  insert into resultats (test, ok, detail) values ('Don sous la limite : pas d''alerte', a1 = '0/0', a1);
  insert into resultats (test, ok, detail) values ('Don qui atteint la limite : accepté, alerte notée', a2 = '1/1', a2);
  insert into resultats (test, ok, detail) values ('Don suivant : refusé (règle inchangée), alerte inchangée',
    e3 like 'Trop de déclarations%' and pg_temp.alertes('cagnotte_limite') = '1/1', e3 || ' ' || pg_temp.alertes('cagnotte_limite'));
end $$;

-- ---------- Résultat (tout est annulé) ----------
do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;

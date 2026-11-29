-- =====================================================================
-- LEAGUE UV — DFMM · Test de la migration 0028 (cagnotte / don, version 1)
-- À exécuter APRÈS la migration 0028. Faux comptes seulement (@test.invalid), anciens matricules fictifs
-- 99281 et 99282, fausses saisons, fausses références MVola (99…), faux numéro MVola de DFMM (000000).
-- La vraie saison active est mise de côté le temps du test. Tout est annulé à la fin, compteur DON-n compris.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;
create temp table codes (nom text primary key, code text);
grant all on codes to anon, authenticated, service_role;

-- ---------- 1. Droits ----------
do $$ begin
  insert into resultats (test, ok, detail) values ('Visiteur : déclaration et lecture publique permises',
    has_function_privilege('anon', 'public.declarer_don(jsonb)', 'execute') and has_function_privilege('anon', 'public.cagnotte_publique()', 'execute'), 'droits du rôle anon');
  insert into resultats (test, ok, detail) values ('Visiteur : aucune action d''administration',
    not has_function_privilege('anon', 'public.confirmer_don(bigint, integer, text)', 'execute')
    and not has_function_privilege('anon', 'public.refuser_don(bigint, text)', 'execute')
    and not has_function_privilege('anon', 'public.ajouter_don(jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.rembourser_don(bigint, text)', 'execute')
    and not has_function_privilege('anon', 'public.effacer_donnees_cagnotte(bigint)', 'execute')
    and not has_function_privilege('anon', 'public.synchroniser_lots_cagnotte(bigint)', 'execute'), 'droits du rôle anon');
  insert into resultats (test, ok, detail) values ('Outils internes fermés aux visiteurs et aux connectés',
    not has_function_privilege('anon', 'public.bornes_cagnotte(bigint)', 'execute')
    and not has_function_privilege('authenticated', 'public.bornes_cagnotte(bigint)', 'execute')
    and not has_function_privilege('authenticated', 'public.don_hors_lots(timestamptz, timestamptz, timestamptz, timestamptz)', 'execute'), 'droits');
  insert into resultats (test, ok, detail) values ('Visiteur : aucun droit direct sur la table',
    not has_table_privilege('anon', 'public.contributions', 'select') and not has_table_privilege('anon', 'public.contributions', 'insert')
    and not has_table_privilege('authenticated', 'public.contributions', 'insert') and not has_table_privilege('authenticated', 'public.contributions', 'update'), 'droits');
  insert into resultats (test, ok, detail) values ('Serveur (sauvegarde) : lecture permise',
    has_table_privilege('service_role', 'public.contributions', 'select') and has_table_privilege('service_role', 'public.cagnotte_compteur', 'select'), 'droits');
end $$;

-- ---------- 2. Clôture : 7 jours de fin (tableau de la section 7), heure de Madagascar ----------
insert into public.saisons (nom, debut, fin) values
  ('Test 0028 lundi', '2027-01-01', '2027-01-18'), ('Test 0028 vendredi', '2027-01-01', '2027-01-22'),
  ('Test 0028 samedi', '2027-01-01', '2027-01-23'), ('Test 0028 dimanche', '2027-01-01', '2027-01-24'),
  ('Test 0028 jeudi', '2027-01-01', '2027-01-21');
do $$
declare r record; v text; ok boolean := true; det text := '';
begin
  for r in select s.nom, s.fin, to_char(b.fin_lots at time zone 'Indian/Antananarivo', 'YYYY-MM-DD HH24:MI') l,
                  to_char(b.fin_grace at time zone 'Indian/Antananarivo', 'YYYY-MM-DD HH24:MI') g
             from public.saisons s, public.bornes_cagnotte(s.id) b where s.nom like 'Test 0028 %' loop
    v := case r.nom when 'Test 0028 lundi' then '2027-01-23 00:00' when 'Test 0028 jeudi' then '2027-01-23 00:00'
                    when 'Test 0028 vendredi' then '2027-01-23 00:00' else '2027-01-30 00:00' end;
    if r.l <> v or r.g <> replace(v, '00:00', '12:00') then ok := false; end if;
    det := det || r.nom || ' → ' || r.l || ' / ' || r.g || ' ; ';
  end loop;
  insert into resultats (test, ok, detail) values ('Clôture le vendredi 23 h 59 (samedi 0 h) et délai de grâce samedi 12 h, selon le jour de fin', ok, det);
end $$;

-- ---------- 3. Délai de grâce (règle seule, à toute heure) ----------
do $$
declare fl timestamptz := '2027-01-23 00:00+03'; fg timestamptz := '2027-01-23 12:00+03'; x boolean;
begin
  insert into resultats (test, ok, detail) values ('Avant la clôture : compté', not public.don_hors_lots('2027-01-22 23:59+03', fl, fg, null), '');
  insert into resultats (test, ok, detail) values ('Payé à 23 h 55, déclaré à 0 h 10 : accepté et compté',
    not public.don_hors_lots('2027-01-23 00:10+03', fl, fg, '2027-01-22 23:55+03'), '');
  begin x := public.don_hors_lots('2027-01-23 00:10+03', fl, fg, null);
    insert into resultats (test, ok, detail) values ('Délai de grâce sans heure du paiement : refusé', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Délai de grâce sans heure du paiement : refusé', sqlerrm like '%heure du paiement%', sqlerrm); end;
  insert into resultats (test, ok, detail) values ('Payé après la clôture (0 h 05) : hors lots',
    public.don_hors_lots('2027-01-23 01:00+03', fl, fg, '2027-01-23 00:05+03'), '');
  insert into resultats (test, ok, detail) values ('Déclaré après samedi 12 h : accepté, hors lots (rendu à la communauté)',
    public.don_hors_lots('2027-01-23 12:00+03', fl, fg, null), '');
end $$;

-- ---------- Préparation : saison de test active, cagnotte ouverte, faux comptes ----------
update public.saisons set active = false where active;
insert into public.saisons (nom, debut, fin, active, statut) values ('Test 0028 en cours', current_date - 10, current_date + 40, true, 'en_cours');
insert into ids select 'S', id from public.saisons where nom = 'Test 0028 en cours';
update public.parametres set valeur = 'true' where cle = 'cagnotte_ouverte';
update public.parametres set valeur = '"000000"' where cle = 'cagnotte_numero_mvola';
update public.parametres set valeur = '100' where cle = 'cagnotte_max_heure';
update public.parametres set valeur = '100' where cle = 'cagnotte_max_heure_ip';
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000028d1', 'faux.28k@test.invalid'),
  ('00000000-0000-4000-8000-0000000028a1', 'faux.28a@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000028d1');
insert into public.matricules_anciens (matricule, nom_gamer, date_approbation) values
  (99281, 'Faux 28K', '2026-11-18'), (99282, 'Faux 28A', '2026-11-18');
set local role service_role;
do $$ begin
  insert into ids select 'K', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000028d1','nom_gamer','Faux 28K','nom_reel','Nom K','email','28k@x','facebook','fb/28k','pseudo','Vingt-huit K','uid','9928001','empreinte_email','e28k','empreinte_facebook','f28k','residence','Madagascar','comprend_mg',true,'parle_mg',true,'origine_mg',true));
  insert into ids select 'A', public.creer_inscription(jsonb_build_object('user_id','00000000-0000-4000-8000-0000000028a1','nom_gamer','Faux 28A','nom_reel','Nom A','email','28a@x','facebook','fb/28a','pseudo','Vingt-huit A','uid','9928002','empreinte_email','e28a','empreinte_facebook','f28a','residence','Madagascar','comprend_mg',true,'parle_mg',true,'origine_mg',true));
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000028d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000028d1', true);
set local role authenticated;
do $$ begin
  perform public.decider_inscription((select id from ids where nom = 'K'), 'approuver', null, 99281);
  perform public.decider_inscription((select id from ids where nom = 'A'), 'approuver', null, 99282);
end $$;
reset role;
do $$ begin insert into ids select 'C0', dernier from public.cagnotte_compteur where id = 1; end $$;

-- ---------- 4. Déclarations d'un visiteur ----------
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true),
       set_config('request.headers', '{"x-forwarded-for":"203.0.113.28, 10.0.0.1"}', true);
set local role anon;
do $$
declare r jsonb;
begin
  r := public.declarer_don('{"montant":"40000","reference":"99 2800 0001","numero":"000 00 000 01","nom":"Rakoto"}');
  insert into codes values ('V1', r->>'code');
  insert into resultats (test, ok, detail) values ('Visiteur : don déclaré, code DON-n', (r->>'code') ~ '^DON-[1-9][0-9]*$' and not (r->>'hors_lots')::boolean, r::text);
  r := public.declarer_don('{"montant":"500","reference":"9928000002","anonyme":true}');
  insert into codes values ('V2', r->>'code');
  insert into resultats (test, ok, detail) values ('500 Ar en « Anonyme » accepté', r ? 'code', r::text);
  begin perform public.declarer_don('{"montant":"499","reference":"9928000003","nom":"X"}');
    insert into resultats (test, ok, detail) values ('499 Ar refusé', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('499 Ar refusé', sqlerrm like '%minimum%500%', sqlerrm); end;
  begin perform public.declarer_don('{"montant":"500.5","reference":"9928000004","nom":"X"}');
    insert into resultats (test, ok, detail) values ('Montant non entier refusé', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Montant non entier refusé', sqlerrm like '%entier%', sqlerrm); end;
  begin perform public.declarer_don('{"montant":"1000","reference":"9928000001","nom":"Autre"}');
    insert into resultats (test, ok, detail) values ('Référence en double refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Référence en double refusée', sqlerrm like '%déjà été déclarée%', sqlerrm); end;
  begin perform public.declarer_don('{"montant":"1000","reference":"AB12345","nom":"X"}');
    insert into resultats (test, ok, detail) values ('Référence avec des lettres refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Référence avec des lettres refusée', sqlerrm like '%Référence MVola invalide%', sqlerrm); end;
  begin perform public.declarer_don('{"montant":"1000","reference":"9928000005","nom":"  "}');
    insert into resultats (test, ok, detail) values ('Nom vide sans « Anonyme » refusé', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Nom vide sans « Anonyme » refusé', sqlerrm like '%nom affiché%', sqlerrm); end;
  begin perform count(*) from public.contributions;
    insert into resultats (test, ok, detail) values ('Visiteur : table illisible', false, 'lue');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('Visiteur : table illisible', true, sqlerrm); end;
  begin perform public.confirmer_don(1, 500, '2026-11-29T10:00');
    insert into resultats (test, ok, detail) values ('Visiteur : confirmation impossible', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Visiteur : confirmation impossible', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 5. Limite par connexion (empreinte de l'adresse IP), puis limite commune ----------
update public.parametres set valeur = '2' where cle = 'cagnotte_max_heure_ip';
set local role anon;
do $$ begin
  begin perform public.declarer_don('{"montant":"600","reference":"9928000006","nom":"Trop"}');
    insert into resultats (test, ok, detail) values ('3e déclaration depuis la même connexion refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('3e déclaration depuis la même connexion refusée', sqlerrm like '%cette connexion%', sqlerrm); end;
end $$;
reset role;
select set_config('request.headers', '{"x-forwarded-for":"198.51.100.28"}', true);
set local role anon;
do $$ declare r jsonb; begin
  r := public.declarer_don('{"montant":"600","reference":"9928000006","nom":"Autre connexion"}');
  insert into codes values ('V3', r->>'code');
  insert into resultats (test, ok, detail) values ('Autre connexion : acceptée', r ? 'code', r::text);
end $$;
reset role;
do $$ begin
  insert into resultats (test, ok, detail) values ('Adresse IP jamais gardée en clair (empreinte seulement)',
    not exists (select 1 from public.contributions where empreinte_ip like '%203.0.113%' or empreinte_ip like '%198.51%')
    and (select count(*) from public.contributions where saison_id = (select id from ids where nom = 'S') and empreinte_ip ~ '^[0-9a-f]{64}$') = 3, '');
end $$;
update public.parametres set valeur = to_jsonb((select count(*) from public.contributions where not ajout_admin and declare_le > clock_timestamp() - interval '1 hour')) where cle = 'cagnotte_max_heure';
select set_config('request.headers', '{"x-forwarded-for":"192.0.2.28"}', true);
set local role anon;
do $$ begin
  begin perform public.declarer_don('{"montant":"600","reference":"9928000007","nom":"Limite"}');
    insert into resultats (test, ok, detail) values ('Limite commune par heure atteinte : refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Limite commune par heure atteinte : refusée', sqlerrm like '%Trop de déclarations%', sqlerrm); end;
end $$;
reset role;
update public.parametres set valeur = '100' where cle = 'cagnotte_max_heure';

-- ---------- 6. Déclaration d'un membre connecté (lien vers sa fiche, pour la notification) ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000028a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000028a1', true);
set local role authenticated;
do $$ declare r jsonb; n int; begin
  r := public.declarer_don('{"montant":"2000","reference":"9928000008","nom":"Faux 28A"}');
  insert into codes values ('M1', r->>'code');
  select count(*) into n from public.contributions;
  insert into resultats (test, ok, detail) values ('Membre : ne lit aucune contribution (ni référence ni numéro)', n = 0, n || ' ligne(s)');
  begin perform public.refuser_don(1, 'essai');
    insert into resultats (test, ok, detail) values ('Membre : refus impossible', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Membre : refus impossible', sqlerrm like '%Réservé%', sqlerrm); end;
end $$;
reset role;
do $$ begin
  insert into resultats (test, ok, detail) values ('Membre connecté : don lié à sa fiche',
    (select membre_id from public.contributions where numero = (select substr(code, 5)::int from codes where nom = 'M1')) = (select id from ids where nom = 'A'), '');
  insert into resultats (test, ok, detail) values ('Codes DON-n qui se suivent, sans trou après les refus',
    (select array_agg(substr(code, 5)::int - (select id from ids where nom = 'C0') order by substr(code, 5)::int) from codes) = array[1, 2, 3, 4]::bigint[],
    (select string_agg(code, ', ' order by nom) from codes));
  insert into resultats (test, ok, detail) values ('Journal : une ligne par déclaration',
    (select count(*) from public.journal where type = 'Cagnotte' and objet in (select code from codes)) = 4, '');
end $$;

-- ---------- 7. Administration : confirmer (montant du SMS), refuser, ajouter, rembourser ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000028d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000028d1', true);
set local role authenticated;
do $$
declare idv1 bigint; idv2 bigint; idv3 bigint; idm bigint; c text;
begin
  select id into idv1 from public.contributions where numero = (select substr(code, 5)::int from codes where nom = 'V1');
  select id into idv2 from public.contributions where numero = (select substr(code, 5)::int from codes where nom = 'V2');
  select id into idv3 from public.contributions where numero = (select substr(code, 5)::int from codes where nom = 'V3');
  select id into idm from public.contributions where numero = (select substr(code, 5)::int from codes where nom = 'M1');
  begin perform public.confirmer_don(idv1, 40000, null);
    insert into resultats (test, ok, detail) values ('Confirmation sans heure du paiement refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Confirmation sans heure du paiement refusée', sqlerrm like '%heure du paiement%', sqlerrm); end;
  perform public.confirmer_don(idv1, 39000, to_char(clock_timestamp() at time zone 'Indian/Antananarivo' - interval '1 hour', 'YYYY-MM-DD"T"HH24:MI'));   -- le SMS fait foi
  perform public.confirmer_don(idv2, 500, to_char(clock_timestamp() at time zone 'Indian/Antananarivo' - interval '1 hour', 'YYYY-MM-DD"T"HH24:MI'));
  perform public.confirmer_don(idm, 2000, to_char(clock_timestamp() at time zone 'Indian/Antananarivo' - interval '1 hour', 'YYYY-MM-DD"T"HH24:MI'));
  begin perform public.confirmer_don(idv1, 39000, '2026-11-29T10:00');
    insert into resultats (test, ok, detail) values ('Don déjà confirmé : pas de 2e confirmation', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Don déjà confirmé : pas de 2e confirmation', sqlerrm like '%plus en attente%', sqlerrm); end;
  begin perform public.refuser_don(idv3, ' ');
    insert into resultats (test, ok, detail) values ('Refus sans motif refusé', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Refus sans motif refusé', sqlerrm like '%motif%', sqlerrm); end;
  perform public.refuser_don(idv3, 'Référence introuvable dans les SMS');
  c := public.ajouter_don(jsonb_build_object('montant', 1500, 'reference', '9928000009',
         'paiement', to_char(clock_timestamp() at time zone 'Indian/Antananarivo' - interval '2 hours', 'YYYY-MM-DD"T"HH24:MI')));
  insert into codes values ('K1', c);
  insert into resultats (test, ok, detail) values ('Don non déclaré ajouté par Katana : « Anonyme », confirmé, code DON-n',
    (select anonyme and statut = 'confirmee' and ajout_admin from public.contributions where numero = substr(c, 5)::int), c);
  begin perform public.ajouter_don('{"montant":1000,"reference":"9928000009","paiement":"2026-11-29T09:00"}');
    insert into resultats (test, ok, detail) values ('Ajout avec une référence déjà connue refusé', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Ajout avec une référence déjà connue refusé', sqlerrm like '%déjà enregistrée%', sqlerrm); end;
  -- Remboursement exceptionnel : le don sort du total (1 500 Ar)
  perform public.rembourser_don((select id from public.contributions where numero = substr(c, 5)::int), 'Erreur de destinataire (essai)');
end $$;
reset role;
do $$ begin
  insert into resultats (test, ok, detail) values ('Montant confirmé (SMS) gardé à la place du montant déclaré',
    (select montant_declare = 40000 and montant_confirme = 39000 from public.contributions where numero = (select substr(code, 5)::int from codes where nom = 'V1')), '');
  insert into resultats (test, ok, detail) values ('Notification au membre à la confirmation',
    exists (select 1 from public.notifications where membre_id = (select id from ids where nom = 'A') and texte like '%' || (select code from codes where nom = 'M1') || '%vérifié%'), '');
  insert into resultats (test, ok, detail) values ('Journal : confirmation, refus, ajout et remboursement notés',
    (select count(*) from public.journal where type = 'Cagnotte' and (decision like 'Don confirmé%' or decision like 'Déclaration de don refusée%'
       or decision like 'Don non déclaré ajouté%' or decision like 'Don remboursé%')) = 6, '');
end $$;

-- ---------- 8. Lecture publique : total des dons confirmés seulement, jamais de référence ni de numéro ----------
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$
declare r jsonb; t text;
begin
  r := public.cagnotte_publique(); t := r::text;
  insert into resultats (test, ok, detail) values ('Total = dons confirmés seulement, montants du SMS (39 000 + 500 + 2 000)', (r->>'total')::int = 41500, r->>'total');
  insert into resultats (test, ok, detail) values ('Contributeurs : 3 (déclaré, refusé et remboursé exclus)', jsonb_array_length(r->'contributeurs') = 3, (r->'contributeurs')::text);
  insert into resultats (test, ok, detail) values ('Aucune référence ni numéro ni montant déclaré lisible en public',
    t !~ '99280000' and t !~ '0000000001' and t !~ 'reference' and t !~ 'numero_expediteur' and t !~ '40000', '');
  insert into resultats (test, ok, detail) values ('« Anonyme » : nom non transmis',
    exists (select 1 from jsonb_array_elements(r->'contributeurs') x where x->>'code' = (select code from codes where nom = 'V2') and x->'nom' = 'null'::jsonb), '');
end $$;
reset role;

-- ---------- 9. Lots débloqués transmis à Titres et lots (41 500 Ar : 1 lot, MOST Eliminator) ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000028d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000028d1', true);
do $$ declare n int; begin
  n := public.synchroniser_lots_cagnotte((select id from ids where nom = 'S'));
  insert into resultats (test, ok, detail) values ('41 500 Ar : 1 lot débloqué, MOST Eliminator seulement',
    n = 1 and (select array_agg(categorie order by categorie) from public.lots where saison_id = (select id from ids where nom = 'S') and confirme) = array['most_elim']
    and (select count(*) from public.lots where saison_id = (select id from ids where nom = 'S')) = 11, n || ' lot(s)');
end $$;
reset role;

-- ---------- 10. Saison passée (délai de grâce fini) : don accepté, hors lots ----------
update public.saisons set active = false where id = (select id from ids where nom = 'S');
insert into public.saisons (nom, debut, fin, active, statut) values ('Test 0028 finie', current_date - 60, current_date - 20, true, 'cloture');
insert into ids select 'F', id from public.saisons where nom = 'Test 0028 finie';
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true),
       set_config('request.headers', '{"x-forwarded-for":"192.0.2.99"}', true);
set local role anon;
do $$ declare r jsonb; begin
  r := public.declarer_don('{"montant":"1000","reference":"9928000010","nom":"Après la clôture"}');
  insert into codes values ('F1', r->>'code');
  insert into resultats (test, ok, detail) values ('Après la clôture : don accepté, marqué hors lots', (r->>'hors_lots')::boolean, r::text);
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000028d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000028d1', true);
set local role authenticated;
do $$ declare r jsonb; begin
  perform public.confirmer_don((select id from public.contributions where reference = '9928000010'), 1000,
    to_char((current_date - 18)::timestamp + time '10:00', 'YYYY-MM-DD"T"HH24:MI'));
  r := public.cagnotte_publique();
  insert into resultats (test, ok, detail) values ('Don hors lots : hors du total, compté à part (rendu à la communauté)',
    (r->>'total')::int = 0 and (r->>'hors_lots')::int = 1000, r::text);
  begin perform public.effacer_donnees_cagnotte((select id from ids where nom = 'F'));
    insert into resultats (test, ok, detail) values ('Effacement des données privées refusé avant le classement final', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Effacement des données privées refusé avant le classement final', sqlerrm like '%classement final%', sqlerrm); end;
end $$;
reset role;
insert into public.publications (saison_id, type, coupure, contenu) values ((select id from ids where nom = 'F'), 'final', clock_timestamp(), '{}');
set local role authenticated;
do $$ declare n int; begin
  n := public.effacer_donnees_cagnotte((select id from ids where nom = 'F'));
  insert into resultats (test, ok, detail) values ('Après le classement final : référence et numéro effacés, montant et code gardés',
    n = 1 and (select reference is null and numero_expediteur is null and montant_confirme = 1000 and donnees_effacees_le is not null
                 from public.contributions where numero = (select substr(code, 5)::int from codes where nom = 'F1')), n || ' don(s)');
end $$;
reset role;

-- ---------- 11. Cagnotte fermée (interrupteur de secours) ----------
update public.parametres set valeur = 'false' where cle = 'cagnotte_ouverte';
set local role anon;
do $$ begin
  begin perform public.declarer_don('{"montant":"1000","reference":"9928000011","nom":"Fermée"}');
    insert into resultats (test, ok, detail) values ('Cagnotte fermée par le réglage : déclaration refusée', false, 'acceptée');
  exception when others then insert into resultats (test, ok, detail) values ('Cagnotte fermée par le réglage : déclaration refusée', sqlerrm like '%pas ouverte%', sqlerrm); end;
end $$;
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

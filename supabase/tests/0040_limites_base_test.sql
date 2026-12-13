-- =====================================================================
-- DFMM · Test de la migration 0040 (limites dans la base, lot 4 de l'audit)
-- À exécuter APRÈS la migration 0040. Faux comptes seulement (@test.invalid), faux matricules 99401 à 99406
-- posés à la main (le compteur des matricules n'est pas touché), fausse saison, faux événements.
-- La vraie saison active est mise de côté le temps du test. Aucun appel extérieur.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- Les envois simultanés (verrous) se vérifient à part, avec plusieurs connexions : ici, on vérifie
-- la présence des verrous et les limites envoi après envoi.
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

create function pg_temp.u(p_qui text) returns text language sql as $$ select '00000000-0000-4000-8000-0000000040' || p_qui || '1' $$;
create function pg_temp.comme(p_qui text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || pg_temp.u(p_qui) || '"}', true),
         set_config('request.jwt.claim.sub', pg_temp.u(p_qui), true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
-- Lance une commande ; renvoie 'ok' ou le message d'erreur.
create function pg_temp.essai(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlerrm; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

-- Faux comptes : A, B, C, D membres actifs ; F Katana (administrateur).
insert into auth.users (id, email)
  select pg_temp.u(x)::uuid, 'faux.40' || x || '@test.invalid' from unnest(array['a', 'b', 'c', 'd', 'f']) x;
insert into public.admins (user_id) values (pg_temp.u('f')::uuid);
do $$
declare x bigint; v text;
begin
  foreach v in array array['a', 'b', 'c', 'd', 'f'] loop
    insert into public.membres (user_id, matricule, nom_gamer, statut)
      values (pg_temp.u(v)::uuid, 99400 + ascii(v) - 96, 'Faux 40' || upper(v), 'actif') returning id into x;
    insert into ids values (upper(v), x);
  end loop;
end $$;
update public.saisons set active = false where active;
insert into public.saisons (nom, debut, fin, active, statut) values ('Test 0040 en cours', current_date - 10, current_date + 40, true, 'en_cours');

-- ---------- 1. Réglages et minimum ----------
-- (Les 3 réglages du code e-mail, migration 0044, ont aussi un minimum : ils sont mis de côté ici.)
do $$
declare n int; r text;
begin
  select count(*) into n from public.parametres
   where (cle, valeur) in (('messages_katana_max_jour', '20'::jsonb), ('matchs_libres_max_jour', '3'::jsonb), ('discussions_max_jour', '200'::jsonb));
  insert into resultats (test, ok, detail) values ('3 réglages ajoutés (20 messages à Katana, 3 matchs libres, 200 messages de discussion par 24 h)', n = 3, n || ' réglage(s)');
  select count(*) into n from public.parametres where minimum = 1
   and cle in ('agenda_conservation_jours', 'discussions_conservation_jours', 'periodicite_jours', 'longueur_max_court', 'longueur_max_long');
  insert into resultats (test, ok, detail) values ('Minimum 1 sur 5 réglages', n = 5
    and (select count(*) from public.parametres where minimum is not null and cle not like 'code\_email\_%') = 5, n || ' réglage(s)');
  r := pg_temp.essai($q$update public.parametres set valeur = '0' where cle = 'agenda_conservation_jours'$q$);
  insert into resultats (test, ok, detail) values ('Conservation de l''agenda à 0 : refusée', r like '%1 au moins%', r);
  r := pg_temp.essai($q$update public.parametres set valeur = '0' where cle = 'discussions_conservation_jours'$q$);
  insert into resultats (test, ok, detail) values ('Conservation des discussions à 0 : refusée', r like '%1 au moins%', r);
  r := pg_temp.essai($q$update public.parametres set valeur = '1' where cle = 'agenda_conservation_jours'$q$);
  insert into resultats (test, ok, detail) values ('Conservation de l''agenda à 1 : acceptée', r = 'ok', r);
  r := pg_temp.essai($q$update public.parametres set valeur = '0' where cle = 'messages_katana_max_jour'$q$);
  insert into resultats (test, ok, detail) values ('Réglage sans minimum : 0 accepté (comme avant)', r = 'ok', r);
  r := pg_temp.essai($q$update public.parametres set valeur = '-1' where cle = 'messages_katana_max_jour'$q$);
  insert into resultats (test, ok, detail) values ('Nombre négatif : toujours refusé', r like '%entier positif%', r);
  r := pg_temp.essai($q$update public.parametres set minimum = null where cle = 'agenda_conservation_jours'$q$);
  insert into resultats (test, ok, detail) values ('(contrôle) Katana ne peut changer que la valeur depuis le site',
    not has_column_privilege('authenticated', 'public.parametres', 'minimum', 'update')
    and has_column_privilege('authenticated', 'public.parametres', 'valeur', 'update'), 'droits par colonne');
end $$;
update public.parametres set valeur = '30', minimum = 1 where cle = 'agenda_conservation_jours';

-- ---------- 2. Discussions : limite par 24 h, verrou ----------
update public.parametres set valeur = '3' where cle = 'discussions_max_jour';
update public.parametres set valeur = '100' where cle = 'discussions_max_minute';
-- Un message d'il y a 25 h ne compte plus.
insert into public.discussions_groupes (cle) values ('general') on conflict do nothing;
insert into public.discussions_messages (groupe_id, membre_id, texte, cree_le)
  select id, pg_temp.id('A'), 'Ancien message (test 0040)', clock_timestamp() - interval '25 hours' from public.discussions_groupes where cle = 'general';
select pg_temp.comme('a'); set local role authenticated;
do $$ declare r1 text; r2 text; r3 text; r4 text; begin
  r1 := pg_temp.essai($q$select public.discussions_ecrire('general', 'Message 1 (test 0040)')$q$);
  r2 := pg_temp.essai($q$select public.discussions_ecrire('general', 'Message 2 (test 0040)')$q$);
  r3 := pg_temp.essai($q$select public.discussions_ecrire('league', 'Message 3 (test 0040)')$q$);
  r4 := pg_temp.essai($q$select public.discussions_ecrire('general', 'Message 4 (test 0040)')$q$);
  insert into resultats (test, ok, detail) values ('Discussions : 3 messages en 24 h acceptés (tous groupes confondus, ancien message non compté)',
    r1 = 'ok' and r2 = 'ok' and r3 = 'ok', r1 || ' / ' || r2 || ' / ' || r3);
  insert into resultats (test, ok, detail) values ('Discussions : 4e message refusé (limite de 24 h)', r4 like 'Limite de 3 messages en 24 heures%', r4);
end $$; reset role;
select pg_temp.comme('f'); set local role authenticated;
do $$ declare r text := 'ok'; i int; begin
  for i in 1..5 loop if r = 'ok' then r := pg_temp.essai($q$select public.discussions_ecrire('general', 'Katana (test 0040)')$q$); end if; end loop;
  insert into resultats (test, ok, detail) values ('Discussions : Katana non limité (5 messages)', r = 'ok', r);
end $$; reset role;
update public.parametres set valeur = '2' where cle = 'discussions_max_minute';
update public.parametres set valeur = '200' where cle = 'discussions_max_jour';
select pg_temp.comme('b'); set local role authenticated;
do $$ declare r1 text; r2 text; r3 text; begin
  r1 := pg_temp.essai($q$select public.discussions_ecrire('general', 'B1 (test 0040)')$q$);
  r2 := pg_temp.essai($q$select public.discussions_ecrire('general', 'B2 (test 0040)')$q$);
  r3 := pg_temp.essai($q$select public.discussions_ecrire('general', 'B3 (test 0040)')$q$);
  insert into resultats (test, ok, detail) values ('Discussions : limite par minute toujours là', r1 = 'ok' and r2 = 'ok' and r3 like 'Trop de messages en une minute%', r3);
end $$; reset role;
update public.parametres set valeur = '10' where cle = 'discussions_max_minute';

-- ---------- 3. Agenda : verrou par événement, places et taille ----------
do $$ declare e bigint; begin
  insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe, places)
    values ('detonation', 'tournoi', 'Tournoi (test 0040)', clock_timestamp() + interval '2 days', 2, 2) returning id into e;
  insert into ids values ('TOURNOI', e);
  insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe)
    values ('extraction', 'rendez_vous', 'Rendez-vous (test 0040)', clock_timestamp() + interval '2 days', 2) returning id into e;
  insert into ids values ('RDV', e);
end $$;
select pg_temp.comme('a'); set local role authenticated;
do $$ begin perform public.agenda_creer_equipe(pg_temp.id('TOURNOI'), 'Équipe A 40'); perform public.agenda_creer_equipe(pg_temp.id('RDV'), 'Squad A 40'); end $$; reset role;
select pg_temp.comme('b'); set local role authenticated;
do $$ begin perform public.agenda_creer_equipe(pg_temp.id('TOURNOI'), 'Équipe B 40'); end $$; reset role;
insert into ids select 'SQUAD', id from public.agenda_equipes where evenement_id = pg_temp.id('RDV');
select pg_temp.comme('c'); set local role authenticated;
do $$ declare r text; begin
  r := pg_temp.essai(format('select public.agenda_creer_equipe(%s, %L)', pg_temp.id('TOURNOI'), 'Équipe C 40'));
  insert into resultats (test, ok, detail) values ('Agenda : tournoi complet (2 équipes) : 3e équipe refusée', r like 'Le tournoi est complet%', r);
  r := pg_temp.essai(format('select public.agenda_rejoindre_equipe(%s)', pg_temp.id('SQUAD')));
  insert into resultats (test, ok, detail) values ('Agenda : rejoindre un squad avec une place libre', r = 'ok', r);
end $$; reset role;
select pg_temp.comme('d'); set local role authenticated;
do $$ declare r text; begin
  r := pg_temp.essai(format('select public.agenda_rejoindre_equipe(%s)', pg_temp.id('SQUAD')));
  insert into resultats (test, ok, detail) values ('Agenda : squad complet (2 joueurs) : refusé', r like '%est complet (2 joueurs)%', r);
  r := pg_temp.essai('select public.agenda_rejoindre_equipe(-1)');
  insert into resultats (test, ok, detail) values ('Agenda : squad inexistant : message clair', r = 'Squad ou équipe introuvable.', r);
  r := pg_temp.essai(format('select public.agenda_participer(%s, true)', pg_temp.id('RDV')));
  insert into resultats (test, ok, detail) values ('Agenda : « Je participe » marche toujours', r = 'ok', r);
end $$; reset role;
do $$ declare n int; begin
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname in ('agenda_participer', 'agenda_creer_equipe', 'agenda_rejoindre_equipe', 'agenda_quitter_equipe')
     and p.prosrc like '%agenda_verrou%';
  insert into resultats (test, ok, detail) values ('Agenda : verrou par événement dans les 4 fonctions d''inscription', n = 4, n || ' fonction(s)');
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname in ('discussions_ecrire', 'ecrire_a_katana', 'declarer_match_libre')
     and p.prosrc like '%pg_advisory_xact_lock%';
  insert into resultats (test, ok, detail) values ('Verrou par membre : discussions, messages à Katana, matchs libres', n = 3, n || ' fonction(s)');
end $$;

-- ---------- 4. Messages à Katana : limite par 24 h ----------
update public.parametres set valeur = '2' where cle = 'messages_katana_max_jour';
insert into public.messages (membre_id, de_katana, texte, cree_le) values (pg_temp.id('A'), false, 'Ancien (test 0040)', clock_timestamp() - interval '25 hours');
insert into public.messages (membre_id, de_katana, texte) values (pg_temp.id('A'), true, 'Réponse de Katana (test 0040)');
select pg_temp.comme('a'); set local role authenticated;
do $$ declare r1 text; r2 text; r3 text; begin
  r1 := pg_temp.essai($q$select public.ecrire_a_katana('Message 1 (test 0040)')$q$);
  r2 := pg_temp.essai($q$select public.ecrire_a_katana('Message 2 (test 0040)')$q$);
  r3 := pg_temp.essai($q$select public.ecrire_a_katana('Message 3 (test 0040)')$q$);
  insert into resultats (test, ok, detail) values ('Messages à Katana : 2 en 24 h acceptés (ancien message et réponses de Katana non comptés)', r1 = 'ok' and r2 = 'ok', r1 || ' / ' || r2);
  insert into resultats (test, ok, detail) values ('Messages à Katana : 3e refusé', r3 like 'Limite de 2 messages à Katana en 24 heures%', r3);
end $$; reset role;
select pg_temp.comme('b'); set local role authenticated;
do $$ declare r text; begin
  r := pg_temp.essai($q$select public.ecrire_a_katana('Message de B (test 0040)')$q$);
  insert into resultats (test, ok, detail) values ('Messages à Katana : la limite est par membre (B peut écrire)', r = 'ok', r);
end $$; reset role;

-- ---------- 5. Matchs libres : limite par organisateur et par 24 h ----------
update public.parametres set valeur = 'true' where cle = 'matchs_libres_ouverts';
update public.parametres set valeur = '1' where cle = 'matchs_libres_max_jour';
select pg_temp.comme('a'); set local role authenticated;
do $$ declare r1 text; r2 text; v_carte text := (public.liste_cartes_libres())[1]; p text; begin
  p := jsonb_build_object('debut', (clock_timestamp() + interval '1 day')::text, 'carte', v_carte, 'resp_haavk', 99402, 'resp_gti', 99403)::text;
  r1 := pg_temp.essai(format('select public.declarer_match_libre(%L::jsonb)', p));
  r2 := pg_temp.essai(format('select public.declarer_match_libre(%L::jsonb)', p));
  insert into resultats (test, ok, detail) values ('Matchs libres : 1re déclaration acceptée', r1 = 'ok', r1);
  insert into resultats (test, ok, detail) values ('Matchs libres : 2e déclaration en 24 h refusée (limite 1)', r2 like 'Limite de 1 matchs libres déclarés en 24 heures%', r2);
end $$; reset role;
update public.creneaux set cree_le = clock_timestamp() - interval '25 hours' where organisateur_id = pg_temp.id('A');
select pg_temp.comme('a'); set local role authenticated;
do $$ declare r text; p text; begin
  p := jsonb_build_object('debut', (clock_timestamp() + interval '2 days')::text, 'carte', (public.liste_cartes_libres())[1], 'resp_haavk', 99402, 'resp_gti', 99403)::text;
  r := pg_temp.essai(format('select public.declarer_match_libre(%L::jsonb)', p));
  insert into resultats (test, ok, detail) values ('Matchs libres : déclaration d''il y a 25 h non comptée', r = 'ok', r);
end $$; reset role;

-- ---------- 6. Rappels : adresses de notification reconnues ----------
do $$ begin
  insert into resultats (test, ok, detail) values ('Adresses reconnues : Google, Mozilla, Apple, Microsoft',
    public.push_adresse_valide('https://fcm.googleapis.com/fcm/send/abc:XYZ')
    and public.push_adresse_valide('https://updates.push.services.mozilla.com/wpush/v2/gAAAA')
    and public.push_adresse_valide('https://web.push.apple.com/QGx2')
    and public.push_adresse_valide('https://wns2-par02p.notify.windows.com/w/?token=AwYAAA'), '4 adresses');
  insert into resultats (test, ok, detail) values ('Adresses refusées : autre site, faux sous-domaine, http, adresse cachée dans le chemin',
    not public.push_adresse_valide('https://exemple.com/notif')
    and not public.push_adresse_valide('https://fcm.googleapis.com.exemple.com/x')
    and not public.push_adresse_valide('http://fcm.googleapis.com/fcm/send/abc')
    and not public.push_adresse_valide('https://exemple.com/?u=https://fcm.googleapis.com/')
    and not public.push_adresse_valide('https://fcm.googleapis.com/')
    and not public.push_adresse_valide(null), '6 adresses');
end $$;
select pg_temp.comme('a'); set local role authenticated;
do $$ declare r1 text; r2 text; k text := repeat('A', 87); a text := repeat('b', 22); begin
  r1 := pg_temp.essai(format('select public.abonner_rappels(%L::jsonb)',
          jsonb_build_object('endpoint', 'https://exemple.com/test-0040', 'p256dh', k, 'auth', a)::text));
  r2 := pg_temp.essai(format('select public.abonner_rappels(%L::jsonb)',
          jsonb_build_object('endpoint', 'https://fcm.googleapis.com/fcm/send/test-0040', 'p256dh', k, 'auth', a)::text));
  insert into resultats (test, ok, detail) values ('Rappels : adresse d''un autre site refusée', r1 like 'Adresse de notification invalide%', r1);
  insert into resultats (test, ok, detail) values ('Rappels : adresse Google acceptée', r2 = 'ok', r2);
end $$; reset role;

-- ---------- 7. Une seule demande en cours par type et par membre ----------
do $$ declare r text; begin
  insert into public.demandes (membre_id, type) values (pg_temp.id('A'), 'compte2');
  r := pg_temp.essai(format($q$insert into public.demandes (membre_id, type) values (%s, 'compte2')$q$, pg_temp.id('A')));
  insert into resultats (test, ok, detail) values ('2e demande d''ajout de compte en cours : refusée avec un message clair', r = 'Une demande d''ajout de compte est déjà en cours.', r);
  r := pg_temp.essai(format($q$insert into public.demandes (membre_id, type) values (%s, 'effacement')$q$, pg_temp.id('A')));
  insert into resultats (test, ok, detail) values ('Autre type de demande : accepté', r = 'ok', r);
  r := pg_temp.essai(format($q$insert into public.demandes (membre_id, type) values (%s, 'compte2')$q$, pg_temp.id('B')));
  insert into resultats (test, ok, detail) values ('Même type pour un autre membre : accepté', r = 'ok', r);
  update public.demandes set statut = 'refusee', decide_le = clock_timestamp() where membre_id = pg_temp.id('A') and type = 'compte2';
  r := pg_temp.essai(format($q$insert into public.demandes (membre_id, type) values (%s, 'compte2')$q$, pg_temp.id('A')));
  insert into resultats (test, ok, detail) values ('Après une demande refusée : nouvelle demande acceptée', r = 'ok', r);
  r := pg_temp.essai(format($q$insert into public.demandes (membre_id, type, statut, decide_le) values (%s, 'retrait', 'acceptee', clock_timestamp())$q$, pg_temp.id('C')))
    || ' / ' || pg_temp.essai(format($q$insert into public.demandes (membre_id, type, statut, decide_le) values (%s, 'retrait', 'acceptee', clock_timestamp())$q$, pg_temp.id('C')));
  insert into resultats (test, ok, detail) values ('Demandes déjà décidées : pas concernées', r = 'ok / ok', r);
  r := pg_temp.essai(format($q$insert into public.demandes (membre_id, type, details) values (%s, 'pseudo', '{"compte_id":"1"}')$q$, pg_temp.id('D')))
    || ' / ' || pg_temp.essai(format($q$insert into public.demandes (membre_id, type, details) values (%s, 'pseudo', '{"compte_id":"2"}')$q$, pg_temp.id('D')));
  insert into resultats (test, ok, detail) values ('Changement de pseudo : une demande par compte de jeu (pas concerné)', r = 'ok / ok', r);
  -- Garantie finale : même sans le déclencheur, l'index refuse le doublon.
  alter table public.demandes disable trigger demandes_une_en_cours;
  r := pg_temp.essai(format($q$insert into public.demandes (membre_id, type) values (%s, 'effacement')$q$, pg_temp.id('A')));
  alter table public.demandes enable trigger demandes_une_en_cours;
  insert into resultats (test, ok, detail) values ('Index unique : doublon refusé même sans le déclencheur', r like '%demandes_une_en_cours_idx%', r);
end $$;
select pg_temp.comme('d'); set local role authenticated;
do $$ declare r text; begin
  r := pg_temp.essai('select public.demander_effacement()');
  r := pg_temp.essai('select public.demander_effacement()');
  insert into resultats (test, ok, detail) values ('Demande d''effacement par le site, deux fois : la 2e refusée', r = 'Une demande d''effacement est déjà en cours.', r);
end $$; reset role;

-- ---------- 8. Droits ----------
do $$ begin
  insert into resultats (test, ok, detail) values ('Nouvelles fonctions internes fermées aux visiteurs et aux membres',
    not has_function_privilege('anon', 'public.agenda_verrou(bigint)', 'execute')
    and not has_function_privilege('authenticated', 'public.agenda_verrou(bigint)', 'execute')
    and not has_function_privilege('authenticated', 'public.push_adresse_valide(text)', 'execute')
    and not has_function_privilege('authenticated', 'public.demandes_une_en_cours()', 'execute'), 'droits');
  insert into resultats (test, ok, detail) values ('Fonctions remplacées : droits gardés',
    has_function_privilege('authenticated', 'public.discussions_ecrire(text, text)', 'execute')
    and has_function_privilege('authenticated', 'public.ecrire_a_katana(text, bigint)', 'execute')
    and has_function_privilege('authenticated', 'public.declarer_match_libre(jsonb)', 'execute')
    and has_function_privilege('authenticated', 'public.abonner_rappels(jsonb)', 'execute')
    and has_function_privilege('authenticated', 'public.agenda_rejoindre_equipe(bigint)', 'execute')
    and not has_function_privilege('anon', 'public.agenda_rejoindre_equipe(bigint)', 'execute')
    and not has_function_privilege('anon', 'public.ecrire_a_katana(text, bigint)', 'execute'), 'droits');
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

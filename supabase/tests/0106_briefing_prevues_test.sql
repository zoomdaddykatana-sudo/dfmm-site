-- =====================================================================
-- DFMM · Test de la migration 0106 (Salle de briefing : séances programmées, invitations par lot)
-- À exécuter APRÈS la migration 0106. Faux comptes seulement (@test.invalid), faux matricule 99121 à 99124.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;
create function pg_temp.comme(p text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000106' || p || '"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000106' || p, true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
-- Garde le numéro rendu sous un nom.
create function pg_temp.note(p text, p_id bigint) returns void language sql as $$ insert into ids values (p, p_id) on conflict (nom) do update set id = excluded.id $$;
create function pg_temp.verif(p_test text, p_ok boolean, p_detail text default '') returns void language sql as $$
  insert into resultats (test, ok, detail) values (p_test, coalesce(p_ok, false), p_detail)
$$;
-- p_attendu nul : doit être accepté ; sinon le message doit le contenir.
create function pg_temp.essai(p_test text, p_sql text, p_attendu text default null) returns void language plpgsql as $$
begin
  execute p_sql;
  insert into resultats (test, ok, detail) values (p_test, p_attendu is null, 'accepté');
exception when others then
  insert into resultats (test, ok, detail) values (p_test, p_attendu is not null and position(p_attendu in sqlerrm) > 0, sqlerrm);
end $$;
-- Heure de Madagascar dans p_dans, comme la page l'envoie (sans fuseau).
create function pg_temp.dans(p interval) returns timestamp language sql as $$ select date_trunc('minute', clock_timestamp() + p) at time zone 'Indian/Antananarivo' $$;
create function pg_temp.prevue(p text) returns jsonb language sql as $$ select x from jsonb_array_elements(public.briefing_liste() -> 'prevues') x where (x ->> 'id')::bigint = pg_temp.id(p) $$;
create function pg_temp.ouverte(p text) returns jsonb language sql as $$ select x from jsonb_array_elements(public.briefing_liste() -> 'seances') x where (x ->> 'id')::bigint = pg_temp.id(p) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- 00 = Katana (administrateur), 01 à 03 = membres, 04 = suspendu, 09 = visiteur extérieur.
insert into auth.users (id, email, raw_app_meta_data) select ('00000000-0000-4000-8000-0000000106' || x)::uuid, 'faux.106.' || x || '@test.invalid',
  case x when '09' then '{"dfmm_role":"visiteur"}'::jsonb else '{}'::jsonb end from unnest(array['00', '01', '02', '03', '04', '09']) x;
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000010600');
insert into public.membres (user_id, matricule, nom_gamer, statut) select ('00000000-0000-4000-8000-0000000106' || x)::uuid, 99120 + x::int, 'Faux 106-' || x, 'actif' from unnest(array['01', '02', '03', '04']) x;
insert into ids select 'm' || right(m.matricule::text, 1), m.id from public.membres m where m.matricule between 99121 and 99124;
insert into public.sanctions (membre_id, type, motif, debut, fin, recours_jusqu) values (pg_temp.id('m4'), 'suspension', 'Essai 0106', clock_timestamp() - interval '1 hour', clock_timestamp() + interval '1 day', clock_timestamp() + interval '1 day');
update public.parametres set valeur = '3' where cle = 'briefing_invites_max';
update public.parametres set valeur = 'true' where cle = 'briefing_ouvert';

select pg_temp.comme('00');
set local role authenticated;
insert into ids select 'c1', public.briefing_carte_ajouter('Test 0106', 'test-0106-a.jpg', 1024, 1024);
-- Programmer
insert into ids select 's', public.briefing_programmer('  Séance 0106 ', pg_temp.id('c1'), pg_temp.dans('2 days'));
insert into ids select 's2', public.briefing_programmer('Séance 0106 bis', null, pg_temp.dans('1 day'));
select pg_temp.verif('Prévue : titre, carte et heure dans la liste', pg_temp.prevue('s') ->> 'titre' = 'Séance 0106' and pg_temp.prevue('s') ->> 'carte' = 'Test 0106');
select pg_temp.verif('Heure de Madagascar convertie : UTC+3', (pg_temp.prevue('s') ->> 'prevu_le')::timestamptz = (pg_temp.dans('2 days') - interval '3 hours') at time zone 'UTC');
select pg_temp.verif('La plus proche d''abord', (select array_agg((x ->> 'id')::bigint order by n) from jsonb_array_elements(public.briefing_liste() -> 'prevues') with ordinality t(x, n) where (x ->> 'id')::bigint in (pg_temp.id('s'), pg_temp.id('s2'))) = array[pg_temp.id('s2'), pg_temp.id('s')]);
select pg_temp.verif('Absente de « seances » (ancienne version du site)', pg_temp.ouverte('s') is null);
select pg_temp.essai('Heure passée : refusée', $q$select public.briefing_programmer('X', null, pg_temp.dans('-1 minute'))$q$, 'déjà passée');
select pg_temp.essai('Sans heure : refusée', $q$select public.briefing_programmer('X', null, null)$q$, 'Choisis une date');
select pg_temp.essai('Date infinie : refusée', $q$select public.briefing_programmer('X', null, 'infinity')$q$, 'année qui vient');
select pg_temp.essai('Titre vide : refusé', $q$select public.briefing_programmer(' ', null, pg_temp.dans('1 day'))$q$, 'titre_check');
select pg_temp.essai('Carte inconnue : refusée', $q$select public.briefing_programmer('X', -1, pg_temp.dans('1 day'))$q$, 'Carte introuvable');
select public.briefing_reprogrammer(pg_temp.id('s'), pg_temp.dans('3 hours'));
select pg_temp.verif('Heure modifiée', (pg_temp.prevue('s') ->> 'prevu_le')::timestamptz between clock_timestamp() + interval '178 minutes' and clock_timestamp() + interval '181 minutes');
select pg_temp.essai('Modifier vers le passé : refusé', $q$select public.briefing_reprogrammer(pg_temp.id('s'), pg_temp.dans('-1 day'))$q$, 'déjà passée');

-- Invitations par lot : un résultat par membre
select pg_temp.essai('Invitation 1', $q$select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m1'), 'parle')$q$);
select pg_temp.essai('Invitation 2', $q$select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'ecoute')$q$);
select pg_temp.essai('Même invitation renvoyée : acceptée', $q$select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'ecoute')$q$);
select pg_temp.essai('Invitation 3 (suspendu)', $q$select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m4'), 'ecoute')$q$);
select pg_temp.essai('Séance pleine : la suivante est refusée', $q$select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m3'), 'ecoute')$q$, 'Nombre maximal');
select pg_temp.essai('Séance pleine : changer un rôle reste possible', $q$select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'parle')$q$);
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'ecoute');
select pg_temp.essai('Rôle vide : refusé', $q$select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), null)$q$, 'Rôle inconnu');
select pg_temp.essai('Séance inconnue', $q$select public.briefing_inviter(-1, pg_temp.id('m1'), 'parle')$q$, 'introuvable');
select pg_temp.essai('Visiteur extérieur : séance ouverte exigée', $q$select public.briefing_visiteur(pg_temp.id('s'), 'faux.106.09@test.invalid', true)$q$, 'Ouvre la séance');
select pg_temp.essai('Rien à dessiner avant l''ouverture', $q$select public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"stylo","c":"#E53935","e":4,"p":[[0.5,0.5]]}')$q$, 'Séance fermée');
select pg_temp.essai('Prévue : ne se ferme pas', $q$select public.briefing_fermer(pg_temp.id('s'))$q$, 'Séance introuvable');
select pg_temp.essai('Prévue : ne se rouvre pas', $q$select public.briefing_rouvrir(pg_temp.id('s'))$q$, 'Séance introuvable');
select pg_temp.essai('Prévue : s''annule, ne se supprime pas', $q$select public.briefing_supprimer(pg_temp.id('s'))$q$, 'Ferme la séance');
select pg_temp.verif('Compteurs', pg_temp.prevue('s') ->> 'parlent' = '1' and pg_temp.prevue('s') ->> 'ecoutent' = '2');
reset role;
select pg_temp.verif('Une seule notification par membre', (select count(*) = 1 and bool_and(texte like '%« Séance 0106 »%') from public.notifications where membre_id = pg_temp.id('m2')));
select pg_temp.verif('Voix refusée avant l''ouverture, même à l''hôte', public.briefing_voix_acces('00000000-0000-4000-8000-000000010600', pg_temp.id('s')) is null and public.briefing_voix_acces('00000000-0000-4000-8000-000000010601', pg_temp.id('s')) is null);

-- Membre invité : titre, heure, carte, rôle, rien d'autre
select pg_temp.comme('01');
set local role authenticated;
select pg_temp.verif('Membre : sa séance prévue, quatre informations', (select array_agg(k order by k) from jsonb_object_keys(pg_temp.prevue('s')) k) = array['carte', 'id', 'prevu_le', 'role', 'titre'] and pg_temp.prevue('s') ->> 'role' = 'parle');
select pg_temp.verif('Membre : pas celle où il n''est pas invité', pg_temp.prevue('s2') is null);
select pg_temp.verif('Membre : aucun droit de salle', public.briefing_role(pg_temp.id('s')) is null and public.briefing_paroles(pg_temp.id('s')) is null);
select pg_temp.essai('Membre : n''entre pas', $q$select public.briefing_seance(pg_temp.id('s'))$q$, 'réservée');
select pg_temp.essai('Membre : ne lève pas la main', $q$select public.briefing_main(pg_temp.id('s'), true)$q$, 'réservée');
select pg_temp.verif('Membre : table fermée', not exists (select 1 from public.briefing_seances));
select pg_temp.essai('Membre : ne programme pas', $q$select public.briefing_programmer('X', null, pg_temp.dans('1 day'))$q$, 'administrat');
select pg_temp.essai('Membre : ne change pas l''heure', $q$select public.briefing_reprogrammer(pg_temp.id('s'), pg_temp.dans('1 day'))$q$, 'administrat');
select pg_temp.essai('Membre : n''ouvre pas', $q$select public.briefing_ouvrir(pg_temp.id('s'))$q$, 'administrat');
select pg_temp.essai('Membre : n''annule pas', $q$select public.briefing_annuler(pg_temp.id('s'))$q$, 'administrat');
select pg_temp.essai('Conversion interne : fermée', $q$select public.briefing_instant(pg_temp.dans('1 day'))$q$, 'permission denied');
select pg_temp.comme('03');
select pg_temp.verif('Non-invité : rien', public.briefing_liste() -> 'prevues' = '[]');
select pg_temp.comme('04');
select pg_temp.verif('Suspendu : rien', public.briefing_liste() -> 'prevues' = '[]');
select pg_temp.comme('09');
select pg_temp.verif('Visiteur extérieur : rien', coalesce(public.briefing_liste() -> 'prevues', '[]') = '[]');
reset role;
update public.parametres set valeur = 'false' where cle = 'briefing_ouvert';
select pg_temp.comme('01');
select pg_temp.verif('Salle fermée aux invités : rien', public.briefing_liste() -> 'prevues' = '[]');
update public.parametres set valeur = 'true' where cle = 'briefing_ouvert';
set local role anon;
select pg_temp.essai('Non connecté : ne programme pas', $q$select public.briefing_programmer('X', null, pg_temp.dans('1 day'))$q$, 'permission denied');
select pg_temp.essai('Non connecté : n''ouvre pas', $q$select public.briefing_ouvrir(1)$q$, 'permission denied');
select pg_temp.essai('Non connecté : ne change pas l''heure', $q$select public.briefing_reprogrammer(1, pg_temp.dans('1 day'))$q$, 'permission denied');
select pg_temp.essai('Non connecté : n''annule pas', $q$select public.briefing_annuler(1)$q$, 'permission denied');
reset role;

-- En retard : rien ne s'ouvre seul, l'ouverture compte la durée à partir de maintenant
update public.briefing_seances set prevu_le = clock_timestamp() - interval '29 days' where id = pg_temp.id('s');
update public.briefing_seances set prevu_le = clock_timestamp() - interval '31 days' where id = pg_temp.id('s2');
insert into public.briefing_invites (seance_id, membre_id, role) values (pg_temp.id('s2'), pg_temp.id('m3'), 'ecoute');
select public.briefing_menage();
select pg_temp.verif('Ménage : prévue depuis 29 jours gardée, toujours prévue', exists (select 1 from public.briefing_seances where id = pg_temp.id('s') and statut = 'prevue'));
select pg_temp.verif('Ménage : jamais ouverte depuis 31 jours, supprimée avec ses invités', not exists (select 1 from public.briefing_seances where id = pg_temp.id('s2')) and not exists (select 1 from public.briefing_invites where seance_id = pg_temp.id('s2')));
select pg_temp.comme('00');
set local role authenticated;
select public.briefing_ouvrir(pg_temp.id('s'));
select pg_temp.verif('Ouverte : invités gardés, plus dans les prévues', pg_temp.prevue('s') is null and pg_temp.ouverte('s') ->> 'statut' = 'ouverte' and pg_temp.ouverte('s') ->> 'ecoutent' = '2');
select pg_temp.essai('Deuxième ouverture : refusée', $q$select public.briefing_ouvrir(pg_temp.id('s'))$q$, 'plus prévue');
select pg_temp.essai('Déjà ouverte : ne s''annule pas', $q$select public.briefing_annuler(pg_temp.id('s'))$q$, 'plus prévue');
select pg_temp.essai('Déjà ouverte : plus d''heure à changer', $q$select public.briefing_reprogrammer(pg_temp.id('s'), pg_temp.dans('1 day'))$q$, 'plus prévue');
select pg_temp.comme('01');
select pg_temp.verif('Membre : entre après l''ouverture', public.briefing_seance(pg_temp.id('s')) ->> 'role' = 'parle' and pg_temp.ouverte('s') is not null);
reset role;
select public.briefing_menage();
select pg_temp.verif('Ménage : la durée part de l''ouverture', exists (select 1 from public.briefing_seances where id = pg_temp.id('s') and statut = 'ouverte'));
select pg_temp.comme('00');
set local role authenticated;
select public.briefing_fermer(pg_temp.id('s'));
select public.briefing_rouvrir(pg_temp.id('s'));
select pg_temp.verif('Fermer puis rouvrir : comme avant', pg_temp.ouverte('s') ->> 'statut' = 'ouverte');
-- Annuler
insert into ids select 's3', public.briefing_programmer('Séance 0106 ter', null, pg_temp.dans('1 day'));
select public.briefing_inviter(pg_temp.id('s3'), pg_temp.id('m1'), 'parle');
select public.briefing_annuler(pg_temp.id('s3'));
reset role;
select pg_temp.verif('Annulée : supprimée avec ses invités', not exists (select 1 from public.briefing_seances where id = pg_temp.id('s3')) and not exists (select 1 from public.briefing_invites where seance_id = pg_temp.id('s3')));
select pg_temp.essai('Prévue sans heure : impossible en base', $q$insert into public.briefing_seances (titre, statut, ouvert_le) values ('X', 'prevue', null)$q$, 'heure_check');

do $$
declare v_ok int; v_total int; v_ko text;
begin
  select count(*) filter (where ok), count(*), string_agg(test || ' [' || coalesce(detail, '') || ']', ' ; ' order by n) filter (where not ok) into v_ok, v_total, v_ko from resultats;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    v_ok, v_total, case when v_ko is null then 'Tout est bon.' else 'À CORRIGER : ' || v_ko end;
end $$;
rollback;

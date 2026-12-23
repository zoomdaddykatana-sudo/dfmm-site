-- =====================================================================
-- DFMM · Test de la migration 0104 (Salle de briefing : main levée, droits de la voix)
-- À exécuter APRÈS la migration 0104. Faux comptes seulement (@test.invalid), faux matricules 99114 à 99118.
-- Aucun appel réel à LiveKit : le réveil de la fonction est annulé avec le reste.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;
create function pg_temp.comme(p text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000104' || p || '"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000104' || p, true)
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
create function pg_temp.u(p text) returns uuid language sql as $$ select ('00000000-0000-4000-8000-0000000104' || p)::uuid $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- 00 = Katana, 01 = P (parle), 02 et 03 = E et F (écoute), 04 = visiteur, 05 = membre non invité.
insert into auth.users (id, email, raw_app_meta_data) select pg_temp.u(x), 'faux.104.' || x || '@test.invalid', case when x = '04' then '{"dfmm_role":"visiteur"}'::jsonb else '{}' end
  from unnest(array['00', '01', '02', '03', '04', '05']) x;
insert into public.admins (user_id) values (pg_temp.u('00'));
insert into public.membres (user_id, matricule, nom_gamer, statut) select pg_temp.u(x), 99113 + x::int, 'Faux 104-' || x, 'actif' from unnest(array['01', '02', '03', '05']) x;
insert into ids select 'm' || (matricule - 99113), id from public.membres where matricule between 99114 and 99118;
-- Droits d'un salon vus par la fonction de contrôle, et coupures demandées.
create function pg_temp.salon() returns jsonb language sql security definer as $$
  select x from jsonb_array_elements(public.briefing_voix_controle()) x where x ->> 'salle' = 'dfmm-briefing-' || pg_temp.id('s') || '-' || (select ouverture from public.briefing_seances where id = pg_temp.id('s')) $$;
create function pg_temp.coupures() returns int language sql security definer as $$ select coalesce(sum(demandes), 0)::int from prive.briefing_voix_salles where seance_id = pg_temp.id('s') $$;
create function pg_temp.acces(p text) returns jsonb language sql security definer as $$ select public.briefing_voix_acces(pg_temp.u(p), pg_temp.id('s')) $$;
create function pg_temp.reposer() returns void language sql security definer as $$ update prive.briefing_mains set leve_le = clock_timestamp() - interval '1 minute' where seance_id = pg_temp.id('s') $$;
create function pg_temp.lignes(p text) returns int language sql security definer as $$ select count(*)::int from public.briefing_parole where seance_id = pg_temp.id('s') and membre_id = pg_temp.id(p) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

select pg_temp.comme('00');
set local role authenticated;
insert into ids select 'c1', public.briefing_carte_ajouter('Test 0104', 'test-0104-a.jpg', 1024, 1024);
insert into ids select 's', public.briefing_creer('Test 0104', pg_temp.id('c1'));
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m1'), 'parle');
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'ecoute');
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m3'), 'ecoute');
select public.briefing_visiteur(pg_temp.id('s'), 'faux.104.04@test.invalid', true);
select pg_temp.verif('Séance : la parole est dans la réponse, aucune demande', public.briefing_seance(pg_temp.id('s')) -> 'parole' -> 'demandes' = '[]');

-- ---------- Laissez-passer ----------
select pg_temp.verif('Hôte : micro, salon de cette ouverture', pg_temp.acces('00') ->> 'parle' = 'true' and pg_temp.acces('00') ->> 'salle' = 'dfmm-briefing-' || pg_temp.id('s') || '-1');
select pg_temp.verif('Invité « parle » : micro', pg_temp.acces('01') ->> 'parle' = 'true');
select pg_temp.verif('Spectateur : écoute', pg_temp.acces('02') ->> 'parle' = 'false' and pg_temp.acces('02') ->> 'role' = 'ecoute');
select pg_temp.verif('Visiteur : écoute, sans nom', pg_temp.acces('04') ->> 'parle' = 'false' and pg_temp.acces('04') ->> 'nom' = 'Visiteur');
select pg_temp.verif('Non invité : aucun laissez-passer', pg_temp.acces('05') is null);
select pg_temp.verif('60 secondes au plus', (pg_temp.acces('01') ->> 'duree')::int = 60 and (pg_temp.acces('04') ->> 'duree')::int between 1 and 60);
reset role;
update public.briefing_visiteurs set expiration = clock_timestamp() + interval '20 seconds' where user_id = pg_temp.u('04');
select pg_temp.verif('Visite presque finie : laissez-passer plus court', (pg_temp.acces('04') ->> 'duree')::int between 1 and 20);

-- ---------- Lever la main ----------
select pg_temp.comme('02');
set local role authenticated;
select pg_temp.verif('Spectateur : sa demande est notée', public.briefing_main(pg_temp.id('s'), true) ->> 'etat' = 'demande');
select pg_temp.verif('Deuxième appui : toujours une seule demande', public.briefing_main(pg_temp.id('s'), true) ->> 'etat' = 'demande' and pg_temp.lignes('m2') = 1);
select pg_temp.verif('Demander ne donne pas le micro', pg_temp.acces('02') ->> 'parle' = 'false');
select pg_temp.essai('Écriture directe : refusée', $q$update public.briefing_parole set etat = 'accordee' where seance_id = pg_temp.id('s')$q$, 'permission denied');
select pg_temp.essai('Insertion directe : refusée', $q$insert into public.briefing_parole (seance_id, membre_id, etat) values (pg_temp.id('s'), pg_temp.id('m2'), 'accordee')$q$, 'permission denied');
select pg_temp.essai('S''accorder la parole : refusé', $q$select public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m2'), 'accorder')$q$, 'administrat');
select pg_temp.essai('Coupure : réservée à l''hôte', $q$select public.briefing_coupure(pg_temp.id('s'))$q$, 'administrat');
select pg_temp.essai('Fonctions du serveur fermées aux joueurs', $q$select public.briefing_voix_config()$q$, 'permission denied');
select pg_temp.essai('Contrôle fermé aux joueurs', $q$select public.briefing_voix_controle()$q$, 'permission denied');
select pg_temp.essai('Laissez-passer fermé aux joueurs', $q$select public.briefing_voix_acces(pg_temp.u('02'), pg_temp.id('s'))$q$, 'permission denied');
select pg_temp.comme('03');
select pg_temp.verif('Un autre spectateur ne voit pas la demande', not exists (select 1 from public.briefing_parole) and not (public.briefing_paroles(pg_temp.id('s')) ? 'demandes') and public.briefing_paroles(pg_temp.id('s')) ->> 'etat' is null);
select pg_temp.verif('Deux demandes en même temps', public.briefing_main(pg_temp.id('s'), true) ->> 'etat' = 'demande');
select pg_temp.verif('Chacun ne lit que la sienne', (select count(*) = 1 from public.briefing_parole));
select pg_temp.comme('01');
select pg_temp.essai('Invité « parle » : inutile', $q$select public.briefing_main(pg_temp.id('s'), true)$q$, 'déjà parler');
select pg_temp.verif('Invité « parle » : ne voit aucune demande', not exists (select 1 from public.briefing_parole));
select pg_temp.comme('04');
select pg_temp.essai('Visiteur : demande refusée', $q$select public.briefing_main(pg_temp.id('s'), true)$q$, 'Réservé aux membres');
select pg_temp.verif('Visiteur : ne voit aucune demande', not exists (select 1 from public.briefing_parole));
select pg_temp.comme('05');
select pg_temp.essai('Non invité : refusé', $q$select public.briefing_main(pg_temp.id('s'), true)$q$, 'réservée aux invités');
select pg_temp.verif('Non invité : état nul', public.briefing_paroles(pg_temp.id('s')) is null);

-- ---------- Accorder, refuser, retirer ----------
select pg_temp.comme('00');
select pg_temp.verif('Hôte : deux demandes dans l''ordre', (select string_agg(d ->> 'nom', ',') from jsonb_array_elements(public.briefing_paroles(pg_temp.id('s')) -> 'demandes') d) = 'Faux 104-02,Faux 104-03');
create temp table avant as select pg_temp.coupures() as n;
select pg_temp.verif('Refuser efface la demande', jsonb_array_length(public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m3'), 'refuser') -> 'demandes') = 1 and pg_temp.lignes('m3') = 0);
select pg_temp.verif('Accorder', public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m2'), 'accorder') -> 'demandes' -> 0 ->> 'etat' = 'accordee');
select pg_temp.verif('Ni refuser ni accorder ne coupent personne', pg_temp.coupures() = (select n from avant));
select pg_temp.essai('Accorder une demande baissée : message clair', $q$select public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m3'), 'accorder')$q$, 'demande a été retirée');
select pg_temp.essai('Accorder à un invité « parle » : refusé', $q$select public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m1'), 'accorder')$q$, 'n''écoute plus');
select pg_temp.essai('Décision inconnue : refusée', $q$select public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m2'), 'autre')$q$, 'inconnue');
select pg_temp.verif('Parole accordée : micro au prochain laissez-passer', pg_temp.acces('02') ->> 'parle' = 'true' and pg_temp.acces('02') ->> 'role' = 'ecoute');
select pg_temp.verif('Contrôle : droits de chacun', pg_temp.salon() -> 'permis' = jsonb_build_object('hote', true, 'm' || pg_temp.id('m1'), true, 'm' || pg_temp.id('m2'), true, 'm' || pg_temp.id('m3'), false, 'v' || pg_temp.u('04'), false), pg_temp.salon()::text);
select pg_temp.comme('02');
select pg_temp.essai('La parole ne donne pas le dessin', $q$select public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"stylo","c":"#E53935","l":0.004,"p":[[0.1,0.1],[0.2,0.2]]}')$q$, 'spectateurs');
select pg_temp.comme('03');
select pg_temp.essai('Relever la main aussitôt : attendre', $q$select public.briefing_main(pg_temp.id('s'), true)$q$, 'quelques secondes');
select pg_temp.reposer();
select pg_temp.essai('Un peu plus tard : accepté', $q$select public.briefing_main(pg_temp.id('s'), true)$q$);
select pg_temp.verif('Baisser la main', public.briefing_main(pg_temp.id('s'), false) ->> 'etat' is null and pg_temp.lignes('m3') = 0);

select pg_temp.comme('00');
update avant set n = pg_temp.coupures();
select public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m2'), 'retirer');
select pg_temp.verif('Retirer la parole : ligne effacée, coupure demandée', pg_temp.lignes('m2') = 0 and pg_temp.coupures() = (select n + 1 from avant));
select pg_temp.verif('Coupure pas encore vérifiée', public.briefing_coupure(pg_temp.id('s')));
select pg_temp.verif('Le contrôle le laisse écouter, sans micro', pg_temp.salon() -> 'permis' -> ('m' || pg_temp.id('m2')) = 'false' and pg_temp.acces('02') ->> 'parle' = 'false');
reset role;
select public.briefing_voix_bilan(pg_temp.salon() ->> 'salle', (pg_temp.salon() ->> 'demandes')::int - 1, 2);
select pg_temp.comme('00');
select pg_temp.verif('Bilan d''un contrôle plus ancien : toujours à confirmer', public.briefing_coupure(pg_temp.id('s')));
reset role;
select public.briefing_voix_bilan(pg_temp.salon() ->> 'salle', (pg_temp.salon() ->> 'demandes')::int, 2);
select pg_temp.comme('00');
select pg_temp.verif('Coupure vérifiée', not public.briefing_coupure(pg_temp.id('s')));

-- Rendre la parole soi-même.
select pg_temp.reposer();
select pg_temp.comme('02'); set local role authenticated;
select public.briefing_main(pg_temp.id('s'), true);
select pg_temp.comme('00'); select public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m2'), 'accorder');
update avant set n = pg_temp.coupures();
select pg_temp.comme('02'); select public.briefing_main(pg_temp.id('s'), false);
select pg_temp.verif('Rendre la parole : coupure demandée', pg_temp.lignes('m2') = 0 and pg_temp.coupures() = (select n + 1 from avant));

-- ---------- Rôle, retrait, visite ----------
select pg_temp.reposer();
select public.briefing_main(pg_temp.id('s'), true);
select pg_temp.comme('00'); update avant set n = pg_temp.coupures();
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'ecoute');
select pg_temp.verif('Même rôle redonné : la demande reste, rien n''est coupé', pg_temp.lignes('m2') = 1 and pg_temp.coupures() = (select n from avant));
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'parle');
select pg_temp.verif('Passer en « parle » : demande effacée', pg_temp.lignes('m2') = 0 and pg_temp.acces('02') ->> 'parle' = 'true');
update avant set n = pg_temp.coupures();
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'ecoute');
select pg_temp.verif('Repasser en « écoute » : coupure', pg_temp.coupures() > (select n from avant) and pg_temp.salon() -> 'permis' -> ('m' || pg_temp.id('m2')) = 'false');
update avant set n = pg_temp.coupures();
select public.briefing_retirer(pg_temp.id('s'), pg_temp.id('m1'));
select pg_temp.verif('Invité retiré : plus dans les droits, coupure, plus de laissez-passer', pg_temp.coupures() > (select n from avant) and not (pg_temp.salon() -> 'permis' ? ('m' || pg_temp.id('m1'))) and pg_temp.acces('01') is null);
update avant set n = pg_temp.coupures();
select public.briefing_visiteur(pg_temp.id('s'), 'faux.104.04@test.invalid', false);
select pg_temp.verif('Visiteur retiré : pareil', pg_temp.coupures() > (select n from avant) and not (pg_temp.salon() -> 'permis' ? ('v' || pg_temp.u('04'))) and pg_temp.acces('04') is null);
select pg_temp.comme('01');
select pg_temp.verif('Invité retiré : état nul', public.briefing_paroles(pg_temp.id('s')) is null);

-- Suspension : sans changement d'invitation, la tâche de chaque minute s'en charge.
select pg_temp.reposer();
select pg_temp.comme('03'); select public.briefing_main(pg_temp.id('s'), true);
select pg_temp.comme('00'); select public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m3'), 'accorder');
reset role;
insert into public.sanctions (membre_id, type, motif, debut, fin, recours_jusqu) values (pg_temp.id('m3'), 'suspension', 'Essai 0104', clock_timestamp() - interval '1 hour', clock_timestamp() + interval '1 day', clock_timestamp() + interval '1 day');
select pg_temp.verif('Suspendu : plus de droit au contrôle', not (pg_temp.salon() -> 'permis' ? ('m' || pg_temp.id('m3'))));
select public.briefing_voix_reveil();
select pg_temp.verif('Suspendu : sa parole est retirée par la tâche', pg_temp.lignes('m3') = 0);
delete from public.sanctions where membre_id = pg_temp.id('m3');

-- ---------- Fermeture et réouverture ----------
select pg_temp.reposer();
select pg_temp.comme('03'); set local role authenticated; select public.briefing_main(pg_temp.id('s'), true);
select pg_temp.comme('00'); update avant set n = pg_temp.coupures();
select public.briefing_fermer(pg_temp.id('s'));
select pg_temp.verif('Fermée : demandes effacées, coupure', pg_temp.lignes('m3') = 0 and pg_temp.coupures() > (select n from avant));
select pg_temp.verif('Fermée : salon à fermer, plus aucun droit', pg_temp.salon() ->> 'ouverte' = 'false' and pg_temp.salon() -> 'permis' = '{}');
select pg_temp.verif('Fermée : aucun laissez-passer, hôte compris', pg_temp.acces('00') is null and pg_temp.acces('03') is null);
select pg_temp.essai('Fermée : plus de décision', $q$select public.briefing_parole_decider(pg_temp.id('s'), pg_temp.id('m3'), 'accorder')$q$, 'Séance fermée');
select pg_temp.comme('03');
select pg_temp.essai('Fermée : plus de main levée', $q$select public.briefing_main(pg_temp.id('s'), true)$q$, 'Séance fermée');
select pg_temp.comme('00');
select public.briefing_rouvrir(pg_temp.id('s'));
select pg_temp.verif('Rouverte : vierge', public.briefing_paroles(pg_temp.id('s')) -> 'demandes' = '[]');
select pg_temp.verif('Rouverte : autre salon', pg_temp.acces('00') ->> 'salle' = 'dfmm-briefing-' || pg_temp.id('s') || '-2');
select pg_temp.comme('03');
select pg_temp.essai('Rouverte : main levée sans attendre', $q$select public.briefing_main(pg_temp.id('s'), true)$q$);
reset role;
select pg_temp.verif('Ancien salon toujours à fermer, nouveau ouvert', (select string_agg(x ->> 'ouverte', ',' order by x ->> 'salle') from jsonb_array_elements(public.briefing_voix_controle()) x where x ->> 'salle' like 'dfmm-briefing-' || pg_temp.id('s') || '-%') = 'false,true');

-- Salon vide : surveillé 15 minutes, puis oublié ; jamais avant la coupure vérifiée.
update prive.briefing_voix_salles set vu_le = clock_timestamp() - interval '16 minutes' where seance_id = pg_temp.id('s');
select public.briefing_voix_bilan('dfmm-briefing-' || pg_temp.id('s') || '-1', 0, 0);
select pg_temp.verif('Coupure non vérifiée : le salon reste surveillé', exists (select 1 from prive.briefing_voix_salles where salle = 'dfmm-briefing-' || pg_temp.id('s') || '-1'));
select public.briefing_voix_bilan('dfmm-briefing-' || pg_temp.id('s') || '-1', 9999, 0);
select pg_temp.verif('Vide et vérifié : oublié', not exists (select 1 from prive.briefing_voix_salles where salle = 'dfmm-briefing-' || pg_temp.id('s') || '-1'));

-- ---------- Réglages ----------
select pg_temp.verif('Secret de 64 caractères', length(public.briefing_voix_config() ->> 'secret') = 64);
select pg_temp.verif('Direct : table publiée', exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'briefing_parole'));
select pg_temp.verif('Visiteur non connecté : rien', not has_table_privilege('anon', 'public.briefing_parole', 'select') and not has_function_privilege('anon', 'public.briefing_paroles(bigint)', 'execute') and not has_function_privilege('authenticated', 'public.briefing_voix_couper(bigint)', 'execute'));
delete from public.briefing_seances where id = pg_temp.id('s');
select pg_temp.verif('Séance supprimée : demandes parties, salon à fermer', pg_temp.lignes('m3') = 0 and not exists (select 1 from jsonb_array_elements(public.briefing_voix_controle()) x where x ->> 'salle' like 'dfmm-briefing-' || pg_temp.id('s') || '-%' and (x ->> 'ouverte')::boolean));

do $$
declare v_ok int; v_total int; v_ko text;
begin
  select count(*) filter (where ok), count(*), string_agg(test || ' [' || coalesce(detail, '') || ']', ' ; ' order by n) filter (where not ok) into v_ok, v_total, v_ko from resultats;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    v_ok, v_total, case when v_ko is null then 'Tout est bon.' else 'À CORRIGER : ' || v_ko end;
end $$;
rollback;

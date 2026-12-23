-- =====================================================================
-- DFMM · Test de la migration 0107 (Joueurs malagasy : statistiques Guerre)
-- À exécuter APRÈS la migration 0107. Faux comptes seulement (@test.invalid), faux matricule 99131, faux UID 9910700….
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create function pg_temp.comme(p text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000107' || p || '"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000107' || p, true)
$$;
create function pg_temp.verif(p_test text, p_ok boolean, p_detail text default '') returns void language sql as $$
  insert into resultats (test, ok, detail) values (p_test, coalesce(p_ok, false), p_detail)
$$;
create function pg_temp.essai(p_test text, p_sql text, p_attendu text default null) returns void language plpgsql as $$
begin
  execute p_sql;
  insert into resultats (test, ok, detail) values (p_test, p_attendu is null, 'accepté');
exception when others then
  insert into resultats (test, ok, detail) values (p_test, p_attendu is not null and position(p_attendu in sqlerrm) > 0, sqlerrm);
end $$;
create function pg_temp.joueur(p text) returns jsonb language sql as $$ select x from jsonb_array_elements(public.suivi_liste()) x where x ->> 'uid' = p $$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

insert into auth.users (id, email) select ('00000000-0000-4000-8000-0000000107' || x)::uuid, 'faux.107.' || x || '@test.invalid' from unnest(array['00', '01']) x;
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000010700');
insert into public.membres (user_id, matricule, nom_gamer, statut) values ('00000000-0000-4000-8000-000000010701', 99131, 'Faux 107', 'actif');
insert into public.comptes_jeu (membre_id, uid, pseudo, statut) select id, '99107001', 'Pseudo Inscrit', 'actif' from public.membres where matricule = 99131;

select pg_temp.comme('00');
set local role authenticated;
select pg_temp.verif('Ajout : deux bons, un doublon, un refusé', (select jsonb_array_length(r -> 'ajoutes') = 2 and (r ->> 'deja')::int = 0 and r -> 'refuses' = '["abc"]'
  from public.suivi_ajouter(array['99107001', ' 99107002 ', '99107002', 'abc']) r));
select pg_temp.verif('Ajout répété : déjà présent', (select jsonb_array_length(r -> 'ajoutes') = 0 and (r ->> 'deja')::int = 1 from public.suivi_ajouter(array['99107001']) r));
select pg_temp.verif('Que des refusés : aucune erreur', (select jsonb_array_length(r -> 'ajoutes') = 0 and (r ->> 'deja')::int = 0 from public.suivi_ajouter(array['12']) r));
select pg_temp.essai('Liste vide : refusée', $q$select public.suivi_ajouter('{}')$q$, 'au moins un UID');
select pg_temp.essai('Plus de 200 : refusé', $q$select public.suivi_ajouter(array(select '99107' || (1000 + g) from generate_series(1, 201) g))$q$, '200 UID');
select pg_temp.essai('Administrateur : écriture directe refusée', $q$update public.suivi_joueurs set pseudo = 'X' where uid = '99107001'$q$, 'permission denied');
select pg_temp.essai('Administrateur : clé du service illisible', $q$select public.suivi_cle_lire()$q$, 'permission denied');
reset role;

set local role service_role;
select public.suivi_noter((select id from public.suivi_joueurs where uid = '99107001'), 'ok', '00000000-0000-4000-8000-000000010777', 'Pseudo Service', 50, '{"matchesPlayed": 10, "updatedAt": "2026-12-23T07:00:00Z"}');
select public.suivi_noter((select id from public.suivi_joueurs where uid = '99107002'), 'ok', '00000000-0000-4000-8000-000000010778', 'Non inscrit', 12, '{"matchesPlayed": 4, "updatedAt": "2026-12-23T07:00:00Z"}');
select public.suivi_noter((select id from public.suivi_joueurs where uid = '99107002'), 'limite', null, null, null, null);
select public.suivi_cle_noter('faux', 'SECRET', null);
select public.suivi_cle_noter('faux', 'SECRET', 'CLE');
select pg_temp.verif('Clé : une seule ligne, complétée', public.suivi_cle_lire() ->> 'cle' = 'CLE' and public.suivi_cle_lire() ->> 'secret' = 'SECRET');
reset role;

set local role authenticated;
select pg_temp.verif('Inscrit : pseudo du compte et matricule', pg_temp.joueur('99107001') ->> 'pseudo' = 'Pseudo Inscrit' and (pg_temp.joueur('99107001') ->> 'matricule')::int = 99131);
select pg_temp.verif('Non inscrit : pseudo du service, sans matricule', pg_temp.joueur('99107002') ->> 'pseudo' = 'Non inscrit' and pg_temp.joueur('99107002') ->> 'matricule' is null);
select pg_temp.verif('Lecture ratée : derniers chiffres gardés', pg_temp.joueur('99107002') ->> 'resultat' = 'limite' and pg_temp.joueur('99107002') -> 'guerre' ->> 'matchesPlayed' = '4'
  and (pg_temp.joueur('99107002') ->> 'guerre_le')::timestamptz = '2026-12-23T07:00:00Z');

select pg_temp.comme('01');
select pg_temp.essai('Membre : liste refusée', $q$select public.suivi_liste()$q$, 'administrateur');
select pg_temp.essai('Membre : ajout refusé', $q$select public.suivi_ajouter(array['99107003'])$q$, 'administrateur');
select pg_temp.essai('Membre : retrait refusé', $q$select public.suivi_retirer(1)$q$, 'administrateur');
select pg_temp.verif('Membre : aucune ligne lue', not exists (select 1 from public.suivi_joueurs));
reset role;
set local role anon;
select pg_temp.essai('Visiteur : table refusée', $q$select 1 from public.suivi_joueurs$q$, 'permission denied');
select pg_temp.essai('Visiteur : liste refusée', $q$select public.suivi_liste()$q$, 'permission denied');
reset role;

select pg_temp.comme('00');
set local role authenticated;
select pg_temp.essai('Retrait', $q$select public.suivi_retirer((select id from public.suivi_joueurs where uid = '99107002'))$q$);
select pg_temp.verif('Retiré de la liste', pg_temp.joueur('99107002') is null);
select pg_temp.essai('Retrait répété : refusé', $q$select public.suivi_retirer(-1)$q$, 'plus dans la liste');
reset role;
select pg_temp.verif('Journal : aucun UID', not exists (select 1 from public.journal where type = 'Joueurs malagasy' and (objet || decision) ~ '99107'));

do $$
declare v_ok int; v_total int; v_ko text;
begin
  select count(*) filter (where ok), count(*), string_agg(test || ' [' || coalesce(detail, '') || ']', ' ; ' order by n) filter (where not ok) into v_ok, v_total, v_ko from resultats;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    v_ok, v_total, case when v_ko is null then 'Tout est bon.' else 'À CORRIGER : ' || v_ko end;
end $$;
rollback;

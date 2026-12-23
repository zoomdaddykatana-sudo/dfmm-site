-- =====================================================================
-- DFMM · Test de la migration 0102 (Salle de briefing : dessins gardés par phase et par carte)
-- À exécuter APRÈS la migration 0102. Faux comptes seulement (@test.invalid), faux matricules 99111 à 99113.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;
create function pg_temp.comme(p text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000102' || p || '"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000102' || p, true)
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
create function pg_temp.trait(p_x numeric) returns jsonb language sql as $$ select jsonb_build_object('o', 'stylo', 'c', '#E53935', 'l', 0.004, 'p', jsonb_build_array(jsonb_build_array(p_x, 0.5))) $$;
create function pg_temp.op(p_cle text, p_carte text, p_phase text, p_plus jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('op', jsonb_build_object('cle', 'cle-test-' || p_cle, 'carte', pg_temp.id(p_carte), 'calque', pg_temp.id(p_phase)) || p_plus)
$$;
create function pg_temp.env(p_type text, p_d jsonb) returns bigint language sql as $$ select public.briefing_envoyer(pg_temp.id('s'), p_type, p_d) $$;
create function pg_temp.phase(p text) returns bigint language sql as $$ select pg_temp.env('calque', jsonb_build_object('calque_id', pg_temp.id(p))) $$;
-- Abscisses des dessins affichés, dans l'ordre.
create function pg_temp.vus() returns text language sql as $$
  select coalesce(string_agg((t -> 'd' -> 'p' -> 0 ->> 0)::float8::text, ' ' order by (t ->> 'id')::bigint), '') from jsonb_array_elements(public.briefing_seance(pg_temp.id('s')) -> 'traits') t
$$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- 00 = Katana (administrateur), 01 = P (parle), 02 = E (écoute), 03 = N (non invité).
insert into auth.users (id, email) select ('00000000-0000-4000-8000-0000000102' || x)::uuid, 'faux.102.' || x || '@test.invalid' from unnest(array['00', '01', '02', '03']) x;
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000010200');
insert into public.membres (user_id, matricule, nom_gamer, statut) select ('00000000-0000-4000-8000-0000000102' || x)::uuid, 99110 + x::int, 'Faux 102-' || x, 'actif' from unnest(array['01', '02', '03']) x;
insert into ids select 'm' || (matricule - 99110), id from public.membres where matricule between 99111 and 99113;

select pg_temp.comme('00');
set local role authenticated;
insert into ids select 'c1', public.briefing_carte_ajouter('Test 0102 un', 'test-0102-a.jpg', 1024, 1024);
insert into ids select 'c2', public.briefing_carte_ajouter('Test 0102 deux', 'test-0102-b.jpg', 1024, 1024);
insert into ids select 'A', public.briefing_calque_enregistrer(pg_temp.id('c1'), null, 'Phase A', 1, '{}');
insert into ids select 'B', public.briefing_calque_enregistrer(pg_temp.id('c1'), null, 'Phase B', 2, '{}');
insert into ids select 'C', public.briefing_calque_enregistrer(pg_temp.id('c1'), null, 'Occupation', 3, '{}');
insert into ids select 'Z', public.briefing_calque_enregistrer(pg_temp.id('c2'), null, 'Phase Z', 1, '{}');
insert into ids select 'D', public.briefing_calque_enregistrer(pg_temp.id('c1'), null, 'Phase D', 4, '{}');
insert into ids select 's', public.briefing_creer('Test 0102', pg_temp.id('c1'));
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m1'), 'parle');
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('m2'), 'ecoute');

-- ---------- Un dessin par phase, retour sur chaque phase ----------
select pg_temp.note('t0', pg_temp.env('trait', pg_temp.trait(0.10) || pg_temp.op('t0', 'c1', 'aucune', '{"vu":0}')));
select pg_temp.phase('A');
select pg_temp.verif('Phase A : vide au départ', pg_temp.vus() = '', pg_temp.vus());
select pg_temp.note('ta', pg_temp.env('trait', pg_temp.trait(0.11) || pg_temp.op('ta', 'c1', 'A')));
select pg_temp.phase('B');
select pg_temp.note('tb', pg_temp.env('trait', pg_temp.trait(0.12) || pg_temp.op('tb', 'c1', 'B')));
select pg_temp.verif('Phase B : seulement son dessin', pg_temp.vus() = '0.12', pg_temp.vus());
select pg_temp.phase('A');
select pg_temp.verif('Retour en A : dessin retrouvé', pg_temp.vus() = '0.11', pg_temp.vus());
select pg_temp.phase('C');
select pg_temp.note('tc', pg_temp.env('trait', pg_temp.trait(0.13) || pg_temp.op('tc', 'c1', 'C')));
select pg_temp.phase('aucune');
select pg_temp.verif('Sans phase : dessin retrouvé', pg_temp.vus() = '0.1', pg_temp.vus());
-- Le contexte est rangé dans la ligne, la précision d'envoi n'est pas gardée.
select pg_temp.verif('Ligne : carte, phase, origine et envoi rangés', carte_id = pg_temp.id('c1') and calque_id = pg_temp.id('A') and hote and acteur = 0 and membre_id is null and not donnees ? 'op', donnees::text)
  from public.briefing_flux where id = pg_temp.id('ta');

-- ---------- Autre carte puis retour ----------
select pg_temp.env('vue', '{"x":1,"y":2,"z":3}'::jsonb || pg_temp.op('v0', 'c1', 'aucune'));
select pg_temp.env('carte', jsonb_build_object('carte_id', pg_temp.id('c2')));
select pg_temp.verif('Autre carte : aucun dessin, aucune vue d''avant', pg_temp.vus() = '' and public.briefing_seance(pg_temp.id('s')) -> 'vue' = 'null'::jsonb, pg_temp.vus());
select pg_temp.verif('Vue de l''ancienne carte arrivée en retard : ignorée', pg_temp.env('vue', '{"x":9,"y":9,"z":9}'::jsonb || pg_temp.op('v1', 'c1', 'aucune')) is null);
select pg_temp.phase('Z');
select pg_temp.env('trait', pg_temp.trait(0.20));
select pg_temp.verif('Ancienne version du site : dessin rangé dans la phase affichée', pg_temp.vus() = '0.2', pg_temp.vus());
select pg_temp.note('tard', pg_temp.env('trait', pg_temp.trait(0.14) || pg_temp.op('tard', 'c1', 'B')));
select pg_temp.verif('Dessin tardif d''une autre carte : pas affiché ici', pg_temp.vus() = '0.2', pg_temp.vus());
select pg_temp.essai('Phase d''une autre carte : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.3) || pg_temp.op('x1', 'c2', 'A'))$q$, 'Phase introuvable');
select pg_temp.env('carte', jsonb_build_object('carte_id', pg_temp.id('c1')));
select pg_temp.phase('B');
select pg_temp.verif('Retour sur la carte : dessins et dessin tardif en B', pg_temp.vus() = '0.12 0.14', pg_temp.vus());
select pg_temp.verif('Changer de phase vide l''historique de l''ancienne version', (public.briefing_seance(pg_temp.id('s')) ->> 'depuis')::bigint = (select max(id) from public.briefing_flux where type = 'calque'));

-- ---------- Renvoi après une coupure ----------
select pg_temp.verif('Même envoi renvoyé : même numéro', pg_temp.env('trait', pg_temp.trait(0.12) || pg_temp.op('tb', 'c1', 'B')) = pg_temp.id('tb'));
select pg_temp.verif('Même envoi renvoyé : un seul dessin', pg_temp.vus() = '0.12 0.14', pg_temp.vus());
select pg_temp.essai('Même clé, autre dessin : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.5) || pg_temp.op('tb', 'c1', 'B'))$q$, 'clé déjà utilisée');
select pg_temp.essai('Même clé, autre phase : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.12) || pg_temp.op('tb', 'c1', 'A'))$q$, 'clé déjà utilisée');
select pg_temp.essai('Clé mal écrite : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.5) || '{"op":{"cle":"a b"}}')$q$, 'clé inconnue');

-- ---------- Gommer et remettre ----------
select pg_temp.essai('Gomme hors de la phase : refusé', $q$select pg_temp.env('efface', jsonb_build_object('id', pg_temp.id('ta')) || pg_temp.op('g0', 'c1', 'B'))$q$, 'introuvable dans cette phase');
select pg_temp.note('g1', pg_temp.env('efface', jsonb_build_object('id', pg_temp.id('tb')) || pg_temp.op('g1', 'c1', 'B')));
select pg_temp.verif('Gomme renvoyée : même numéro', pg_temp.env('efface', jsonb_build_object('id', pg_temp.id('tb')) || pg_temp.op('g1', 'c1', 'B')) = pg_temp.id('g1'));
select pg_temp.essai('Déjà gommé : refusé', $q$select pg_temp.env('efface', jsonb_build_object('id', pg_temp.id('tb')) || pg_temp.op('g2', 'c1', 'B'))$q$, 'introuvable');
select pg_temp.note('r1', pg_temp.env('trait', pg_temp.trait(0.99) || pg_temp.op('r1', 'c1', 'B', jsonb_build_object('de', pg_temp.id('tb')))));
select pg_temp.verif('Remis : contenu de l''original, pas celui de la page', pg_temp.vus() = '0.14 0.12', pg_temp.vus());
select pg_temp.verif('Remis, renvoyé : même numéro', pg_temp.env('trait', pg_temp.trait(0.99) || pg_temp.op('r1', 'c1', 'B', jsonb_build_object('de', pg_temp.id('tb')))) = pg_temp.id('r1'));
select pg_temp.essai('Déjà remis : pas de doublon', $q$select pg_temp.env('trait', pg_temp.trait(0.1) || pg_temp.op('r2', 'c1', 'B', jsonb_build_object('de', pg_temp.id('tb'))))$q$, 'déjà sur la carte');

-- ---------- Invité ----------
select pg_temp.comme('01');
select pg_temp.note('p1', pg_temp.env('trait', pg_temp.trait(0.30) || pg_temp.op('p1', 'c1', 'B')));
select pg_temp.verif('Même clé que l''hôte pour un autre membre : acceptée', pg_temp.env('trait', pg_temp.trait(0.31) || pg_temp.op('ta', 'c1', 'A')) > 0);
select pg_temp.essai('Invité : gommer le dessin de l''hôte refusé', $q$select pg_temp.env('efface', jsonb_build_object('id', pg_temp.id('r1')) || pg_temp.op('g3', 'c1', 'B'))$q$, 'tes propres dessins');
select pg_temp.essai('Invité : remettre le dessin de l''hôte refusé', $q$select pg_temp.env('trait', pg_temp.op('r3', 'c1', 'B', jsonb_build_object('de', pg_temp.id('tb'))))$q$, 'tes propres dessins');
select pg_temp.essai('Invité : tout effacer refusé', $q$select pg_temp.env('vide', '{"portee":"phase"}')$q$, 'Réservé à l''hôte');
select pg_temp.verif('Invité : pas de place affichée', public.briefing_seance(pg_temp.id('s')) -> 'place' = 'null'::jsonb);
select pg_temp.comme('02');
select pg_temp.essai('Spectateur : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.5) || pg_temp.op('e1', 'c1', 'B'))$q$, 'Les spectateurs');
select pg_temp.comme('03');
select pg_temp.essai('Non invité : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.5) || pg_temp.op('n1', 'c1', 'B'))$q$, 'réservée aux invités');
select pg_temp.verif('Non invité : aucune ligne lisible', (select count(*) from public.briefing_flux) = 0);
select pg_temp.comme('01');
select pg_temp.essai('Écriture directe dans la table : refusée', $q$insert into public.briefing_flux (seance_id, type, donnees, acteur) values (pg_temp.id('s'), 'trait', '{}', 0)$q$, 'permission denied');

-- L'hôte gomme le dessin d'un invité puis annule : l'invité en reste l'auteur.
select pg_temp.comme('00');
select pg_temp.env('efface', jsonb_build_object('id', pg_temp.id('p1')) || pg_temp.op('g4', 'c1', 'B'));
select pg_temp.note('r4', pg_temp.env('trait', pg_temp.op('r4', 'c1', 'B', jsonb_build_object('de', pg_temp.id('p1')))));
select pg_temp.verif('Remis par l''hôte : auteur et origine de l''invité', membre_id = pg_temp.id('m1') and not hote and acteur = 0 and cible = pg_temp.id('p1'), '') from public.briefing_flux where id = pg_temp.id('r4');
select pg_temp.comme('01');
select pg_temp.essai('L''invité peut encore gommer son dessin remis', $q$select pg_temp.env('efface', jsonb_build_object('id', pg_temp.id('r4')) || pg_temp.op('g5', 'c1', 'B'))$q$);
select pg_temp.essai('Phase jamais montrée à l''invité : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.5) || pg_temp.op('p3', 'c1', 'D'))$q$, 'pas encore été montrée');
-- ---------- Deux effacements distincts ----------
select pg_temp.comme('00');
select pg_temp.note('av', (select max(id) from public.briefing_flux));
select pg_temp.note('v1', pg_temp.env('vide', '{"portee":"phase"}'::jsonb || pg_temp.op('v1', 'c1', 'B')));
select pg_temp.verif('Effacer cette phase : B vide', pg_temp.vus() = '', pg_temp.vus());
select pg_temp.verif('Effacement annoncé', (public.briefing_seance(pg_temp.id('s')) ->> 'vide')::bigint = pg_temp.id('v1'));
select pg_temp.phase('A');
select pg_temp.verif('Effacer cette phase : A intacte', pg_temp.vus() = '0.11 0.31', pg_temp.vus());
select pg_temp.essai('Dessin parti avant l''effacement : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.5) || pg_temp.op('av1', 'c1', 'B', jsonb_build_object('vu', pg_temp.id('av'))))$q$, 'effacée entre-temps');
select pg_temp.essai('Dessin parti avant, mais d''une autre phase : accepté', $q$select pg_temp.env('trait', pg_temp.trait(0.32) || pg_temp.op('av2', 'c1', 'A', jsonb_build_object('vu', pg_temp.id('av'))))$q$);
select pg_temp.essai('Remettre après un effacement : refusé', $q$select pg_temp.env('trait', pg_temp.op('r5', 'c1', 'B', jsonb_build_object('de', pg_temp.id('tb'))))$q$, 'effacée entre-temps');
select pg_temp.env('vide', '{"portee":"carte"}'::jsonb || pg_temp.op('v2', 'c1', 'A'));
select pg_temp.verif('Tout effacer : A vide', pg_temp.vus() = '', pg_temp.vus());
select pg_temp.phase('C');
select pg_temp.verif('Tout effacer : Occupation vide', pg_temp.vus() = '', pg_temp.vus());
select pg_temp.env('carte', jsonb_build_object('carte_id', pg_temp.id('c2')));
select pg_temp.phase('Z');
select pg_temp.verif('Tout effacer : autre carte intacte', pg_temp.vus() = '0.2', pg_temp.vus());
select pg_temp.env('vide', '{}');
select pg_temp.verif('Ancienne version, « Tout effacer » : la carte affichée', pg_temp.vus() = '', pg_temp.vus());

-- ---------- Droit de dessiner retiré, limite par minute ----------
select pg_temp.env('dessin', '{"invites":false}');
select pg_temp.comme('01');
select pg_temp.essai('Droit retiré : refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.5) || pg_temp.op('d1', 'c1', 'B'))$q$, 'retiré le droit');
select pg_temp.verif('Droit retiré : envoi déjà reçu reconnu', pg_temp.env('trait', pg_temp.trait(0.30) || pg_temp.op('p1', 'c1', 'B')) = pg_temp.id('p1'));
select pg_temp.comme('00');
select pg_temp.env('dessin', '{"invites":true}');
reset role;
update public.parametres set valeur = '10' where cle = 'briefing_max_minute';
insert into public.briefing_flux (seance_id, membre_id, type, donnees, acteur) select pg_temp.id('s'), pg_temp.id('m1'), 'trait', '{}', pg_temp.id('m1') from generate_series(1, 10);
select pg_temp.comme('01');
set local role authenticated;
do $$ begin
  perform pg_temp.env('trait', pg_temp.trait(0.5) || pg_temp.op('lim', 'c1', 'B'));
  perform pg_temp.verif('Trop d''envois : refusé avec son code', false, 'accepté');
exception when others then perform pg_temp.verif('Trop d''envois : refusé avec son code', sqlstate = '53400', sqlerrm); end $$;

-- ---------- Place des dessins ----------
reset role;
delete from public.briefing_flux where seance_id = pg_temp.id('s') and donnees = '{}';
select pg_temp.verif('Place comptée comme les lignes gardées', direct_octets = (select sum(octet_length(donnees::text)) from public.briefing_flux where seance_id = pg_temp.id('s') and type <> 'vue'), direct_octets::text)
  from public.briefing_seances where id = pg_temp.id('s');
update public.briefing_seances set direct_octets = 5120 * 1024 - 10 where id = pg_temp.id('s');
select pg_temp.comme('00');
set local role authenticated;
select pg_temp.verif('Hôte : place affichée', (public.briefing_seance(pg_temp.id('s')) ->> 'place')::int = 99);
select pg_temp.essai('Place pleine : dessin refusé', $q$select pg_temp.env('trait', pg_temp.trait(0.5))$q$, 'Plus de place');
select pg_temp.essai('Place pleine : effacer reste possible', $q$select pg_temp.env('vide', '{"portee":"phase"}')$q$);
select pg_temp.essai('Place pleine : changer de carte reste possible', $q$select pg_temp.env('carte', jsonb_build_object('carte_id', pg_temp.id('c1')))$q$);
reset role;
update public.briefing_seances set direct_octets = 1000 where id = pg_temp.id('s');
select pg_temp.comme('00');
set local role authenticated;

-- ---------- Phases et cartes protégées ----------
select pg_temp.phase('B');
select pg_temp.essai('Phase affichée : suppression refusée', $q$select public.briefing_calque_supprimer(pg_temp.id('B'))$q$, 'séance ouverte');
select pg_temp.env('trait', pg_temp.trait(0.40));
select pg_temp.phase('A');
select pg_temp.essai('Phase dessinée : suppression refusée', $q$select public.briefing_calque_supprimer(pg_temp.id('B'))$q$, 'séance ouverte');
select pg_temp.essai('Phase sans dessin visible : supprimée', $q$select public.briefing_calque_supprimer(pg_temp.id('C'))$q$);
select pg_temp.env('carte', jsonb_build_object('carte_id', pg_temp.id('c2')));
select pg_temp.essai('Carte dessinée : suppression refusée', $q$select public.briefing_carte_supprimer(pg_temp.id('c1'))$q$, 'séance ouverte');
select pg_temp.essai('Changer le nom d''une phase personnelle', $q$select public.briefing_calque_enregistrer(pg_temp.id('c1'), pg_temp.id('B'), 'Phase B2', 2, '{}')$q$);
reset role;
-- Carte fournie par le site, reconnue à son fichier (nom d'essai pour ne pas gêner une vraie carte).
insert into ids select 'off', id from (select pg_temp.comme('00')) x, lateral (select public.briefing_carte_ajouter('Test 0102 officielle', 'tfh-shafted-test.jpg', 1024, 1024) id) y;
set local role authenticated;
select pg_temp.note('o1', public.briefing_calque_enregistrer(pg_temp.id('off'), null, 'TFH · A', 1, '{}'));
select pg_temp.essai('Phase fournie : tracé modifiable', $q$select public.briefing_calque_enregistrer(pg_temp.id('off'), pg_temp.id('o1'), 'TFH · A', 1, '{}')$q$);
select pg_temp.essai('Phase fournie : nom gardé', $q$select public.briefing_calque_enregistrer(pg_temp.id('off'), pg_temp.id('o1'), 'Ma phase', 1, '{}')$q$, 'son nom ne change pas');
select pg_temp.essai('Phase fournie : suppression refusée', $q$select public.briefing_calque_supprimer(pg_temp.id('o1'))$q$, 'ne se supprime pas');
select pg_temp.essai('Nom réservé inventé : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('off'), null, 'TFH · X', 9, '{}')$q$, 'réservé');
select pg_temp.note('o2', public.briefing_calque_enregistrer(pg_temp.id('off'), null, 'Plan B', 9, '{}'));
select pg_temp.essai('Phase personnelle renommée en nom réservé : refusé', $q$select public.briefing_calque_enregistrer(pg_temp.id('off'), pg_temp.id('o2'), 'Occupation', 9, '{}')$q$, 'réservé');
select pg_temp.essai('Phase personnelle d''une carte fournie : supprimée', $q$select public.briefing_calque_supprimer(pg_temp.id('o2'))$q$);
select pg_temp.essai('Fonction interne : fermée', $q$select public.briefing_phases_fournies(pg_temp.id('off'))$q$, 'permission denied');
select pg_temp.essai('Fonction interne des dessins : fermée', $q$select * from public.briefing_traits(pg_temp.id('s'), pg_temp.id('c1'), null)$q$, 'permission denied');

-- ---------- Fermeture ----------
select public.briefing_fermer(pg_temp.id('s'));
reset role;
select pg_temp.verif('Fermeture : dessins effacés, place remise à zéro', direct_octets = 0 and not exists (select 1 from public.briefing_flux where seance_id = pg_temp.id('s')), direct_octets::text)
  from public.briefing_seances where id = pg_temp.id('s');
select pg_temp.verif('Direct : la table entière est diffusée', attnames is null or 'cle' = any (attnames), '') from pg_publication_tables where tablename = 'briefing_flux';

do $$
declare v_ok int; v_total int; v_ko text;
begin
  select count(*) filter (where ok), count(*), string_agg(test || ' [' || coalesce(detail, '') || ']', ' ; ' order by n) filter (where not ok) into v_ok, v_total, v_ko from resultats;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    v_ok, v_total, case when v_ko is null then 'Tout est bon.' else 'À CORRIGER : ' || v_ko end;
end $$;
rollback;

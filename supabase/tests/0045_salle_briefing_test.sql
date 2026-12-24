-- =====================================================================
-- DFMM · Test de la migration 0045 (Salle de briefing)
-- À exécuter APRÈS la migration 0045. Faux comptes seulement (@test.invalid), faux matricules 99451 à 99454 posés à la main.
-- Les « fichiers » d'essai sont de simples lignes de storage.objects (aucune image envoyée). Aucun appel extérieur.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;
create function pg_temp.comme(p_sub text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || p_sub || '"}', true), set_config('request.jwt.claim.sub', p_sub, true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
-- Essaie une instruction ; note la réussite attendue (p_ok_si_accepte) ou le refus attendu.
create function pg_temp.essai(p_test text, p_sql text, p_ok_si_accepte boolean) returns void language plpgsql as $$
begin
  execute p_sql;
  insert into resultats (test, ok, detail) values (p_test, p_ok_si_accepte, 'accepté');
exception when others then
  insert into resultats (test, ok, detail) values (p_test, not p_ok_si_accepte, sqlerrm);
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- K = Katana (administrateur), A = invité qui parle, B = spectateur, C = membre non invité, D = membre en attente.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000004500', 'faux.45k@test.invalid'),
  ('00000000-0000-4000-8000-000000004501', 'faux.45a@test.invalid'),
  ('00000000-0000-4000-8000-000000004502', 'faux.45b@test.invalid'),
  ('00000000-0000-4000-8000-000000004503', 'faux.45c@test.invalid'),
  ('00000000-0000-4000-8000-000000004504', 'faux.45d@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000004500');
insert into public.membres (user_id, matricule, nom_gamer, statut) values
  ('00000000-0000-4000-8000-000000004501', 99451, 'Faux 45A', 'actif'),
  ('00000000-0000-4000-8000-000000004502', 99452, 'Faux 45B', 'actif'),
  ('00000000-0000-4000-8000-000000004503', 99453, 'Faux 45C', 'actif'),
  ('00000000-0000-4000-8000-000000004504', 99454, 'Faux 45D', 'en_attente');
insert into ids select 'A', id from public.membres where matricule = 99451;
insert into ids select 'B', id from public.membres where matricule = 99452;
insert into ids select 'C', id from public.membres where matricule = 99453;
insert into ids select 'D', id from public.membres where matricule = 99454;

-- ---------- 1. Réglages, espace de stockage, direct ----------
insert into resultats (test, ok, detail)
  select '9 réglages « Salle de briefing » (dont la place des dessins, 0102, les plans, 0103, et les invités, 0111)', count(*) = 9, count(*)::text from public.parametres where section = 'Salle de briefing';
insert into resultats (test, ok, detail)
  select 'Espace « briefing-cartes » public, 8 Mo, JPEG', public and file_size_limit = 8388608 and allowed_mime_types = array['image/jpeg'], coalesce(file_size_limit::text, '?')
    from storage.buckets where id = 'briefing-cartes';
insert into resultats (test, ok, detail)
  select 'Flux publié en direct (Realtime)', count(*) = 1, count(*)::text from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'briefing_flux';

-- ---------- 2. Cartes : Katana seul ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
set local role authenticated;
select pg_temp.essai('Membre : ne dépose pas de carte', $q$insert into storage.objects (bucket_id, name) values ('briefing-cartes', 'test-0045-m.jpg')$q$, false);
select pg_temp.essai('Membre : n''ajoute pas de carte', $q$select public.briefing_carte_ajouter('Essai', 'test-0045-m.jpg', 100, 100)$q$, false);
select pg_temp.essai('Membre : ne crée pas de séance', $q$select public.briefing_creer('Essai', null)$q$, false);
select pg_temp.essai('Membre : pas de liste des membres', $q$select public.briefing_membres()$q$, false);
reset role;

select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
select pg_temp.essai('Katana : dépose une carte', $q$insert into storage.objects (bucket_id, name) values ('briefing-cartes', 'test-0045-cyclone.jpg'), ('briefing-cartes', 'test-0045-orpheline.jpg')$q$, true);
select pg_temp.essai('Katana : nom de fichier contrôlé', $q$insert into storage.objects (bucket_id, name) values ('briefing-cartes', '../x.png')$q$, false);
insert into ids select 'carte', public.briefing_carte_ajouter('Test 0045 Cyclone', 'test-0045-cyclone.jpg', 2048, 2048);
insert into ids select 'carte2', public.briefing_carte_ajouter('Test 0045 Fault', 'test-0045-fault.jpg', 1024, 768);
select pg_temp.essai('Katana : deux cartes du même nom refusées', $q$select public.briefing_carte_ajouter('test 0045 cyclone', 'test-0045-autre.jpg', 100, 100)$q$, false);
insert into ids select 's', public.briefing_creer('Test 0045 briefing', pg_temp.id('carte'));
select pg_temp.essai('Katana : invite A (parle)', format('select public.briefing_inviter(%s, %s, %L)', pg_temp.id('s'), pg_temp.id('A'), 'parle'), true);
select pg_temp.essai('Katana : invite B (écoute)', format('select public.briefing_inviter(%s, %s, %L)', pg_temp.id('s'), pg_temp.id('B'), 'ecoute'), true);
reset role;
insert into resultats (test, ok, detail)
  select 'A prévenu dans « Mon compte » (une notification)', count(*) = 1, count(*)::text from public.notifications where membre_id = pg_temp.id('A') and texte like '%Test 0045 briefing%parler%';
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
select pg_temp.essai('Katana : membre en attente non invitable', format('select public.briefing_inviter(%s, %s, %L)', pg_temp.id('s'), pg_temp.id('D'), 'parle'), false);
select pg_temp.essai('Katana : rôle inconnu refusé', format('select public.briefing_inviter(%s, %s, %L)', pg_temp.id('s'), pg_temp.id('C'), 'chef'), false);
insert into resultats (test, ok, detail)
  select 'Katana : liste des membres actifs (A, B, C, pas D)', (select count(*) from jsonb_array_elements(r) x where (x ->> 'matricule')::int between 99451 and 99454) = 3, r::text
    from (select public.briefing_membres() r) t;
insert into resultats (test, ok, detail)
  select 'Katana : liste (1 séance, 1 parle, 1 écoute)', (select count(*) from jsonb_array_elements(r -> 'seances') x where (x ->> 'titre') = 'Test 0045 briefing' and (x ->> 'parlent')::int = 1 and (x ->> 'ecoutent')::int = 1) = 1, left(r::text, 200)
    from (select public.briefing_liste() r) t;
select pg_temp.essai('Katana : carte d''une séance ouverte non supprimable', format('select public.briefing_carte_supprimer(%s)', pg_temp.id('carte')), false);
reset role;

-- ---------- 3. Rôles ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
insert into resultats (test, ok, detail) select 'Rôle de Katana : hôte', public.briefing_role(pg_temp.id('s')) = 'hote', coalesce(public.briefing_role(pg_temp.id('s')), 'aucun');
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
insert into resultats (test, ok, detail) select 'Rôle de A : parle', public.briefing_role(pg_temp.id('s')) = 'parle', coalesce(public.briefing_role(pg_temp.id('s')), 'aucun');
select pg_temp.comme('00000000-0000-4000-8000-000000004502');
insert into resultats (test, ok, detail) select 'Rôle de B : écoute', public.briefing_role(pg_temp.id('s')) = 'ecoute', coalesce(public.briefing_role(pg_temp.id('s')), 'aucun');
select pg_temp.comme('00000000-0000-4000-8000-000000004503');
insert into resultats (test, ok, detail) select 'Rôle de C (non invité) : aucun', public.briefing_role(pg_temp.id('s')) is null, coalesce(public.briefing_role(pg_temp.id('s')), 'aucun');

-- ---------- 4. Dessins ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
set local role authenticated;
insert into ids select 'tA', public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"stylo","c":"#E53935","e":4,"p":[[0.1,0.2],[0.3,0.4]]}');
insert into ids select 'tA2', public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"icone","c":"#E53935","i":"spawn","p":[[0.5,0.5]]}');
insert into resultats (test, ok, detail) select 'A : dessine (2 traits)', pg_temp.id('tA') is not null and pg_temp.id('tA2') is not null, '';
select pg_temp.essai('A : couleur invalide refusée', format($q$select public.briefing_envoyer(%s, 'trait', '{"o":"stylo","c":"red","p":[[0,0]]}')$q$, pg_temp.id('s')), false);
select pg_temp.essai('A : forme inconnue refusée', format($q$select public.briefing_envoyer(%s, 'trait', '{"o":"bombe","c":"#E53935","p":[[0,0]]}')$q$, pg_temp.id('s')), false);
select pg_temp.essai('A : ne vide pas la carte (hôte seul)', format($q$select public.briefing_envoyer(%s, 'vide', '{}')$q$, pg_temp.id('s')), false);
select pg_temp.essai('A : ne change pas la vue (hôte seul)', format($q$select public.briefing_envoyer(%s, 'vue', '{"x":0,"y":0,"z":1}')$q$, pg_temp.id('s')), false);
insert into resultats (test, ok, detail)
  select 'A : lit le flux en direct (règle de lecture)', count(*) = 2, count(*)::text from public.briefing_flux where seance_id = pg_temp.id('s');
reset role;

select pg_temp.comme('00000000-0000-4000-8000-000000004502');
set local role authenticated;
select pg_temp.essai('B (spectateur) : ne dessine pas', format($q$select public.briefing_envoyer(%s, 'trait', '{"o":"stylo","c":"#E53935","p":[[0,0]]}')$q$, pg_temp.id('s')), false);
insert into resultats (test, ok, detail)
  select 'B : lit le flux en direct', count(*) = 2, count(*)::text from public.briefing_flux where seance_id = pg_temp.id('s');
insert into resultats (test, ok, detail)
  select 'B : séance lue (rôle écoute, 2 dessins, carte)', r ->> 'role' = 'ecoute' and jsonb_array_length(r -> 'traits') = 2 and r -> 'carte' ->> 'nom' = 'Test 0045 Cyclone' and r -> 'cartes' = 'null'::jsonb, left(r::text, 200)
    from (select public.briefing_seance(pg_temp.id('s')) r) t;
insert into resultats (test, ok, detail)
  select 'B : sa séance dans la liste', jsonb_array_length(r -> 'seances') = 1 and r -> 'seances' -> 0 ->> 'role' = 'ecoute', r::text from (select public.briefing_liste() r) t;
reset role;

select pg_temp.comme('00000000-0000-4000-8000-000000004503');
set local role authenticated;
insert into resultats (test, ok, detail)
  select 'C (non invité) : ne lit rien du flux', count(*) = 0, count(*)::text from public.briefing_flux where seance_id = pg_temp.id('s');
select pg_temp.essai('C : séance refusée', format('select public.briefing_seance(%s)', pg_temp.id('s')), false);
select pg_temp.essai('C : ne dessine pas', format($q$select public.briefing_envoyer(%s, 'trait', '{"o":"stylo","c":"#E53935","p":[[0,0]]}')$q$, pg_temp.id('s')), false);
insert into resultats (test, ok, detail)
  select 'C : liste vide', jsonb_array_length(r -> 'seances') = 0, r::text from (select public.briefing_liste() r) t;
select pg_temp.essai('C : pas de lecture directe des séances', $q$do $d$ begin if (select count(*) from public.briefing_seances) > 0 then raise exception 'lu'; end if; end $d$$q$, true);
reset role;

-- Katana dessine, A ne gomme que les siens, Katana gomme tout.
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
insert into ids select 'tK', public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"cercle","c":"#FFFFFF","p":[[0.5,0.5]],"r":0.1}');
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
set local role authenticated;
select pg_temp.essai('A : gomme son dessin', format($q$select public.briefing_envoyer(%s, 'efface', '{"id":%s}')$q$, pg_temp.id('s'), pg_temp.id('tA')), true);
select pg_temp.essai('A : ne gomme pas le dessin de Katana', format($q$select public.briefing_envoyer(%s, 'efface', '{"id":%s}')$q$, pg_temp.id('s'), pg_temp.id('tK')), false);
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
select pg_temp.essai('Katana : gomme le dessin de A', format($q$select public.briefing_envoyer(%s, 'efface', '{"id":%s}')$q$, pg_temp.id('s'), pg_temp.id('tA2')), true);
insert into resultats (test, ok, detail)
  select 'Séance : gommés retirés (reste le cercle de Katana)', jsonb_array_length(r -> 'traits') = 1 and (r -> 'traits' -> 0 ->> 'id')::bigint = pg_temp.id('tK') and jsonb_array_length(r -> 'cartes') >= 2, left(r::text, 200)
    from (select public.briefing_seance(pg_temp.id('s')) r) t;
select public.briefing_envoyer(pg_temp.id('s'), 'vue', '{"x":0.25,"y":0.5,"z":2}');
select public.briefing_envoyer(pg_temp.id('s'), 'vue', '{"x":0.3,"y":0.5,"z":3}');
insert into resultats (test, ok, detail)
  select 'Vue de l''hôte : une seule gardée, la dernière', (select count(*) from public.briefing_flux where seance_id = pg_temp.id('s') and type = 'vue') = 1
    and (public.briefing_seance(pg_temp.id('s')) -> 'vue' ->> 'z')::numeric = 3, '';
select pg_temp.essai('Vue invalide refusée', format($q$select public.briefing_envoyer(%s, 'vue', '{"x":"a","y":0,"z":1}')$q$, pg_temp.id('s')), false);
select public.briefing_envoyer(pg_temp.id('s'), 'vide', '{}');
insert into resultats (test, ok, detail)
  select 'Katana : « Tout effacer » vide la carte', jsonb_array_length(public.briefing_seance(pg_temp.id('s')) -> 'traits') = 0, '';
select public.briefing_envoyer(pg_temp.id('s'), 'carte', format('{"carte_id":%s}', pg_temp.id('carte2'))::jsonb);
insert into resultats (test, ok, detail)
  select 'Katana : change de carte', public.briefing_seance(pg_temp.id('s')) -> 'carte' ->> 'nom' = 'Test 0045 Fault', '';
select public.briefing_envoyer(pg_temp.id('s'), 'dessin', '{"invites":false}');
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
set local role authenticated;
select pg_temp.essai('A : ne dessine plus quand Katana retire le droit', format($q$select public.briefing_envoyer(%s, 'trait', '{"o":"stylo","c":"#E53935","p":[[0,0]]}')$q$, pg_temp.id('s')), false);
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
select public.briefing_envoyer(pg_temp.id('s'), 'dessin', '{"invites":true}');
reset role;

-- Limite par minute (réglage briefing_max_minute, mis au minimum 10 pour l'essai).
update public.parametres set valeur = '10' where cle = 'briefing_max_minute';
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
set local role authenticated;
do $$
declare i int; v_refus text;
begin
  for i in 1..12 loop
    begin perform public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"stylo","c":"#E53935","p":[[0,0]]}');
    exception when others then v_refus := sqlerrm; exit; end;
  end loop;
  insert into resultats (test, ok, detail) values ('A : limite d''envois par minute', v_refus like 'Trop d''envois%', coalesce(v_refus, 'aucun refus'));
end $$;
reset role;
update public.parametres set valeur = '240' where cle = 'briefing_max_minute';

-- ---------- 5. Voix : accès donné par la base à la fonction « briefing-voix » ----------
set local role service_role;
insert into resultats (test, ok, detail)
  select 'Voix : A parle (identité m<id>, son nom)', r ->> 'role' = 'parle' and r ->> 'identite' = 'm' || pg_temp.id('A') and r ->> 'nom' = 'Faux 45A' and r ->> 'salle' = 'dfmm-briefing-' || pg_temp.id('s') || '-1', coalesce(r::text, 'null')
    from (select public.briefing_voix_acces('00000000-0000-4000-8000-000000004501', pg_temp.id('s')) r) t;
insert into resultats (test, ok, detail)
  select 'Voix : C refusé', public.briefing_voix_acces('00000000-0000-4000-8000-000000004503', pg_temp.id('s')) is null, '';
insert into resultats (test, ok, detail)
  select 'Voix : Katana hôte', public.briefing_voix_acces('00000000-0000-4000-8000-000000004500', pg_temp.id('s')) ->> 'nom' = 'Katana', '';
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
set local role authenticated;
select pg_temp.essai('Voix : accès non lisible par un membre', $q$select public.briefing_voix_acces('00000000-0000-4000-8000-000000004501', 1)$q$, false);
reset role;

-- ---------- 6. Limite d'invités, salle fermée, fermeture de la séance ----------
update public.parametres set valeur = '2' where cle = 'briefing_invites_max';
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
select pg_temp.essai('Katana : 3e invité refusé (réglage à 2)', format('select public.briefing_inviter(%s, %s, %L)', pg_temp.id('s'), pg_temp.id('C'), 'ecoute'), false);
select pg_temp.essai('Katana : change le rôle d''un invité (limite non comptée)', format('select public.briefing_inviter(%s, %s, %L)', pg_temp.id('s'), pg_temp.id('B'), 'parle'), true);
select public.briefing_inviter(pg_temp.id('s'), pg_temp.id('B'), 'ecoute');
reset role;
update public.parametres set valeur = '20' where cle = 'briefing_invites_max';

update public.parametres set valeur = 'false' where cle = 'briefing_ouvert';
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
insert into resultats (test, ok, detail) select 'Salle fermée : A n''entre plus', public.briefing_role(pg_temp.id('s')) is null, '';
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
insert into resultats (test, ok, detail) select 'Salle fermée : Katana entre toujours', public.briefing_role(pg_temp.id('s')) = 'hote', '';
update public.parametres set valeur = 'true' where cle = 'briefing_ouvert';

select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
select public.briefing_envoyer(pg_temp.id('s'), 'trait', '{"o":"texte","c":"#E53935","t":"Point A","p":[[0.4,0.4]]}');
select public.briefing_fermer(pg_temp.id('s'));
insert into resultats (test, ok, detail)
  select 'Fermeture : dessins supprimés', count(*) = 0, count(*)::text from public.briefing_flux where seance_id = pg_temp.id('s');
select pg_temp.essai('Fermée : séance non supprimable deux fois fermée', format('select public.briefing_fermer(%s)', pg_temp.id('s')), false);
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
set local role authenticated;
insert into resultats (test, ok, detail) select 'Fermée : A n''entre plus', public.briefing_role(pg_temp.id('s')) is null, '';
insert into resultats (test, ok, detail) select 'Fermée : liste de A vide', jsonb_array_length(public.briefing_liste() -> 'seances') = 0, '';
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
select public.briefing_rouvrir(pg_temp.id('s'));
reset role;
select pg_temp.comme('00000000-0000-4000-8000-000000004501');
insert into resultats (test, ok, detail) select 'Rouverte : A entre de nouveau (invités gardés)', public.briefing_role(pg_temp.id('s')) = 'parle', '';
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
select pg_temp.essai('Ouverte : non supprimable', format('select public.briefing_supprimer(%s)', pg_temp.id('s')), false);
reset role;

-- ---------- 7. Ménage : séance oubliée fermée, séance fermée depuis 30 jours supprimée ----------
update public.briefing_seances set ouvert_le = clock_timestamp() - interval '13 hours' where id = pg_temp.id('s');
insert into public.briefing_flux (seance_id, type, donnees) values (pg_temp.id('s'), 'trait', '{"o":"stylo","c":"#E53935","p":[[0,0]]}');
select public.briefing_menage();
insert into resultats (test, ok, detail)
  select 'Ménage : séance oubliée fermée, dessins supprimés', statut = 'fermee' and not exists (select 1 from public.briefing_flux where seance_id = pg_temp.id('s')), statut
    from public.briefing_seances where id = pg_temp.id('s');
update public.briefing_seances set ferme_le = clock_timestamp() - interval '31 days' where id = pg_temp.id('s');
select public.briefing_menage();
insert into resultats (test, ok, detail)
  select 'Ménage : séance fermée depuis 30 jours supprimée (avec ses invités)', not exists (select 1 from public.briefing_seances where id = pg_temp.id('s'))
    and not exists (select 1 from public.briefing_invites where seance_id = pg_temp.id('s')), '';

-- ---------- 8. Stockage des images ----------
update storage.objects set created_at = clock_timestamp() - interval '2 hours' where bucket_id = 'briefing-cartes' and name like 'test-0045-%';
select pg_temp.comme('00000000-0000-4000-8000-000000004500');
set local role authenticated;
insert into resultats (test, ok, detail)
  select 'Stockage : cartes comptées, orpheline repérée', (r -> 'dossiers' -> 'briefing-cartes' ->> 'fichiers')::int >= 2
    and exists (select 1 from jsonb_array_elements(r -> 'orphelins') x where x ->> 'nom' = 'test-0045-orpheline.jpg')
    and not exists (select 1 from jsonb_array_elements(r -> 'orphelins') x where x ->> 'nom' = 'test-0045-cyclone.jpg'), left(r::text, 200)
    from (select public.stockage_etat() r) t;
insert into resultats (test, ok, detail)
  select 'Katana : supprime une carte (renvoie le fichier)', public.briefing_carte_supprimer(pg_temp.id('carte2')) = 'test-0045-fault.jpg', '';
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

-- =====================================================================
-- DFMM · Test de la migration 0037 (discussions)
-- À exécuter APRÈS la migration 0037. Faux comptes seulement (@test.invalid), faux matricules 9937x posés à la main
-- (le compteur des matricules n'est pas touché), faux UID 99370xx. Aucun appel extérieur.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- Agir comme un faux compte (a, b, c, d, e, f) ; f = Katana (administrateur).
create function pg_temp.comme(p_qui text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000037' || p_qui || '1"}', true),
         set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000037' || p_qui || '1', true)
$$;
create function pg_temp.id(p text) returns bigint language sql as $$ select id from ids where nom = p $$;
-- Les clés des groupes qu'il voit, triées
create function pg_temp.cles(j jsonb) returns text language sql as $$
  select coalesce(string_agg(x ->> 'cle', ',' order by x ->> 'cle'), '') from jsonb_array_elements(j -> 'groupes') x $$;
create function pg_temp.groupe(j jsonb, p_cle text) returns jsonb language sql as $$
  select x from jsonb_array_elements(j -> 'groupes') x where x ->> 'cle' = p_cle $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- ---------- 1. Tables, droits, réglages ----------
do $$
declare n int; t text;
begin
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
   where s.nspname = 'public' and c.relname in ('discussions_groupes', 'discussions_messages', 'discussions_lus') and c.relrowsecurity;
  insert into resultats (test, ok, detail) values ('3 tables ajoutées, toutes protégées (RLS)', n = 3, n || ' table(s)');
  insert into resultats (test, ok, detail) values ('Visiteur : aucune lecture directe ; membre : pas d''écriture directe ; fonctions réservées',
    not has_table_privilege('anon', 'public.discussions_messages', 'select') and not has_table_privilege('authenticated', 'public.discussions_messages', 'insert')
    and not has_table_privilege('authenticated', 'public.discussions_messages', 'delete')
    and not has_function_privilege('anon', 'public.discussions_liste()', 'execute') and not has_function_privilege('anon', 'public.discussions_ecrire(text, text)', 'execute')
    and has_function_privilege('authenticated', 'public.discussions_ecrire(text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.discussions_menage()', 'execute')
    and not has_function_privilege('authenticated', 'public.disc_groupes(bigint, boolean)', 'execute'), 'droits');
  insert into resultats (test, ok, detail) values ('Rôle serveur : droits accordés',
    has_table_privilege('service_role', 'public.discussions_messages', 'delete'), 'service_role');
  select count(*) into n from public.parametres where cle in ('discussions_ouvertes', 'discussions_fermeture_h', 'discussions_conservation_jours', 'discussions_max_minute');
  insert into resultats (test, ok, detail) values ('4 réglages (section Discussions)', n = 4
    and (select valeur from public.parametres where cle = 'discussions_conservation_jours') = '30'::jsonb, n || ' réglage(s)');
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute 'select count(*)::text from cron.job where jobname = ''dfmm-discussions-menage''' into t;
    insert into resultats (test, ok, detail) values ('Tâche de chaque nuit « dfmm-discussions-menage »', t = '1', t || ' tâche(s)');
  else
    insert into resultats (test, ok, detail) values ('Tâche de chaque nuit (pg_cron absent : base locale)', true, 'non vérifié ici');
  end if;
end $$;

-- ---------- Faux comptes : A membre, B commandant, C joueur de l'équipe, D suspendu, E retiré, F Katana ----------
insert into auth.users (id, email)
  select ('00000000-0000-4000-8000-0000000037' || x || '1')::uuid, 'faux.37' || x || '@test.invalid' from unnest(array['a', 'b', 'c', 'd', 'e', 'f']) x;
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000037f1');
do $$
declare x bigint; v text; j bigint; e bigint;
begin
  foreach v in array array['a', 'b', 'c', 'd', 'e', 'f'] loop
    insert into public.membres (user_id, matricule, nom_gamer, statut)
      values (('00000000-0000-4000-8000-0000000037' || v || '1')::uuid, 99370 + ascii(v) - 96, 'Faux 37' || upper(v),
              case when v = 'e' then 'retire' else 'actif' end) returning id into x;
    insert into ids values (upper(v), x);
  end loop;
  insert into public.sanctions (membre_id, type, motif, debut, fin, recours_jusqu)
    values (pg_temp.id('D'), 'suspension', 'Test 0037', clock_timestamp() - interval '1 day', clock_timestamp() + interval '5 days', clock_timestamp() + interval '1 day');
  insert into public.equipe_commandants (membre_id) values (pg_temp.id('B'));
  insert into public.comptes_jeu (membre_id, uid, pseudo, statut) values (pg_temp.id('C'), '9937003', 'Pseudo37C', 'actif');
  insert into public.equipe_joueurs (uid, pseudo) values ('9937003', 'Pseudo37C') returning id into j;
  insert into public.equipe_matchs (adversaire, format, debut) values ('Adversaire 37', 'Best of 3', clock_timestamp() + interval '2 days') returning id into e;
  insert into ids values ('MATCH', e);
  insert into public.equipe_compositions (match_id, joueur_id, pseudo, role, squad) values (e, j, 'Pseudo37C', 'retenu', 'Ar');
  insert into public.agenda_evenements (activite, type, titre, debut, taille_equipe)
    values ('extraction', 'rendez_vous', 'Rendez-vous (test 0037)', clock_timestamp() + interval '1 day', 3) returning id into e;
  insert into ids values ('EVT', e);
  insert into public.agenda_inscrits (evenement_id, membre_id) values (e, pg_temp.id('A'));
end $$;

-- ---------- 2. Qui voit quels groupes ----------
do $$
declare ka text; kb text; kc text; kk text; m text := 'm-' || pg_temp.id('MATCH'); ev text := 'e-' || pg_temp.id('EVT');
begin
  perform pg_temp.comme('a'); ka := pg_temp.cles(public.discussions_liste());
  perform pg_temp.comme('b'); kb := pg_temp.cles(public.discussions_liste());
  perform pg_temp.comme('c'); kc := pg_temp.cles(public.discussions_liste());
  perform pg_temp.comme('f'); kk := pg_temp.cles(public.discussions_liste());
  insert into resultats (test, ok, detail) values ('Membre inscrit à un rendez-vous : Général, LEAGUE UV et le groupe du rendez-vous',
    ka = ev || ',general,league', ka);
  insert into resultats (test, ok, detail) values ('Commandant : + Équipe nationale, Commandants et le groupe du match',
    kb = 'commandants,equipe,general,league,' || m, kb);
  insert into resultats (test, ok, detail) values ('Joueur retenu : + Équipe nationale et le groupe du match (pas Commandants)',
    kc = 'equipe,general,league,' || m, kc);
  insert into resultats (test, ok, detail) values ('Katana : tous les groupes', kk = 'commandants,' || ev || ',equipe,general,league,' || m, kk);
end $$;
select pg_temp.comme('e'); set local role authenticated;
do $$ begin
  begin perform public.discussions_liste();
    insert into resultats (test, ok, detail) values ('Membre retiré : pas de discussions', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre retiré : pas de discussions', true, sqlerrm); end;
end $$; reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true), set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$ begin
  begin perform public.discussions_liste();
    insert into resultats (test, ok, detail) values ('Visiteur : pas de discussions', false, 'accepté');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('Visiteur : pas de discussions', true, sqlerrm); end;
end $$; reset role;

-- ---------- 3. Écrire, lire, nouveaux messages ----------
select pg_temp.comme('a'); set local role authenticated;
do $$ declare x bigint; begin
  x := public.discussions_ecrire('general', '  Bonjour à tous  ');
  insert into ids values ('MSG_A', x);
  begin perform public.discussions_lire('commandants');
    insert into resultats (test, ok, detail) values ('Membre : groupe Commandants refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : groupe Commandants refusé', true, sqlerrm); end;
  begin perform public.discussions_ecrire('equipe', 'Je peux ?');
    insert into resultats (test, ok, detail) values ('Membre hors de l''équipe : groupe Équipe nationale refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre hors de l''équipe : groupe Équipe nationale refusé', true, sqlerrm); end;
  begin perform public.discussions_ecrire('general', '   ');
    insert into resultats (test, ok, detail) values ('Message vide refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Message vide refusé', true, sqlerrm); end;
end $$; reset role;
select pg_temp.comme('b'); set local role authenticated;
do $$ declare j jsonb; n0 int; n1 int; begin
  n0 := (pg_temp.groupe(public.discussions_liste(), 'general') ->> 'non_lus')::int;
  j := public.discussions_lire('general');
  n1 := (pg_temp.groupe(public.discussions_liste(), 'general') ->> 'non_lus')::int;
  insert into resultats (test, ok, detail) values ('Lecture : message de A (texte nettoyé, nom de gamer), « nouveaux » 1 puis 0',
    jsonb_array_length(j -> 'messages') = 1 and j -> 'messages' -> 0 ->> 'texte' = 'Bonjour à tous' and j -> 'messages' -> 0 ->> 'nom' = 'Faux 37A'
    and not (j -> 'messages' -> 0 ->> 'moi')::boolean and not (j -> 'messages' -> 0 ->> 'supprimer')::boolean and n0 = 1 and n1 = 0, n0 || ' puis ' || n1);
  perform public.discussions_ecrire('commandants', 'Composition jeudi.');
  perform public.discussions_ecrire('general', 'Salut A');
  j := public.discussions_lire('general', pg_temp.id('MSG_A'));
  insert into resultats (test, ok, detail) values ('Relecture : seulement les messages après le dernier connu', jsonb_array_length(j -> 'messages') = 1
    and j -> 'messages' -> 0 ->> 'texte' = 'Salut A' and (j -> 'messages' -> 0 ->> 'moi')::boolean, jsonb_array_length(j -> 'messages') || ' message(s)');
  begin perform public.discussions_supprimer(pg_temp.id('MSG_A'));
    insert into resultats (test, ok, detail) values ('Supprimer le message d''un autre : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Supprimer le message d''un autre : refusé', true, sqlerrm); end;
end $$; reset role;
select pg_temp.comme('d'); set local role authenticated;
do $$ declare j jsonb; begin
  j := public.discussions_lire('general');
  insert into resultats (test, ok, detail) values ('Membre suspendu : lit, mais ne peut pas écrire', jsonb_array_length(j -> 'messages') = 2 and not (j ->> 'ecrire')::boolean, 'lecture');
  begin perform public.discussions_ecrire('general', 'Coucou');
    insert into resultats (test, ok, detail) values ('Membre suspendu : écriture refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre suspendu : écriture refusée', true, sqlerrm); end;
end $$; reset role;
-- Katana lit le groupe Commandants (il lit tout)
select pg_temp.comme('f'); set local role authenticated;
do $$ declare j jsonb; begin
  j := public.discussions_lire('commandants');
  insert into resultats (test, ok, detail) values ('Katana : lit le groupe Commandants, peut supprimer chaque message',
    jsonb_array_length(j -> 'messages') = 1 and (j -> 'messages' -> 0 ->> 'supprimer')::boolean and (j ->> 'admin')::boolean, 'Katana');
end $$; reset role;

select pg_temp.comme('b'); set local role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.discussions_messages;
  insert into resultats (test, ok, detail) values ('Membre : lecture directe de la table = 0 ligne (RLS)', n = 0, n || ' ligne(s)');
end $$; reset role;
select pg_temp.comme('f'); set local role authenticated;
do $$ declare n int; begin
  select count(*) into n from public.discussions_messages;
  insert into resultats (test, ok, detail) values ('Katana : lecture directe pour la sauvegarde', n >= 3, n || ' ligne(s)');
end $$; reset role;

-- ---------- 4. Limite par minute ----------
update public.parametres set valeur = '3' where cle = 'discussions_max_minute';
select pg_temp.comme('a'); set local role authenticated;
do $$ begin
  perform public.discussions_ecrire('league', 'Un');
  perform public.discussions_ecrire('league', 'Deux');
  begin perform public.discussions_ecrire('league', 'Trois');
    insert into resultats (test, ok, detail) values ('4e message dans la minute (limite 3) : refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('4e message dans la minute (limite 3) : refusé', true, sqlerrm); end;
end $$; reset role;
update public.parametres set valeur = '10' where cle = 'discussions_max_minute';

-- ---------- 5. Groupes temporaires : match de l'équipe, rendez-vous de l'agenda ----------
select pg_temp.comme('c'); set local role authenticated;
do $$ declare x bigint; begin
  x := public.discussions_ecrire('m-' || pg_temp.id('MATCH'), 'Prêt pour dimanche');
  insert into ids values ('MSG_C', x);
  insert into resultats (test, ok, detail) values ('Joueur retenu : écrit dans le groupe du match', x is not null, 'ok');
end $$; reset role;
select pg_temp.comme('a'); set local role authenticated;
do $$ begin
  perform public.discussions_ecrire('e-' || pg_temp.id('EVT'), 'Squad à 19 h 50 ?');
  insert into resultats (test, ok, detail) values ('Inscrit : écrit dans le groupe du rendez-vous', true, 'ok');
  begin perform public.discussions_lire('m-' || pg_temp.id('MATCH'));
    insert into resultats (test, ok, detail) values ('Membre hors de la composition : groupe du match refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre hors de la composition : groupe du match refusé', true, sqlerrm); end;
end $$; reset role;
-- Le match a commencé il y a 7 h (fermeture 6 h après le début) : groupe fermé, toujours lisible.
update public.equipe_matchs set debut = clock_timestamp() - interval '7 hours' where id = pg_temp.id('MATCH');
select pg_temp.comme('c'); set local role authenticated;
do $$ declare j jsonb; begin
  j := public.discussions_lire('m-' || pg_temp.id('MATCH'));
  insert into resultats (test, ok, detail) values ('Après le match : groupe fermé, messages toujours lisibles',
    (j ->> 'ferme')::boolean and not (j ->> 'ecrire')::boolean and jsonb_array_length(j -> 'messages') = 1, 'fermé');
  begin perform public.discussions_ecrire('m-' || pg_temp.id('MATCH'), 'Bien joué');
    insert into resultats (test, ok, detail) values ('Groupe fermé : écriture refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Groupe fermé : écriture refusée', true, sqlerrm); end;
end $$; reset role;

-- ---------- 6. Suppressions ----------
select pg_temp.comme('a'); set local role authenticated;
do $$ begin perform public.discussions_supprimer(pg_temp.id('MSG_A')); end $$; reset role;
insert into resultats (test, ok, detail)
  select 'L''auteur supprime son message', not exists (select 1 from public.discussions_messages where id = pg_temp.id('MSG_A')), 'ok';
insert into ids select 'MSG_B', id from public.discussions_messages where texte = 'Salut A';
insert into ids select 'J0', count(*) from public.journal where type = 'Discussions';
select pg_temp.comme('f'); set local role authenticated;
do $$ begin perform public.discussions_supprimer(pg_temp.id('MSG_B'), 'Hors sujet'); end $$; reset role;
insert into resultats (test, ok, detail)
  select 'Katana supprime un message : noté au journal (motif, sans le texte)',
    not exists (select 1 from public.discussions_messages where id = pg_temp.id('MSG_B'))
    and (select count(*) from public.journal where type = 'Discussions') = pg_temp.id('J0') + 1
    and (select motif from public.journal where type = 'Discussions' order by id desc limit 1) = 'Hors sujet', 'journal';

-- ---------- 7. Discussions fermées par Katana : lecture seule, sauf Katana ----------
update public.parametres set valeur = 'false' where cle = 'discussions_ouvertes';
select pg_temp.comme('a'); set local role authenticated;
do $$ begin
  begin perform public.discussions_ecrire('general', 'Encore là ?');
    insert into resultats (test, ok, detail) values ('Discussions fermées : membre refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Discussions fermées : membre refusé', true, sqlerrm); end;
end $$; reset role;
select pg_temp.comme('f'); set local role authenticated;
do $$ begin
  perform public.discussions_ecrire('general', 'Annonce de Katana');
  insert into resultats (test, ok, detail) values ('Discussions fermées : Katana écrit encore', true, 'ok');
end $$; reset role;
update public.parametres set valeur = 'true' where cle = 'discussions_ouvertes';

-- ---------- 8. Ménage : groupe du match fermé depuis plus de 30 jours ----------
update public.equipe_matchs set debut = clock_timestamp() - interval '40 days' where id = pg_temp.id('MATCH');
do $$ declare n int; g int; begin
  select count(*) into g from public.discussions_messages x join public.discussions_groupes d on d.id = x.groupe_id where d.cle = 'general';
  n := public.discussions_menage();
  insert into resultats (test, ok, detail) values ('Ménage : messages du groupe du match supprimés, les autres groupes gardés',
    n = 1 and not exists (select 1 from public.discussions_messages where id = pg_temp.id('MSG_C'))
    and (select count(*) from public.discussions_messages x join public.discussions_groupes d on d.id = x.groupe_id where d.cle = 'general') = g
    and exists (select 1 from public.journal where type = 'Discussions' and objet = 'Ménage'), n || ' message(s)');
end $$;
select pg_temp.comme('c'); set local role authenticated;
do $$ begin
  insert into resultats (test, ok, detail) values ('Groupe du match plus listé après la durée de conservation',
    pg_temp.groupe(public.discussions_liste(), 'm-' || pg_temp.id('MATCH')) is null, 'liste');
end $$; reset role;

-- ---------- 9. Effacement des données d'un membre : ses messages restent ----------
do $$ declare n0 int; n1 int; begin
  select count(*) into n0 from public.discussions_messages where membre_id = pg_temp.id('A');
  update public.membres set donnees_effacees = true where id = pg_temp.id('A');
  select count(*) into n1 from public.discussions_messages where membre_id = pg_temp.id('A');
  insert into resultats (test, ok, detail) values ('Effacement des données : messages gardés tels quels', n0 > 0 and n1 = n0, n1 || ' message(s)');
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

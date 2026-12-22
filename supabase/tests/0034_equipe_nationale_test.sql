-- =====================================================================
-- DFMM · Test de la migration 0034 (équipe nationale)
-- À exécuter APRÈS la migration 0034. Faux comptes seulement (@test.invalid), faux matricules 99xxx posés à la main
-- (le compteur des matricules n'est pas touché), faux UID 9934xxx. La saison active est mise de côté le temps du test.
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table ids (nom text primary key, id bigint);
grant all on ids to anon, authenticated, service_role;

-- ---------- 1. Tables, réglages et droits ----------
do $$
declare n int;
begin
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
   where s.nspname = 'public' and c.relname in ('equipe_joueurs', 'equipe_pseudos_historique', 'equipe_matchs', 'equipe_compositions',
         'equipe_propositions', 'equipe_commandants', 'equipe_demandes') and c.relrowsecurity;
  insert into resultats (test, ok, detail) values ('7 tables ajoutées, toutes protégées (RLS)', n = 7, n || ' table(s)');
  select count(*) into n from public.parametres where cle in ('equipe_min_matchs', 'equipe_top_pct', 'equipe_pseudos_avant_h');
  insert into resultats (test, ok, detail) values ('3 réglages ajoutés', n = 3, n || ' réglage(s)');
  insert into resultats (test, ok, detail) values ('Visiteur : ne lit aucune table (UID protégé)',
    not has_table_privilege('anon', 'public.equipe_joueurs', 'select') and not has_table_privilege('anon', 'public.equipe_matchs', 'select'), 'anon');
  insert into resultats (test, ok, detail) values ('Membre : aucune écriture directe',
    not has_table_privilege('authenticated', 'public.equipe_joueurs', 'insert') and not has_table_privilege('authenticated', 'public.equipe_compositions', 'insert')
    and not has_table_privilege('authenticated', 'public.equipe_demandes', 'update'), 'authenticated');
  insert into resultats (test, ok, detail) values ('Visiteur : lecture publique seulement (pas l''espace de Katana)',
    has_function_privilege('anon', 'public.equipe_publique()', 'execute') and not has_function_privilege('anon', 'public.equipe_admin()', 'execute')
    and not has_function_privilege('authenticated', 'public.equipe_noter_pseudo(bigint, text, text)', 'execute'), 'droits des fonctions');
  insert into resultats (test, ok, detail) values ('Rôle serveur : droits accordés',
    has_table_privilege('service_role', 'public.equipe_joueurs', 'insert') and has_table_privilege('service_role', 'public.equipe_demandes', 'delete')
    and has_function_privilege('service_role', 'public.equipe_noter_pseudo(bigint, text, text)', 'execute'), 'service_role');
end $$;

-- ---------- Faux comptes : A, B, D, E membres actifs ; C futur commandant ; K administrateur ----------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000034a1', 'faux.34a@test.invalid'),
  ('00000000-0000-4000-8000-0000000034b1', 'faux.34b@test.invalid'),
  ('00000000-0000-4000-8000-0000000034c1', 'faux.34c@test.invalid'),
  ('00000000-0000-4000-8000-0000000034d1', 'faux.34d@test.invalid'),
  ('00000000-0000-4000-8000-0000000034e1', 'faux.34e@test.invalid'),
  ('00000000-0000-4000-8000-0000000034f1', 'faux.34k@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-0000000034f1');
do $$
declare x bigint; s bigint; m bigint; i int; v_nom text; cp bigint;
begin
  foreach v_nom in array array['A', 'B', 'C', 'D', 'E'] loop
    insert into public.membres (user_id, matricule, nom_gamer, statut)
      values (('00000000-0000-4000-8000-0000000034' || lower(v_nom) || '1')::uuid, 99340 + ascii(v_nom) - 64, 'Faux 34' || v_nom, 'actif') returning id into x;
    insert into ids values (v_nom, x);
    insert into public.comptes_jeu (membre_id, uid, pseudo, statut) values (x, '99340' || (ascii(v_nom) - 64), 'Pseudo34' || v_nom, 'actif') returning id into cp;
    insert into ids values ('cpt' || v_nom, cp);
  end loop;
  -- Saison de test active (la vraie saison active est mise de côté, tout est annulé à la fin)
  update public.saisons set active = false where active;
  insert into public.saisons (nom, debut, fin, active) values ('Saison test 0034', '2026-11-10', '2027-01-21', true) returning id into s;
  -- 5 matchs validés : A dans les 5 (très bon Medic), B dans 2, D dans 1, « Zebu » (non inscrit) dans les 5
  for i in 1..5 loop
    insert into public.matchs (saison_id, carte, fin, statut) values (s, 'Faille', clock_timestamp() - make_interval(days => i), 'valide') returning id into m;
    insert into public.match_lignes (match_id, rang, faction, pseudo, compte_id, membre_id, resolution, score, elim, morts, assist, med, ing, obj, tac)
      values (m, 1, 'HAAVK', 'Pseudo34A', (select id from ids where nom = 'cptA'), (select id from ids where nom = 'A'), 'auto', 1000, 2, 9, 1, 3000, 10, 10, 10),
             (m, 2, 'GTI', 'Zebu', null, null, 'non_inscrit', 3000, 30, 2, 5, 10, 900, 300, 80);
    if i <= 2 then
      insert into public.match_lignes (match_id, rang, faction, pseudo, compte_id, membre_id, resolution, score, elim, morts, assist, med, ing, obj, tac)
        values (m, 3, 'HAAVK', 'Pseudo34B', (select id from ids where nom = 'cptB'), (select id from ids where nom = 'B'), 'auto', 2000, 10, 5, 3, 100, 100, 100, 50);
    end if;
    if i = 1 then
      insert into public.match_lignes (match_id, rang, faction, pseudo, compte_id, membre_id, resolution, score, elim, morts, assist, med, ing, obj, tac)
        values (m, 4, 'GTI', 'Pseudo34D', (select id from ids where nom = 'cptD'), (select id from ids where nom = 'D'), 'auto', 500, 1, 12, 0, 0, 0, 0, 0);
    end if;
  end loop;
  -- Match en attente : ignoré
  insert into public.matchs (saison_id, carte, fin, statut) values (s, 'Faille', clock_timestamp(), 'attente') returning id into m;
  insert into public.match_lignes (match_id, rang, faction, pseudo, compte_id, membre_id, resolution, score, elim, morts, assist, med, ing, obj, tac)
    values (m, 1, 'GTI', 'Pseudo34D', (select id from ids where nom = 'cptD'), (select id from ids where nom = 'D'), 'auto', 9999, 99, 0, 9, 9999, 9999, 9999, 999);
end $$;

-- ---------- 2. Membre A : pas d'accès aux espaces réservés ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034a1', true);
set local role authenticated;
do $$
declare n int;
begin
  begin perform public.equipe_admin(); insert into resultats (test, ok, detail) values ('Membre : pas d''espace Katana', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : pas d''espace Katana', true, sqlerrm); end;
  begin perform public.equipe_espace_commandants(); insert into resultats (test, ok, detail) values ('Membre : pas d''espace commandants', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : pas d''espace commandants', true, sqlerrm); end;
  begin perform public.equipe_enregistrer_match('{"adversaire":"X","format":"Bo1","debut":"2027-01-01T20:00:00+03:00"}');
    insert into resultats (test, ok, detail) values ('Membre : n''ajoute pas de match', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Membre : n''ajoute pas de match', true, sqlerrm); end;
  begin select count(*) into n from public.equipe_joueurs; insert into resultats (test, ok, detail) values ('Membre : ne lit pas la table des joueurs (0 ligne)', n = 0, n || ' ligne(s)');
  exception when insufficient_privilege then insert into resultats (test, ok, detail) values ('Membre : ne lit pas la table des joueurs (0 ligne)', true, 'refusé'); end;
end $$;
reset role;

-- ---------- 3. Katana : matchs, joueurs, commandant ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034f1', true);
set local role authenticated;
do $$
declare v bigint; n int; i int;
begin
  v := public.equipe_enregistrer_match(jsonb_build_object('adversaire', '7G', 'format', 'Best of 3', 'debut', clock_timestamp() + interval '2 days',
    'manches', jsonb_build_array(jsonb_build_object('carte', 'Lignes de tranchées', 'cote', 'defense'), jsonb_build_object('carte', 'Cyclone', 'cote', 'attaque'),
                                 jsonb_build_object('carte', '', 'note', 'pas encore décidée'))));
  insert into ids values ('M', v);
  select jsonb_array_length(manches) into n from public.equipe_matchs where id = v;
  insert into resultats (test, ok, detail) values ('Katana : match ajouté avec 3 manches', n = 3, n || ' manche(s)');
  begin perform public.equipe_enregistrer_match(jsonb_build_object('adversaire', '7G', 'format', 'Bo3', 'debut', '2027-01-01T20:00:00+03:00',
      'manches', jsonb_build_array(jsonb_build_object('cote', 'milieu'))));
    insert into resultats (test, ok, detail) values ('Katana : côté inconnu refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Katana : côté inconnu refusé', true, sqlerrm); end;
  -- Joueurs : P1 = UID du compte de B (inscrit), P2 non inscrit, P3 à P7 pour les squads
  insert into ids values ('P1', public.equipe_ajouter_joueur('993402', 'Pseudo34B', array['Medic', 'Driver']));
  insert into ids values ('P2', public.equipe_ajouter_joueur(' 9934999 ', 'NonInscrit', array['Polyvalent']));
  for i in 3..7 loop insert into ids values ('P' || i, public.equipe_ajouter_joueur('99349' || i || '0', 'Squad' || i, '{}')); end loop;
  begin perform public.equipe_ajouter_joueur('993402', 'Encore', '{}'); insert into resultats (test, ok, detail) values ('Katana : même UID deux fois refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Katana : même UID deux fois refusé', true, sqlerrm); end;
  begin perform public.equipe_ajouter_joueur('12ab', 'X', '{}'); insert into resultats (test, ok, detail) values ('Katana : UID invalide refusé', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Katana : UID invalide refusé', true, sqlerrm); end;
  begin perform public.equipe_ajouter_joueur('9934888', 'X', array['Sniper']); insert into resultats (test, ok, detail) values ('Katana : catégorie inconnue refusée', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Katana : catégorie inconnue refusée', true, sqlerrm); end;
  perform public.equipe_nommer_commandant(99343);
  select count(*) into n from public.equipe_commandants where membre_id = (select id from ids where nom = 'C');
  insert into resultats (test, ok, detail) values ('Katana : C nommé commandant (et prévenu)', n = 1
    and exists (select 1 from public.notifications where membre_id = (select id from ids where nom = 'C') and texte like '%commandant%'), n || ' commandant(s)');
end $$;
reset role;

-- ---------- 4. Visiteur : liste publique sans UID ----------
set local role anon;
do $$
declare j jsonb;
begin
  j := public.equipe_publique();
  insert into resultats (test, ok, detail) values ('Visiteur : 7 joueurs et 1 match visibles', jsonb_array_length(j -> 'joueurs') = 7 and jsonb_array_length(j -> 'matchs') = 1,
    jsonb_array_length(j -> 'joueurs') || ' joueur(s)');
  insert into resultats (test, ok, detail) values ('Visiteur : aucun UID dans la réponse', j::text not like '%9934999%' and j::text not like '%"uid"%', 'texte de la réponse');
  insert into resultats (test, ok, detail) values ('Fiche reliée au compte par l''UID (inscrit / pas inscrit)',
    (select (x ->> 'inscrit')::boolean from jsonb_array_elements(j -> 'joueurs') x where x ->> 'pseudo' = 'Pseudo34B')
    and not (select (x ->> 'inscrit')::boolean from jsonb_array_elements(j -> 'joueurs') x where x ->> 'pseudo' = 'NonInscrit'), 'inscrit');
  insert into resultats (test, ok, detail) values ('Liste par ordre alphabétique', (j -> 'joueurs' -> 0 ->> 'pseudo') = 'NonInscrit', j -> 'joueurs' -> 0 ->> 'pseudo');
end $$;
reset role;

-- ---------- 5. Rejoindre : chiffres et demandes ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034a1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034a1', true);
set local role authenticated;
do $$
declare j jsonb; v bigint;
begin
  j := public.equipe_mes_chiffres();
  insert into resultats (test, ok, detail) values ('A : 5 matchs validés (le match en attente ne compte pas)', (j #>> '{chiffres,matchs}')::int = 5, j #>> '{chiffres,matchs}');
  insert into resultats (test, ok, detail) values ('A : meilleure statistique = Contribution médicale, 1er', j #>> '{chiffres,meilleure,stat}' = 'med'
    and (j #>> '{chiffres,meilleure,rang}')::int = 1 and (j #>> '{chiffres,ok_stat}')::boolean, j #>> '{chiffres,meilleure}');
  v := public.equipe_demander(); insert into ids values ('DA', v);
  insert into resultats (test, ok, detail) values ('A : demande envoyée (conditions remplies)', v is not null, 'demande ' || v);
  begin perform public.equipe_demander(); insert into resultats (test, ok, detail) values ('A : une 2e demande en cours est refusée', false, 'acceptée');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('A : une 2e demande en cours est refusée', true, sqlerrm); end;
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034d1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034d1', true);
set local role authenticated;
do $$
declare j jsonb;
begin
  j := public.equipe_mes_chiffres();
  insert into resultats (test, ok, detail) values ('D : 1 match, condition 1 non remplie', (j #>> '{chiffres,matchs}')::int = 1 and not (j #>> '{chiffres,ok_matchs}')::boolean, j #>> '{chiffres,matchs}');
  begin perform public.equipe_demander(); insert into resultats (test, ok, detail) values ('D : demande refusée par la base (bouton bloqué)', false, 'acceptée');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('D : demande refusée par la base (bouton bloqué)', true, sqlerrm); end;
end $$;
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034b1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034b1', true);
set local role authenticated;
do $$
begin
  insert into resultats (test, ok, detail) values ('B (déjà dans l''équipe par son UID) : état « dans l''équipe »',
    public.equipe_mes_chiffres() ->> 'etat' = 'dans_equipe', public.equipe_mes_chiffres() ->> 'etat');
  begin perform public.equipe_enregistrer_proposition((select id from ids where nom = 'M'), jsonb_build_array(jsonb_build_object('joueur_id', (select id from ids where nom = 'P2'), 'role', 'retenu')));
    insert into resultats (test, ok, detail) values ('B (pas commandant) : ne propose pas', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('B (pas commandant) : ne propose pas', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 6. Commandant C : demandes et proposition ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034c1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034c1', true);
set local role authenticated;
do $$
declare j jsonb; m bigint := (select id from ids where nom = 'M'); l jsonb := '[]'; i int;
begin
  insert into resultats (test, ok, detail) values ('C : prévenu de la nouvelle demande',
    exists (select 1 from public.notifications where membre_id = (select id from ids where nom = 'C') and texte like '%nouvelle demande%'), 'notification');
  j := public.equipe_espace_commandants();
  insert into resultats (test, ok, detail) values ('C : voit la demande avec les chiffres du joueur', jsonb_array_length(j -> 'demandes') = 1
    and (j -> 'demandes' -> 0 #>> '{chiffres_demande,matchs}')::int = 5 and j -> 'demandes' -> 0 ->> 'nom_gamer' = 'Pseudo34A', j -> 'demandes' -> 0 ->> 'statut');
  insert into resultats (test, ok, detail) values ('C : jamais d''UID dans son espace', j::text not like '%99340%', 'texte');
  perform public.equipe_proposer_demande((select id from ids where nom = 'DA'));
  insert into resultats (test, ok, detail) values ('C : « Proposer à Katana »', (select statut from public.equipe_demandes where id = (select id from ids where nom = 'DA')) = 'proposee', 'statut');
  for i in 3..7 loop l := l || jsonb_build_array(jsonb_build_object('joueur_id', (select id from ids where nom = 'P' || i), 'role', 'retenu', 'squad', 'Ar')); end loop;
  begin perform public.equipe_enregistrer_proposition(m, l); insert into resultats (test, ok, detail) values ('Squad de 5 joueurs refusée', false, 'acceptée');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Squad de 5 joueurs refusée', true, sqlerrm); end;
  perform public.equipe_enregistrer_proposition(m, jsonb_build_array(jsonb_build_object('joueur_id', (select id from ids where nom = 'P1'), 'role', 'retenu', 'squad', 'Ar'),
    jsonb_build_object('joueur_id', (select id from ids where nom = 'P2'), 'role', 'remplacant', 'squad', 'Bvi')), 'Essai');
  perform public.equipe_enregistrer_proposition(m, jsonb_build_array(jsonb_build_object('joueur_id', (select id from ids where nom = 'P1'), 'role', 'retenu', 'squad', 'Ar'),
    jsonb_build_object('joueur_id', (select id from ids where nom = 'P2'), 'role', 'remplacant')), 'Essai 2');
  j := public.equipe_espace_commandants();
  i := jsonb_array_length(j -> 'propositions');
  insert into resultats (test, ok, detail) values ('Proposition : une par commandant (la 2e remplace la 1re), squad du remplaçant ignorée',
    i = 1 and (j -> 'propositions' -> 0 -> 'joueurs' -> 1 ->> 'squad') is null and j -> 'propositions' -> 0 ->> 'commentaire' = 'Essai 2', i || ' proposition(s)');
  begin perform public.equipe_publier_composition(m, l); insert into resultats (test, ok, detail) values ('C : ne publie pas la composition finale', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('C : ne publie pas la composition finale', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 7. Katana : composition finale, notifications, demande acceptée ou refusée ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034f1', true);
set local role authenticated;
do $$
declare m bigint := (select id from ids where nom = 'M'); b bigint := (select id from ids where nom = 'B'); n1 int; n2 int; v bigint;
        lc jsonb;
begin
  lc := jsonb_build_array(jsonb_build_object('joueur_id', (select id from ids where nom = 'P1'), 'role', 'retenu', 'squad', 'Ar'),
                          jsonb_build_object('joueur_id', (select id from ids where nom = 'P2'), 'role', 'remplacant'));
  perform public.equipe_publier_composition(m, lc);
  select count(*) into n1 from public.notifications where membre_id = b and texte like '%retenu (squad Ar · rouge)%';
  insert into resultats (test, ok, detail) values ('Composition publiée : B (inscrit) prévenu « retenu, squad Ar »', n1 = 1, n1 || ' notification(s)');
  perform public.equipe_publier_composition(m, lc);
  select count(*) into n2 from public.notifications where membre_id = b and texte like 'Équipe nationale · %';
  insert into resultats (test, ok, detail) values ('Même composition republiée : pas de nouvelle notification', n2 = 1, n2 || ' notification(s)');
  perform public.equipe_publier_composition(m, jsonb_build_array(jsonb_build_object('joueur_id', (select id from ids where nom = 'P1'), 'role', 'remplacant'),
    jsonb_build_object('joueur_id', (select id from ids where nom = 'P2'), 'role', 'remplacant')));
  select count(*) into n2 from public.notifications where membre_id = b and texte like '%tu es remplaçant%';
  insert into resultats (test, ok, detail) values ('Place changée : B prévenu « remplaçant »', n2 = 1, n2 || ' notification(s)');
  -- Demande de A acceptée : fiche créée à partir de l'UID de son compte
  perform public.equipe_ajouter_joueur(public.equipe_uid_demande((select id from ids where nom = 'DA')), 'Pseudo34A', array['Medic'], (select id from ids where nom = 'DA'));
  insert into resultats (test, ok, detail) values ('Demande de A acceptée, A prévenu', (select statut from public.equipe_demandes where id = (select id from ids where nom = 'DA')) = 'acceptee'
    and exists (select 1 from public.notifications where membre_id = (select id from ids where nom = 'A') and texte like '%acceptée%'), 'statut');
  begin perform public.equipe_refuser_demande((select id from ids where nom = 'DA'), 'x'); insert into resultats (test, ok, detail) values ('Demande déjà traitée : refus impossible', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Demande déjà traitée : refus impossible', true, sqlerrm); end;
  -- Demande de E (posée à la main) refusée avec motif
  reset role;
  insert into public.equipe_demandes (membre_id, matchs_valides) values ((select id from ids where nom = 'E'), 6) returning id into v;
  insert into public.equipe_demandes (membre_id, matchs_valides, statut, decidee_le) values ((select id from ids where nom = 'D'), 5, 'refusee', clock_timestamp() - interval '7 months');
  set local role authenticated;
  perform public.equipe_refuser_demande(v, 'Pas de place pour le moment');
  insert into resultats (test, ok, detail) values ('Demande refusée, E prévenu avec le motif',
    exists (select 1 from public.notifications where membre_id = (select id from ids where nom = 'E') and texte like '%Pas de place pour le moment%'), 'notification');
  perform public.equipe_espace_commandants();
  insert into resultats (test, ok, detail) values ('Demande décidée il y a plus de 6 mois : supprimée',
    not exists (select 1 from public.equipe_demandes where membre_id = (select id from ids where nom = 'D')), 'ménage');
  -- Ancien joueur et suppression à la demande du joueur
  perform public.equipe_modifier_joueur((select id from ids where nom = 'P3'), array['Infiltration'], true);
  begin perform public.equipe_publier_composition(m, jsonb_build_array(jsonb_build_object('joueur_id', (select id from ids where nom = 'P3'), 'role', 'retenu')));
    insert into resultats (test, ok, detail) values ('Ancien joueur : ne peut pas être retenu', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Ancien joueur : ne peut pas être retenu', true, sqlerrm); end;
  perform public.equipe_supprimer_joueur((select id from ids where nom = 'P2'), 'Demande du joueur (test)');
  insert into resultats (test, ok, detail) values ('Fiche supprimée : le pseudo reste dans la composition',
    exists (select 1 from public.equipe_compositions where match_id = m and joueur_id is null and pseudo = 'NonInscrit'), 'composition');
  insert into resultats (test, ok, detail) values ('Espace Katana : UID visible, quota volsever indiqué',
    (public.equipe_admin())::text like '%9934999%' is false and (public.equipe_admin())::text like '%993402%' and (public.equipe_admin() #>> '{volsever,max_jour}') is not null, 'equipe_admin');
  perform public.equipe_retirer_commandant((select id from ids where nom = 'C'));
end $$;
reset role;

-- ---------- 8. C n'est plus commandant ; match commencé : composition figée ----------
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034c1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034c1', true);
set local role authenticated;
do $$
begin
  begin perform public.equipe_espace_commandants(); insert into resultats (test, ok, detail) values ('Rôle retiré : C n''a plus l''espace commandants', false, 'accepté');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Rôle retiré : C n''a plus l''espace commandants', true, sqlerrm); end;
end $$;
reset role;

-- ---------- 9. Relecture des pseudos (rôle serveur) ----------
set local role service_role;
do $$
declare m bigint := (select id from ids where nom = 'M'); j jsonb; n int;
begin
  j := public.equipe_a_relire(m);
  insert into resultats (test, ok, detail) values ('À relire pour le match : seulement la composition (1 joueur restant)', jsonb_array_length(j) = 1, jsonb_array_length(j) || ' joueur(s)');
  insert into resultats (test, ok, detail) values ('Bouton « Mettre à jour » : tous les joueurs actuels (anciens exclus)', jsonb_array_length(public.equipe_a_relire(null)) = 6,
    jsonb_array_length(public.equipe_a_relire(null)) || ' joueur(s)');
  perform public.equipe_noter_pseudo((select id from ids where nom = 'P1'), 'trouve', 'NouveauNom');
  perform public.equipe_noter_pseudo((select id from ids where nom = 'P1'), 'erreur', null);
  select count(*) into n from public.equipe_pseudos_historique where joueur_id = (select id from ids where nom = 'P1');
  insert into resultats (test, ok, detail) values ('Pseudo changé : nouveau pseudo et historique (erreur sans effet)',
    (select pseudo from public.equipe_joueurs where id = (select id from ids where nom = 'P1')) = 'NouveauNom' and n = 2, n || ' ligne(s) d''historique');
  select count(*) into n from public.equipe_matchs_a_relire();
  insert into resultats (test, ok, detail) values ('Match dans 2 jours : pas encore à relire', n = 0, n || ' match(s)');
end $$;
reset role;
update public.equipe_matchs set debut = clock_timestamp() + interval '1 hour' where id = (select id from ids where nom = 'M');
do $$
declare n int; r text;
begin
  select count(*) into n from public.equipe_matchs_a_relire();
  insert into resultats (test, ok, detail) values ('Match dans 1 heure : à relire', n = 1, n || ' match(s)');
  r := public.equipe_pseudos_reveil();
  insert into resultats (test, ok, detail) values ('Réveil de la base : appel prévu', r in ('fonction appelée', 'pg_net absent'), r);
  update public.equipe_matchs set debut = clock_timestamp() - interval '1 minute' where id = (select id from ids where nom = 'M');
end $$;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-4000-8000-0000000034f1"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000034f1', true);
set local role authenticated;
do $$
begin
  begin perform public.equipe_publier_composition((select id from ids where nom = 'M'), jsonb_build_array(jsonb_build_object('joueur_id', (select id from ids where nom = 'P4'), 'role', 'retenu')));
    insert into resultats (test, ok, detail) values ('Match commencé : composition figée', false, 'acceptée');
  exception when raise_exception then insert into resultats (test, ok, detail) values ('Match commencé : composition figée', true, sqlerrm); end;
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

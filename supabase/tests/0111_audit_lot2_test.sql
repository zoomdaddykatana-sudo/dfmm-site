-- Test de la migration 0111. Faux comptes seulement (@test.invalid, matricules 99xxx), tout est annulé.
begin;
create function pg_temp.j(i int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', md5('fictif111-' || i)::uuid::text, true),
         set_config('request.jwt.claims', jsonb_build_object('role', 'authenticated', 'sub', md5('fictif111-' || i)::uuid)::text, true) $$;
create function pg_temp.refus(q text, attendu text) returns void language plpgsql as $$
declare e text;
begin
  begin execute q; exception when others then e := sqlerrm; end;
  assert e like attendu, q || ' : ' || coalesce(e, 'accepté');
end $$;
create function pg_temp.m(i int) returns bigint language sql as $$ select id from public.membres where matricule = 99900 + i $$;
create function pg_temp.emp(t text) returns text language sql as $$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;
insert into auth.users(id, email) select md5('fictif111-' || i)::uuid, 'audit111-' || i || '@test.invalid' from generate_series(1, 9) i;
insert into public.membres(user_id, matricule, nom_gamer, statut) select md5('fictif111-' || i)::uuid, 99900 + i, 'Essai Z ' || i, 'actif' from generate_series(1, 9) i;
insert into public.admins(user_id) values (md5('fictif111-9')::uuid);

-- Clans : total par responsable, une invitation refusée ne compte pas.
do $$
declare i int;
begin
  assert (select valeur = '20'::jsonb from public.parametres where cle = 'clan_invitations_total_jour'), 'réglage de départ';
  insert into public.clans(id, nom, tag, statut) overriding system value values (99911, 'Essai Z', 'ZZ', 'reconnu');
  insert into public.clan_joueurs(clan_id, membre_id, etat, role) values (99911, pg_temp.m(1), 'chef', 'chef'), (99911, pg_temp.m(2), 'membre', 'vice_chef');
  update public.parametres set valeur = 'true' where cle = 'clans_actifs';
  update public.parametres set valeur = '2' where cle = 'clan_invitations_total_jour';
  perform pg_temp.j(1);
  perform public.repondre_clan('inviter', 99911, p_joueur => pg_temp.m(3));
  perform pg_temp.refus('select public.repondre_clan(''inviter'',99911,p_joueur=>' || pg_temp.m(2) || ')', '%');
  perform public.repondre_clan('inviter', 99911, p_joueur => pg_temp.m(4));
  perform pg_temp.refus('select public.repondre_clan(''inviter'',99911,p_joueur=>' || pg_temp.m(5) || ')', 'Limite atteinte · 2 invitations%');
  assert not exists (select 1 from public.clan_candidatures where joueur = pg_temp.m(5)), 'rien créé au-delà';
  perform pg_temp.j(2);
  perform public.repondre_clan('inviter', 99911, p_joueur => pg_temp.m(5));
  update public.clan_envois set cree_le = now() - interval '25 hours' where type = 'invitation';
  perform pg_temp.j(1);
  perform public.repondre_clan('inviter', 99911, p_joueur => pg_temp.m(6));
end $$;

-- Briefing : contrôle des dessins, part gardée pour l'hôte, poids par minute.
do $$
declare s bigint; c bigint; n bigint; bon jsonb := '{"o":"cercle","c":"#E53935","e":4,"p":[[0.5,0.5]],"r":0.1}'; d jsonb;
begin
  perform pg_temp.j(9);
  c := public.briefing_carte_ajouter('Essai 0111', 'essai-0111.jpg', 1024, 1024);
  s := public.briefing_creer('Essai 0111', c);
  perform public.briefing_inviter(s, pg_temp.m(1), 'parle');
  perform pg_temp.j(1);
  n := public.briefing_envoyer(s, 'trait', bon || '{"inconnu":"x"}');
  assert (select donnees = bon from public.briefing_flux where id = n), 'champs connus seulement';
  foreach d in array array[bon || '{"p":[null]}', bon || '{"p":[]}', bon || '{"p":[[0.1]]}', bon || '{"p":[["a",1]]}', bon || '{"p":[[999,1]]}',
      bon || '{"r":-1}', bon || '{"r":"1"}', bon || '{"e":-3}', bon || '{"i":"A B"}', bon || '{"forme":"autre"}', bon || '{"o":"bombe"}', bon || '{"c":"rouge"}'] loop
    perform pg_temp.refus(format('select public.briefing_envoyer(%s, ''trait'', %L)', s, d), 'Dessin refusé%');
  end loop;
  -- Même envoi reçu deux fois : même résultat, même avec un champ en trop.
  n := public.briefing_envoyer(s, 'trait', bon || '{"z":1,"op":{"cle":"cle-0111-a"}}');
  assert n = public.briefing_envoyer(s, 'trait', bon || '{"z":1,"op":{"cle":"cle-0111-a"}}'), 'renvoi sans doublon';
  update public.briefing_seances set direct_octets = 4200 * 1024 where id = s;
  perform pg_temp.refus(format('select public.briefing_envoyer(%s, ''trait'', %L)', s, bon), 'Plus de place pour les dessins des invités%');
  perform public.briefing_envoyer(s, 'efface', jsonb_build_object('id', n));
  perform pg_temp.j(9);
  perform public.briefing_envoyer(s, 'trait', bon);
  update public.briefing_seances set direct_octets = 0 where id = s;
  update public.parametres set minimum = null, valeur = '0' where cle = 'briefing_invite_ko_minute';
  perform public.briefing_envoyer(s, 'trait', bon);
  perform pg_temp.j(1);
  perform pg_temp.refus(format('select public.briefing_envoyer(%s, ''trait'', %L)', s, bon), 'Trop de dessins%');
  perform pg_temp.refus('select public.briefing_traits_propres(''[{"o":"cercle","c":"#E53935","r":-1,"p":[[0,0]]}]'')', 'Dessin refusé%');
end $$;

-- Mot de passe oublié : seules les vraies expéditions comptent dans la limite du site.
do $$
declare i int; n int;
begin
  delete from prive.mdp_oublis where id > 0;
  delete from public.alertes where type in ('mdp_limite', 'mdp_envoi');
  update public.parametres set valeur = 'true' where cle = 'mdp_oubli_actif';
  update public.parametres set valeur = '2' where cle = 'mdp_oubli_total_jour';
  for i in 1..5 loop assert public.reserver_mdp_oubli(pg_temp.emp('inconnu' || i), null) = 'ok', 'inconnue ' || i; end loop;
  assert public.compter_envoi_mdp(pg_temp.emp('inconnu1')) and not exists (select 1 from public.alertes where type = 'mdp_limite'), '1er envoi';
  assert public.compter_envoi_mdp(pg_temp.emp('inconnu2')), '2e envoi';
  assert exists (select 1 from public.alertes where type = 'mdp_limite'), 'alerte à la limite';
  assert not public.compter_envoi_mdp(pg_temp.emp('inconnu3')), 'au-delà : rien ne part';
  assert public.reserver_mdp_oubli(pg_temp.emp('autre'), null) = 'limite_site', 'limite annoncée à tous';
  assert public.liberer_mdp_oubli(pg_temp.emp('inconnu2')) and public.reserver_mdp_oubli(pg_temp.emp('autre'), null) = 'ok', 'envoi raté rendu';
  perform public.noter_alerte('mdp_envoi');
  perform pg_temp.refus('select public.noter_alerte(''autre'')', 'Type d''alerte inconnu%');
  assert not has_function_privilege('anon', 'public.compter_envoi_mdp(text)', 'execute')
     and not has_function_privilege('authenticated', 'public.compter_envoi_mdp(text)', 'execute')
     and has_function_privilege('service_role', 'public.compter_envoi_mdp(text)', 'execute'), 'droits';
end $$;

-- Alias : limite par connexion, jamais pour la fonction d'inscription.
update public.parametres set minimum = null, valeur = '2' where cle = 'alias_essais_max_heure_ip';
select set_config('request.headers', '{"cf-connecting-ip":"192.0.2.1"}', true);
set local role anon;
do $$ begin
  assert public.alias_disponible('Zzalias libre'), 'libre';
  assert public.alias_disponible('Essai Z 1') is not null, 'réponse';
  assert public.alias_disponible('Zzalias libre') is null, 'limite : pas de réponse';
  perform set_config('request.headers', '{"cf-connecting-ip":"192.0.2.2"}', true);
  assert public.alias_disponible('Zzalias libre'), 'autre connexion';
  perform set_config('request.headers', '{"cf-connecting-ip":"192.0.2.1"}', true);
end $$;
reset role;
set local role service_role;
do $$ begin assert public.alias_disponible('Zzalias libre'), 'inscription jamais bloquée'; end $$;
reset role;
do $$ begin
  assert not has_table_privilege('anon', 'prive.alias_essais', 'select'), 'table fermée';
  assert not has_function_privilege('authenticated', 'public.briefing_trait_propre(jsonb)', 'execute'), 'contrôle interne';
  update prive.alias_essais set cree_le = now() - interval '25 hours' where id > 0;
  perform public.empreintes_menage();
  assert not exists (select 1 from prive.alias_essais), 'ménage';
  raise exception 'FIN DU TEST 0111 : Tout est bon, tout est annulé.';
end $$;
rollback;

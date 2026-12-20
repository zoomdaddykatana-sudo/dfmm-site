-- Test de la migration 0064 (notifications dans l'application Android, par Firebase Cloud Messaging).
-- Faux membres seulement (matricules fictifs 9964001 et 9964002). Tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); m bigint; n int := 0;
  j1 text := 'fAuxJeton64:' || repeat('a1_-', 30); j2 text := 'fAuxJeton64:' || repeat('b2_-', 30);
  web text := 'https://fcm.googleapis.com/fcm/send/faux-64-' || u; r jsonb; tel bigint;
begin
  insert into auth.users(id) values (u), (v);
  insert into public.membres(user_id, nom_gamer, statut, matricule) values (u, 'Faux test 64', 'actif', 9964001) returning id into m;
  insert into public.membres(user_id, nom_gamer, statut, matricule) values (v, 'Faux retiré 64', 'retire', 9964002);
  perform set_config('request.jwt.claim.sub', u::text, true);

  -- 1. Application : jeton FCM accepté, sans clés Web Push.
  perform public.abonner_rappels(jsonb_build_object('type', 'fcm', 'endpoint', j1));
  select id into strict tel from public.abonnements_push where endpoint = j1 and user_id = u and type = 'fcm' and p256dh is null and auth is null;
  n := n + 1;

  -- 2. Jeton trop court ou avec un caractère interdit : refusé.
  begin
    perform public.abonner_rappels(jsonb_build_object('type', 'fcm', 'endpoint', 'court'));
    raise exception 'jeton court accepté';
  exception when others then if sqlerrm not like 'Jeton de notification invalide%' then raise; end if; end;
  begin
    perform public.abonner_rappels(jsonb_build_object('type', 'fcm', 'endpoint', j1 || ' x'));
    raise exception 'jeton avec espace accepté';
  exception when others then if sqlerrm not like 'Jeton de notification invalide%' then raise; end if; end;
  n := n + 1;

  -- 3. Site : sans clés, toujours refusé ; avec clés, accepté comme avant (type « web »).
  begin
    perform public.abonner_rappels(jsonb_build_object('endpoint', web));
    raise exception 'web sans clés accepté';
  exception when others then if sqlerrm not like 'Clé de notification invalide%' then raise; end if; end;
  perform public.abonner_rappels(jsonb_build_object('endpoint', web, 'p256dh', repeat('A', 87), 'auth', repeat('B', 22)));
  assert (select type from public.abonnements_push where endpoint = web) = 'web';
  n := n + 1;

  -- 4. Ligne « web » sans clés impossible, même directement.
  begin
    insert into public.abonnements_push(user_id, endpoint) values (u, web || '-x');
    raise exception 'ligne web sans clés acceptée';
  exception when check_violation then null; end;
  n := n + 1;

  -- 5. Choix des notifications par le jeton (même fonction que le site).
  perform public.sujets_telephone(j1, array['compte', 'agenda']);
  assert public.sujets_telephone(j1) = array['compte', 'agenda'];
  n := n + 1;

  -- 6. Jeton renouvelé par Firebase : même ligne, choix gardés.
  perform public.renouveler_jeton_rappels(j1, j2);
  assert not exists (select from public.abonnements_push where endpoint = j1);
  assert (select id from public.abonnements_push where endpoint = j2) = tel;
  assert public.sujets_telephone(j2) = array['compte', 'agenda'];
  perform public.renouveler_jeton_rappels(j2, j2);
  assert (select count(*) from public.abonnements_push where user_id = u) = 2;
  n := n + 1;

  -- 7. Ancien jeton inconnu : le nouveau est simplement inscrit.
  delete from public.abonnements_push where endpoint = j2;
  perform public.renouveler_jeton_rappels(j1, j2);
  assert exists (select from public.abonnements_push where endpoint = j2 and user_id = u and type = 'fcm');
  n := n + 1;

  -- 8. Rappels : la liste des téléphones donne le type ; l'essai part vers l'application et le site.
  update public.parametres set valeur = 'true'::jsonb where cle = 'rappels_actifs';
  perform public.essai_rappel();
  r := public.rappels_prendre();
  assert exists (select from jsonb_array_elements(r->'abonnements') a where a->>'endpoint' = j2 and a->>'type' = 'fcm' and a->>'p256dh' is null);
  assert exists (select from jsonb_array_elements(r->'abonnements') a where a->>'endpoint' = web and a->>'type' = 'web');
  assert exists (select from jsonb_array_elements(r->'messages') x where x->>'cible' = 'essai' and (x->>'user_id')::uuid = u);
  n := n + 1;

  -- 9. Jeton désinscrit chez Google (404) : oublié, comme pour le site.
  perform public.rappels_resultats(jsonb_build_object('envois',
    jsonb_build_array(jsonb_build_object('id', (select id from public.abonnements_push where endpoint = j2), 'http', 404))));
  assert not exists (select from public.abonnements_push where endpoint = j2);
  n := n + 1;

  -- 10. Membre non actif : refusé.
  perform set_config('request.jwt.claim.sub', v::text, true);
  begin
    perform public.abonner_rappels(jsonb_build_object('type', 'fcm', 'endpoint', j1));
    raise exception 'membre retiré accepté';
  exception when others then if sqlerrm not like 'Les rappels sont réservés%' then raise; end if; end;
  begin
    perform public.renouveler_jeton_rappels(j2, j1);
    raise exception 'membre retiré accepté (renouvellement)';
  exception when others then if sqlerrm not like 'Les rappels sont réservés%' then raise; end if; end;
  n := n + 1;

  -- 11. Le jeton d'une autre personne ne peut pas être renouvelé à sa place.
  perform set_config('request.jwt.claim.sub', u::text, true);
  perform public.abonner_rappels(jsonb_build_object('type', 'fcm', 'endpoint', j1));
  update public.membres set statut = 'actif', matricule = 9964002 where user_id = v;
  perform set_config('request.jwt.claim.sub', v::text, true);
  perform public.renouveler_jeton_rappels(j1, j2);
  assert (select user_id from public.abonnements_push where endpoint = j1) = u;
  assert (select user_id from public.abonnements_push where endpoint = j2) = v;
  n := n + 1;

  raise exception 'FIN DU TEST : % réussi(s) sur 11. Tout est bon. Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).', n;
end $$;
rollback;

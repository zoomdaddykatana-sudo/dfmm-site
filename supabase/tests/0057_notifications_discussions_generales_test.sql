-- Test de la migration 0057 (notifications des discussions « Général DFMM » et « LEAGUE UV »).
-- Faux membres seulement (matricules fictifs 9957001 et 9957002). Tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid();
  m bigint; m2 bigint; tel bigint; ep text := 'https://fcm.googleapis.com/fcm/send/'||u;
  g_gen bigint; g_lea bigint; msg record; dernier bigint;
begin
  insert into auth.users(id) values(u),(v);
  insert into public.membres(user_id,nom_gamer,statut,matricule)
    values(u,'Faux test 57','actif',9957001) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule)
    values(v,'Faux auteur 57','actif',9957002) returning id into m2;
  insert into public.abonnements_push(user_id,endpoint,p256dh,auth)
    values(u,ep,repeat('A',87),repeat('B',22)) returning id into tel;
  perform set_config('request.jwt.claim.sub',u::text,true);

  -- Choix valides : les 7 cases ; un sujet inconnu est refusé.
  perform public.sujets_telephone(ep,array['compte','resultats','annonces','agenda','discussions','disc_general','disc_league']);
  begin
    perform public.sujets_telephone(ep,array['disc_autre']);
    raise exception 'sujet inconnu accepté';
  exception when others then
    if sqlerrm not like 'Choix de notifications invalide%' then raise; end if;
  end;

  -- Seulement la case « Général DFMM » cochée.
  perform public.sujets_telephone(ep,array['disc_general']);
  update public.abonnements_push set choix_le=now()-interval '1 minute' where id=tel;
  insert into public.discussions_groupes(cle) values('general') on conflict (cle) do nothing;
  insert into public.discussions_groupes(cle) values('league') on conflict (cle) do nothing;
  select id into g_gen from public.discussions_groupes where cle='general';
  select id into g_lea from public.discussions_groupes where cle='league';
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le)
    values(g_gen,m2,'texte secret',now()-interval '10 seconds'),(g_lea,m2,'autre secret',now()-interval '10 seconds');

  select * into strict msg from public.rappels_dus() where cible='tel:'||tel and tag='disc_general';
  assert msg.user_id=u and msg.texte like '%Général DFMM%' and msg.texte not like '%secret%';
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='disc_league');
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='discussions');

  -- Ses propres messages ne déclenchent rien.
  delete from public.discussions_messages where groupe_id in (g_gen,g_lea) and membre_id=m2 and cree_le>now()-interval '1 minute';
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g_gen,m,'moi',now()-interval '5 seconds');
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='disc_general');

  -- Les deux cases : un message lu ne déclenche rien, un non lu oui ; chaque nouveau message a son alerte (0078).
  perform public.sujets_telephone(ep,array['disc_general','disc_league']);
  update public.abonnements_push set choix_le=now()-interval '1 minute' where id=tel;
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le)
    values(g_lea,m2,'bonjour',now()-interval '3 seconds') returning id into dernier;
  select * into strict msg from public.rappels_dus() where cible='tel:'||tel and tag='disc_league';
  assert msg.texte like '%LEAGUE UV%';
  insert into public.rappels_envoyes(cle) values(msg.cle);
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g_lea,m2,'encore',now()-interval '1 second');
  assert exists(select from public.rappels_dus() where cible='tel:'||tel and tag='disc_league');
  insert into public.discussions_lus(groupe_id,membre_id,dernier_id)
    values(g_lea,m,(select max(id) from public.discussions_messages where groupe_id=g_lea))
    on conflict (groupe_id,membre_id) do update set dernier_id=excluded.dernier_id;
  delete from public.rappels_envoyes where cle=msg.cle;
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='disc_league');

  -- Membre qui n'est plus actif : rien.
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g_gen,m2,'x',now()-interval '1 second');
  update public.membres set statut='retire' where id=m;
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel);
end $$;
select 'OK' as notifications_discussions_generales;
rollback;

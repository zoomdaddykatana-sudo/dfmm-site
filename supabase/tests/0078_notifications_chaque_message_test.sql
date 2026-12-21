-- Test de la migration 0078 (une notification à chaque nouveau message des discussions).
-- Faux membres seulement (matricules fictifs 9978001 et 9978002). Tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid();
  m bigint; m2 bigint; tel bigint; ep text := 'https://fcm.googleapis.com/fcm/send/'||u;
  g_gen bigint; msg record; msg2 record; n int;
begin
  insert into auth.users(id) values(u),(v);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Faux test 78','actif',9978001) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Faux auteur 78','actif',9978002) returning id into m2;
  insert into public.abonnements_push(user_id,endpoint,p256dh,auth) values(u,ep,repeat('A',87),repeat('B',22)) returning id into tel;
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform public.sujets_telephone(ep,array['disc_general','annonces']);
  update public.abonnements_push set choix_le=now()-interval '10 minutes' where id=tel;
  insert into public.discussions_groupes(cle) values('general') on conflict (cle) do nothing;
  select id into g_gen from public.discussions_groupes where cle='general';

  -- Premier message : une alerte.
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g_gen,m2,'un',now()-interval '5 minutes');
  select * into strict msg from public.rappels_dus() where cible='tel:'||tel and tag='disc_general';
  insert into public.rappels_envoyes(cle,envoye_le) values(msg.cle,now()-interval '4 minutes');
  -- Le même message n'est pas annoncé deux fois.
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='disc_general'), 'même message annoncé deux fois';

  -- Réponse une minute après l'alerte (avant : retenue 15 minutes) : nouvelle alerte tout de suite.
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g_gen,m2,'deux',now()-interval '3 minutes');
  select * into strict msg2 from public.rappels_dus() where cible='tel:'||tel and tag='disc_general';
  assert msg2.cle <> msg.cle and msg2.texte not like '%deux%', 'réponse rapide retenue ou texte du message envoyé';
  insert into public.rappels_envoyes(cle,envoye_le) values(msg2.cle,now()-interval '2 minutes');

  -- Message écrit juste avant l'envoi précédent mais pas encore annoncé : annoncé quand même.
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g_gen,m2,'trois',now()-interval '150 seconds');
  select count(*) into n from public.rappels_dus() where cible='tel:'||tel and tag='disc_general';
  assert n = 1, 'message de la même minute perdu';

  -- Message lu : rien. Propre message : rien.
  insert into public.discussions_lus(groupe_id,membre_id,dernier_id)
    values(g_gen,m,(select max(id) from public.discussions_messages where groupe_id=g_gen))
    on conflict (groupe_id,membre_id) do update set dernier_id=excluded.dernier_id;
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='disc_general'), 'message lu annoncé';
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g_gen,m,'moi',now()-interval '1 second');
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='disc_general'), 'propre message annoncé';

  -- Les autres sujets gardent leur pause de 3 minutes.
  insert into public.actualites(titre,texte,publie_le) values('Essai 78','x',now()-interval '1 minute');
  select * into strict msg from public.rappels_dus() where cible='tel:'||tel and tag='annonces';
  insert into public.rappels_envoyes(cle,envoye_le) values(msg.cle,now()-interval '30 seconds');
  insert into public.actualites(titre,texte,publie_le) values('Essai 78 bis','x',now()-interval '10 seconds');
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='annonces'), 'pause des annonces perdue';
end $$;
select 'OK' as notifications_chaque_message;
do $$ begin raise exception 'FIN DU TEST · Tout est bon (annulation voulue)'; end $$;
rollback;

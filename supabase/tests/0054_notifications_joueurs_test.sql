begin;
do $$
declare
  u uuid := gen_random_uuid(); autre uuid := gen_random_uuid();
  m bigint; tel bigint; ep text := 'https://fcm.googleapis.com/fcm/send/'||u;
  msg record; evenement bigint;
begin
  insert into auth.users(id) values(u),(autre);
  insert into public.membres(user_id,nom_gamer,statut,matricule)
    values(u,'Faux test','actif',9954001) returning id into m;
  insert into public.abonnements_push(user_id,endpoint,p256dh,auth)
    values(u,ep,repeat('A',87),repeat('B',22)) returning id into tel;
  perform set_config('request.jwt.claim.sub',autre::text,true);
  assert public.sujets_telephone(ep,array['compte']) is null;
  perform set_config('request.jwt.claim.sub',u::text,true);
  assert public.sujets_telephone(ep)='{}'::text[];
  perform public.sujets_telephone(ep,array['compte','annonces','agenda','resultats','discussions']);
  update public.abonnements_push set choix_le=now()-interval '1 minute' where id=tel;
  insert into public.notifications(membre_id,texte,cree_le)
    values(m,'privé',now()-interval '10 seconds'),(m,'secret',now()-interval '5 seconds');
  select * into strict msg from public.rappels_dus() where cible='tel:'||tel and tag='compte';
  assert msg.user_id=u and msg.texte not like '%secret%' and msg.texte not like '%privé%';
  update public.notifications set lu=true where membre_id=m;
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='compte');
  update public.notifications set lu=false where membre_id=m;
  insert into public.rappels_envoyes(cle) values(msg.cle);
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='compte');
  insert into public.agenda_evenements(activite,type,titre,debut,cree_le)
    values('detonation','soiree','Faux événement',now()+interval '1 hour',now()-interval '20 seconds') returning id into evenement;
  assert exists(select from public.rappels_dus() where cible='tel:'||tel and tag='agenda');
  update public.agenda_evenements set debut=now()+interval '29 minutes 30 seconds' where id=evenement;
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel and tag='rdv');
  insert into public.agenda_inscrits(evenement_id,membre_id,cree_le) values(evenement,m,now()-interval '45 seconds');
  assert exists(select from public.rappels_dus() where cible='tel:'||tel and tag='rdv' and expire<now()+interval '30 minutes');
  perform public.sujets_telephone(ep,'{}');
  assert not exists(select from public.rappels_dus() where cible='tel:'||tel);
  perform public.sujets_telephone(ep,array['compte']);
  update public.abonnements_push set user_id=autre where id=tel;
  assert (select cardinality(sujets)=0 from public.abonnements_push where id=tel);
  assert not has_function_privilege('authenticated','public.rappels_dus()','execute');
  assert not has_function_privilege('anon','public.sujets_telephone(text,text[])','execute');
end $$;
select 'OK' as notifications;
rollback;

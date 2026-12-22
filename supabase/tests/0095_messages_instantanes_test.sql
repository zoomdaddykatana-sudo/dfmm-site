-- Test de la migration 0095 (notification dès l'envoi du message).
-- Faux membres seulement (matricules fictifs 9995001 et 9995002). Tout est annulé à la fin, appels de pg_net compris.
begin;
-- Base locale seulement : imitation de pg_net (sur Supabase, la vraie fonction existe).
do $$ begin
  if to_regnamespace('net') is null then
    create schema net;
    create table net.http_request_queue (url text, headers jsonb);
    create function net.http_post(url text, body jsonb default '{}'::jsonb, params jsonb default '{}'::jsonb,
      headers jsonb default '{}'::jsonb, timeout_milliseconds int default 5000) returns bigint
      language sql as $f$ insert into net.http_request_queue values (url, headers); select 1::bigint $f$;
  end if;
end $$;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); m bigint; m2 bigint; tel bigint; g bigint; gc bigint; r jsonb; x jsonb; n0 int; n1 int;
  ep text := 'https://fcm.googleapis.com/fcm/send/'||u;
begin
  delete from public.abonnements_push where id > 0;   -- annulé à la fin
  insert into auth.users(id) values(u),(v);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Faux test 95','actif',9995001) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Faux auteur 95','actif',9995002) returning id into m2;
  insert into public.abonnements_push(user_id,endpoint,p256dh,auth) values(u,ep,repeat('A',87),repeat('B',22)) returning id into tel;
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform public.sujets_telephone(ep,array['disc_general']);
  update public.abonnements_push set choix_le=now()-interval '10 minutes' where id=tel;
  update public.parametres set valeur='true'::jsonb where cle='rappels_actifs';
  update prive.rappels_config set vapid_public=coalesce(vapid_public,'x'), vapid_prive=coalesce(vapid_prive,'x'),
    url_fonction='https://faux.test.invalid/rappels' where id;
  insert into public.discussions_groupes(cle) values('general'),('league') on conflict (cle) do nothing;
  select id into g from public.discussions_groupes where cle='general';
  select id into gc from public.discussions_groupes where cle='league';

  select count(*) into n0 from net.http_request_queue where url='https://faux.test.invalid/rappels';
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g,m2,'secret',now()-interval '1 second');
  select count(*) into n1 from net.http_request_queue where url='https://faux.test.invalid/rappels';
  assert n1 = n0 + 1, 'pas de réveil à l''envoi';
  -- Le seul abonné écrit lui-même, ou discussion non cochée : pas d'appel inutile.
  insert into public.discussions_messages(groupe_id,membre_id,texte) values(g,m,'moi');
  insert into public.discussions_messages(groupe_id,membre_id,texte) values(gc,m2,'autre');
  select count(*) into n0 from net.http_request_queue where url='https://faux.test.invalid/rappels';
  assert n0 = n1, 'appel inutile';

  -- Groupe donné à l'application, jamais le contenu ; deuxième passage (tâche de secours) : rien en double.
  r := public.rappels_prendre();
  select e into strict x from jsonb_array_elements(r->'messages') e where e->>'cible'='tel:'||tel and e->>'tag'='disc_general';
  assert x->>'groupe' = 'general' and x->>'nombre' ~ '^[0-9]+$' and x::text not like '%secret%', 'message : '||x::text;
  r := public.rappels_prendre();
  assert not exists(select from jsonb_array_elements(r->'messages') e where e->>'cible'='tel:'||tel), 'annoncé deux fois';

  -- Notifications coupées, puis panne de l'appel : le message est toujours enregistré.
  update public.parametres set valeur='false'::jsonb where cle='rappels_actifs';
  insert into public.discussions_messages(groupe_id,membre_id,texte) values(g,m2,'coupé');
  select count(*) into n1 from net.http_request_queue where url='https://faux.test.invalid/rappels';
  assert n1 = n0, 'appel alors que coupé';
  update public.parametres set valeur='true'::jsonb where cle='rappels_actifs';
  update prive.rappels_config set url_fonction = 'pas une adresse' where id;
  insert into public.discussions_messages(groupe_id,membre_id,texte) values(g,m2,'panne');
  assert exists(select from public.discussions_messages where groupe_id=g and texte='panne'), 'message perdu';
  assert not has_function_privilege('authenticated','public.disc_reveil()','execute'), 'ouverte aux membres';
  assert has_function_privilege('service_role','public.rappels_prendre()','execute'), 'rappels_prendre fermée au service';
  raise exception 'FIN DU TEST : migration 0095. Tout est bon. Rien n''a été gardé (message rouge voulu).';
end $$;
rollback;

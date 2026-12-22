-- Test de la migration 0094 (nombre de messages non lus dans les notifications de discussion).
-- Faux membres seulement (matricules fictifs 9994001 et 9994002). Tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); m bigint; m2 bigint; tel bigint; g bigint; r jsonb; x jsonb;
  ep text := 'https://fcm.googleapis.com/fcm/send/'||u;
begin
  insert into auth.users(id) values(u),(v);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Faux test 94','actif',9994001) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Faux auteur 94','actif',9994002) returning id into m2;
  insert into public.abonnements_push(user_id,endpoint,p256dh,auth) values(u,ep,repeat('A',87),repeat('B',22)) returning id into tel;
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform public.sujets_telephone(ep,array['disc_general','annonces']);
  update public.abonnements_push set choix_le=now()-interval '10 minutes' where id=tel;
  update public.parametres set valeur='true'::jsonb where cle='rappels_actifs';
  insert into public.discussions_groupes(cle) values('general') on conflict (cle) do nothing;
  select id into g from public.discussions_groupes where cle='general';
  -- Tout est lu, puis trois messages d'un autre et un de soi : 3.
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values(g,m2,'ancien',now()-interval '1 hour');
  insert into public.discussions_lus(groupe_id,membre_id,dernier_id) values(g,m,(select max(id) from public.discussions_messages where groupe_id=g));
  insert into public.discussions_messages(groupe_id,membre_id,texte,cree_le) values
    (g,m2,'secret un',now()-interval '3 minutes'),(g,m2,'deux',now()-interval '2 minutes'),(g,m,'moi',now()-interval '1 minute'),(g,m2,'trois',now()-interval '30 seconds');
  insert into public.actualites(titre,texte,publie_le) values('Essai 94','x',now()-interval '1 minute');
  r := public.rappels_prendre();
  select e into strict x from jsonb_array_elements(r->'messages') e where e->>'cible'='tel:'||tel and e->>'tag'='disc_general';
  assert (x->>'nombre')::int = 3, 'nombre : '||x::text;
  assert x::text not like '%secret%', 'contenu envoyé';
  select e into strict x from jsonb_array_elements(r->'messages') e where e->>'cible'='tel:'||tel and e->>'tag'='annonces';
  assert not x ? 'nombre', 'nombre sur un autre sujet';
  assert public.disc_non_lus(u,'disc_league') = (select count(*) from public.discussions_messages d join public.discussions_groupes b on b.id=d.groupe_id where b.cle='league') or public.disc_non_lus(u,'disc_league') = 100, 'autre discussion';
  -- Même nombre que la liste des discussions du site.
  assert (select (e->>'non_lus')::int from jsonb_array_elements(public.discussions_liste()->'groupes') e where e->>'cle'='general') = 3, 'liste différente';
  -- Lu : 0. Au plus 100.
  perform public.discussions_lire('general');
  assert public.disc_non_lus(u,'disc_general') = 0, 'lu mais compté';
  insert into public.discussions_messages(groupe_id,membre_id,texte) select g,m2,'x' from generate_series(1,120);
  assert public.disc_non_lus(u,'disc_general') = 100, 'limite';
  assert not has_function_privilege('authenticated','public.disc_non_lus(uuid,text)','execute'), 'ouverte aux membres';
  assert not has_function_privilege('anon','public.disc_non_lus(uuid,text)','execute'), 'ouverte aux visiteurs';
  assert not has_function_privilege('authenticated','public.rappels_prendre()','execute'), 'rappels_prendre ouverte';
  assert has_function_privilege('service_role','public.rappels_prendre()','execute'), 'rappels_prendre fermée au service';
  raise exception 'FIN DU TEST : migration 0094. Tout est bon. Rien n''a été gardé (message rouge voulu).';
end $$;
rollback;

-- Test de la migration 0093 (copie des discussions sans les marquer comme lues).
-- Faux membres seulement (matricules fictifs 9993001 à 9993003). Tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); w uuid := gen_random_uuid();
  m bigint; id1 bigint; id2 bigint; g bigint; r jsonb; n int;
begin
  insert into auth.users(id) values(u),(v),(w);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Faux 93 a','actif',9993001) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Faux 93 b','actif',9993002);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(w,'Faux 93 c','retire',9993003);

  perform set_config('request.jwt.claim.sub',v::text,true);
  id1 := public.discussions_ecrire('general','premier message');
  select groupe_id into g from public.discussions_messages where id=id1;

  -- Jamais ouverte : la copie donne le message et ne note aucune lecture.
  perform set_config('request.jwt.claim.sub',u::text,true);
  r := public.discussions_copie('general');
  assert exists(select 1 from jsonb_array_elements(r->'messages') x where (x->>'id')::bigint=id1), 'message absent';
  assert not exists(select 1 from public.discussions_lus where membre_id=m and groupe_id=g), 'marquée comme lue';

  -- Déjà ouverte, puis un nouveau message : il reste non lu après la copie.
  perform public.discussions_lire('general');
  perform set_config('request.jwt.claim.sub',v::text,true);
  id2 := public.discussions_ecrire('general','deuxième message');
  perform set_config('request.jwt.claim.sub',u::text,true);
  r := public.discussions_copie('general');
  assert exists(select 1 from jsonb_array_elements(r->'messages') x where (x->>'id')::bigint=id2), 'nouveau message absent';
  assert (select dernier_id from public.discussions_lus where membre_id=m and groupe_id=g)=id1, 'lecture avancée';
  select (x->>'non_lus')::int into n from jsonb_array_elements(public.discussions_liste()->'groupes') x where x->>'cle'='general';
  assert n=1, 'non lus : '||n;

  -- Discussion réservée, membre retiré, visiteur : refusés.
  begin
    perform public.discussions_copie('commandants'); raise exception 'réservée acceptée';
  exception when others then if sqlerrm not like 'Discussion introuvable%' then raise; end if; end;
  perform set_config('request.jwt.claim.sub',w::text,true);
  begin
    perform public.discussions_copie('general'); raise exception 'membre retiré accepté';
  exception when others then if sqlerrm not like 'Discussion introuvable%' then raise; end if; end;
  assert not has_function_privilege('anon','public.discussions_copie(text)','execute'), 'ouverte aux visiteurs';
  assert has_function_privilege('authenticated','public.discussions_copie(text)','execute'), 'fermée aux membres';

  raise exception 'FIN DU TEST : migration 0093. Tout est bon. Rien n''a été gardé (message rouge voulu).';
end $$;
rollback;

-- Test de la migration 0059 (réactions aux messages des discussions).
-- Faux membres seulement (matricules fictifs 9959001 à 9959003). Tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); w uuid := gen_random_uuid();
  m bigint; m2 bigint; m3 bigint; id1 bigint; id2 bigint; r jsonb; l jsonb;
begin
  insert into auth.users(id) values(u),(v),(w);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Faux 59 a','actif',9959001) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Faux 59 b','actif',9959002) returning id into m2;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(w,'Faux 59 c','retire',9959003) returning id into m3;

  perform set_config('request.jwt.claim.sub',u::text,true);
  id1 := public.discussions_ecrire('general','premier message');
  id2 := public.discussions_ecrire('general','deuxième message');

  -- Réagir : une réaction, la mienne.
  r := public.discussions_reagir(id1,'rire');
  assert r = '[{"c":"rire","n":1,"moi":true}]'::jsonb, r::text;
  -- Une autre réaction remplace la première.
  r := public.discussions_reagir(id1,'feu');
  assert r = '[{"c":"feu","n":1,"moi":true}]'::jsonb, r::text;
  assert (select count(*) from public.discussions_reactions where message_id=id1)=1;

  -- Deuxième membre : rire. Ordre fixe (rire avant feu), « moi » faux pour lui sur feu.
  perform set_config('request.jwt.claim.sub',v::text,true);
  r := public.discussions_reagir(id1,'rire');
  assert r = '[{"c":"rire","n":1,"moi":true},{"c":"feu","n":1,"moi":false}]'::jsonb, r::text;
  -- Toucher la même : enlevée.
  r := public.discussions_reagir(id1,'rire');
  assert r = '[{"c":"feu","n":1,"moi":false}]'::jsonb, r::text;
  perform public.discussions_reagir(id1,'feu');
  perform public.discussions_reagir(id2,'coeur');

  -- Code inconnu refusé.
  begin
    perform public.discussions_reagir(id1,'pouce');
    raise exception 'code inconnu accepté';
  exception when others then if sqlerrm <> 'Réaction inconnue.' then raise; end if; end;

  -- Lecture complète : réactions dans chaque message.
  l := public.discussions_lire('general');
  assert (select x->'reactions' from jsonb_array_elements(l->'messages') x where (x->>'id')::bigint=id1)
         = '[{"c":"feu","n":2,"moi":true}]'::jsonb;
  assert (select x->'reactions' from jsonb_array_elements(l->'messages') x where (x->>'id')::bigint=id2)
         = '[{"c":"coeur","n":1,"moi":true}]'::jsonb;
  -- Relecture : réactions des messages déjà chargés.
  l := public.discussions_lire('general', id2);
  assert jsonb_array_length(l->'messages')=0;
  assert (l->>'reactions_depuis')::bigint <= id1;
  assert l->'reactions'->(id1::text) = '[{"c":"feu","n":2,"moi":true}]'::jsonb, l::text;
  assert l->'reactions'->(id2::text) = '[{"c":"coeur","n":1,"moi":true}]'::jsonb;

  -- Membre non actif : refusé.
  perform set_config('request.jwt.claim.sub',w::text,true);
  begin
    perform public.discussions_reagir(id1,'feu');
    raise exception 'membre retiré accepté';
  exception when others then if sqlerrm not like 'Discussion introuvable%' then raise; end if; end;

  -- Message supprimé : ses réactions partent avec lui.
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform public.discussions_supprimer(id1);
  assert not exists(select from public.discussions_reactions where message_id=id1);
  -- Pas de lecture directe de la table pour un membre (droits de la fonction interne retirés).
  assert not has_function_privilege('authenticated','public.disc_reactions(bigint,bigint)','execute');
  assert has_function_privilege('authenticated','public.discussions_reagir(bigint,text)','execute');
  assert not has_function_privilege('anon','public.discussions_reagir(bigint,text)','execute');
end $$;
select 'OK' as reactions_discussions;
rollback;

-- Test de la migration 0109 : plus de vouvoiement dans les messages de la base, sauf les deux qui parlent à deux camps.
begin;
do $$
declare n int; l text; u uuid := gen_random_uuid(); ok boolean;
begin
  select count(*), string_agg(distinct p.proname, ', ') into n, l
    from pg_proc p, lateral regexp_matches(p.prosrc, '''(?:[^''\n]|'''')*\m(?:[Vv]ous|[Vv]otre|[Vv]os)\M(?:[^''\n]|'''')*''', 'g') m
   where p.pronamespace in ('public'::regnamespace, 'prive'::regnamespace) and p.proname <> 'defi_clan' and m[1] !~ 'endez-vous';
  assert n = 0, 'vouvoiement restant : ' || coalesce(l, '');
  -- Les droits et les réglages des fonctions modifiées sont gardés.
  assert (select bool_and(prosecdef and proconfig is not null) from pg_proc where proname in ('discussions_ecrire', 'utiliser_ticket_alias', 'sanctionner', 'rappels_dus'));
  assert not has_function_privilege('anon', 'public.utiliser_ticket_alias(text)', 'execute') and has_function_privilege('authenticated', 'public.utiliser_ticket_alias(text)', 'execute')
     and not has_function_privilege('authenticated', 'public.rappels_dus()', 'execute');
  insert into auth.users(id) values(u);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Zorvanek','actif',9999101);
  perform set_config('request.jwt.claim.sub',u::text,true);
  ok := false; begin perform public.demander_alias('Tilmokar'); exception when others then ok := sqlerrm like 'Tu as encore ton ticket.%'; end;
  assert ok, 'message au tutoiement';
  raise exception 'FIN DU TEST 0109 : Tout est bon, tout est annulé.';
end $$;
rollback;

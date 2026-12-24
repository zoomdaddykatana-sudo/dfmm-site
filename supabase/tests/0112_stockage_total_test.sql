-- Test de la migration 0112 : les cinq espaces d'images sont comptés, réservé à l'administrateur. Tout est annulé à la fin.
begin;
do $$ declare u uuid := gen_random_uuid(); a uuid := gen_random_uuid(); avant jsonb; apres jsonb; b text; ok boolean;
begin
  insert into auth.users (id, email) values (u, 'essai-u@test.invalid'), (a, 'essai-a@test.invalid');
  insert into public.admins (user_id) values (a);
  perform set_config('request.jwt.claim.sub', a::text, true);
  avant := public.stockage_etat() -> 'dossiers';
  foreach b in array array['captures', 'profils', 'affiches', 'clans', 'briefing-cartes'] loop
    insert into storage.objects (bucket_id, name, metadata) values (b, 'essai-0112/x.webp', '{"size": 1000}');
  end loop;
  apres := public.stockage_etat() -> 'dossiers';
  foreach b in array array['captures', 'profils', 'affiches', 'clans', 'briefing-cartes'] loop
    assert coalesce((avant -> b ->> 'octets')::bigint, 0) + 1000 = (apres -> b ->> 'octets')::bigint, 'espace oublié : ' || b;
  end loop;
  assert not exists (select 1 from jsonb_array_elements(public.stockage_etat() -> 'orphelins') o where o ->> 'dossier' = 'clans'), 'un logo n''est jamais proposé à la suppression';
  perform set_config('request.jwt.claim.sub', u::text, true);
  ok := false; begin perform public.stockage_etat(); exception when others then ok := sqlerrm like 'Réservé%'; end;
  assert ok, 'réservé à l''administrateur';
  raise exception 'FIN DU TEST 0112 : Tout est bon, tout est annulé.';
end $$;
rollback;

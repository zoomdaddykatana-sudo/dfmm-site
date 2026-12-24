-- Test de la migration 0113 : un effacement non fini se relance, un effacement fini jamais. Tout est annulé à la fin.
begin;
do $$ declare u uuid := gen_random_uuid(); m bigint; dem bigint; r jsonb; ok boolean;
begin
  insert into auth.users (id, email) values (u, 'essai-0113@test.invalid');
  insert into public.membres (nom_gamer, statut, user_id) values ('Essai0113', 'actif', u) returning id into m;
  insert into public.membres_prives (membre_id, nom_reel, email, capture_profil) values (m, 'Essai', 'essai-0113@test.invalid', u || '/profil-1.jpg')
    on conflict (membre_id) do update set nom_reel = excluded.nom_reel, email = excluded.email, capture_profil = excluded.capture_profil;
  insert into public.demandes (membre_id, type, details) values (m, 'effacement', '{}') returning id into dem;
  r := public.effacer_donnees_membre(dem);
  assert r ->> 'user_id' = u::text and r -> 'captures' = jsonb_build_array(u || '/profil-1.jpg'), 'premier passage';
  assert (select nom_reel is null and email is null from public.membres_prives where membre_id = m), 'données effacées';
  -- Compte et captures non supprimés : la relance rend le même reste, sans nouvelle ligne au journal, même si le compte a disparu entre-temps.
  delete from auth.users where id = u;
  assert public.effacer_donnees_membre(dem) = r, 'relance';
  assert (select count(*) from public.journal where type = 'Données' and objet = (select coalesce('DFMM-' || matricule, id::text) from public.membres where id = m)) = 1, 'journal';
  perform public.effacement_termine(dem);
  assert (select statut = 'acceptee' and not details ? 'a_finir' from public.demandes where id = dem), 'terminé';
  ok := false; begin perform public.effacer_donnees_membre(dem); exception when others then ok := sqlerrm like '%déjà été traitée%'; end;
  assert ok, 'plus de relance après la fin';
  assert not has_function_privilege('authenticated', 'public.effacement_termine(bigint)', 'execute') and not has_function_privilege('anon', 'public.effacement_termine(bigint)', 'execute')
     and not has_function_privilege('authenticated', 'public.effacer_donnees_membre(bigint)', 'execute') and has_function_privilege('service_role', 'public.effacement_termine(bigint)', 'execute'), 'droits';
  raise exception 'FIN DU TEST 0113 : Tout est bon, tout est annulé.';
end $$;
rollback;

begin;
do $$
declare a uuid := gen_random_uuid(); membre bigint;
begin
  insert into auth.users(id,email) values (a,a::text||'@test.invalid');
  insert into public.membres(user_id,nom_gamer,statut) values(a,'Test','actif') returning id into membre;
  perform set_config('request.jwt.claim.sub',a::text,true);
  assert not public.photo_commandant_autorisee();
  begin
    perform public.choisir_photo_profil('commandant');
    raise exception 'Commandant sans autorisation';
  exception when insufficient_privilege then null;
  end;
  assert (select photo_profil is null from public.membres where id=membre);
  perform public.choisir_photo_profil('luna');
  begin
    perform public.choisir_photo_profil(null);
    raise exception 'Retrait accepté';
  exception when null_value_not_allowed then null;
  end;
  assert (select photo_profil='luna' from public.membres where id=membre);
  insert into public.equipe_commandants(membre_id) values(membre);
  assert public.photo_commandant_autorisee();
  perform public.choisir_photo_profil('commandant');
  assert (select photo_profil='commandant' from public.membres where id=membre);
  delete from public.equipe_commandants where membre_id=membre;
  assert (select photo_profil='polyvalent' from public.membres where id=membre);
  assert not public.photo_commandant_autorisee();
end $$;
rollback;

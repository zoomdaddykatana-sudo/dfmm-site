-- Deux comptes fictifs, sans modification durable.
begin;
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); auteur bigint; msg bigint;
begin
  assert not has_function_privilege('anon','public.choisir_photo_profil(text)','execute');
  assert has_function_privilege('authenticated','public.choisir_photo_profil(text)','execute');
  insert into auth.users(id,email) values (a,a::text||'@test.invalid'),(b,b::text||'@test.invalid');
  insert into public.membres(user_id,nom_gamer,statut) values(a,'Test A','actif') returning id into auteur;
  insert into public.membres(user_id,nom_gamer,statut) values(b,'Test B','actif');
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.choisir_photo_profil('luna');
  assert (select photo_profil='luna' from public.membres where id=auteur);
  assert (select photo_profil is null from public.membres where user_id=b);
  begin
    perform public.choisir_photo_profil('inconnue');
    raise exception 'Icône inconnue acceptée';
  exception when check_violation then null;
  end;
  insert into public.discussions_groupes(cle) values ('general') on conflict (cle) do nothing;
  insert into public.discussions_messages(groupe_id,membre_id,texte)
    select id,auteur,'Essai' from public.discussions_groupes where cle='general' returning id into msg;
  perform set_config('request.jwt.claim.sub',b::text,true);
  assert public.discussions_lire('general',msg-1)->'messages'->0->>'photo_profil'='luna';
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.choisir_photo_profil(null);
  assert (select photo_profil is null from public.membres where id=auteur);
  perform public.choisir_photo_profil('nox');
  update public.membres set donnees_effacees=true where id=auteur;
  assert (select photo_profil is null from public.membres where id=auteur);
end $$;
rollback;

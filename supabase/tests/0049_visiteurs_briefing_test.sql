-- Comptes fictifs, toutes les modifications sont annulées.
begin;
do $$
declare
  a uuid := gen_random_uuid(); v uuid := gen_random_uuid();
  mail text := v::text || '@test.invalid'; s bigint; autre bigint;
begin
  insert into auth.users(id,email,raw_app_meta_data) values
    (a,a::text||'@test.invalid','{}'),(v,mail,'{"dfmm_role":"visiteur"}');
  insert into public.admins(user_id) values(a);
  insert into public.briefing_seances(titre) values('Essai visiteur') returning id into s;
  insert into public.briefing_seances(titre) values('Autre') returning id into autre;
  perform set_config('request.jwt.claim.sub',v::text,true);
  assert public.briefing_role(s) is null;
  begin
    perform public.briefing_visiteur(s,mail,true);
    raise exception 'Invitation non autorisée acceptée';
  exception when raise_exception then
    if sqlerrm not like 'Réservé%' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  assert public.briefing_role(s)='hote';
  perform public.briefing_visiteur(s,mail,true);
  perform set_config('request.jwt.claim.sub',v::text,true);
  assert public.briefing_role(s)='ecoute';
  assert public.briefing_role(autre) is null;
  assert jsonb_array_length(public.briefing_liste()->'seances')=1;
  assert public.briefing_seance(s)->>'role'='ecoute';
  assert public.briefing_voix_acces(v,s)->>'role'='ecoute';
  assert public.briefing_voix_acces(v,autre) is null;
  begin
    perform public.briefing_envoyer(s,'trait','{}');
    raise exception 'Dessin accepté';
  exception when raise_exception then
    if sqlerrm not like 'Les spectateurs%' then raise; end if;
  end;
  update public.briefing_visiteurs set expiration=now()-interval '1 minute' where user_id=v;
  assert public.briefing_role(s) is null;
  perform set_config('request.jwt.claim.sub',a::text,true);
  perform public.briefing_visiteur(s,mail,true);
  perform public.briefing_visiteur(s,mail,false);
  assert public.briefing_role_de(v,s) is null;
  perform public.briefing_visiteur(s,mail,true);
  update public.briefing_seances set statut='fermee' where id=s;
  update public.briefing_seances set statut='ouverte' where id=s;
  assert public.briefing_role_de(v,s) is null;
end $$;
rollback;

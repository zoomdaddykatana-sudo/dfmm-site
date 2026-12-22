-- Tout est fictif et annulé.
begin;
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) values(md5('page-1')::uuid,'page-1@test.invalid'),(md5('page-2')::uuid,'page-2@test.invalid');
insert into public.membres(user_id,matricule,nom_gamer,statut) values(md5('page-1')::uuid,99891,'Essai page','actif');
-- Clans du vrai projet mis de côté pendant le test, puis cinq clans fictifs : trois complets, deux incomplets.
update public.clans set statut='archive' where statut='reconnu';
insert into public.clans(id,nom,tag,logo,fondation,statut,devise,province,recrutement_ouvert) overriding system value values
 (99891,'Essai A','EA9','99891/a.webp','2021','reconnu','Devise privée','Toliara',true),
 (99892,'Essai B','EB9','99892/b.webp','2022','reconnu',null,null,false),
 (99893,'Essai C','EC9','99893/c.webp','2023','reconnu',null,null,true),
 (99894,'Essai D','ED9',null,'2023','reconnu',null,null,true),
 (99895,'Essai E','EE9','99895/e.webp','   ','reconnu',null,null,true),
 (99896,'Archive','EF9','99896/f.webp','2020','archive',null,null,true);
create function pg_temp.ordre(j date) returns bigint[] language sql as
  $$ select array_agg(id order by place) from public.ordre_clans(j) $$;
do $$
declare vus bigint[]; j int; k int; ids_public jsonb; ids_inscrit jsonb;
begin
  -- Jour 0 : identifiants croissants, fiches complètes d'abord ; clan archivé absent.
  assert pg_temp.ordre('1970-01-01')=array[99891,99892,99893,99894,99895]::bigint[];
  assert pg_temp.ordre('1970-01-02')=array[99892,99893,99891,99895,99894]::bigint[];
  assert pg_temp.ordre('1970-01-03')=array[99893,99891,99892,99894,99895]::bigint[];
  assert pg_temp.ordre('1970-01-07')=pg_temp.ordre('1970-01-01');
  -- Équité : sur un cycle, chaque clan complet occupe une fois chaque place.
  for k in 1..3 loop
    select array_agg(distinct (pg_temp.ordre(date '2026-12-22'+d))[k]) into vus from generate_series(0,2) d;
    assert cardinality(vus)=3;
  end loop;
  -- Interrupteur éteint : rien.
  assert public.clans_publics()='[]'::jsonb;
  -- Droits exacts.
  assert has_function_privilege('anon','public.clans_publics()','execute');
  assert not has_function_privilege('anon','public.ordre_clans(date)','execute');
  assert not has_function_privilege('authenticated','public.ordre_clans(date)','execute');
  assert not has_function_privilege('anon','public.annuaire_clans()','execute');
  assert not has_function_privilege('anon','public.fiche_clan(bigint)','execute');
  assert not has_function_privilege('anon','public.mes_clans()','execute');
  assert has_function_privilege('authenticated','public.annuaire_clans()','execute');
end $$;
update public.parametres set valeur='true' where cle='clans_actifs';
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ declare r jsonb:=public.clans_publics(); begin
  assert jsonb_array_length(r)=5;
  -- Quatre clés, jamais une de plus, pour chaque clan.
  assert (select bool_and((select array_agg(k order by k) from jsonb_object_keys(c) k)=array['id','logo','nom','recrutement_ouvert'])
    from jsonb_array_elements(r) c);
  assert r::text not like '%Devise%' and r::text not like '%Toliara%' and r::text not like '%EA9%' and r::text not like '%Archive%';
  begin perform public.fiche_clan(99891); assert false; exception when insufficient_privilege then null; end;
  begin perform public.annuaire_clans(); assert false; exception when insufficient_privilege then null; end;
  begin perform 1 from public.clans; assert not found; exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
do $$ begin
  -- Compte connecté mais non validé : cartes publiques seulement.
  perform set_config('request.jwt.claim.sub',md5('page-2')::uuid::text,true);
  assert public.annuaire_clans()='[]'::jsonb and public.fiche_clan(99891) is null;
  assert jsonb_array_length(public.clans_publics())=5;
  -- Inscrit : mêmes clans, même ordre que le visiteur.
  perform set_config('request.jwt.claim.sub',md5('page-1')::uuid::text,true);
  assert (select jsonb_agg(c->'id' order by n) from jsonb_array_elements(public.annuaire_clans()) with ordinality x(c,n))
    =(select jsonb_agg(c->'id' order by n) from jsonb_array_elements(public.clans_publics()) with ordinality x(c,n));
  assert public.annuaire_clans() @> '[{"id":99891,"tag":"EA9","province":"Toliara"}]';
  assert public.fiche_clan(99891)->>'nom'='Essai A' and public.fiche_clan(99896) is null;
end $$;
reset role;
do $$ begin raise exception 'FIN DU TEST 0089 · Tout est bon'; end $$;
rollback;

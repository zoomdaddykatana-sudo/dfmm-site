-- Comptes fictifs, tout est annulé à la fin.
begin;
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000007201','clan72@test.invalid');
insert into public.membres(user_id,matricule,nom_gamer,statut)
  values ('00000000-0000-4000-8000-000000007201',99721,'Test clan 72','actif');
insert into public.admins(user_id) values ('00000000-0000-4000-8000-000000007201');
set local role authenticated;
do $$
declare c bigint;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000007201',true);
  perform public.gerer_clan('creer',p_nom=>'Faux clan 72',p_matricule=>99721);
  select id into strict c from public.clans where nom='Faux clan 72';
  perform set_config('test.clan',c::text,true);
  insert into storage.objects(bucket_id,name) values('clans',c||'/a.webp'),('clans',c||'/b.webp'),('clans',c||'/c.webp');
  begin
    insert into storage.objects(bucket_id,name) values('clans',c||'/d.webp');
    assert false, 'quatrième logo accepté';
  exception when insufficient_privilege then null; end;
  delete from storage.objects where bucket_id='clans' and name=c||'/c.webp';
  insert into storage.objects(bucket_id,name) values('clans',c||'/d.webp');
  perform public.modifier_clan(c,jsonb_build_object('nom','Faux clan 72','tag','F72','logo',c||'/a.webp',
    'fondation','2025','modes','{"guerre":"1","extraction":"non_pratique","detonation":"non_pratique"}'::jsonb,
    'description',repeat('a',1000),'liens','["https://exemple.test/a"]'::jsonb));
  begin
    perform public.modifier_clan(c,public.fiche_clan(c)||jsonb_build_object('reglement',repeat('r',5001)));
    assert false, 'règlement trop long accepté';
  exception when raise_exception then assert sqlerrm like 'Règlement limité%'; end;
  begin
    perform public.modifier_clan(c,public.fiche_clan(c)||'{"liens":["https://a.test","https://b.test","https://c.test","https://d.test","https://e.test","https://f.test"]}');
    assert false, 'six liens acceptés';
  exception when raise_exception then assert sqlerrm like 'Cinq liens%'; end;
  assert length(public.fiche_clan(c)->>'description')=1000;
end $$;
reset role;
rollback;
do $$ begin
  assert not exists(select from public.membres where matricule=99721);
  assert not exists(select from public.clans where nom='Faux clan 72');
  raise notice 'FIN DU TEST · Tout est bon';
end $$;

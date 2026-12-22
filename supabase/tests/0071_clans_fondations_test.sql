-- Comptes fictifs, tout est annulé à la fin.
begin;
-- Rejouer la situation antérieure au lancement dans cette transaction seulement.
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) select ('00000000-0000-4000-8000-00000000530'||i)::uuid,'clan'||i||'@test.invalid' from generate_series(1,3) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select ('00000000-0000-4000-8000-00000000530'||i)::uuid,99530+i,'Test clan '||i,'actif' from generate_series(1,3) i;
insert into public.admins(user_id) values ('00000000-0000-4000-8000-000000005301');
do $$
begin
  assert not has_function_privilege('anon','public.fiche_clan(bigint)','EXECUTE');
  assert (select count(*)=15 from public.parametres where section='Clans');
  assert (select file_size_limit=204800 and public from storage.buckets where id='clans');
  assert public.cle_tag_clan('¬')='¬';
  assert public.cle_tag_clan('A-B¬')='ab';
end $$;
create function pg_temp.dem(c bigint,j bigint default null) returns bigint language sql security definer as $$
  select id from public.clan_candidatures where clan_id=c and type='candidature' and statut='attente'
    and joueur=coalesce(j,(select id from public.membres where user_id=auth.uid())) $$;
set local role authenticated;
do $$
declare c bigint;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000005301',true);
  perform public.gerer_clan('creer',p_nom=>'Faux clan 71',p_matricule=>99532);
  select id into strict c from public.clans where nom='Faux clan 71';
  perform set_config('test.clan',c::text,true);
  assert public.fiche_clan(c)->>'gestion'='false';
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000005302',true);
  assert public.fiche_clan(c) is null;
  assert public.mes_clans() @> '[{"etat":"chef"}]';
end $$;
reset role;
update public.parametres set valeur='true' where cle='clans_actifs';
update public.parametres set valeur='100' where cle='clan_logo_ko';
insert into public.clans(nom,tag) values('Autre clan test','ABC');
set local role authenticated;
do $$
declare c bigint:=current_setting('test.clan')::bigint;
  f jsonb:=jsonb_build_object('nom','Nouveau clan test','tag','A-b¬C','logo',c||'/test.webp',
    'modes','{"guerre":"1","extraction":"2","detonation":"non_pratique"}'::jsonb);
begin
  assert public.fiche_clan(c)->>'gestion'='true';
  begin
    insert into storage.objects(bucket_id,name) values('clans','99999/test.webp');
    assert false;
  exception when insufficient_privilege then null; end;
  insert into storage.objects(bucket_id,name) values('clans',c||'/test.webp');
  begin perform public.modifier_clan(c,f); assert false;
    exception when raise_exception then assert sqlerrm='Nom ou tag déjà pris.'; end;
  f:=f||'{"tag":"¬"}';
  begin perform public.modifier_clan(c,f||'{"liens":["https://m.me/test"]}'); assert false;
    exception when raise_exception then assert sqlerrm like 'Indique un lien%'; end;
  perform public.modifier_clan(c,f);
  assert public.fiche_clan(c)->>'fondation' is not null;
  assert public.tags_clans() @> '[{"tag":"¬"}]';
  perform public.modifier_clan(c,f||'{"devise":"Ensemble"}');
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000005303',true);
  assert public.fiche_clan(c)->>'gestion'='false';
  assert not exists(select from public.clan_historique);
  begin perform public.modifier_clan(c,f); assert false; exception when raise_exception then null; end;
  perform public.repondre_clan('postuler',c);
end $$;
reset role;
do $$
declare j bigint:=(select id from public.membres where matricule=99533);
  c bigint:=current_setting('test.clan')::bigint;
begin
  assert (select file_size_limit=102400 from storage.buckets where id='clans');
  assert (select count(*)=3 from public.clan_historique where clan_id=c);
  assert (select count(*)=1 from public.notifications where texte like '%modification du clan%');
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000005302',true);
  perform public.repondre_clan('accepter',c,pg_temp.dem(c,j));
  assert (select role='affilie' and depuis is not null from public.clan_joueurs where membre_id=j);
  update public.clan_joueurs set role='vice_chef' where membre_id=j;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000005303',true);
  perform public.modifier_clan(c,public.fiche_clan(c)||'{"province":"Test"}');
  assert public.fiche_clan(c)->>'province'='Test';
  insert into public.sanctions(membre_id,type,motif,debut,fin,recours_jusqu)
    values(j,'suspension','Test',now(),now()+interval '1 day',now()+interval '2 days');
  assert public.fiche_clan(c) is null;
  assert public.tags_clans()='[]'::jsonb;
  assert not public.depot_logo_clan(c||'/autre.webp');
  begin perform public.modifier_clan(c,'{}'); assert false;
    exception when raise_exception then assert sqlerrm like 'Modification réservée%'; end;
  perform set_config('request.jwt.claim.sub','',true);
  assert public.fiche_clan(c) is null;
end $$;
rollback;
do $$ begin
  assert not exists(select from public.membres where matricule between 99531 and 99533);
  assert not exists(select from public.clans where nom='Nouveau clan test');
  raise notice 'FIN DU TEST · Tout est bon';
end $$;

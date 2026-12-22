-- Tous les profils et fichiers sont fictifs, la transaction est annulée.
begin;
-- Rejouer la situation antérieure au lancement dans cette transaction seulement.
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) select md5('fictif74-'||i)::uuid,'creation'||i||'@test.invalid' from generate_series(1,24) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('fictif74-'||i)::uuid,99400+i,'Essai '||i,'actif' from generate_series(1,24) i;
insert into public.admins(user_id) values(md5('fictif74-1')::uuid);
select set_config('test.ids',array_agg(id order by matricule)::text,true) from public.membres where matricule between 99401 and 99424;
create function pg_temp.j(i int) returns bigint language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',md5('fictif74-'||i)::uuid::text,true);
  return (current_setting('test.ids')::bigint[])[i];
end $$;
create function pg_temp.depot(chef int,n int,existant boolean) returns bigint language plpgsql as $$
declare d bigint; liste jsonb;
begin
  perform pg_temp.j(chef);
  d:=public.creation_clan('preparer');
  insert into storage.objects(bucket_id,name) values('clans',d||'/test.webp');
  select jsonb_agg(jsonb_build_object('id',(current_setting('test.ids')::bigint[])[i],'fondateur',i in (chef+1,chef+n-1)))
    into liste from generate_series(chef,chef+n-1) i;
  return public.creation_clan('deposer',d,jsonb_build_object('joueurs',liste,'existant',existant,
    'fiche',jsonb_build_object('nom','Essai '||d,'tag','T'||d,'logo',d||'/test.webp','liens','[]'::jsonb,
    'modes','{"guerre":"1","extraction":"2","detonation":"non_pratique"}'::jsonb)));
end $$;
create function pg_temp.interdit(a text,d bigint,p jsonb default '{}') returns void language plpgsql as $$
begin
  perform public.creation_clan(a,d,p);
  assert false,'Action acceptée à tort : '||a;
exception when raise_exception then null;
end $$;
set local role authenticated;
select pg_temp.j(2);
select pg_temp.interdit('preparer',null);
reset role;
update public.parametres set valeur='true' where cle='clans_actifs';
update public.parametres set valeur='10' where cle='clan_creation_max_declares';
update public.parametres set valeur='3' where cle='clan_creation_jours';
set local role authenticated;
do $$
declare d bigint; ids bigint[]:=current_setting('test.ids')::bigint[]; autre bigint;
begin
  assert not has_function_privilege('anon','public.creation_clan(text,bigint,jsonb)','execute');
  assert not has_table_privilege('authenticated','public.clan_dossiers','insert');
  begin perform pg_temp.depot(2,11,false); assert false; exception when raise_exception then null; end;
  d:=pg_temp.depot(2,10,false);
  assert public.chercher_creation_clan('DFMM-99403')=public.chercher_creation_clan('Essai 3');
  assert (public.mes_dossiers_clan()#>>'{dossiers,0,echeance}')::timestamptz=now()+interval '3 days';
  perform pg_temp.interdit('preparer',null);
  perform pg_temp.j(3);
  assert not exists(select from public.clan_dossiers);
  assert public.mes_dossiers_clan()#>>'{dossiers,0,joueurs}' is null;
  perform public.creation_clan('oui',d);
  perform pg_temp.interdit('oui',d);
  perform pg_temp.interdit('valider',d);
  perform pg_temp.j(4);
  perform public.creation_clan('non',d);
  perform pg_temp.j(2);
  perform pg_temp.interdit('remplacer',d,jsonb_build_object('ancien',ids[3],'joueurs',jsonb_build_array(jsonb_build_object('id',ids[12]))));
  perform public.creation_clan('remplacer',d,jsonb_build_object('ancien',ids[4],'joueurs',jsonb_build_array(jsonb_build_object('id',ids[12]))));
  perform pg_temp.j(4);
  perform pg_temp.interdit('oui',d);
  for i in 5..9 loop perform pg_temp.j(i); perform public.creation_clan('oui',d); end loop;
  perform pg_temp.j(1);
  perform pg_temp.interdit('exception',d);
  assert public.mes_dossiers_clan(true)->'dossiers'='[]'::jsonb;
  perform pg_temp.j(12);
  perform public.creation_clan('oui',d);
  perform pg_temp.j(1);
  assert public.mes_dossiers_clan(true)#>>'{dossiers,0,etat}'='examen';
  perform pg_temp.j(3);
  perform pg_temp.interdit('valider',d);
  begin perform public.mes_dossiers_clan(true); assert false; exception when raise_exception then null; end;
  perform pg_temp.j(1);
  perform pg_temp.interdit('refuser',d,'{"motif":"   "}');
  perform public.creation_clan('valider',d);
  perform pg_temp.interdit('valider',d);
  assert (select count(*)=8 from public.clan_joueurs where clan_id=d);
  assert exists(select from public.clan_joueurs where clan_id=d and role='chef' and membre_id=ids[2] and not fondateur);
  perform pg_temp.j(11);
  perform public.creation_clan('oui',d);
  perform pg_temp.interdit('preparer',null);
  assert public.mes_clans() @> '[{"etat":"membre"}]';
  perform pg_temp.j(1);
  assert (select count(*)=2 from public.clan_joueurs where clan_id=d and fondateur);
  assert (select count(*)=2 from public.clan_fondateurs where clan_id=d);
  autre:=pg_temp.depot(13,7,true);
  for i in 14..19 loop perform pg_temp.j(i); perform public.creation_clan('oui',autre); end loop;
  perform pg_temp.j(1);
  perform pg_temp.interdit('valider',autre);
  perform public.creation_clan('exception',autre);
  assert (select count(*)=7 from public.clan_joueurs where clan_id=autre);
end $$;
reset role;
update public.parametres set valeur='2' where cle='clan_creation_min';
set local role authenticated;
select pg_temp.depot(20,2,false);
reset role;
update public.clan_dossiers set echeance=now() where etat='collecte';
insert into public.sanctions(membre_id,type,motif,debut,fin,recours_jusqu)
select id,'suspension','Essai',now()-interval '1 hour',now()+interval '3 days',now()+interval '2 days'
from public.membres where matricule=99424;
set local role authenticated;
do $$
declare d bigint;
begin
  perform pg_temp.j(20);
  assert public.mes_dossiers_clan()#>>'{dossiers,0,etat}'='expire';
  d:=(public.mes_dossiers_clan()#>>'{dossiers,0,id}')::bigint;
  perform pg_temp.j(21);
  perform pg_temp.interdit('oui',d);
  d:=pg_temp.depot(20,2,false);
  perform pg_temp.j(21);
  perform public.creation_clan('oui',d);
  perform pg_temp.j(1);
  perform public.creation_clan('refuser',d,'{"motif":"Essai refus"}');
  perform pg_temp.j(20);
  assert public.mes_dossiers_clan()#>>'{dossiers,0,fiche,motif}'='Essai refus';
  -- Deux dossiers partagent un invité, qui ne peut en confirmer qu'un.
  d:=pg_temp.depot(20,3,false);
  perform pg_temp.depot(21,2,false);
  perform pg_temp.j(22);
  perform public.creation_clan('oui',d);
  perform pg_temp.interdit('oui',(public.mes_dossiers_clan()#>>'{dossiers,0,id}')::bigint);
  begin
    perform public.repondre_clan('postuler',(public.mes_clans()#>>'{0,id}')::bigint);
    assert false;
  exception when raise_exception then null; end;
  perform pg_temp.j(24);
  perform pg_temp.interdit('preparer',null);
  raise exception 'FIN DU TEST · Tout est bon';
end $$;

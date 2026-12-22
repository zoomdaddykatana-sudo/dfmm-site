-- Base locale exclusivement. Identités fictives, tout est annulé.
begin;
insert into auth.users(id,email) select md5('fictif77-'||i)::uuid,'controle2-'||i||'@test.invalid' from generate_series(1,21) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('fictif77-'||i)::uuid,99770+i,'Essai C2 '||i,'actif' from generate_series(1,21) i;
insert into public.admins(user_id) values(md5('fictif77-1')::uuid);
select set_config('test.ids',array_agg(id order by matricule)::text,true) from public.membres where matricule between 99771 and 99791;
create function pg_temp.j(i int) returns bigint language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',md5('fictif77-'||i)::uuid::text,true);
  return (current_setting('test.ids')::bigint[])[i];
end $$;
insert into public.clans(id,nom) overriding system value values (99791,'Essai seul'),(99792,'Essai duo');
insert into public.clan_joueurs(clan_id,membre_id,etat) values
  (99791,pg_temp.j(2),'chef'),(99792,pg_temp.j(3),'chef'),(99792,pg_temp.j(4),'membre');
update public.parametres set valeur='true' where cle='clans_actifs';

do $$ begin
  assert not has_function_privilege('authenticated','public.clan_fin_mandat()','execute');
  assert not has_function_privilege('authenticated','public.clan_retour()','execute');
  assert not has_function_privilege('authenticated','public.clan_successeur(bigint,bigint)','execute');
  assert not has_function_privilege('anon','public.clan_integrer(public.clan_dossiers,bigint)','execute');
end $$;

set local role authenticated;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; p bigint;
begin
  -- Chef seul : le bouton de départ est proposé, le départ archive le clan.
  perform pg_temp.j(2);
  assert (select bool_and((x->>'depart')::boolean) from jsonb_array_elements(public.mes_clans()) x where (x->>'id')::bigint=99791);
  p:=(select (x->>'periode')::bigint from jsonb_array_elements(public.mes_clans()) x where (x->>'id')::bigint=99791);
  perform public.sortie_clan(99791,p,'depart','Arrêt du jeu');
  -- Chef avec un affilié : successeur toujours obligatoire.
  perform pg_temp.j(3);
  assert not (select bool_and((x->>'depart')::boolean) from jsonb_array_elements(public.mes_clans()) x where (x->>'id')::bigint=99792);
  p:=(select (x->>'periode')::bigint from jsonb_array_elements(public.mes_clans()) x where (x->>'id')::bigint=99792);
  begin perform public.sortie_clan(99792,p,'depart','Arrêt du jeu'); assert false,'Départ du chef sans successeur';
  exception when raise_exception then null; end;
  perform public.direction_clan(99792,'succession',ids[4]);
  perform public.sortie_clan(99792,p,'depart','Arrêt du jeu');
end $$;
reset role;
do $$ begin
  assert (select statut from public.clans where id=99791)='archive';
  assert (select sortie from public.clan_parcours where clan_id=99791)='depart';
  assert (select statut from public.clans where id=99792)='reconnu';
  assert not exists(select from public.clan_joueurs where clan_id=99792 and role='chef');
end $$;

-- Création : un joueur confirmé devenu indisponible ne bloque plus la validation.
-- Depuis 0086, il faut encore 8 joueurs disponibles : le dossier en compte 9 (moins de 8 : test 0086).
set local role authenticated;
select set_config('test.dossier',public.creation_clan('preparer')::text,true) from pg_temp.j(5);
reset role;
insert into storage.objects(bucket_id,name) values('clans',current_setting('test.dossier')||'/logo.webp');
set local role authenticated;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; d bigint:=current_setting('test.dossier')::bigint;
begin
  perform pg_temp.j(5);
  perform public.creation_clan('deposer',d,jsonb_build_object('existant',false,
    'joueurs',(select jsonb_agg(jsonb_build_object('id',ids[i],'fondateur',i=12)) from generate_series(5,13) i),
    'fiche',jsonb_build_object('nom','Essai création C2','tag','EC2','logo',d||'/logo.webp','liens','[]'::jsonb,
      'modes','{"guerre":"1","extraction":"2","detonation":"3"}'::jsonb)));
  for i in 6..13 loop perform pg_temp.j(i); perform public.creation_clan('oui',d); end loop;
end $$;
reset role;
update public.membres set statut='en_attente' where matricule=99782;
set local role authenticated;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; d bigint:=current_setting('test.dossier')::bigint;
begin
  perform pg_temp.j(1);
  perform public.creation_clan('valider',d);
  assert (select count(*) from jsonb_array_elements(public.effectif_clan(d)->'joueurs'))=8;
end $$;
reset role;
do $$
declare d bigint:=current_setting('test.dossier')::bigint; ids bigint[]:=current_setting('test.ids')::bigint[];
begin
  assert (select reponse from public.clan_dossier_joueurs where dossier=d and joueur=ids[12])='attente';
  assert not exists(select from public.clan_fondateurs where clan_id=d and membre_id=ids[12]);
end $$;
update public.membres set statut='actif' where matricule=99782;
set local role authenticated;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; d bigint:=current_setting('test.dossier')::bigint;
begin
  perform pg_temp.j(12);
  perform public.creation_clan('oui',d);
  assert exists(select from jsonb_array_elements(public.effectif_clan(d)->'joueurs') x
    where (x->>'id')::bigint=ids[12] and (x->>'fondateur')::boolean);
end $$;
reset role;

-- Le futur chef indisponible bloque toujours la validation.
set local role authenticated;
select set_config('test.dossier2',public.creation_clan('preparer')::text,true) from pg_temp.j(14);
reset role;
insert into storage.objects(bucket_id,name) values('clans',current_setting('test.dossier2')||'/logo.webp');
set local role authenticated;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; d bigint:=current_setting('test.dossier2')::bigint;
begin
  perform pg_temp.j(14);
  perform public.creation_clan('deposer',d,jsonb_build_object('existant',false,
    'joueurs',(select jsonb_agg(jsonb_build_object('id',ids[i],'fondateur',false)) from generate_series(14,21) i),
    'fiche',jsonb_build_object('nom','Essai création C2 bis','tag','EC2B','logo',d||'/logo.webp','liens','[]'::jsonb,
      'modes','{"guerre":"1","extraction":"2","detonation":"3"}'::jsonb)));
  for i in 15..21 loop perform pg_temp.j(i); perform public.creation_clan('oui',d); end loop;
end $$;
reset role;
update public.membres set statut='en_attente' where matricule=99784;
set local role authenticated;
do $$
declare d bigint:=current_setting('test.dossier2')::bigint;
begin
  perform pg_temp.j(1);
  begin perform public.creation_clan('valider',d); assert false,'Validation sans futur chef';
  exception when raise_exception then null; end;
end $$;
reset role;
rollback;
do $$ begin
  assert not exists(select from public.membres where matricule between 99771 and 99791);
  assert not exists(select from public.clans where id in (99791,99792));
  raise notice 'FIN DU TEST · Tout est bon';
end $$;

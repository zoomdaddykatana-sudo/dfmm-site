-- Comptes fictifs, tout est annulé à la fin.
begin;
-- Rejouer la situation antérieure au lancement dans cette transaction seulement.
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) select ('00000000-0000-4000-8000-00000000730'||i)::uuid,'clan'||i||'@test.invalid' from generate_series(1,7) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select ('00000000-0000-4000-8000-00000000730'||i)::uuid,99730+i,'Test clan '||i,'actif' from generate_series(1,7) i;
insert into public.admins(user_id) values ('00000000-0000-4000-8000-000000007301');
insert into public.clans(nom) values ('Faux clan 73');
select set_config('test.c',id::text,true) from public.clans where nom='Faux clan 73';
insert into public.clan_joueurs(clan_id,membre_id,etat)
select current_setting('test.c')::bigint,id,case when matricule=99732 then 'chef' else 'membre' end
from public.membres where matricule between 99732 and 99736;
select set_config('test.ids',array_agg(id order by matricule)::text,true) from public.membres where matricule between 99731 and 99737;
create function pg_temp.joueur(i int) returns text language sql as $$
  select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000730'||i,true)
$$;
create function pg_temp.periode(j bigint) returns bigint language sql security definer as $$
  select id from public.clan_parcours where joueur=j and fin is null $$;
set local role authenticated;
do $$
declare c bigint:=current_setting('test.c')::bigint; j bigint[]:=current_setting('test.ids')::bigint[];
begin
  assert not has_function_privilege('anon','public.effectif_clan(bigint)','execute');
  perform pg_temp.joueur(2);
  assert public.effectif_clan(c) is null;
  begin perform public.direction_clan(c,'vice_chef',j[3]); assert false; exception when raise_exception then null; end;
  perform pg_temp.joueur(1);
  perform public.direction_clan(c,'fondateur',j[5]);
  perform public.direction_clan(c,'absence');
  assert (public.fiche_clan(c)->>'gestion')::boolean;
  perform public.direction_clan(c,'retour');
  assert not (public.fiche_clan(c)->>'gestion')::boolean;
end $$;
reset role;
update public.parametres set valeur='true' where cle='clans_actifs';
set local role authenticated;
do $$
declare c bigint:=current_setting('test.c')::bigint; j bigint[]:=current_setting('test.ids')::bigint[]; d bigint;
begin
  perform pg_temp.joueur(7);
  assert public.effectif_clan(c) is null;
  perform pg_temp.joueur(5);
  assert public.effectif_clan(c) @> '{"pouvoir":false,"joueurs":[{"fondateur":true}]}';
  perform pg_temp.joueur(2);
  begin perform public.sortie_clan(c,(public.mes_clans()#>>'{0,periode}')::bigint,'depart','Arrêt du jeu'); assert false; exception when raise_exception then null; end;
  begin perform public.direction_clan(c,'fondateur',j[4]); assert false; exception when raise_exception then null; end;
  perform public.direction_clan(c,'vice_chef',j[3]);
  perform public.direction_clan(c,'vice_chef',j[4]);
  begin perform public.direction_clan(c,'vice_chef',j[5]); assert false; exception when raise_exception then null; end;
  begin perform public.direction_clan(c,'recrue',j[6]); assert false; exception when raise_exception then null; end;
  begin perform public.direction_clan(c,'essai',null,repeat('a',121)); assert false; exception when raise_exception then null; end;
  perform public.direction_clan(c,'essai',null,'Deux semaines');
  perform public.direction_clan(c,'recrue',j[6]);
  assert public.effectif_clan(c) @> '{"joueurs":[{"role":"recrue"}]}';
  perform public.direction_clan(c,'fin_essai');
  assert not public.effectif_clan(c) @> '{"joueurs":[{"role":"recrue"}]}';
  begin perform public.sortie_clan(c,pg_temp.periode(j[3]),'bannissement','test',null,1); assert false; exception when raise_exception then null; end;
  perform public.direction_clan(c,'bannissement',j[3],'test');
  d:=public.effectif_clan(c)#>>'{demandes,0,id}';
  perform pg_temp.joueur(4);
  assert public.effectif_clan(c)->'demandes'='[]'::jsonb;
  begin perform public.direction_clan(c,'depart',null,null,d); assert false; exception when raise_exception then null; end;
  perform pg_temp.joueur(3);
  begin perform public.direction_clan(c,'capitaine',j[5]); assert false; exception when raise_exception then null; end;
  perform public.direction_clan(c,'defense',null,'Test défense',d);
  begin perform public.direction_clan(c,'refuser',null,null,d); assert false; exception when raise_exception then null; end;
  perform pg_temp.joueur(1);
  assert public.effectif_clan(c)#>>'{demandes,0,argument}'='Test défense';
  perform public.direction_clan(c,'valider',null,'0',d);
  assert exists(select from public.clan_joueurs where membre_id=j[3] and etat='banni' and role is null);
end $$;
reset role;
insert into public.sanctions(membre_id,type,motif,debut,fin,recours_jusqu)
select id,'suspension','Faux motif de test',now()-interval '1 hour',now()+interval '3 days',now()+interval '2 days'
from public.membres where matricule=99732;
set local role authenticated;
do $$
declare c bigint:=current_setting('test.c')::bigint; j bigint[]:=current_setting('test.ids')::bigint[];
begin
  perform pg_temp.joueur(2);
  assert public.effectif_clan(c) is null;
  begin perform public.sortie_clan(c,pg_temp.periode(j[5]),'bannissement','test',null,1); assert false; exception when raise_exception then null; end;
  perform pg_temp.joueur(4);
  perform public.direction_clan(c,'capitaine',j[5]);
  perform public.direction_clan(c,'affilie',j[5]);
end $$;
reset role;
delete from public.sanctions where membre_id=(select id from public.membres where matricule=99732);
set local role authenticated;
do $$
declare c bigint:=current_setting('test.c')::bigint; j bigint[]:=current_setting('test.ids')::bigint[]; d bigint;
begin
  assert public.effectif_clan(c)->>'pouvoir'='false';
  perform pg_temp.joueur(2);
  perform public.direction_clan(c,'succession',j[5]);
  perform public.sortie_clan(c,(public.mes_clans()#>>'{0,periode}')::bigint,'depart','Arrêt du jeu');
  perform pg_temp.joueur(1);
  d:=public.effectif_clan(c)#>>'{demandes,0,id}';
  perform public.direction_clan(c,'valider',null,null,d);
  assert exists(select from public.clan_joueurs where membre_id=j[5] and role='chef' and etat='chef' and fondateur);
end $$;
rollback;
do $$ begin
  assert not exists(select from public.membres where matricule between 99731 and 99737);
  assert not exists(select from public.clans where nom='Faux clan 73');
  raise notice 'FIN DU TEST · Tout est bon';
end $$;

begin;
insert into auth.users(id,email) select md5('espace-'||i)::uuid,'espace-'||i||'@test.invalid' from generate_series(1,8) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('espace-'||i)::uuid,99900+i,'Essai G'||i,'actif' from generate_series(1,8) i;
insert into public.admins(user_id) values (md5('espace-7')::uuid);
insert into public.clans(id,nom,tag,statut) overriding system value values (99901,'Essai G','EG','reconnu'),(99902,'Autre G','AG','reconnu');
insert into public.clan_fondateurs select 99901,id from public.membres where matricule=99903;
insert into public.clan_joueurs(clan_id,membre_id,etat,role)
select case when matricule in (99907,99908) then 99902 else 99901 end, id,
       case when matricule in (99901,99908) then 'chef' else 'membre' end,
       case when matricule in (99901,99908) then 'chef' when matricule=99902 then 'vice_chef' else 'affilie' end
  from public.membres where matricule in (99901,99902,99903,99904,99907,99908);
update public.parametres set valeur='false' where cle='clans_actifs';

create function pg_temp.qui(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', md5('espace-'||n)::uuid::text, true) $$;
insert into public.saisons(nom,debut,fin,active) values ('Essai','2026-01-01','2026-12-31',true);
insert into public.periodes(membre_id,debut) select id,'2026-01-01' from public.membres where matricule=99904;
insert into public.comptes_jeu(membre_id,uid,pseudo) select id,md5('essai'),'Essai' from public.membres where matricule=99904;
insert into public.comptes_periodes(compte_id,debut) select id,'2026-01-01' from public.comptes_jeu where uid=md5('essai');
update public.clan_parcours set depuis='2026-02-01' where clan_id=99901;
insert into public.clan_parcours(clan_id,joueur,depuis,fin,roles,sortie)
select 99902,id,'2026-01-01','2026-02-01','{affilie}','depart' from public.membres where matricule=99904;
insert into public.matchs(saison_id,fin,statut)
select id,d::timestamptz,s from public.saisons cross join (values ('2026-01-31','valide'),('2026-02-01','valide'),('2026-02-02','annule')) v(d,s);
insert into public.match_lignes(match_id,rang,pseudo,membre_id,compte_id,elim,score)
select m.id,1,'Essai',c.membre_id,c.id,case when m.fin<'2026-02-01' then 8 else 4 end,100
from public.matchs m cross join public.comptes_jeu c where c.uid=md5('essai');
do $$
declare b jsonb;
begin
  assert not has_function_privilege('anon','public.performances_clan(bigint,boolean)','execute');
  assert not has_table_privilege('authenticated','public.clan_officiels','insert');
  perform pg_temp.qui(1);
  assert public.performances_clan(99901) is null;
  update public.parametres set valeur='true' where cle='clans_actifs';
  insert into public.clan_defis(clan_a,clan_b,mode,taille,rencontre,carte,resultat,termine)
    values(99901,99902,'Guerre',2,now(),'Essai',1,true);
  b:=public.fiche_clan(99901);
  assert jsonb_array_length(b->'amicaux')=1;
  assert b->>'effectif'='4' and b->'officiels'='[]' and not (b ?| array['classement_interne','tableau','meilleurs']);
  insert into public.clan_officiels(clan_a,clan_b,jour,resultat,finale) values(99902,99901,current_date,-1,true);
  assert public.fiche_clan(99901)#>>'{officiels,0,resultat}'='1';
  b:=public.performances_clan(99901);
  assert b->>'partage'='false' and b#>>'{tableau,0,elim}'='4' and b#>>'{tableau,0,n}'='1';
  perform pg_temp.qui(8);
  assert public.performances_clan(99902)#>>'{tableau,0,elim}'='8';
  assert public.performances_clan(99901) is null;
  perform pg_temp.qui(3);
  b:=public.performances_clan(99901);
  assert b->'meilleurs'='["Essai G4"]' and not (b ?| array['tableau','classement']);
  begin
    perform public.performances_clan(99901,true);
    assert false;
  exception when raise_exception then null;
  end;
  perform pg_temp.qui(4);
  assert public.performances_clan(99901) is null;
  perform pg_temp.qui(2);
  assert public.performances_clan(99901,true) ? 'tableau';
  perform pg_temp.qui(4);
  assert public.performances_clan(99901)='{"saison":"Essai","classement":[{"rang":1,"nom":"Essai G4"}]}'::jsonb;
  perform pg_temp.qui(7);
  assert public.performances_clan(99901) is null;
  perform pg_temp.qui(1);
  assert public.performances_clan(99901,false)->>'partage'='false';
  perform pg_temp.qui(4);
  assert public.performances_clan(99901) is null;

  -- Même nombre d’éliminations, départage au score puis égalité parfaite.
  insert into public.periodes(membre_id,debut) select id,'2026-01-01' from public.membres where matricule=99902;
  insert into public.comptes_jeu(membre_id,uid,pseudo) select id,md5('test2'),'Fictif' from public.membres where matricule=99902;
  insert into public.comptes_periodes(compte_id,debut) select id,'2026-01-01' from public.comptes_jeu where uid=md5('test2');
  insert into public.match_lignes(match_id,rang,pseudo,membre_id,compte_id,elim,score)
    select m.id,2,'Fictif',c.membre_id,c.id,4,101 from public.matchs m cross join public.comptes_jeu c
    where c.uid=md5('test2') and m.fin='2026-02-01';
  perform pg_temp.qui(1);
  assert public.performances_clan(99901)->'meilleurs'='["Essai G2"]';
  update public.match_lignes set score=100 where rang=2;
  assert public.performances_clan(99901)->'meilleurs'='["Essai G2","Essai G4"]';
  update public.membres set hors_concours=true where matricule=99902;
  assert public.performances_clan(99901)->'meilleurs'='["Essai G4"]';
  insert into public.sanctions(membre_id,type,motif,debut,recours_jusqu,match_id)
    select membre_id,'retrait_statistiques','Test',now(),now()+interval '2 days',match_id
    from public.match_lignes where rang=1;
  assert public.performances_clan(99901)->'meilleurs'='[]';
  insert into public.sanctions(membre_id,type,motif,debut,fin,recours_jusqu)
    select id,'suspension','Test',now(),now()+interval '7 days',now()+interval '2 days'
    from public.membres where matricule=99901;
  assert public.performances_clan(99901) is null;
  raise exception 'FIN DU TEST · Tout est bon';
end $$;
rollback;

-- Base locale exclusivement. Les identités sont fictives.
begin;
-- Vérifier le parcours avant puis après le lancement dans cette transaction seulement.
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) select ('00000000-0000-4000-8000-0000000076'||lpad(i::text,2,'0'))::uuid,
  'session-e-'||i||'@test.invalid' from generate_series(1,22) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select ('00000000-0000-4000-8000-0000000076'||lpad(i::text,2,'0'))::uuid,99600+i,'Essai E '||i,
  case when i=22 then 'en_attente' else 'actif' end from generate_series(1,22) i;
insert into public.admins(user_id) select user_id from public.membres where matricule=99601;
insert into public.clans(id,nom,essai) overriding system value select i,'Essai E '||i,'Essai' from generate_series(99602,99604) i;
insert into public.clan_joueurs(clan_id,membre_id,etat,role)
select case when matricule in (99603,99604) then matricule else 99602 end,id,
  case when matricule<=99603 then 'chef' else 'membre' end,
  case matricule when 99605 then 'vice_chef' when 99606 then 'capitaine' when 99607 then 'recrue'
    when 99608 then 'vice_chef' end from public.membres where matricule between 99602 and 99619;
select set_config('test.ids',array_agg(id order by matricule)::text,true) from public.membres where matricule between 99601 and 99622;
create function pg_temp.j(i int) returns text language sql as $$
  select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000076'||lpad(i::text,2,'0'),true)
$$;
create function pg_temp.per(i int) returns bigint language sql as $$
  select (x->>'periode')::bigint from jsonb_array_elements(public.effectif_clan(99602)->'joueurs') x
    where (x->>'matricule')::int=99600+i
$$;
create function pg_temp.refus(p bigint,a text,m text default null,n int default null,t text default null)
returns void language plpgsql as $$
begin
  perform public.sortie_clan(99602,p,a,m,t,n);
  assert false,'Action acceptée à tort '||a;
exception when raise_exception then null;
end $$;
create function pg_temp.dem(c bigint,j bigint default null) returns bigint language sql security definer as $$
  select id from public.clan_candidatures where clan_id=c and type='candidature' and statut='attente'
    and joueur=coalesce(j,(select id from public.membres where user_id=auth.uid())) $$;
select pg_temp.j(6);
do $$ begin
  assert public.mon_parcours()='[]'::jsonb;
  assert not has_function_privilege('anon','public.mon_parcours()','execute');
  assert not has_function_privilege('authenticated','public.clan_sortir(bigint,bigint,text,text,text,integer,bigint)','execute');
end $$;
update public.parametres set valeur='true' where cle='clans_actifs';
-- Ce test réinvite le même joueur en boucle : la limite de 0088 a son propre test.
update public.parametres set valeur='50' where cle='clan_invitations_par_jour';
update public.parametres set valeur='2' where cle='clan_delai_depart_h';
update public.parametres set valeur='4' where cle='clan_delai_exclusion_h';
set local role authenticated;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; p bigint; d bigint; r jsonb;
  motifs text[]:=array['Manque de disponibilité','Manque d’activité du clan','Mauvaise ambiance',
    'Problème avec la direction','Conflit avec un membre','Objectifs différents','Souhait de rejoindre un autre clan',
    'Création de son propre clan','Arrêt du jeu','Raison personnelle','Je préfère ne pas préciser'];
begin
  perform pg_temp.j(1);
  perform public.direction_clan(99602,'fondateur',ids[6]);
  perform public.direction_clan(99602,'fondateur',ids[9]);
  perform pg_temp.j(2);
  perform pg_temp.refus(pg_temp.per(2),'depart',motifs[1]);
  perform pg_temp.refus(pg_temp.per(5),'bannissement','Secret',1);
  perform public.direction_clan(99602,'bannissement',ids[8],'Dossier privé');
  d:=public.effectif_clan(99602)#>>'{demandes,0,id}';
  perform pg_temp.j(8);
  perform public.direction_clan(99602,'contester',null,'Secret',d);
  perform pg_temp.j(1);
  begin perform public.direction_clan(99602,'valider',null,null,d); assert false; exception when raise_exception then null; end;
  perform public.direction_clan(99602,'refuser',null,null,d);
  perform pg_temp.j(2);
  perform public.direction_clan(99602,'bannissement',ids[8],'Preuve privée');
  d:=public.effectif_clan(99602)#>>'{demandes,0,id}';
  perform pg_temp.j(8);
  perform public.direction_clan(99602,'depart',null,null,d);
  assert pg_temp.per(8) is not null;
  perform pg_temp.j(6);
  p:=pg_temp.per(6);
  perform pg_temp.refus(p,'depart');
  perform pg_temp.refus(p,'depart','invalide');
  perform pg_temp.refus(p,'depart',motifs[10],null,repeat('x',501));
  perform pg_temp.refus(p,'depart',motifs[1],null,'Secret');
  perform pg_temp.refus(pg_temp.per(7),'exclusion','Secret');
  for i in 1..11 loop
    perform pg_temp.j(i+5);
    p:=pg_temp.per(i+5);
    perform public.sortie_clan(99602,p,'depart',motifs[i],case when i=10 then 'Secret' end);
    perform pg_temp.refus(p,'depart',motifs[i]);
    assert public.effectif_clan(99602) is null;
    assert public.mon_parcours()::text !~ 'Secret|motif|sortie|commentaire';
    assert public.fiche_clan(99603)->>'blocage' like 'Départ volontaire%';
    begin perform public.repondre_clan('postuler',99603); assert false; exception when raise_exception then null; end;
  end loop;
  perform pg_temp.j(1);
  begin perform public.direction_clan(99602,'valider',null,'3',d); assert false; exception when raise_exception then null; end;
  perform pg_temp.j(17);
  assert public.effectif_clan(99602)->'sorties'='null'::jsonb;
  assert not exists(select from public.clan_motifs) and not exists(select from public.clan_parcours);
  perform pg_temp.j(5);
  assert public.effectif_clan(99602)::text like '%Secret%';
  perform pg_temp.refus(pg_temp.per(17),'exclusion','Secret');
  perform pg_temp.j(2);
  perform public.sortie_clan(99602,pg_temp.per(17),'exclusion','Secret');
  perform pg_temp.j(17);
  assert public.fiche_clan(99602)->>'blocage' like 'Exclusion%';
  begin perform public.repondre_clan('postuler',99602); assert false; exception when raise_exception then null; end;
  perform public.repondre_clan('postuler',99603);
  perform pg_temp.j(2);
  perform public.repondre_clan('inviter',99602,p_joueur=>ids[17]);
  perform pg_temp.j(17);
  perform public.repondre_clan('accepter',99602,(public.recrutement_clan()#>>'{demandes,0,id}')::bigint);
  perform pg_temp.j(6);
  perform public.repondre_clan('postuler',99602,p_accord=>true);
  perform pg_temp.j(2);
  r:=public.recrutement_clan(99602)#>'{demandes,0,parcours,0}';
  assert r->>'role'='capitaine' and r-array['clan','role','depuis','fin']='{}'::jsonb;
  perform public.repondre_clan('accepter',99602,pg_temp.dem(99602,ids[6]));
  assert public.recrutement_clan(99602)#>'{demandes,0,parcours}'='null'::jsonb;
  assert public.effectif_clan(99602) @> '{"joueurs":[{"role":"affilie","fondateur":true}]}';
  perform public.direction_clan(99602,'capitaine',ids[6]);
  perform pg_temp.j(6);
  assert jsonb_array_length(public.mon_parcours())=2;
  assert public.mon_parcours()#>'{0,roles}'='["affilie","capitaine"]'::jsonb;
  assert public.effectif_clan(99602)::text like '%Secret%';
  perform pg_temp.j(2);
  perform pg_temp.refus(pg_temp.per(6),'bannissement','Secret',2);
  perform pg_temp.refus(pg_temp.per(6),'bannissement','Secret');
  foreach p in array array[1,3,7,14,30,90,0] loop
    perform pg_temp.j(2);
    perform public.sortie_clan(99602,pg_temp.per(6),'bannissement','Secret',null,p::int);
    d:=public.effectif_clan(99602)#>>'{bans,0,id}';
    assert public.inviter_recherche_clan(99602,'99606')='[]'::jsonb;
    begin perform public.repondre_clan('inviter',99602,p_joueur=>ids[6]); assert false; exception when raise_exception then null; end;
    perform pg_temp.j(6);
    begin perform public.repondre_clan('postuler',99602); assert false; exception when raise_exception then null; end;
    perform pg_temp.refus(d,'lever');
    perform pg_temp.j(1);
    begin perform public.gerer_clan('nommer',99602,p_matricule=>99606); assert false; exception when raise_exception then null; end;
    perform pg_temp.j(5);
    perform public.sortie_clan(99602,d,'lever');
    assert jsonb_array_length(public.inviter_recherche_clan(99602,'99606'))=1;
    perform pg_temp.refus(d,'lever');
    perform public.repondre_clan('inviter',99602,p_joueur=>ids[6]);
    perform pg_temp.j(6);
    perform public.repondre_clan('accepter',99602,(public.recrutement_clan()#>>'{demandes,0,id}')::bigint);
    assert public.mon_parcours()#>>'{0,roles,0}'='affilie';
  end loop;
end $$;
reset role;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; p bigint;
begin
  assert (select count(*)=7 from public.clan_bannissements where leve_le is not null);
  assert not exists(select from public.notifications where texte like '%Secret%');
  assert not exists(select from public.clan_bannissements where leve_par<>ids[5]);
  perform pg_temp.j(2);
  perform public.sortie_clan(99602,pg_temp.per(18),'bannissement','Secret',null,1);
  update public.clan_bannissements set debut=now()-interval '25 hours',echeance=now()-interval '1 hour' where joueur=ids[18];
  perform pg_temp.j(18);
  assert not exists(select from public.clan_joueurs where membre_id=ids[18]);
  perform public.repondre_clan('postuler',99602);
  perform pg_temp.j(7);
  update public.clan_parcours set fin=statement_timestamp()-interval '119 minutes' where joueur=ids[7];
  assert public.fiche_clan(99603)->>'blocage' like '%1 min.';
  update public.parametres set valeur='1' where cle='clan_delai_depart_h';
  perform public.repondre_clan('postuler',99603);
  perform pg_temp.j(6);
  update public.clan_parcours set depuis=now()-interval '2 days',fin=now()-interval '1 day' where joueur=ids[6] and fin is not null;
  update public.clan_parcours set depuis=now()-interval '1 hour' where joueur=ids[6] and fin is null;
  assert (public.mon_parcours()#>>'{0,cumul}')::numeric=90000;
  update public.clan_parcours set depuis=null where joueur=ids[6] and fin is not null;
  assert public.mon_parcours()#>'{0,cumul}'='null'::jsonb;
  perform pg_temp.j(20);
  perform public.repondre_clan('postuler',99604);
  perform pg_temp.j(4);
  select id into p from public.clan_parcours where joueur=ids[4];
  perform public.sortie_clan(99604,p,'depart','Raison personnelle');
  assert exists(select from public.clans where id=99604 and statut='archive');
  assert exists(select from public.clan_candidatures where clan_id=99604 and statut='archivee');
  perform pg_temp.j(20);
  begin perform public.repondre_clan('postuler',99604); assert false; exception when raise_exception then null; end;
  perform pg_temp.j(1);
  begin perform public.gerer_clan('nommer',99604,p_matricule=>99620); assert false; exception when raise_exception then null; end;
  perform pg_temp.j(22);
  assert public.mon_parcours()='[]'::jsonb;
end $$;
-- La suspension conserve le grade mais invalide le choix du successeur.
select pg_temp.j(2);
select public.direction_clan(99602,'succession',(current_setting('test.ids')::bigint[])[19]);
insert into public.sanctions(membre_id,type,motif,debut,fin,recours_jusqu)
select id,'suspension','Essai E',now()-interval '1 hour',now()+interval '3 days',now()+interval '2 days'
from public.membres where matricule=99619;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; d bigint; p bigint; b bigint;
begin
  perform pg_temp.refus(pg_temp.per(2),'depart','Arrêt du jeu');
  d:=public.effectif_clan(99602)#>>'{demandes,0,id}';
  perform pg_temp.j(1);
  begin perform public.direction_clan(99602,'valider',null,null,d); assert false; exception when raise_exception then null; end;
  perform pg_temp.j(19);
  assert public.effectif_clan(99602) is null;
  assert exists(select from public.clan_parcours where joueur=ids[19] and fin is null);
  perform pg_temp.j(2);
  perform public.direction_clan(99602,'succession',ids[17]);
  perform pg_temp.j(17);
  perform public.sortie_clan(99602,pg_temp.per(17),'depart','Arrêt du jeu');
  perform pg_temp.j(2);
  perform pg_temp.refus(pg_temp.per(2),'depart','Arrêt du jeu');
  perform public.direction_clan(99602,'bannissement',ids[5],'Preuve confidentielle');
  d:=public.effectif_clan(99602)#>>'{demandes,0,id}';
  perform pg_temp.j(1);
  perform public.direction_clan(99602,'valider',null,'14',d);
  select id into strict b from public.clan_bannissements where dossier=d and echeance-debut=interval '14 days';
  assert public.effectif_clan(99602)::text not like '%Preuve confidentielle%';
  perform public.gerer_clan('nommer',99602,p_matricule=>99606);
  perform pg_temp.j(2);
  assert public.effectif_clan(99602)->'sorties'='null'::jsonb;
  perform pg_temp.refus(b,'lever');
  -- Depuis 0087 (D5) : l'administration seule lève un bannissement qu'elle a décidé.
  perform pg_temp.j(6);
  perform pg_temp.refus(b,'lever');
  perform pg_temp.j(1);
  perform public.sortie_clan(99602,b,'lever');
  assert (select count(*)=1 from public.sanctions where membre_id=ids[19]);
  perform pg_temp.j(5);
  perform public.repondre_clan('postuler',99602);
  perform pg_temp.j(6);
  perform public.repondre_clan('accepter',99602,pg_temp.dem(99602,ids[5]));
  assert exists(select from public.clan_joueurs where membre_id=ids[5] and role='affilie');
  begin perform public.direction_clan(99602,'valider',null,'14',d); assert false; exception when raise_exception then null; end;
  -- Un nouveau membre suit toujours l'essai du clan.
  perform pg_temp.j(21);
  perform public.repondre_clan('postuler',99602);
  perform pg_temp.j(6);
  perform public.repondre_clan('accepter',99602,pg_temp.dem(99602,ids[21]));
  assert exists(select from public.clan_joueurs where membre_id=ids[21] and role='recrue');
  p:=pg_temp.per(21);
  perform public.sortie_clan(99602,p,'bannissement','Secret',null,30);
  perform pg_temp.j(21);
  perform public.repondre_clan('postuler',99603);
  perform pg_temp.j(3);
  perform public.repondre_clan('accepter',99603,pg_temp.dem(99603,ids[21]));
  assert exists(select from public.clan_joueurs where membre_id=ids[21] and clan_id=99603);
end $$;
rollback;
do $$ begin
  assert not exists(select from public.membres where matricule between 99601 and 99622);
  assert not exists(select from public.clans where id between 99602 and 99604);
  raise notice 'FIN DU TEST · Tout est bon';
end $$;

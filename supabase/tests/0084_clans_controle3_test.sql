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
update public.clan_parcours set depuis=null, constate_le='2026-02-01' where clan_id=99901;
insert into public.matchs(saison_id,fin,statut) select id,d::timestamptz,'valide' from public.saisons cross join (values ('2026-01-31'),('2026-02-02')) v(d);
insert into public.match_lignes(match_id,rang,pseudo,membre_id,compte_id,elim,score)
  select m.id,1,'Essai',c.membre_id,c.id,4,100 from public.matchs m cross join public.comptes_jeu c where c.uid=md5('essai');
update public.parametres set valeur='true' where cle='clans_actifs';
create function pg_temp.id(n int) returns bigint language sql as $$ select id from public.membres where matricule=99900+n $$;
create function pg_temp.suspendre(n int) returns void language sql as $$
  insert into public.sanctions(membre_id,type,motif,debut,fin,recours_jusqu)
    values(pg_temp.id(n),'suspension','Test',now(),now()+interval '7 days',now()+interval '2 days') $$;
create function pg_temp.refus(a text,p jsonb,attendu text) returns void language plpgsql as $$
declare e text;
begin
  begin perform public.defi_clan(a,p); exception when raise_exception then e:=sqlerrm; end;
  assert e like attendu, a||' : '||coalesce(e,'accepté');
end $$;
do $$
declare
  b jsonb;
  c jsonb := jsonb_build_object('clan',99902,'mode','Guerre','taille',2,'carte','Test','equipe','Noms fictifs',
    'date',to_char(now()+interval '10 days','YYYY-MM-DD"T"HH24:MI'));
begin
  -- Arrivée inconnue : matchs comptés depuis la date constatée seulement, date signalée à la gestion.
  perform pg_temp.qui(1);
  b:=public.performances_clan(99901);
  assert b#>>'{tableau,0,n}'='1' and b->>'constate'='2026-02-01', b::text;
  perform pg_temp.qui(3);
  assert not (public.performances_clan(99901) ? 'constate');

  -- Défis : date passée, doublon et son propre clan refusés.
  perform pg_temp.qui(1);
  perform pg_temp.refus('defier',c||'{"date":"2026-01-01T10:00"}','Choisis une date%');
  perform public.defi_clan('defier',c);
  perform pg_temp.refus('defier',c,'Une proposition est déjà%');
  perform pg_temp.qui(8);
  perform pg_temp.refus('defier',c||'{"clan":99901}','Une proposition est déjà%');
  perform public.defi_clan('ouverture','{"clan":99902,"actif":true}');
  perform pg_temp.refus('relever',c,'Tu ne peux pas défier ton propre clan%');
  perform public.defi_clan('confirmer',public.mes_defis()->0);

  -- Chef suspendu : le vice-chef confirme ; sans suspension il ne le peut pas.
  perform pg_temp.qui(2);
  assert public.mes_defis()->0->>'signer'='false';
  perform pg_temp.refus('confirmer',public.mes_defis()->0,'Confirmation réservée%');
  perform pg_temp.suspendre(1);
  assert public.mes_defis()->0->>'signer'='true';
  perform public.defi_clan('confirmer',public.mes_defis()->0);
  perform pg_temp.refus('declarer',(public.mes_defis()->0)||'{"resultat":1}','Le résultat se déclare%');
  update public.clan_defis set rencontre=now()-interval '1 hour';
  perform public.defi_clan('declarer',(public.mes_defis()->0)||'{"resultat":1}');

  -- Défi ouvert : une proposition par inscrit ; description retirée à l'effacement du compte.
  perform pg_temp.qui(6);
  perform public.defi_clan('relever',c);
  perform pg_temp.refus('relever',c,'Une proposition est déjà%');
  perform pg_temp.qui(5);
  perform public.defi_clan('relever',c);
  update public.membres set donnees_effacees=true where id=pg_temp.id(6);
  assert (select equipe from public.clan_defis where joueur=pg_temp.id(6))='Équipe libre';
  assert (select equipe from public.clan_defis where joueur=pg_temp.id(5))='Noms fictifs';

  -- Suspendu : plus annoncé disponible.
  perform pg_temp.qui(4); perform public.clan_disponible(true);
  perform pg_temp.qui(2);
  assert jsonb_array_length(public.espace_clan(99901)->'dispos')=1;
  perform pg_temp.suspendre(4);
  assert jsonb_array_length(public.espace_clan(99901)->'dispos')=0;

  assert not has_function_privilege('anon','public.defi_clan(text,jsonb)','execute')
    and not has_function_privilege('anon','public.performances_clan(bigint,boolean)','execute')
    and not has_function_privilege('authenticated','public.disc_effacement()','execute');
  raise exception 'FIN DU TEST 0084 · Tout est bon';
end $$;
rollback;

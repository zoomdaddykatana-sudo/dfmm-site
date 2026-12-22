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
create function pg_temp.cles() returns text[] language sql as $$
  select coalesce(array_agg(g->>'cle' order by g->>'cle'),'{}') from jsonb_array_elements(public.discussions_liste()->'groupes') g
   where g->>'categorie'='clan' $$;
create function pg_temp.interdit(a text,p jsonb) returns void language plpgsql as $$
begin
  perform public.defi_clan(a,p);
  assert false,'Action acceptée : '||a;
exception when raise_exception then null;
end $$;
do $$
declare
  conditions jsonb := '{"clan":99902,"mode":"Guerre","taille":2,"date":"2027-02-12T15:30","carte":"Test","enjeu":"Test"}';
  d jsonb;
begin
  assert not has_function_privilege('anon','public.defi_clan(text,jsonb)','execute');
  assert not has_table_privilege('authenticated','public.clan_defis','insert');
  perform pg_temp.qui(1);
  perform pg_temp.interdit('defier',conditions);
  assert not ('interclans'=any(pg_temp.cles()));
  update public.parametres set valeur='true' where cle='clans_actifs';
  perform pg_temp.qui(2);
  assert 'interclans'=any(pg_temp.cles());
  perform public.discussions_ecrire('interclans','Essai commun');
  perform public.defi_clan('defier',conditions);
  d:=public.mes_defis()->0;
  assert d->>'date'='2027-02-12T15:30' and d->>'signer'='false';
  perform pg_temp.interdit('confirmer',d);
  perform pg_temp.qui(3);
  assert public.mes_defis()='[]' and not ('interclans'=any(pg_temp.cles()));
  perform pg_temp.interdit('modifier',d);
  perform pg_temp.qui(1);
  perform public.defi_clan('confirmer',d);
  perform pg_temp.qui(8);
  assert public.discussions_lire('interclans')::text like '%Essai commun%';
  perform pg_temp.interdit('confirmer',d);
  perform public.defi_clan('modifier',(public.mes_defis()->0)||'{"taille":3}');
  assert public.mes_defis()->0->>'accord_a'='false';
  perform public.defi_clan('confirmer',public.mes_defis()->0);
  perform pg_temp.interdit('declarer',(public.mes_defis()->0)||'{"resultat":1}');
  perform pg_temp.qui(1);
  perform public.defi_clan('confirmer',public.mes_defis()->0);
  update public.clan_defis set rencontre=now()-interval '1 hour' where not termine; -- depuis 0084
  perform public.defi_clan('declarer',(public.mes_defis()->0)||'{"resultat":1}');
  perform pg_temp.interdit('valider',public.mes_defis()->0);
  assert public.fiche_clan(99901)->'amicaux'='[]';
  perform pg_temp.qui(8);
  perform public.defi_clan('valider',public.mes_defis()->0);
  assert public.fiche_clan(99902)->'amicaux'->0->>'resultat'='-1';
  perform public.defi_clan('historique','{"clan":99902,"actif":true}');
  perform public.defi_clan('ouverture','{"clan":99902,"actif":true}');
  perform pg_temp.qui(6);
  assert public.fiche_clan(99901)->'amicaux'='null';
  assert public.fiche_clan(99902)->'amicaux'->0->>'resultat'='-1';
  assert public.mes_defis()='[]';
  perform public.defi_clan('relever',conditions||'{"equipe":"Équipe libre"}');
  perform public.defi_clan('confirmer',public.mes_defis()->0);
  perform pg_temp.qui(8);
  perform public.defi_clan('confirmer',public.mes_defis()->0);
  update public.clan_defis set rencontre=now()-interval '1 hour' where not termine; -- depuis 0084
  perform public.defi_clan('declarer',(public.mes_defis()->0)||'{"resultat":0}');
  perform pg_temp.qui(6);
  perform public.defi_clan('valider',public.mes_defis()->0);
  assert public.mes_defis()->0->>'termine'='true';
  update public.clan_joueurs set role='affilie' where membre_id=(select id from public.membres where matricule=99902);
  perform pg_temp.qui(2);
  assert public.mes_defis()='[]' and not ('interclans'=any(pg_temp.cles()));
  raise exception 'FIN DU TEST 0082 — Tout est bon, tout est annulé.';
end $$;

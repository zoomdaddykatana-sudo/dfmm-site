-- Base imitée uniquement. Les numéros de membre sont résolus par matricule.
begin;
-- Rejouer la situation antérieure au lancement dans cette transaction seulement.
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) select ('00000000-0000-4000-8000-0000000075'||lpad(i::text,2,'0'))::uuid,
  'clan75-'||i||'@test.invalid' from generate_series(1,16) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select ('00000000-0000-4000-8000-0000000075'||lpad(i::text,2,'0'))::uuid,99500+i,'Essai D '||i,
  case when i=12 then 'en_attente' else 'actif' end from generate_series(1,16) i;
insert into public.admins(user_id) select user_id from public.membres where matricule=99501;
insert into public.clans(id,nom) overriding system value select 99500+i,'Test D '||i from generate_series(2,5) i;
insert into public.clan_joueurs(clan_id,membre_id,etat,role)
select least(99504,case when matricule>99504 then 99502 else matricule end),id,
  case when matricule<=99504 then 'chef' else 'membre' end,
  case matricule when 99505 then 'vice_chef' when 99506 then 'capitaine' when 99507 then 'affilie' when 99508 then 'recrue' end
from public.membres where matricule between 99502 and 99508;
update public.clan_joueurs set fondateur=true where membre_id=(select id from public.membres where matricule=99507);
insert into public.sanctions(membre_id,type,motif,debut,fin,recours_jusqu)
select id,'suspension','Note secrète',now()-interval '1 hour',now()+interval '3 days',now()+interval '2 days'
from public.membres where matricule=99511;
select set_config('test.ids',array_agg(id order by matricule)::text,true) from public.membres where matricule between 99501 and 99516;
create function pg_temp.j(i int) returns text language sql as $$
  select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000075'||lpad(i::text,2,'0'),true)
$$;
create function pg_temp.interdit(a text,c bigint,j bigint default null,d bigint default null,msg text default null)
returns void language plpgsql as $$
begin
  perform public.repondre_clan(a,c,d,j,msg);
  assert false,'Action acceptée à tort '||a;
exception when raise_exception then null;
end $$;
create function pg_temp.dem(c bigint,j bigint default null) returns bigint language sql security definer as $$
  select id from public.clan_candidatures where clan_id=c and type='candidature' and statut='attente'
    and joueur=coalesce(j,(select id from public.membres where user_id=auth.uid())) $$;
set local role authenticated;
do $$
begin
  assert not has_function_privilege('anon','public.recrutement_clan(bigint)','execute');
  assert not has_function_privilege('authenticated','public.expirer_clans()','execute');
  perform pg_temp.j(9);
  perform pg_temp.interdit('postuler',99502);
  assert not exists(select from public.clan_candidatures);
  perform pg_temp.j(1);
  assert public.recrutement_clan()->'demandes'='[]'::jsonb;
end $$;
reset role;
update public.parametres set valeur='true' where cle='clans_actifs';
do $$ begin
  perform pg_temp.j(9);
  perform public.repondre_clan('postuler',99502);
  assert public.mes_clans() @> '[{"etat":"demande"}]';
end $$;
update public.clan_candidatures set cree_le=now()-interval '2 days' where statut='attente';
update public.parametres set valeur='2' where cle='clan_candidatures_par_jour';
update public.parametres set valeur='3' where cle='clan_candidature_jours';
update public.parametres set valeur='4' where cle='clan_invitation_jours';
update public.clans set recrutement_ouvert=false,essai='Essai' where id=99503;
insert into public.clan_joueurs(clan_id,membre_id,etat)
select 99503,id,'banni' from public.membres where matricule=99510;
insert into public.clan_joueurs(clan_id,membre_id,etat)
select 99505,id,'membre' from public.membres where matricule in (99509,99501);
select pg_temp.j(9);
select public.sortie_clan(99505,(select id from public.clan_parcours where joueur=public.inscrit_clans() and fin is null),'depart','Raison personnelle','Note secrète');
update public.clan_parcours set depuis=now()-interval '3 days',fin=now()-interval '2 days' where joueur=public.inscrit_clans() and fin is not null;
do $$
begin
  assert exists(select from public.notifications where texte like '%Ce joueur appartient déjà à un autre clan');
  begin update public.clans set conditions_recrutement=repeat('x',1001) where id=99502;
    assert false; exception when raise_exception then null; end;
end $$;
set local role authenticated;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; d bigint; r jsonb;
begin
  foreach d in array array[1,6,7,8,11,12] loop
    perform pg_temp.j(d::int);
    perform pg_temp.interdit('inviter',99502,ids[9]);
    begin perform public.recrutement_clan(99502); assert false; exception when raise_exception then null; end;
  end loop;
  perform pg_temp.j(11);
  perform pg_temp.interdit('postuler',99502);
  perform pg_temp.j(12);
  perform pg_temp.interdit('postuler',99502);
  perform pg_temp.j(9);
  perform pg_temp.interdit('postuler',99503);
  perform public.repondre_clan('postuler',99502,p_accord=>true);
  perform pg_temp.interdit('postuler',99502);
  perform public.repondre_clan('postuler',99504);
  perform pg_temp.interdit('postuler',99505);
  perform public.repondre_clan('preference',p_accord=>true);
  perform pg_temp.j(5);
  r:=public.recrutement_clan(99502)#>'{demandes,0,parcours,0}';
  assert r->>'clan'='Test D 5' and r->>'role'='affilie';
  assert r-array['clan','role','depuis','fin']='{}'::jsonb;
  assert not exists(select from public.clan_anciens);
  assert not exists(select from public.clan_preferences);
  perform pg_temp.interdit('inviter',99502,ids[9]);
  perform pg_temp.j(4);
  assert public.recrutement_clan(99504)#>'{demandes,0,parcours}'='null'::jsonb;
  perform public.repondre_clan('refuser',99504,pg_temp.dem(99504,ids[9]));
  perform pg_temp.j(9);
  perform pg_temp.interdit('postuler',99504);
  perform public.repondre_clan('preference',p_accord=>false);
  perform pg_temp.j(3);
  foreach d in array array[6,10,11,12] loop perform pg_temp.interdit('inviter',99503,ids[d]); end loop;
  perform pg_temp.interdit('inviter',99503,ids[9],null,repeat('x',201));
  perform public.repondre_clan('inviter',99503,p_joueur=>ids[9],p_message=>repeat('x',200));
  perform pg_temp.interdit('inviter',99503,ids[9]);
  perform pg_temp.j(5);
  perform public.repondre_clan('inviter',99502,p_joueur=>ids[9]);
  perform pg_temp.j(9);
  r:=public.recrutement_clan();
  assert jsonb_array_length(r->'demandes')=5 and length(r#>>'{demandes,1,message}')=200;
  d:=r#>>'{demandes,0,id}';
  perform public.repondre_clan('refuser',99502,d);
  perform pg_temp.j(5);
  perform public.repondre_clan('inviter',99502,p_joueur=>ids[9]);
end $$;
reset role;
do $$
begin
  assert exists(select from public.clan_candidatures where expire_le-cree_le=interval '3 days');
  assert exists(select from public.clan_candidatures where expire_le-cree_le=interval '4 days');
  update public.clan_candidatures set cree_le=now()-interval '25 hours' where statut='refusee';
  perform pg_temp.j(9);
  perform public.repondre_clan('postuler',99504);
  perform public.repondre_clan('retirer',99504,pg_temp.dem(99504));
  assert exists(select from public.clan_candidatures where statut='retiree');
  update public.parametres set valeur='6' where cle='clan_candidatures_par_jour';
  perform public.repondre_clan('postuler',99504);
  update public.clan_candidatures set expire_le=now()-interval '1 second' where statut='attente'
    and (clan_id=99504 or (clan_id=99502 and type='invitation'));
  perform public.expirer_clans();
  perform public.expirer_clans();
  assert (select count(*)=2 from public.clan_candidatures where statut='expiree');
  assert (select count(*)=1 from public.notifications where texte like 'Invitation expirée%');
end $$;
do $$
declare ids bigint[]:=current_setting('test.ids')::bigint[]; d bigint;
begin
  insert into public.clan_fondateurs values(99503,ids[9]);
  select id into strict d from public.clan_candidatures where statut='attente' and type='invitation';
  perform public.repondre_clan('accepter',99503,d);
  assert exists(select from public.clan_joueurs where membre_id=ids[9] and role='recrue' and fondateur);
  assert not exists(select from public.clan_candidatures where statut='attente');
  -- Depuis 0088, le vice-chef est prévenu lui aussi de la première candidature.
  assert (select count(*)=4 from public.notifications where texte like '%Ce joueur appartient déjà à un autre clan');
  perform pg_temp.j(5);
  perform pg_temp.interdit('accepter',99502,null,(select id from public.clan_candidatures where statut='inactive' order by id desc limit 1));
  perform pg_temp.j(13);
  perform public.repondre_clan('postuler',99502);
  perform pg_temp.j(5);
  perform public.repondre_clan('accepter',99502,pg_temp.dem(99502,ids[13]));
  assert exists(select from public.clan_joueurs where membre_id=ids[13] and role='affilie');
  perform pg_temp.j(14);
  perform public.repondre_clan('postuler',99502);
  perform pg_temp.j(1);
  perform public.gerer_clan('nommer',99505,p_matricule=>99514);
  assert exists(select from public.clan_candidatures where joueur=ids[14] and statut='inactive');
  perform pg_temp.j(15);
  perform public.repondre_clan('postuler',99502);
  insert into public.clan_dossiers(id,demandeur,etat) values(99505,ids[14],'valide');
  insert into public.clan_dossier_joueurs values(99505,ids[15],true,'attente');
  perform public.creation_clan('oui',99505);
  assert exists(select from public.clan_candidatures where joueur=ids[15] and statut='inactive');
  assert exists(select from public.clan_joueurs where membre_id=ids[15] and fondateur);
  -- Un chef absent perd les droits de recrutement, le vice-chef garde le relais.
  update public.clans set chef_absent=true where id=99502;
  perform pg_temp.j(2);
  perform pg_temp.interdit('inviter',99502,ids[16]);
  perform pg_temp.j(5);
  perform public.repondre_clan('inviter',99502,p_joueur=>ids[16]);
  update public.clans set chef_absent=false where id=99502;
  perform pg_temp.j(16);
  perform public.repondre_clan('postuler',99504);
  perform pg_temp.j(4);
  perform public.repondre_clan('refuser',99504,pg_temp.dem(99504,ids[16]));
  perform pg_temp.j(16);
  perform public.repondre_clan('postuler',99504);
  perform pg_temp.j(4);
  perform public.repondre_clan('accepter',99504,pg_temp.dem(99504,ids[16]));
  assert exists(select from public.clan_candidatures where joueur=ids[16] and type='invitation' and statut='inactive');
  assert exists(select from public.notifications where membre_id=ids[16] and texte like 'Invitation à rejoindre%Ce joueur appartient déjà à un autre clan');
  raise exception 'FIN DU TEST · Tout est bon';
end $$;

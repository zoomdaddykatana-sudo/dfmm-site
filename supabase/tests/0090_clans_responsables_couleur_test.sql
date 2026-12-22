-- Base locale exclusivement. Identités fictives, tout est annulé.
-- Clan A : 1 chef, 2 et 3 vice-chefs, 4 affilié. Clan B : 5 chef. 6 : joueur libre. 7 : compte non validé.
begin;
insert into auth.users(id,email) select md5('fictif90-'||i)::uuid,'resp-'||i||'@test.invalid' from generate_series(1,7) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('fictif90-'||i)::uuid,99900+i,'Essai R '||i,'actif' from generate_series(1,6) i;
insert into public.clans(id,nom,tag,logo,statut,recrutement_ouvert) overriding system value values
  (99901,'Essai RA','RA','99901/a.webp','reconnu',true),(99902,'Essai RB','RB','99902/b.webp','reconnu',true);
insert into storage.objects(bucket_id,name) values('clans','99901/a.webp');
insert into public.clan_joueurs(clan_id,membre_id,etat,role)
select case when matricule<=99904 then 99901 else 99902 end,id,
  case when matricule in (99901,99905) then 'chef' else 'membre' end,
  case when matricule in (99901,99905) then 'chef' when matricule in (99902,99903) then 'vice_chef' else 'affilie' end
from public.membres where matricule between 99901 and 99905;
update public.parametres set valeur='true' where cle='clans_actifs';
create function pg_temp.j(i int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',case when i=0 then '' else md5('fictif90-'||i)::uuid::text end,true) $$;
create function pg_temp.refus(q text,attendu text) returns void language plpgsql as $$
declare e text;
begin
  begin execute q; exception when raise_exception then e:=sqlerrm; end;
  assert e like attendu, q||' : '||coalesce(e,'accepté');
end $$;
create function pg_temp.fiche(extra jsonb) returns jsonb language sql as $$
  select '{"nom":"Essai RA","tag":"RA","logo":"99901/a.webp","fondation":"2021","liens":[],
    "modes":{"guerre":"1","extraction":"non_pratique","detonation":"non_pratique"}}'::jsonb||extra $$;
create function pg_temp.modifier(extra jsonb) returns void language sql as $$
  select public.modifier_clan(99901,pg_temp.fiche(extra)) $$;
create function pg_temp.couleur() returns text language sql security definer as $$
  select couleur from public.clans where id=99901 $$;
create function pg_temp.gerer(sql text) returns void language plpgsql security definer as $$ begin execute sql; end $$;
create function pg_temp.mien(i int) returns jsonb language sql as $$
  select c from jsonb_array_elements(public.mes_clans()) c where (c->>'id')::int=i $$;

-- Visiteur et compte non validé : ni responsables, ni couleur, par aucun chemin.
set local role anon;
do $$ begin
  perform pg_temp.j(0);
  assert (select bool_and((select array_agg(k order by k) from jsonb_object_keys(c) k)=array['id','logo','nom','recrutement_ouvert'])
    from jsonb_array_elements(public.clans_publics()) c);
  assert public.clans_publics()::text not like '%Essai R 1%' and public.clans_publics()::text not like '%acier%';
  begin perform public.fiche_clan(99901); assert false; exception when insufficient_privilege then null; end;
  begin perform public.mes_clans(); assert false; exception when insufficient_privilege then null; end;
  begin perform public.modifier_clan(99901,pg_temp.fiche('{"couleur":"cyan"}')); assert false; exception when insufficient_privilege then null; end;
  begin perform public.couleur_clan('cyan'); assert false; exception when insufficient_privilege then null; end;
  begin perform couleur from public.clans; assert not found; exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
do $$ declare f jsonb; begin
  perform pg_temp.j(7);
  assert public.fiche_clan(99901) is null and public.annuaire_clans()='[]';
  begin perform couleur from public.clans; assert not found; exception when insufficient_privilege then null; end;

  -- Joueur libre : chef puis vice-chefs, deux clés par personne, aucun affilié.
  perform pg_temp.j(6);
  f:=public.fiche_clan(99901);
  assert f->'responsables'='[{"nom":"Essai R 1","role":"chef"},{"nom":"Essai R 2","role":"vice_chef"},{"nom":"Essai R 3","role":"vice_chef"}]', f->>'responsables';
  assert f::text not like '%Essai R 4%' and f::text not like '%9990_"%' and (f->>'effectif')::int=4;
  assert f->>'couleur'='acier' and not (f->>'gestion')::boolean;
  assert public.annuaire_clans()::text not like '%couleur%';
  -- Aucun logo ni rôle pour les clans des autres.
  assert pg_temp.mien(99901)->'role'='null' and pg_temp.mien(99901)->'logo'='null';

  -- Même le chef ne voit pas la liste des affiliés sur la fiche.
  perform pg_temp.j(1);
  assert jsonb_array_length(public.fiche_clan(99901)->'responsables')=3;
  assert pg_temp.mien(99901)->>'role'='chef' and pg_temp.mien(99901)->>'logo'='99901/a.webp';
  assert pg_temp.mien(99902)->'role'='null' and pg_temp.mien(99902)->'logo'='null';
  perform pg_temp.j(2); assert pg_temp.mien(99901)->>'role'='vice_chef' and pg_temp.mien(99901)->>'etat'='membre';
  perform pg_temp.j(4); assert pg_temp.mien(99901)->>'role'='affilie' and pg_temp.mien(99901)->>'logo'='99901/a.webp';

  -- Couleur : refusée à l'affilié, au joueur libre et au chef d'un autre clan.
  perform pg_temp.refus($q$select pg_temp.modifier('{"couleur":"cyan"}')$q$,'Modification réservée%');
  perform pg_temp.j(6); perform pg_temp.refus($q$select pg_temp.modifier('{"couleur":"cyan"}')$q$,'Modification réservée%');
  perform pg_temp.j(5); perform pg_temp.refus($q$select pg_temp.modifier('{"couleur":"cyan"}')$q$,'Modification réservée%');
  assert pg_temp.couleur()='acier';
  begin update public.clans set couleur='cyan' where id=99901; assert not found; exception when insufficient_privilege then null; end;
  assert pg_temp.couleur()='acier';
  -- Acceptée du chef et d'un vice-chef, pour les huit valeurs.
  perform pg_temp.j(1); perform pg_temp.modifier('{"couleur":"cyan"}'); assert pg_temp.couleur()='cyan';
  perform pg_temp.j(3);
  for f in select to_jsonb(x) from unnest(array['acier','glace','cyan','ocean','indigo','violet','turquoise','sauge']) x loop
    perform pg_temp.modifier(jsonb_build_object('couleur',f)); assert pg_temp.couleur()=f#>>'{}';
  end loop;
  -- Toute autre valeur est refusée. Un ancien écran, sans couleur, ne l'efface pas.
  perform pg_temp.refus($q$select pg_temp.modifier('{"couleur":"rose"}')$q$,'Choisis une couleur%');
  perform pg_temp.refus($q$select pg_temp.modifier('{"couleur":"#54E5F5"}')$q$,'Choisis une couleur%');
  perform pg_temp.refus($q$select pg_temp.modifier('{"couleur":null}')$q$,'Choisis une couleur%');
  perform pg_temp.refus($q$select pg_temp.modifier('{"couleur":["cyan"]}')$q$,'Choisis une couleur%');
  perform pg_temp.modifier('{}'); assert pg_temp.couleur()='sauge';
  perform pg_temp.j(6); assert public.fiche_clan(99901)->>'couleur'='sauge';

  -- Candidature : case décochée puis cochée, deuxième touche refusée, expiration.
  assert public.fiche_clan(99901)->'blocage'='null';
  perform public.repondre_clan('postuler',99901);
  assert public.fiche_clan(99901)->>'blocage'='Candidature déjà envoyée.';
  perform pg_temp.refus('select public.repondre_clan(''postuler'',99901)','Demande déjà en cours%');
  perform pg_temp.gerer('update public.clan_candidatures set expire_le=clock_timestamp()-interval ''1 minute'' where clan_id=99901');
  assert public.fiche_clan(99901)->'blocage'='null';
  perform public.repondre_clan('postuler',99901,p_accord=>true);
  assert public.fiche_clan(99901)->>'blocage'='Candidature déjà envoyée.';
end $$;
reset role;
do $$ declare moi bigint:=(select id from public.membres where matricule=99906); begin
  assert (select array_agg(statut||accord order by id) from public.clan_candidatures where joueur=moi)=array['expireefalse','attentetrue'];
  begin update public.clans set couleur='rose' where id=99901; assert false; exception when check_violation then null; end;
  begin update public.clans set couleur=null where id=99901; assert false; exception when not_null_violation then null; end;
end $$;

-- Joueur suspendu : plus de fiche, plus de candidature. Vice-chef suspendu : plus de modification.
insert into public.sanctions(membre_id,type,debut,fin,motif,recours_jusqu)
  select id,'suspension',now()-interval '1 hour',now()+interval '1 day','Fictif',now() from public.membres where matricule in (99902,99906);
set local role authenticated;
do $$ begin
  perform pg_temp.j(6);
  assert public.fiche_clan(99901) is null and public.annuaire_clans()='[]';
  perform pg_temp.refus('select public.repondre_clan(''postuler'',99902)','Compte indisponible%');
  perform pg_temp.j(2);
  perform pg_temp.refus($q$select pg_temp.modifier('{"couleur":"cyan"}')$q$,'Modification réservée%');
end $$;
reset role;
-- Responsables qui ne sont plus en fonction : compte retiré, rétrogradé, puis chef parti.
update public.membres set statut='retire' where matricule=99902;
update public.clan_joueurs set role='affilie' where membre_id=(select id from public.membres where matricule=99903);
set local role authenticated;
do $$ begin
  perform pg_temp.j(5);
  assert public.fiche_clan(99901)->'responsables'='[{"nom":"Essai R 1","role":"chef"}]';
  perform pg_temp.gerer('update public.membres set statut=''retire'' where matricule=99901');
  assert public.fiche_clan(99901)->'responsables'='[]';
  -- Interrupteur éteint : rien.
  perform pg_temp.gerer('update public.parametres set valeur=''false'' where cle=''clans_actifs''');
  assert public.fiche_clan(99901) is null;
end $$;
reset role;
do $$ begin raise exception 'FIN DU TEST 0090 · Tout est bon'; end $$;
rollback;
